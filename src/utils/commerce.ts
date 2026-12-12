export const DEFAULT_FREE_SHIPPING_THRESHOLD = 350

/**
 * A sale counts as collected when the payment was confirmed, or when the order
 * was completed (older rows were marked completed before payment tracking).
 */
export function isOrderPaid(order: { status?: string; paymentStatus?: string }): boolean {
  return order.paymentStatus === 'paid' || order.status === 'مكتمل'
}

export function getFreeShippingThreshold(value: unknown): number {
  const threshold = Number(value)
  return Number.isFinite(threshold) && threshold >= 0
    ? threshold
    : DEFAULT_FREE_SHIPPING_THRESHOLD
}

export function getFreeShippingStatus(total: unknown, value: unknown, enabled = true) {
  const normalizedTotal = Number.isFinite(Number(total)) ? Math.max(0, Number(total)) : 0
  const threshold = getFreeShippingThreshold(value)
  const active = enabled !== false
  const isFreeShipping = active && (threshold === 0 || normalizedTotal >= threshold)
  const remaining = !active || threshold === 0 ? 0 : Math.max(0, threshold - normalizedTotal)
  const progress = !active ? 0 : threshold === 0 ? 100 : Math.min(100, Math.round((normalizedTotal / threshold) * 100))

  return { threshold, enabled: active, isFreeShipping, remaining, progress }
}

export function isProductOnSale(product: {
  salePrice?: number
  saleStartDate?: string
  saleEndDate?: string
}): boolean {
  if (!product.salePrice || product.salePrice <= 0) return false
  // A discount without dates is treated as inactive; the admin form enforces
  // the date pair so products cannot silently display different prices.
  if (!product.saleStartDate || !product.saleEndDate) return false
  const now = new Date()
  const start = new Date(product.saleStartDate)
  const end = new Date(product.saleEndDate)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return false
  // End of the day for saleEndDate
  end.setHours(23, 59, 59, 999)
  return now >= start && now <= end
}

export function getEffectiveProductPrice(product: {
  price: number
  salePrice?: number
  saleStartDate?: string
  saleEndDate?: string
}): number {
  return isProductOnSale(product) ? product.salePrice! : product.price
}

/**
 * Resolve the price of a cart line from its selected variant first.
 * A product's catalog price is only the starting price and must never replace
 * the price of a size, color, scent, or other selected variant.
 */
export function getEffectiveCartItemPrice(item: {
  price: number
  salePrice?: number
  saleStartDate?: string
  saleEndDate?: string
  selectedVariant?: { price: number; salePrice?: number }
}): number {
  const variant = item.selectedVariant
  if (variant) {
    const variantPrice = Number(variant.price) || 0
    const variantSalePrice = Number(variant.salePrice) || 0
    return variantSalePrice > 0 && variantSalePrice < variantPrice ? variantSalePrice : variantPrice
  }
  return getEffectiveProductPrice(item)
}

/** Check whether a promotion is currently active (inclusive of endDate until end of day). */
export function isPromotionActive(promo: {
  isActive: boolean
  startDate: string
  endDate: string
}): boolean {
  if (!promo.isActive) return false
  const now = new Date()
  const start = new Date(promo.startDate)
  const end = new Date(promo.endDate)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return false
  end.setHours(23, 59, 59, 999)
  return now >= start && now <= end
}

/** Format a date or ISO timestamp string as YYYY-MM-DD without time details. */
export function formatShortDate(dateStr?: string): string {
  if (!dateStr) return ''
  const match = dateStr.match(/^(\d{4}-\d{2}-\d{2})/)
  if (match) return match[1]
  const parsed = new Date(dateStr)
  return Number.isNaN(parsed.getTime()) ? dateStr : parsed.toISOString().slice(0, 10)
}

/** Return a concise Arabic label showing how much time remains until endDate (e.g. "متبقي 3 أيام"). */
export function getOfferRemainingLabel(endDateStr?: string): string | null {
  if (!endDateStr) return null
  const end = new Date(endDateStr)
  if (Number.isNaN(end.getTime())) return null
  end.setHours(23, 59, 59, 999)

  const diffMs = end.getTime() - Date.now()
  if (diffMs <= 0) return null

  const totalHours = Math.floor(diffMs / (1000 * 60 * 60))
  if (totalHours < 1) return 'ينتهي خلال أقل من ساعة'
  if (totalHours < 24) {
    if (totalHours === 1) return 'ينتهي خلال ساعة'
    if (totalHours === 2) return 'ينتهي خلال ساعتين'
    return totalHours <= 10 ? `ينتهي خلال ${totalHours} ساعات` : `ينتهي خلال ${totalHours} ساعة`
  }

  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24))
  if (days === 1) return 'ينتهي اليوم'
  if (days === 2) return 'متبقي يومان'
  return days <= 10 ? `متبقي ${days} أيام` : `متبقي ${days} يوماً`
}

export function getProductTotalStock(product: {
  hasVariants?: boolean
  variants?: Array<{ stockQuantity?: number }>
  stockQuantity?: number
  isAvailable?: boolean
}): number {
  if (product.hasVariants && product.variants && product.variants.length > 0) {
    return product.variants.reduce((sum, v) => sum + (typeof v.stockQuantity === 'number' ? Math.max(0, v.stockQuantity) : 0), 0)
  }
  return typeof product.stockQuantity === 'number' ? Math.max(0, product.stockQuantity) : (product.isAvailable ? 10 : 0)
}

export function isProductInStock(product: {
  hasVariants?: boolean
  variants?: Array<{ stockQuantity?: number }>
  stockQuantity?: number
  isAvailable?: boolean
}): boolean {
  if (product.isAvailable === false) return false
  return getProductTotalStock(product) > 0
}

