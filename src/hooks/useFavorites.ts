import { useCallback, useMemo, useRef, useState } from 'react'
import type { Product } from '../types'
import {
  normalizeFavoriteIds,
  readPersistedFavorites,
  writePersistedFavorites,
} from '../utils/favoritesStorage'

export function useFavorites(products: Product[] = []) {
  const initializedRef = useRef(false)
  const initialIdsRef = useRef<string[]>([])

  if (!initializedRef.current) {
    initialIdsRef.current = readPersistedFavorites()
    initializedRef.current = true
  }

  const [favoriteIds, setFavoriteIds] = useState<string[]>(initialIdsRef.current)

  const commitIds = useCallback((nextIds: string[]) => {
    const clean = normalizeFavoriteIds(nextIds)
    setFavoriteIds(clean)
    writePersistedFavorites(clean)
  }, [])

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds])

  const isFavorite = useCallback(
    (productId: string) => favoriteSet.has(productId),
    [favoriteSet],
  )

  const addFavorite = useCallback(
    (productId: string) => {
      if (!productId || favoriteSet.has(productId)) return
      commitIds([productId, ...favoriteIds])
    },
    [commitIds, favoriteIds, favoriteSet],
  )

  const removeFavorite = useCallback(
    (productId: string) => {
      if (!favoriteSet.has(productId)) return
      commitIds(favoriteIds.filter(id => id !== productId))
    },
    [commitIds, favoriteIds, favoriteSet],
  )

  const toggleFavorite = useCallback(
    (productId: string): boolean => {
      if (!productId) return false
      if (favoriteSet.has(productId)) {
        commitIds(favoriteIds.filter(id => id !== productId))
        return false
      }
      commitIds([productId, ...favoriteIds])
      return true
    },
    [commitIds, favoriteIds, favoriteSet],
  )

  const clearFavorites = useCallback(() => {
    commitIds([])
  }, [commitIds])

  const syncWithProducts = useCallback(
    (catalogProducts: Product[], isCompleteCatalog = true) => {
      if (catalogProducts.length === 0) return
      const validIds = new Set(
        catalogProducts.filter(p => p.isPublished).map(p => p.id),
      )
      setFavoriteIds(prev => {
        const next = isCompleteCatalog ? prev.filter(id => validIds.has(id)) : prev.filter(id => validIds.has(id) || !catalogProducts.some(product => product.id === id))
        if (next.length === prev.length) return prev
        writePersistedFavorites(next)
        return next
      })
    },
    [],
  )

  const favoriteItems = useMemo(() => {
    if (products.length === 0 || favoriteIds.length === 0) return []
    const byId = new Map(products.filter(p => p.isPublished).map(p => [p.id, p]))
    return favoriteIds
      .map(id => byId.get(id))
      .filter((p): p is Product => Boolean(p))
  }, [products, favoriteIds])

  return {
    favoriteIds,
    favoriteItems,
    count: favoriteIds.length,
    isFavorite,
    addFavorite,
    removeFavorite,
    toggleFavorite,
    clearFavorites,
    syncWithProducts,
  }
}
