const FAVORITES_STORAGE_KEY = 'al_borno_favorites_v1'
const FAVORITES_STORAGE_VERSION = 1
const MAX_STORED_FAVORITES = 200

type StoredFavorites = {
  version: number
  productIds: string[]
}

function isValidProductId(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

export function normalizeFavoriteIds(ids: unknown[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const raw of ids) {
    if (!isValidProductId(raw)) continue
    const clean = raw.trim()
    if (seen.has(clean)) continue
    seen.add(clean)
    result.push(clean)
    if (result.length >= MAX_STORED_FAVORITES) break
  }
  return result
}

export function readPersistedFavorites(): string[] {
  if (typeof window === 'undefined') return []

  try {
    const rawValue = window.localStorage.getItem(FAVORITES_STORAGE_KEY)
    if (!rawValue) return []

    const stored = JSON.parse(rawValue) as Partial<StoredFavorites>
    if (stored.version !== FAVORITES_STORAGE_VERSION || !Array.isArray(stored.productIds)) {
      return []
    }

    return normalizeFavoriteIds(stored.productIds)
  } catch {
    return []
  }
}

export function writePersistedFavorites(productIds: string[]): void {
  if (typeof window === 'undefined') return

  const cleanIds = normalizeFavoriteIds(productIds)

  try {
    window.localStorage.setItem(
      FAVORITES_STORAGE_KEY,
      JSON.stringify({
        version: FAVORITES_STORAGE_VERSION,
        productIds: cleanIds,
      } satisfies StoredFavorites),
    )
  } catch {
    // Storage may be unavailable in private browsing or when its quota is full.
  }
}
