import { supabaseFetch, supabaseRequest, supabaseRpc } from '../supabase'
import { recordAuditLog } from './staffService'

export interface BackupTableDef {
  name: string
  label: string
}

export const BACKUP_TABLES: BackupTableDef[] = [
  { name: 'categories', label: 'الأقسام والتصنيفات' },
  { name: 'products', label: 'المنتجات والخيارات' },
  { name: 'orders', label: 'الطلبات' },
  { name: 'invoices', label: 'الفواتير' },
  { name: 'customers', label: 'العملاء' },
  { name: 'coupons', label: 'كوبونات الخصم' },
  { name: 'promotions', label: 'العروض والترويج' },
  { name: 'reviews', label: 'آراء وتقييمات الزبائن' },
  { name: 'site_settings', label: 'إعدادات المتجر' },
  { name: 'wallets', label: 'المحافظ والحسابات' },
  { name: 'staff', label: 'الموظفون والصلاحيات' },
  { name: 'audit_logs', label: 'سجل التدقيق والنشاط' },
  { name: 'subscribers', label: 'المشتركون' },
  { name: 'visits', label: 'سجل الزيارات والتحليلات' },
  { name: 'inventory_batches', label: 'دفعات المخزون' },
  { name: 'inventory_transactions', label: 'حركات المخزون' },
]

export interface BackupTableProgress {
  table: string
  label: string
  status: 'pending' | 'running' | 'done' | 'error'
  rows: number
  error?: string
}

export interface BackupHistoryEntry {
  id: string
  type: 'backup' | 'restore'
  status: 'success' | 'partial' | 'failed'
  createdAt: string
  performedBy: string
  fileName: string
  fileSizeBytes: number
  totalRows: number
  tablesCount: number
  failedTables: string[]
  tableStats: { table: string; label: string; rows: number; status: 'done' | 'error' }[]
}

export interface ParsedBackupPreview {
  fileName: string
  fileSizeBytes: number
  exportedAt: string | null
  version: number | null
  tables: { table: string; label: string; rows: unknown[] }[]
}

const BACKUP_HISTORY_KEY = 'borno_backup_history_v1'
const MAX_HISTORY_ENTRIES = 25
const PAGE_SIZE = 1000

