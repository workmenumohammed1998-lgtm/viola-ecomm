import { useCallback, useRef, useState } from 'react'
import type { Product, CartItem, Coupon, ProductVariant } from '../types'
import {
  normalizeCartQuantity,
  readPersistedCart,
  writePersistedCart,
  type CartQuantityMap,
} from '../utils/cartStorage'

export type CartSyncResult = {
  removed: Array<{ id: string; name: string }>
  priceChanges: Array<{ id: string; name: string; previousPrice: number; currentPrice: number }>
  quantityChanges: Array<{ id: string; name: string; previousQuantity: number; currentQuantity: number }>
}

function cartItemsToQuantities(items: CartItem[]): CartQuantityMap {
  const quantities: CartQuantityMap = Object.create(null)
  for (const item of items) {
    quantities[item.id] = normalizeCartQuantity(item.quantity)
  }
  return quantities
}

import { isProductOnSale, getEffectiveProductPrice } from '../utils/commerce'

export function useCart() {
  const initializedRef = useRef(false)
  const entriesRef = useRef<CartQuantityMap>(Object.create(null))
  const itemsRef = useRef<CartItem[]>([])

  if (!initializedRef.current) {
    entriesRef.current = readPersistedCart()
    initializedRef.current = true
  }

  const [items, setItems] = useState<CartItem[]>(itemsRef.current)
  const [coupon, setCoupon] = useState<Coupon | null>(null)

  const commitCart = useCallback((nextItems: CartItem[]) => {
    const nextEntries = cartItemsToQuantities(nextItems)
    itemsRef.current = nextItems
    entriesRef.current = nextEntries
    setItems(nextItems)
    writePersistedCart(nextEntries)
  }, [])

  const addItem = useCallback((product: Product, quantity = 1, selectedVariant?: ProductVariant) => {
    const safeQuantity = normalizeCartQuantity(quantity)
    const currentItems = itemsRef.current
    const itemKey = selectedVariant ? `${product.id}::${selectedVariant.id}` : product.id

    const existing = currentItems.find(item => item.id === itemKey)
    const itemToAdd: CartItem = {
      ...product,
      id: itemKey,
      name: selectedVariant ? `${product.name} (${selectedVariant.title})` : product.name,
      price: selectedVariant ? selectedVariant.price : product.price,
      salePrice: selectedVariant ? selectedVariant.salePrice : product.salePrice,
      images: selectedVariant?.imageUrl
        ? [{ url: selectedVariant.imageUrl, alt: selectedVariant.title, order: 0 }, ...product.images]
        : product.images,
      selectedVariant,
      cartKey: itemKey,
      quantity: existing ? existing.quantity + safeQuantity : safeQuantity,
    }

    const nextItems = existing
      ? currentItems.map(item => item.id === itemKey ? itemToAdd : item)
      : [...currentItems, itemToAdd]

    commitCart(nextItems)
  }, [commitCart])

  const removeItem = useCallback((productId: string) => {
    commitCart(itemsRef.current.filter(item => item.id !== productId))
  }, [commitCart])

  const updateQty = useCallback((productId: string, quantity: number) => {
    if (quantity < 1) return
    const safeQuantity = normalizeCartQuantity(quantity)
    commitCart(itemsRef.current.map(item => item.id === productId
      ? { ...item, quantity: safeQuantity }
      : item))
  }, [commitCart])

  const clear = useCallback(() => {
    commitCart([])
    setCoupon(null)
  }, [commitCart])

  const syncWithProducts = useCallback((products: Product[], isCompleteCatalog = true): CartSyncResult => {
    const catalog = new Map(products.map(product => [product.id, product]))
    const currentById = new Map(itemsRef.current.map(item => [item.id, item]))
    const removed: CartSyncResult['removed'] = []
    const priceChanges: CartSyncResult['priceChanges'] = []
    const quantityChanges: CartSyncResult['quantityChanges'] = []
    const nextItems: CartItem[] = []

    for (const [key, quantity] of Object.entries(entriesRef.current)) {
      const [productId, variantId] = key.split('::')
      const product = catalog.get(productId)
      const currentItem = currentById.get(key)
      if (!product || !product.isPublished || !product.isAvailable) {
        if (!isCompleteCatalog && !product) {
          if (currentItem) nextItems.push(currentItem)
          continue
        }
        removed.push({
          id: key,
          name: currentItem?.name || product?.name || 'صنف محذوف',
        })
        continue
      }

      const variant = variantId && product.variants ? product.variants.find(v => v.id === variantId) : undefined
      if (variantId && !variant) {
        removed.push({
          id: key,
          name: currentItem?.name || product.name,
        })
        continue
      }

      const available = variant
        ? Math.max(0, Number(variant.stockQuantity || 0))
        : Math.max(0, Number(product.stockQuantity || 0))
      if (available <= 0 || (variant && variant.isAvailable === false)) {
        removed.push({ id: key, name: currentItem?.name || product.name })
        continue
      }

      const requestedQuantity = normalizeCartQuantity(quantity)
      const safeQuantity = Math.min(requestedQuantity, available)
      if (safeQuantity !== requestedQuantity) {
        quantityChanges.push({
          id: key,
          name: currentItem?.name || product.name,
          previousQuantity: requestedQuantity,
          currentQuantity: safeQuantity,
        })
      }
      const itemPrice = variant ? variant.price : product.price
      const itemSalePrice = variant ? variant.salePrice : product.salePrice

      const syncedItem: CartItem = {
        ...product,
        id: key,
        name: variant ? `${product.name} (${variant.title})` : product.name,
        price: itemPrice,
        salePrice: itemSalePrice,
        images: variant?.imageUrl
          ? [{ url: variant.imageUrl, alt: variant.title, order: 0 }, ...product.images]
          : product.images,
        selectedVariant: variant,
        cartKey: key,
        quantity: safeQuantity,
      }
      nextItems.push(syncedItem)
    }

    commitCart(nextItems)
    return { removed, priceChanges, quantityChanges }
  }, [commitCart])

  const total = items.reduce((sum, item) => {
    const effectivePrice = getEffectiveProductPrice(item)
    return sum + effectivePrice * item.quantity
  }, 0)

  const discountAmount = coupon ? (coupon.type === 'percentage' ? (total * coupon.value) / 100 : coupon.value) : 0
  const finalTotal = Math.max(0, total - discountAmount)
  const count = items.reduce((sum, item) => sum + item.quantity, 0)

  return {
    items,
    addItem,
    removeItem,
    updateQty,
    clear,
    syncWithProducts,
    total,
    discountAmount,
    finalTotal,
    coupon,
    setCoupon,
    count,
  }
}
