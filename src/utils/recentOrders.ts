export interface RecentOrderRef {
  id: string
  displayId: string
  phone?: string
  customer: string
  total: number
  itemsCount: number
  date: string
}

const STORAGE_KEY = 'viola_recent_orders'

export function getRecentOrders(): RecentOrderRef[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.slice(0, 3) : []
  } catch {
    return []
  }
}

export function saveRecentOrder(order: RecentOrderRef): void {
  try {
    const current = getRecentOrders()
    // Avoid duplicates and keep only the three most recent orders.
    const filtered = current.filter(o => o.id !== order.id && o.displayId !== order.displayId)
    const updated = [order, ...filtered].slice(0, 3)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
  } catch (e) {
    console.warn('Failed to save recent order to localStorage', e)
  }
}

export function removeRecentOrder(id: string): void {
  try {
    const current = getRecentOrders()
    const updated = current.filter(o => o.id !== id && o.displayId !== id)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
  } catch {
    // Ignore
  }
}
