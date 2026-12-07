import { useEffect, useState } from 'react'

export type OfflineActionType =
  | 'order_update_status'
  | 'order_update'
  | 'order_delete'
  | 'product_add'
  | 'product_update'
  | 'product_delete'
  | 'category_add'
  | 'category_update'
  | 'category_delete'
  | 'inventory_batch_add'
  | 'inventory_transaction_add'
  | 'settings_update'
  | 'store_order_create'

export interface OfflineQueueItem {
  id: string
  type: OfflineActionType
  label: string
  payload: any
  createdAt: string
  attempts: number
  lastError?: string
}

export interface OfflineStatusSnapshot {
  isOnline: boolean
  isSyncing: boolean
  pendingCount: number
  failedCount: number
  lastSyncedAt: string | null
  queue: OfflineQueueItem[]
}

const QUEUE_KEY = 'borno_offline_queue_v1'
const CACHE_PREFIX = 'borno_offline_cache_v1:'
const LAST_SYNC_KEY = 'borno_offline_last_sync_v1'

let currentOnline = typeof navigator !== 'undefined' ? navigator.onLine : true
let isSyncing = false
let lastSyncedAt: string | null = null
try {
  lastSyncedAt = localStorage.getItem(LAST_SYNC_KEY)
} catch {}

type ExecutorFn = (item: OfflineQueueItem) => Promise<void>
type SyncDoneCallback = (syncedCount: number, syncedItems: OfflineQueueItem[]) => void | Promise<void>
let registeredExecutor: ExecutorFn | null = null
let onSyncDoneCallback: SyncDoneCallback | null = null

const listeners = new Set<(state: OfflineStatusSnapshot) => void>()

export function readOfflineQueue(): OfflineQueueItem[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeOfflineQueue(queue: OfflineQueueItem[]) {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue))
  } catch (e) {
    console.warn('[OfflineSync] Failed to persist queue:', e)
  }
}

export function getOfflineSnapshot(): OfflineStatusSnapshot {
  const queue = readOfflineQueue()
  return {
    isOnline: currentOnline,
    isSyncing,
    pendingCount: queue.length,
    failedCount: queue.filter(i => i.attempts > 0 && Boolean(i.lastError)).length,
    lastSyncedAt,
    queue,
  }
}

function emit() {
  const snap = getOfflineSnapshot()
  listeners.forEach(fn => fn(snap))
}

export function subscribeOfflineState(fn: (state: OfflineStatusSnapshot) => void): () => void {
  listeners.add(fn)
  fn(getOfflineSnapshot())
  return () => { listeners.delete(fn) }
}

/** Cache any dataset safely to localStorage for instant offline hydration */
export function saveOfflineCache<T>(key: string, data: T): void {
  try {
    localStorage.setItem(`${CACHE_PREFIX}${key}`, JSON.stringify(data))
  } catch {
    // Ignore quota exceeded
  }
}