export function readBackupHistory(): BackupHistoryEntry[] {
  try {
    const raw = localStorage.getItem(BACKUP_HISTORY_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function appendBackupHistory(entry: BackupHistoryEntry): BackupHistoryEntry[] {
  const next = [entry, ...readBackupHistory()].slice(0, MAX_HISTORY_ENTRIES)
  try {
    localStorage.setItem(BACKUP_HISTORY_KEY, JSON.stringify(next))
  } catch {}
  return next
}

export function clearBackupHistory(): void {
  try {
    localStorage.removeItem(BACKUP_HISTORY_KEY)
  } catch {}
}

export function deleteBackupHistoryEntry(id: string): BackupHistoryEntry[] {
  const next = readBackupHistory().filter(entry => entry.id !== id)
  try {
    localStorage.setItem(BACKUP_HISTORY_KEY, JSON.stringify(next))
  } catch {}
  return next
}

/** Clears operational store data while deliberately preserving staff/users and settings. */
export async function initializeStoreData(): Promise<{ success?: boolean; [key: string]: unknown }> {
  return supabaseRpc<{ success?: boolean; [key: string]: unknown }>('initialize_store_data_except_staff', {})
}

/** Remove browser-side store caches after a server-side store reset. */
export function clearStoreCaches(): void {
  try {
    ;[
      'borno_offline_queue_v1',
      'borno_offline_last_sync_v1',
      'borno_batches_v1',
      'borno_inventory_transactions_v1',
      'borno_real_visits_v1',
    ].forEach(key => localStorage.removeItem(key))
    Object.keys(localStorage)
      .filter(key => key.startsWith('borno_offline_cache_v1:'))
      .forEach(key => localStorage.removeItem(key))
  } catch {}
}

export type StoreUsageSnapshot = {
  databaseBytes: number
  storageBytes: number
  storageFiles: number
  measuredAt: string
}

export async function getStoreUsage(): Promise<StoreUsageSnapshot> {
  const result = await supabaseRpc<{
    database_bytes?: number
    storage_bytes?: number
    storage_files?: number
    measured_at?: string
  }>('get_store_usage', {})
  return {
    databaseBytes: Number(result?.database_bytes || 0),
    storageBytes: Number(result?.storage_bytes || 0),
    storageFiles: Number(result?.storage_files || 0),
    measuredAt: result?.measured_at || new Date().toISOString(),
  }
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

async function fetchAllTableRows(table: string): Promise<unknown[]> {
  const allRows: unknown[] = []
  let offset = 0
  while (true) {
    const chunk = await supabaseFetch<unknown>(table, `?limit=${PAGE_SIZE}&offset=${offset}`)
    allRows.push(...chunk)
    if (chunk.length < PAGE_SIZE) break
    offset += PAGE_SIZE
  }
  return allRows
}

export async function runFullBackup(
  performedBy: string,
  onProgress?: (items: BackupTableProgress[]) => void
): Promise<{ entry: BackupHistoryEntry; blob: Blob; fileName: string; excelBlob: Blob; excelFileName: string }> {
  const progress: BackupTableProgress[] = BACKUP_TABLES.map(t => ({
    table: t.name,
    label: t.label,
    status: 'pending',
    rows: 0,
  }))
  onProgress?.([...progress])

  const backup: Record<string, unknown[]> = {}
  const failedTables: string[] = []

  // Fetch in batches of 4 so progress updates smoothly without overwhelming the browser
  const BATCH_SIZE = 4
  for (let i = 0; i < BACKUP_TABLES.length; i += BATCH_SIZE) {
    const slice = BACKUP_TABLES.slice(i, i + BATCH_SIZE)
    slice.forEach((_, idx) => {
      progress[i + idx].status = 'running'
    })
    onProgress?.([...progress])

    await Promise.all(
      slice.map(async (t, idx) => {
        const target = progress[i + idx]
        try {
          const rows = await fetchAllTableRows(t.name)
          backup[t.name] = rows
          target.status = 'done'
          target.rows = rows.length
        } catch (err) {
          backup[t.name] = []
          target.status = 'error'
          target.rows = 0
          target.error = err instanceof Error ? err.message : 'تعذر الجلب'
          failedTables.push(t.label)
        }
        onProgress?.([...progress])
      })
    )
  }

  const totalRows = progress.reduce((sum, p) => sum + p.rows, 0)
  const nowIso = new Date().toISOString()
  const fileName = `borno-backup-${nowIso.slice(0, 10)}_${nowIso.slice(11, 16).replace(':', '-')}.json`

  backup['_meta'] = [
    {
      exportedAt: nowIso,
      version: 3,
      performedBy,
      totalRows,
      tables: BACKUP_TABLES.map(t => t.name),
    },
  ]

  const jsonText = JSON.stringify(backup, null, 2)
  const blob = new Blob([jsonText], { type: 'application/json' })

  // Create a readable Excel copy with one sheet per table.
  const XLSX = await import('xlsx')
  const workbook = XLSX.utils.book_new()
  BACKUP_TABLES.forEach(table => {
    const rows = Array.isArray(backup[table.name]) ? backup[table.name] : []
    const sheet = XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{ message: 'لا توجد بيانات' }])
    XLSX.utils.book_append_sheet(workbook, sheet, table.name.slice(0, 31))
  })
  const excelArray = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' })
  const excelBlob = new Blob([excelArray], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const excelFileName = fileName.replace(/\.json$/i, '.xlsx')

  const status: BackupHistoryEntry['status'] =
    failedTables.length === 0
      ? 'success'
      : failedTables.length < BACKUP_TABLES.length
        ? 'partial'
        : 'failed'

  const entry: BackupHistoryEntry = {
    id: `bk_${Date.now()}`,
    type: 'backup',
    status,
    createdAt: nowIso,
    performedBy,
    fileName,
    fileSizeBytes: blob.size,
    totalRows,
    tablesCount: BACKUP_TABLES.length - failedTables.length,
    failedTables,
    tableStats: progress.map(p => ({
      table: p.table,
      label: p.label,
      rows: p.rows,
      status: p.status === 'error' ? 'error' : 'done',
    })),
  }

  appendBackupHistory(entry)

  await recordAuditLog({
    action: 'settings_update',
    actionLabel: 'تصدير نسخة احتياطية شاملة',
    entity: 'settings',
    entityName: fileName,
    details: `نسخة احتياطية شاملة (${totalRows} سجل عبر ${entry.tablesCount}/${BACKUP_TABLES.length} جدول)${
      failedTables.length > 0 ? ` — تعذر: ${failedTables.join('، ')}` : ''
    }`,
  })

  return { entry, blob, fileName, excelBlob, excelFileName }
}

export async function parseBackupFile(file: File): Promise<ParsedBackupPreview> {
  const text = await file.text()
  const raw = JSON.parse(text) as Record<string, unknown>

  // Backward compatibility: older backups used `settings` instead of `site_settings`
  if (!Array.isArray(raw['site_settings']) && Array.isArray(raw['settings'])) {
    raw['site_settings'] = raw['settings']
  }

  const meta = Array.isArray(raw['_meta']) ? (raw['_meta'][0] as Record<string, unknown> | undefined) : undefined
  const exportedAt = typeof meta?.exportedAt === 'string' ? meta.exportedAt : null
  const version = typeof meta?.version === 'number' ? meta.version : null

  const tables = BACKUP_TABLES
    .filter(t => Array.isArray(raw[t.name]) && (raw[t.name] as unknown[]).length > 0)
    .map(t => ({
      table: t.name,
      label: t.label,
      rows: raw[t.name] as unknown[],
    }))

  return {
    fileName: file.name,
    fileSizeBytes: file.size,
    exportedAt,
    version,
    tables,
  }
}

export async function runFullRestore(
  preview: ParsedBackupPreview,
  performedBy: string,
  onProgress?: (items: BackupTableProgress[]) => void
): Promise<BackupHistoryEntry> {
  const progress: BackupTableProgress[] = preview.tables.map(t => ({
    table: t.table,
    label: t.label,
    status: 'pending',
    rows: t.rows.length,
  }))
  onProgress?.([...progress])

  const failedTables: string[] = []
  let restoredRows = 0

  for (let i = 0; i < preview.tables.length; i++) {
    const item = preview.tables[i]
    const target = progress[i]
    target.status = 'running'
    onProgress?.([...progress])

    try {
      for (let offset = 0; offset < item.rows.length; offset += 500) {
        const chunk = item.rows.slice(offset, offset + 500)
        await supabaseRequest(
          item.table,
          {
            method: 'POST',
            headers: { Prefer: 'resolution=merge-duplicates' },
            body: JSON.stringify(chunk),
          },
          ''
        )
      }
      target.status = 'done'
      restoredRows += item.rows.length
    } catch (err) {
      target.status = 'error'
      target.error = err instanceof Error ? err.message : 'تعذرت الاستعادة'
      failedTables.push(item.label)
    }
    onProgress?.([...progress])
  }

  const status: BackupHistoryEntry['status'] =
    failedTables.length === 0
      ? 'success'
      : failedTables.length < preview.tables.length
        ? 'partial'
        : 'failed'

  const entry: BackupHistoryEntry = {
    id: `rs_${Date.now()}`,
    type: 'restore',
    status,
    createdAt: new Date().toISOString(),
    performedBy,
    fileName: preview.fileName,
    fileSizeBytes: preview.fileSizeBytes,
    totalRows: restoredRows,
    tablesCount: preview.tables.length - failedTables.length,
    failedTables,
    tableStats: progress.map(p => ({
      table: p.table,
      label: p.label,
      rows: p.rows,
      status: p.status === 'error' ? 'error' : 'done',
    })),
  }

  appendBackupHistory(entry)

  await recordAuditLog({
    action: 'settings_update',
    actionLabel: 'استعادة نسخة احتياطية',
    entity: 'settings',
    entityName: preview.fileName,
    details: `استعادة نسخة احتياطية (${restoredRows} سجل عبر ${entry.tablesCount}/${preview.tables.length} جدول)${
      failedTables.length > 0 ? ` — تعذر: ${failedTables.join('، ')}` : ''
    }`,
  })

  return entry
}