export function loadOfflineCache<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${key}`)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

/** Detect if an error is a network/connectivity failure */
export function isNetworkError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true
  if (err && typeof err === 'object' && 'name' in err && (err as { name?: string }).name === 'AbortError') {
    return true
  }
  if (err instanceof TypeError) {
    const msg = err.message.toLowerCase()
    return (
      msg.includes('failed to fetch') ||
      msg.includes('networkerror') ||
      msg.includes('network request failed') ||
      msg.includes('load failed') ||
      msg.includes('network')
    )
  }
  if (err instanceof Error) {
    const msg = err.message.toLowerCase()
    return (
      msg.includes('failed to fetch') ||
      msg.includes('network') ||
      msg.includes('offline') ||
      msg.includes('err_internet_disconnected') ||
      msg.includes('err_name_not_resolved') ||
      msg.includes('err_connection') ||
      msg.includes('timeout') ||
      msg.includes('timed out') ||
      msg.includes('load failed') ||
      /supabase request failed \((502|503|504)\)/.test(msg)
    )
  }
  return false
}

export function reportNetworkOnline(online: boolean) {
  if (currentOnline !== online) {
    currentOnline = online
    emit()
    if (online) void flushOfflineQueue()
  }
}

/** Add an action to the persistent outbox queue (with smart coalescing for status/entity updates) */
export function enqueueOfflineAction(
  type: OfflineActionType,
  label: string,
  payload: any,
): OfflineQueueItem {
  const queue = readOfflineQueue()
  const now = new Date().toISOString()

  // Coalesce repeated updates to the same entity while offline
  const entityId = payload?.id
  if (entityId && (type === 'order_update_status' || type === 'order_update' || type === 'product_update' || type === 'category_update')) {
    const idx = queue.findIndex(q => q.type === type && q.payload?.id === entityId)
    if (idx !== -1) {
      queue[idx] = { ...queue[idx], payload, label, createdAt: now, lastError: undefined }
      writeOfflineQueue(queue)
      emit()
      return queue[idx]
    }
  }
  if (type === 'settings_update') {
    const idx = queue.findIndex(q => q.type === 'settings_update')
    if (idx !== -1) {
      queue[idx] = { ...queue[idx], payload, label, createdAt: now, lastError: undefined }
      writeOfflineQueue(queue)
      emit()
      return queue[idx]
    }
  }

  const item: OfflineQueueItem = {
    id: `off-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    type,
    label,
    payload,
    createdAt: now,
    attempts: 0,
  }
  queue.push(item)
  writeOfflineQueue(queue)
  emit()
  return item
}

export function clearOfflineQueue() {
  writeOfflineQueue([])
  emit()
}

export function registerOfflineSyncExecutor(
  executor: ExecutorFn,
  onSyncDone?: SyncDoneCallback,
) {
  registeredExecutor = executor
  onSyncDoneCallback = onSyncDone ?? null
  if (currentOnline && readOfflineQueue().length > 0) {
    void flushOfflineQueue()
  }
}

/** Replay queued offline mutations sequentially in FIFO order */
export async function flushOfflineQueue(): Promise<number> {
  if (isSyncing || !registeredExecutor) return 0
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    currentOnline = false
    emit()
    return 0
  }

  const queue = readOfflineQueue()
  if (queue.length === 0) return 0

  isSyncing = true
  emit()

  let syncedCount = 0
  const syncedItems: OfflineQueueItem[] = []
  const remaining: OfflineQueueItem[] = []

  for (let i = 0; i < queue.length; i++) {
    const item = queue[i]
    try {
      await registeredExecutor(item)
      syncedCount++
      syncedItems.push(item)
    } catch (err) {
      if (isNetworkError(err)) {
        currentOnline = false
        // Keep current and all subsequent items in order
        remaining.push(item, ...queue.slice(i + 1))
        break
      }
      remaining.push({
        ...item,
        attempts: item.attempts + 1,
        lastError: err instanceof Error ? err.message : 'فشل تنفيذ العملية',
      })
    }
  }

  writeOfflineQueue(remaining)
  isSyncing = false

  if (syncedCount > 0) {
    lastSyncedAt = new Date().toISOString()
    try { localStorage.setItem(LAST_SYNC_KEY, lastSyncedAt) } catch {}
    if (onSyncDoneCallback) {
      try { await onSyncDoneCallback(syncedCount, syncedItems) } catch {}
    }
  }

  emit()
  return syncedCount
}

// Browser online/offline event wiring (runs once)
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    currentOnline = true
    emit()
    void flushOfflineQueue()
  })
  window.addEventListener('offline', () => {
    currentOnline = false
    emit()
  })
}

export function useOfflineStatus(): OfflineStatusSnapshot {
  const [snap, setSnap] = useState<OfflineStatusSnapshot>(() => getOfflineSnapshot())
  useEffect(() => subscribeOfflineState(setSnap), [])
  return snap
}
