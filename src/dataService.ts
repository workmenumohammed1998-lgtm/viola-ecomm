import { MOCK_CATEGORIES, MOCK_PRODUCTS } from './data'
import { DEFAULT_SITE_SETTINGS, type SiteSettings } from './types'
import { resolveStoreName } from './utils/brand'
import { sanitizePaymentMethods, sanitizeDeliveryCities, isCorruptedEncoding } from './utils/paymentUtils'
import { isNetworkError } from './utils/offlineSync'
import { clearSupabaseSession, deleteStorageUrls, supabaseFetch, supabaseGetCurrentUser, supabaseRequest, supabaseRpc, supabaseSignIn, supabaseSignOut, uploadToSupabaseStorage } from './supabase'

export { deleteStorageUrls }

// Data service backed by Supabase REST endpoints with local fallbacks for offline use.
export type AdminUser = { email: string; idToken: string }
export const ADMIN_EMAIL = 'admin@gmail.com'
export const MOCK_ADMIN_PASSWORD = 'admin123'
const products: any[] = []
const categories: any[] = []
const settings: SiteSettings = { ...DEFAULT_SITE_SETTINGS }
const normalizeProductVariant = (variant: any, productId?: string) => ({
  ...variant,
  id: String(variant?.id ?? id()),
  productId: String(variant?.productId ?? variant?.product_id ?? productId ?? ''),
  title: String(variant?.title ?? variant?.name ?? ''),
  price: Number(variant?.price ?? 0),
  salePrice: variant?.salePrice ?? variant?.sale_price ?? variant?.discountPrice ?? variant?.discount_price,
  costPrice: Number(variant?.costPrice ?? variant?.cost_price ?? 0),
  stockQuantity: Number(variant?.stockQuantity ?? variant?.stock_quantity ?? 0),
  lowStockThreshold: Number(variant?.lowStockThreshold ?? variant?.low_stock_threshold ?? 3),
  optionsValues: variant?.optionsValues ?? variant?.options_values ?? {},
  imageUrl: variant?.imageUrl ?? variant?.image_url,
  colorHex: variant?.colorHex ?? variant?.color_hex,
  isAvailable: variant?.isAvailable ?? variant?.is_available ?? true,
})

const normalizeProduct = (row: any) => ({
  ...row,
  id: String(row?.id ?? id()),
  name: String(row?.name ?? ''),
  slug: String(row?.slug ?? ''),
  description: String(row?.description ?? ''),
  price: Number(row?.price ?? 0),
  categoryId: row?.categoryId ?? row?.category_id ?? '',
  categoryName: String(row?.categoryName ?? row?.category_name ?? ''),
  isAvailable: row?.isAvailable ?? row?.is_available ?? true,
  isPublished: row?.isPublished ?? row?.is_published ?? true,
  isFeatured: Boolean(row?.isFeatured ?? row?.is_featured ?? false),
  images: Array.isArray(row?.images) ? row.images : [],
  order: typeof row?.order === 'number' ? row.order : (typeof row?.sort_order === 'number' ? row.sort_order : undefined),
  hasVariants: Boolean(row?.hasVariants ?? row?.has_variants ?? false),
  options: Array.isArray(row?.options) ? row.options : [],
  variants: Array.isArray(row?.variants) ? row.variants.map((variant: any) => normalizeProductVariant(variant, String(row?.id ?? ''))) : [],
  salePrice: row?.salePrice ?? row?.sale_price ?? row?.discountPrice ?? row?.discount_price ?? undefined,
  saleStartDate: row?.saleStartDate ?? row?.sale_start_date ?? row?.discountStartDate ?? row?.discount_start_date ?? undefined,
  saleEndDate: row?.saleEndDate ?? row?.sale_end_date ?? row?.discountEndDate ?? row?.discount_end_date ?? undefined,
  stockQuantity: typeof row?.stockQuantity === 'number' ? row.stockQuantity : (typeof row?.stock_quantity === 'number' ? row.stock_quantity : 0),
  lowStockThreshold: typeof row?.lowStockThreshold === 'number' ? row.lowStockThreshold : (typeof row?.low_stock_threshold === 'number' ? row.low_stock_threshold : 3),
  costPrice: typeof row?.costPrice === 'number' ? row.costPrice : (typeof row?.cost_price === 'number' ? row.cost_price : 0),
})
const normalizeCategory = (row: any) => ({ ...row, id: String(row?.id ?? id()), name: String(row?.name ?? row?.name_ar ?? ''), slug: String(row?.slug ?? ''), description: row?.description ?? '', imageUrl: row?.imageUrl ?? row?.image_url ?? '', isVisible: row?.isVisible ?? row?.is_visible ?? true, order: Number(row?.order ?? row?.sort_order ?? 0) })
export const PRODUCT_PAGE_SIZE = 48
const PRODUCT_SELECT = 'id,category_id,name,description,price,discount_price,discount_start_date,discount_end_date,stock_quantity,low_stock_threshold,is_available,is_published,is_featured,badge,images,variants,options,has_variants,sort_order,created_at,updated_at'
export async function fetchProductsPage(offset = 0, limit = PRODUCT_PAGE_SIZE): Promise<any[]> {
  const rows = await supabaseFetch<any>('products', `?select=${PRODUCT_SELECT}&is_published=eq.true&order=created_at.desc&limit=${limit}&offset=${Math.max(0, offset)}`)
  return rows.map(normalizeProduct)
}
const empty = (value: any[] = []) => (onSuccess: (items: any[]) => void) => { onSuccess([...value]); return () => {} }
const id = () => `mock-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
const unsupported = async () => { throw new Error('وضع البيانات المؤقت مفعل. لم يتم تنفيذ أي اتصال خارجي.') }

export async function signInAdmin(email: string, password: string): Promise<AdminUser> {
  const { authenticateStaffOrAdmin } = await import('./utils/staffService')
  return authenticateStaffOrAdmin(email, password)
}

// Remove admin session on sign‑out
export async function signOutAdmin() {
  if (import.meta.env.VITE_DATA_MODE === 'supabase') {
    await supabaseSignOut().catch(() => clearSupabaseSession())
  } else {
    clearSupabaseSession()
  }
  sessionStorage.removeItem('mock-admin-session')
  localStorage.removeItem('mock-admin-session')
}

// Observe auth changes; sessionStorage survives reloads, localStorage persists up to 7 days when "Remember me" is checked
export function observeAdminAuth(onChange: (user: AdminUser | null) => void) {
  const get = (): AdminUser | null => {
    try {
      const sess = sessionStorage.getItem('mock-admin-session')
      if (sess) return JSON.parse(sess)
      const persistent = localStorage.getItem('mock-admin-session')
      if (persistent) {
        const parsed = JSON.parse(persistent) as AdminUser & { expiresAt?: number }
        if (parsed.expiresAt && Date.now() > parsed.expiresAt) {
          localStorage.removeItem('mock-admin-session')
          return null
        }
        sessionStorage.setItem('mock-admin-session', JSON.stringify(parsed))
        return parsed
      }
      return null
    } catch {
      return null
    }
  }
  const current = get()
  if (import.meta.env.VITE_DATA_MODE !== 'supabase') {
    onChange(current)
  } else {
    // The cached profile is only a rendering hint. The Supabase Auth JWT is authoritative.
    void (async () => {
      try {
        const authUser = await supabaseGetCurrentUser()
        if (!authUser) {
          clearSupabaseSession()
          sessionStorage.removeItem('mock-admin-session')
          localStorage.removeItem('mock-admin-session')
          onChange(null)
          return
        }

        const rows = await supabaseFetch<any>('staff', `?auth_user_id=eq.${encodeURIComponent(authUser.id)}&limit=1`)
        const s = rows[0]
        if (!s || s.status === 'inactive') {
          await supabaseSignOut().catch(() => clearSupabaseSession())
          sessionStorage.removeItem('mock-admin-session')
          localStorage.removeItem('mock-admin-session')
          onChange(null)
          return
        }

        const isMaster =
          String(s.role || '').toLowerCase() === 'super_admin' ||
          String(s.username || '').toLowerCase() === 'admin' ||
          String(s.email || '').toLowerCase() === ADMIN_EMAIL.toLowerCase()
        const updated: any = {
          ...(current || {}),
          id: authUser.id,
          email: authUser.email || s.email,
          role: s.role,
          roleTitle: s.role_title,
          isSuperAdmin: isMaster,
          permissions: isMaster ? undefined : (Array.isArray(s.permissions) ? s.permissions : []),
        }
        sessionStorage.setItem('mock-admin-session', JSON.stringify(updated))
        if (localStorage.getItem('mock-admin-session')) localStorage.setItem('mock-admin-session', JSON.stringify(updated))
        onChange(updated)
      } catch {
        onChange(null)
      }
    })()
  }

  const storageHandler = (e: StorageEvent) => {
    if (e.key === 'mock-admin-session' && !e.newValue) {
      sessionStorage.removeItem('mock-admin-session')
      onChange(null)
    }
  }
  window.addEventListener('storage', storageHandler)
  return () => {
    window.removeEventListener('storage', storageHandler)
  }
}
export async function uploadProductImage(file: File, _session?: string) { return uploadToSupabaseStorage(file, 'product-images', 'products') }
// Promotion uploads use their own prefix so removing a promotion can never
// remove a product image that was merely selected for that promotion.
export async function uploadPromotionImage(file: File, _session?: string) { return uploadToSupabaseStorage(file, 'product-images', 'promotions') }
export async function uploadCategoryImage(file: File, _session?: string) {
  try {
    return await uploadToSupabaseStorage(file, 'category-images', 'categories')
  } catch {
    return await uploadToSupabaseStorage(file, 'product-images', 'categories')
  }
}
export async function uploadPaymentReceipt(file: File) {
  // Payment receipts belong only in the dedicated bucket. Falling back to
  // product-images causes a second request and is rejected by its RLS policy.
  return uploadToSupabaseStorage(file, 'payment-receipts', 'receipts')
}
function normalizeSiteSettings(rawData: any, fallback: SiteSettings = settings): SiteSettings {
  const merged = rawData ? { ...fallback, ...rawData } : { ...fallback }
  merged.storeName = resolveStoreName(merged.storeName)
  if (isCorruptedEncoding(merged.address)) merged.address = DEFAULT_SITE_SETTINGS.address
  merged.paymentMethods = sanitizePaymentMethods(merged.paymentMethods)
  merged.deliveryCities = sanitizeDeliveryCities(merged.deliveryCities)
  return merged
}

export function subscribeToSiteSettings(onSuccess: (s: SiteSettings, fromServer?: boolean) => void) {
  let stopped = false
  let loadedFromServer = false
  let onlineTimer: number | null = null

  const load = () => {
    if (stopped) return
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return
    void supabaseFetch<any>('site_settings', '?id=eq.current&limit=1')
      .then(data => {
        if (stopped) return
        const rowData = data[0]?.data
        if (rowData) {
          loadedFromServer = true
          const normalized = normalizeSiteSettings(rowData)
          Object.assign(settings, normalized)
          onSuccess(normalized, true)
        }
      })
      .catch(() => {
        // Keep existing cached settings untouched on network/fetch failure so
        // default settings can never overwrite real saved payment methods.
      })
  }

  load()
  const onOnline = () => {
    if (loadedFromServer) return
    if (onlineTimer !== null) window.clearTimeout(onlineTimer)
    onlineTimer = window.setTimeout(load, 600)
  }
  const onFocus = () => {
    if (!loadedFromServer) load()
  }
  window.addEventListener('online', onOnline)
  window.addEventListener('focus', onFocus)

  return () => {
    stopped = true
    if (onlineTimer !== null) window.clearTimeout(onlineTimer)
    window.removeEventListener('online', onOnline)
    window.removeEventListener('focus', onFocus)
  }
}

export async function updateSiteSettings(next: SiteSettings) {
  const sanitized = { ...next, paymentMethods: sanitizePaymentMethods(next.paymentMethods), deliveryCities: sanitizeDeliveryCities(next.deliveryCities) }
  await supabaseRequest('site_settings', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ id: 'current', data: sanitized, updated_at: new Date().toISOString() }),
  })
  Object.assign(settings, sanitized)
}

/**
 * Safely applies a partial settings update (e.g. productOrder or invoiceSignature)
 * by fetching the latest server row first so unrelated settings like paymentMethods
 * can never be overwritten by stale or default client state.
 */
export async function patchSiteSettings(patch: Partial<SiteSettings>, fallback: SiteSettings = settings): Promise<SiteSettings> {
  const rows = await supabaseFetch<any>('site_settings', '?id=eq.current&limit=1')
  const latest = rows[0]?.data ? normalizeSiteSettings(rows[0].data, fallback) : normalizeSiteSettings(null, fallback)
  const merged = normalizeSiteSettings({ ...latest, ...patch }, latest)
  await updateSiteSettings(merged)
  return merged
}
export const subscribeToProducts = (onSuccess: (x: any[]) => void, onError?: (e: Error) => void) => {
  let stopped = false
  let onlineTimer: number | null = null
  let lastSnapshot: string | null = null
  let lastLoadedAt = 0
  const refreshWindowMs = 2 * 60 * 1000
  const load = () => {
    if (stopped) return
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return
    const now = Date.now()
    if (lastLoadedAt > 0 && now - lastLoadedAt < refreshWindowMs) return
    void fetchProductsPage(0)
      .then(data => {
        if (stopped) return
        lastLoadedAt = Date.now()
        const snapshot = JSON.stringify(data)
        if (snapshot === lastSnapshot) return
        lastSnapshot = snapshot
        onSuccess(data)
      })
      .catch(e => {
        lastSnapshot = null
        if (!stopped) onError?.(e)
      })
  }
  load()
  const onFocus = () => {
    if (document.visibilityState === 'visible') load()
  }
  const onOnline = () => {
    if (onlineTimer !== null) window.clearTimeout(onlineTimer)
    onlineTimer = window.setTimeout(load, 600)
  }
  window.addEventListener('focus', onFocus)
  document.addEventListener('visibilitychange', onFocus)
  window.addEventListener('online', onOnline)
  return () => {
    stopped = true
    if (onlineTimer !== null) window.clearTimeout(onlineTimer)
    window.removeEventListener('focus', onFocus)
    document.removeEventListener('visibilitychange', onFocus)
    window.removeEventListener('online', onOnline)
  }
}
export const subscribeToCategories = (onSuccess: (x: any[]) => void) => { void fetchAllRows<any>('categories', '?select=id,name,slug,description,image_url,is_visible,order,created_at,updated_at&is_visible=eq.true&order=order.asc').then(data => onSuccess(data.map(normalizeCategory))).catch(() => onSuccess([])); return () => {} }
const toCamelKey = (key: string) => key.replace(/_([a-z0-9])/g, (_match, char: string) => char.toUpperCase())
/** Map snake_case columns to the camelCase names the UI types expect. */
const camelize = (value: any): any => {
  if (Array.isArray(value)) return value.map(camelize)
  if (!value || typeof value !== 'object') return value
  const result: Record<string, any> = {}
  Object.entries(value).forEach(([key, entry]) => {
    const camelKey = toCamelKey(key)
    // Prefer an explicit camelCase key over its snake_case twin.
    if (camelKey !== key && camelKey in value) return
    result[camelKey] = camelize(entry)
  })
  return result
}
const fromRow = (row: any) => {
  const normalized = camelize(row ?? {})
  if (!normalized.createdAt) normalized.createdAt = row?.created_at
  if (!normalized.updatedAt) normalized.updatedAt = row?.updated_at
  return normalized
}

// Supabase/PostgREST commonly caps a single response at 1000 rows. Always
// page through large operational tables so admin reports never silently omit
// older records.
const DATA_PAGE_SIZE = 1000
async function fetchAllRows<T>(table: string, query = ''): Promise<T[]> {
  const baseQuery = query
    .replace(/([?&])limit=[^&]*/i, '$1')
    .replace(/([?&])offset=[^&]*/i, '$1')
    .replace(/\?&/, '?')
    .replace(/&&+/g, '&')
    .replace(/[?&]$/, '')
  const rows: T[] = []
  let offset = 0
  while (true) {
    const separator = baseQuery.includes('?') ? '&' : '?'
    const page = await supabaseFetch<T>(table, `${baseQuery}${separator}limit=${DATA_PAGE_SIZE}&offset=${offset}`)
    rows.push(...page)
    if (page.length < DATA_PAGE_SIZE) return rows
    offset += DATA_PAGE_SIZE
  }
}

export const subscribeToOrders = (onSuccess: (x: any[]) => void, onError?: (e: Error) => void) => {
  let stopped = false
  let onlineTimer: number | null = null
  let lastLoadedAt = 0
  let latestOrderId: string | null = null
  const refreshWindowMs = 60 * 1000
  const pollTimerMs = 60 * 1000
  const load = () => {
    if (stopped) return
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return
    if (lastLoadedAt > 0 && Date.now() - lastLoadedAt < refreshWindowMs) return
    void fetchAllRows<any>('orders', '?select=id,customer,phone,email,governorate,city,address,fulfillment_method,pickup_at,items,total,items_count,display_currency,display_rate,display_total,shipping_status,shipping_fee,payment_status,payment_method,payment_method_label,payment_reference,payment_receipt_url,payment_confirmed_at,coupon_code,discount_amount,status,is_archived,created_at,updated_at&is_archived=eq.false&order=created_at.desc')
      .then(data => {
        lastLoadedAt = Date.now()
        latestOrderId = data[0]?.id ? String(data[0].id) : latestOrderId
        if (!stopped) onSuccess(data.map(fromRow))
      })
      .catch(async (firstError) => {
        if (isNetworkError(firstError)) {
          if (!stopped) onError?.(firstError)
          return
        }
        // Backward compatibility for databases where the archive migration
        // has not been applied yet.
        try {
          const legacyRows = await fetchAllRows<any>('orders', '?select=id,customer,phone,email,governorate,city,address,fulfillment_method,pickup_at,items,total,items_count,display_currency,display_rate,display_total,shipping_status,shipping_fee,payment_status,payment_method,payment_method_label,payment_reference,payment_receipt_url,payment_confirmed_at,coupon_code,discount_amount,status,is_archived,created_at,updated_at&order=created_at.desc')
          const visibleRows = legacyRows.filter(row => row?.is_archived !== true)
          latestOrderId = visibleRows[0]?.id ? String(visibleRows[0].id) : latestOrderId
          if (!stopped) onSuccess(visibleRows.map(fromRow))
        } catch {
          if (!stopped) onError?.(firstError)
        }
      })
  }
  load()
  // Keep the admin badge/notification live while the dashboard stays open.
  // Poll only the newest id every minute; the full paginated list is fetched
  // only when a genuinely new order appears.
  const pollForNewOrders = () => {
    if (stopped || typeof navigator !== 'undefined' && navigator.onLine === false) return
    void supabaseFetch<any>('orders', '?select=id&is_archived=eq.false&order=created_at.desc&limit=1')
      .then(rows => {
        const newestId = rows[0]?.id ? String(rows[0].id) : null
        if (newestId && latestOrderId && newestId !== latestOrderId) {
          lastLoadedAt = 0
          load()
        } else if (!latestOrderId && newestId) {
          latestOrderId = newestId
        }
      })
      .catch(() => {
        // The regular loader reports actionable auth/network errors.
      })
  }
  const pollTimer = window.setInterval(pollForNewOrders, pollTimerMs)
  const onFocus = () => {
    if (document.visibilityState === 'visible') load()
  }
  const onOnline = () => {
    if (onlineTimer !== null) window.clearTimeout(onlineTimer)
    onlineTimer = window.setTimeout(load, 600)
  }
  window.addEventListener('focus', onFocus)
  document.addEventListener('visibilitychange', onFocus)
  window.addEventListener('online', onOnline)
  return () => {
    stopped = true
    if (onlineTimer !== null) window.clearTimeout(onlineTimer)
    window.clearInterval(pollTimer)
    window.removeEventListener('focus', onFocus)
    document.removeEventListener('visibilitychange', onFocus)
    window.removeEventListener('online', onOnline)
  }
}
export const normalizeInvoice = (row: any) => {
  const normalized = fromRow(row)
  if (row?.payment_method) normalized.paymentMethod = row.payment_method
  if (row?.payment_method_label) normalized.paymentMethodLabel = row.payment_method_label
  if (normalized.notes && typeof normalized.notes === 'string') {
    const match = normalized.notes.match(/\[محفظة:\s*([^\]|]+)(?:\|([^\]]+))?\]/)
    if (match) {
      if (!normalized.paymentMethod) normalized.paymentMethod = match[1].trim()
      if (!normalized.paymentMethodLabel && match[2]) normalized.paymentMethodLabel = match[2].trim()
      normalized.notes = normalized.notes.replace(/\[محفظة:\s*[^\]]+\]\s*/g, '').trim()
    }
  }
  return normalized
}

// Invoices are generated only from store orders. Legacy standalone invoices are
// intentionally excluded from the admin/application flow.
export const subscribeToInvoices = (onSuccess: (x: any[]) => void, onError?: (e: Error) => void) => { if (typeof navigator !== 'undefined' && navigator.onLine === false) return () => {}; void fetchAllRows<any>('invoices', '?select=id,invoice_number,order_id,customer_name,customer_phone,customer_email,customer_address,items,subtotal,discount,total,status,payment_method,notes,issued_at,created_at,updated_at,type,delivery_address,extra_discount,signature&order_id=not.is.null&order=created_at.desc').then(data => onSuccess(data.map(normalizeInvoice))).catch(e => { onError?.(e) }); return () => {} }
export const subscribeToSubscribers = (onSuccess: (x: any[]) => void, onError?: (e: Error) => void) => { if (typeof navigator !== 'undefined' && navigator.onLine === false) return () => {}; void fetchAllRows<any>('subscribers', '?select=id,email,phone,is_active,created_at&order=created_at.desc').then(data => onSuccess(data.map(fromRow))).catch(e => { onError?.(e) }); return () => {} }
const couponFromRow = (row: any) => {
  const normalized = fromRow(row)
  return {
    ...normalized,
    // Keep the application model stable while reading the current DB schema.
    type: row?.discount_type ?? normalized.type ?? 'percentage',
    value: Number(row?.discount_value ?? normalized.value ?? 0),
    startDate: row?.start_date ?? normalized.startDate ?? row?.created_at ?? '',
    endDate: row?.end_date ?? normalized.endDate ?? row?.expires_at ?? '',
    usageLimit: row?.usage_limit ?? normalized.usageLimit ?? undefined,
    usedCount: Number(row?.times_used ?? normalized.usedCount ?? 0),
    isActive: row?.is_active ?? normalized.isActive ?? true,
  }
}
export const subscribeToCoupons = (onSuccess: (x: any[]) => void, onError?: (e: Error) => void) => { void fetchAllRows<any>('coupons', '?select=id,code,description,discount_type,discount_value,min_order_value,max_discount,usage_limit,times_used,is_active,expires_at,created_at,updated_at&is_active=eq.true&order=created_at.desc').then(data => onSuccess(data.map(couponFromRow))).catch(e => { onError?.(e); onSuccess([]) }); return () => {} }
const promotionFromRow = (row: any) => {
  const normalized = fromRow(row)
  // The database column is button_url; the storefront uses the clearer targetLink name.
  if (!normalized.targetLink && normalized.buttonUrl) normalized.targetLink = normalized.buttonUrl
  return normalized
}
// Do not filter inactive promotions here. RLS still hides inactive rows from
// public visitors, while authenticated admins need to be able to edit and
// re-enable them from the dashboard.
export const subscribeToPromotions = (onSuccess: (x: any[]) => void, onError?: (e: Error) => void) => { void fetchAllRows<any>('promotions', '?select=id,title,description,image_url,button_text,button_url,is_active,display_order,type,start_date,end_date&order=display_order.asc').then(data => onSuccess(data.map(promotionFromRow))).catch(e => { onError?.(e); onSuccess([]) }); return () => {} }
const productPayload = (p: any) => ({
  name: p.name ?? '',
  slug: p.slug ?? '',
  description: p.description ?? '',
  price: p.price ?? 0,
  category_id: p.categoryId ?? p.category_id ?? null,
  category_name: p.categoryName ?? p.category_name ?? '',
  is_available: p.isAvailable ?? p.is_available ?? true,
  is_published: p.isPublished ?? p.is_published ?? true,
  is_featured: p.isFeatured ?? p.is_featured ?? false,
  images: p.images ?? [],
  badge: p.badge ?? null,
  discount_price: p.salePrice ?? p.sale_price ?? p.discountPrice ?? p.discount_price ?? null,
  discount_start_date: p.saleStartDate ?? p.sale_start_date ?? p.discountStartDate ?? p.discount_start_date ?? null,
  discount_end_date: p.saleEndDate ?? p.sale_end_date ?? p.discountEndDate ?? p.discount_end_date ?? null,
  sort_order: p.order ?? p.sort_order ?? 0,
  has_variants: p.hasVariants ?? p.has_variants ?? false,
  options: p.options ?? [],
  variants: p.variants ?? [],
  stock_quantity: typeof p.stockQuantity === 'number' ? p.stockQuantity : (typeof p.stock_quantity === 'number' ? p.stock_quantity : 0),
  low_stock_threshold: typeof p.lowStockThreshold === 'number' ? p.lowStockThreshold : (typeof p.low_stock_threshold === 'number' ? p.low_stock_threshold : 3),
  cost_price: typeof p.costPrice === 'number' ? p.costPrice : (typeof p.cost_price === 'number' ? p.cost_price : 0),
  updated_at: new Date().toISOString()
})

const BATCHES_KEY = 'viola_inventory_batches'
const TRANSACTIONS_KEY = 'viola_inventory_transactions'

export const subscribeToInventoryBatches = (onSuccess: (x: any[]) => void) => {
  void fetchAllRows<any>('inventory_batches', '?select=id,product_id,product_name,variant_id,variant_title,batch_number,quantity_received,quantity_remaining,unit_cost,supplier_name,notes,received_at,created_at&order=received_at.desc')
    .then(data => onSuccess(data.map(fromRow)))
    .catch(() => {
      try {
        const raw = localStorage.getItem(BATCHES_KEY)
        onSuccess(raw ? JSON.parse(raw) : [])
      } catch {
        onSuccess([])
      }
    })
  return () => {}
}

export async function addInventoryBatch(batch: any) {
  const payload = {
    product_id: batch.productId ?? batch.product_id,
    product_name: batch.productName ?? batch.product_name ?? '',
    variant_id: batch.variantId ?? batch.variant_id ?? null,
    variant_title: batch.variantTitle ?? batch.variant_title ?? null,
    batch_number: batch.batchNumber ?? batch.batch_number ?? `B-${Date.now().toString(36).toUpperCase()}`,
    quantity_received: Number(batch.quantityReceived ?? batch.quantity_received ?? 0),
    quantity_remaining: Number(batch.quantityRemaining ?? batch.quantity_remaining ?? batch.quantityReceived ?? 0),
    unit_cost: Number(batch.unitCost ?? batch.unit_cost ?? 0),
    supplier_name: batch.supplierName ?? batch.supplier_name ?? null,
    notes: batch.notes ?? null,
    received_at: batch.receivedAt ?? batch.received_at ?? new Date().toISOString(),
    expiry_date: batch.expiryDate ?? batch.expiry_date ?? null,
  }

  try {
    const rows = await supabaseRequest<any[]>('inventory_batches', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify(payload)
    })
    return String(rows[0]?.id ?? id())
  } catch {
    const localId = id()
    const newRecord = { ...batch, id: localId, ...payload, createdAt: new Date().toISOString() }
    try {
      const existing = JSON.parse(localStorage.getItem(BATCHES_KEY) || '[]')
      localStorage.setItem(BATCHES_KEY, JSON.stringify([newRecord, ...existing]))
    } catch {}
    return localId
  }
}

export async function receiveInventoryStock(input: {
  productId: string
  variantId?: string
  quantity: number
  batch: Record<string, unknown>
  createdBy?: string
}) {
  const quantity = Number(input.quantity)
  if (!Number.isInteger(quantity) || quantity <= 0) throw new Error('INVALID_RECEIVING_QUANTITY')

  const rawBatch = input.batch || {}
  const batchNumber = String(rawBatch.batchNumber ?? rawBatch.batch_number ?? '').trim()
  const rawReceivedAt = rawBatch.receivedAt ?? rawBatch.received_at
  const receivedAt = rawReceivedAt ? new Date(String(rawReceivedAt)) : null
  if (!batchNumber || !receivedAt || Number.isNaN(receivedAt.getTime())) {
    throw new Error('INCOMPLETE_RECEIVING_DATA')
  }

  const batch = {
    ...rawBatch,
    batchNumber,
    receivedAt: receivedAt.toISOString(),
  }
  const productRows = await supabaseFetch<any>(
    'products',
    `?id=eq.${encodeURIComponent(input.productId)}&select=id,has_variants,variants&limit=1`,
  )
  if (!productRows[0]) throw new Error('PRODUCT_NOT_FOUND')
  const productHasVariants = Boolean(productRows[0].has_variants)
  if (productHasVariants && !input.variantId) throw new Error('VARIANT_REQUIRED')
  if (!productHasVariants && input.variantId) throw new Error('PRODUCT_HAS_NO_VARIANTS')
  if (productHasVariants) {
    const variants = Array.isArray(productRows[0].variants) ? productRows[0].variants : []
    if (!variants.some((variant: any) => String(variant?.id) === String(input.variantId))) {
      throw new Error('VARIANT_NOT_FOUND')
    }
  }
  return supabaseRpc('receive_inventory_stock', {
    p_product_id: input.productId,
    p_variant_id: input.variantId || null,
    p_quantity: quantity,
    p_batch: batch,
    p_created_by: input.createdBy || 'المسؤول',
  })
}

export async function adjustInventoryStock(input: {
  productId: string
  variantId?: string
  targetQuantity: number
  reason: string
  createdBy?: string
}) {
  return supabaseRpc('adjust_inventory_stock', {
    p_product_id: input.productId,
    p_variant_id: input.variantId || null,
    p_target_quantity: input.targetQuantity,
    p_reason: input.reason,
    p_created_by: input.createdBy || 'المسؤول',
  })
}

export async function deleteInventoryBatch(batchId: string) {
  return supabaseRpc('delete_inventory_batch', { p_batch_id: batchId })
}

export async function deleteInventoryTransaction(transactionId: string) {
  return supabaseRpc('delete_inventory_transaction', { p_transaction_id: transactionId })
}

export const subscribeToInventoryTransactions = (onSuccess: (x: any[]) => void) => {
  void fetchAllRows<any>('inventory_transactions', '?select=id,product_id,product_name,variant_id,variant_title,order_id,batch_id,transaction_type,quantity_change,balance_after,reason,created_by,created_at&order=created_at.desc')
    .then(data => onSuccess(data.map(row => ({ ...fromRow(row), type: row?.type ?? row?.transaction_type ?? 'manual_adjustment' }))))
    .catch(() => {
      try {
        const raw = localStorage.getItem(TRANSACTIONS_KEY)
        onSuccess(raw ? JSON.parse(raw) : [])
      } catch {
        onSuccess([])
      }
    })
  return () => {}
}

export async function addInventoryTransaction(trx: any) {
  const payload = {
    product_id: trx.productId ?? trx.product_id,
    product_name: trx.productName ?? trx.product_name ?? '',
    variant_id: trx.variantId ?? trx.variant_id ?? null,
    variant_title: trx.variantTitle ?? trx.variant_title ?? null,
    order_id: trx.orderId ?? trx.order_id ?? null,
    batch_id: trx.batchId ?? trx.batch_id ?? null,
    transaction_type: trx.type ?? trx.transactionType ?? trx.transaction_type ?? 'manual_adjustment',
    quantity_change: Number(trx.quantityChange ?? trx.quantity_change ?? 0),
    balance_after: Number(trx.balanceAfter ?? trx.balance_after ?? 0),
    reason: trx.reason ?? '',
    created_by: trx.createdBy ?? trx.created_by ?? null,
  }

  try {
    const rows = await supabaseRequest<any[]>('inventory_transactions', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify(payload)
    })
    return String(rows[0]?.id ?? id())
  } catch {
    const localId = id()
    const record = { ...trx, id: localId, ...payload, createdAt: new Date().toISOString() }
    try {
      const existing = JSON.parse(localStorage.getItem(TRANSACTIONS_KEY) || '[]')
      localStorage.setItem(TRANSACTIONS_KEY, JSON.stringify([record, ...existing]))
    } catch {}
    return localId
  }
}
const categoryPayload = (c: any) => ({
  name: c.name ?? '',
  name_ar: c.name ?? c.name_ar ?? '',
  slug: c.slug ?? '',
  description: c.description ?? null,
  image_url: c.imageUrl ?? c.image_url ?? null,
  is_visible: c.isVisible ?? c.is_visible ?? true,
  sort_order: c.order ?? c.sort_order ?? 0,
})
export async function addProduct(p: any) {
  const payload = productPayload({
    ...p,
    stockQuantity: 0,
    variants: Array.isArray(p?.variants)
      ? p.variants.map((variant: any) => ({ ...variant, stockQuantity: 0, isAvailable: false }))
      : [],
  })
  const rows = await supabaseRequest<any[]>('products', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(payload) })
  return String(rows[0].id)
}
const productStorageUrls = (p: any) => [
  ...(Array.isArray(p?.images) ? p.images.map((image: any) => typeof image === 'string' ? image : image?.url || '') : []),
  ...(Array.isArray(p?.variants) ? p.variants.map((variant: any) => variant?.imageUrl || variant?.image_url || '') : []),
].filter(Boolean)
const promotionStorageUrls = (p: any) => [p?.imageUrl || p?.image_url || ''].filter(Boolean)
const isPromotionOwnedImage = (value: string) => /\/product-images\/promotions\//.test(value)

// A product image can also be selected as the image of a promotion. Never
// remove such a shared object while deleting/updating the product.
async function deleteUnreferencedProductImages(urls: string[]) {
  if (!urls.length) return
  let referenced = new Set<string>()
  try {
    const promotions = await supabaseFetch<any>('promotions', '?select=image_url')
    referenced = new Set(promotions.map(item => item?.image_url).filter(Boolean))
  } catch {
    // If the reference check is unavailable, keep the files rather than risk
    // deleting an image still used by a promotion.
    return
  }
  await deleteStorageUrls(urls.filter(url => !referenced.has(url)))
}
export async function updateProduct(id: string, p: any) {
  const previousRows = await supabaseFetch<any>('products', `?id=eq.${encodeURIComponent(id)}&limit=1`)
  const previous = previousRows[0] || {}
  const payload = productPayload(p)
  // Stock is controlled exclusively by inventory RPCs. Preserve the database
  // quantities while allowing catalog fields and variant metadata to change.
  payload.stock_quantity = Number(previous.stock_quantity ?? 0)
  if (Array.isArray(payload.variants) && Array.isArray(previous.variants)) {
    const previousById = new Map<string, any>(previous.variants.map((variant: any) => [String(variant?.id), variant] as [string, any]))
    payload.variants = payload.variants.map((variant: any) => {
      const oldVariant = previousById.get(String(variant?.id))
      return oldVariant
        ? { ...variant, stockQuantity: Number(oldVariant.stockQuantity ?? oldVariant.stock_quantity ?? 0), isAvailable: Boolean(oldVariant.isAvailable ?? oldVariant.is_available) }
        : { ...variant, stockQuantity: 0, isAvailable: false }
    })
  }
  await supabaseRequest('products', { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(payload) }, `?id=eq.${encodeURIComponent(id)}`)
  const nextUrls = new Set(productStorageUrls(p))
  await deleteUnreferencedProductImages(productStorageUrls(previousRows[0]).filter(url => !nextUrls.has(url)))
}
export async function deleteProduct(id: string) {
  const rows = await supabaseFetch<any>('products', `?id=eq.${encodeURIComponent(id)}&limit=1`)
  await deleteUnreferencedProductImages(productStorageUrls(rows[0]))
  await supabaseRpc('delete_product_and_inventory', { p_product_id: id })
}
export async function addCategory(c: any) { const rows = await supabaseRequest<any[]>('categories', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(categoryPayload(c)) }); return String(rows[0].id) }
export async function updateCategory(id: string, c: any) {
  const previousRows = await supabaseFetch<any>('categories', `?id=eq.${encodeURIComponent(id)}&limit=1`)
  const rows = await supabaseRequest<any[]>('categories', {
    method: 'PATCH',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(categoryPayload(c)),
  }, `?id=eq.${encodeURIComponent(id)}`)
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error('لم يتم تحديث القسم في قاعدة البيانات.')
  }
  await deleteStorageUrls([previousRows[0]?.imageUrl || previousRows[0]?.image_url || ''].filter(url => url && url !== (c.imageUrl || c.image_url || '')))
}
export async function deleteCategory(id: string) {
  const rows = await supabaseFetch<any>('categories', `?id=eq.${encodeURIComponent(id)}&limit=1`)
  await deleteStorageUrls([rows[0]?.imageUrl || rows[0]?.image_url || ''].filter(Boolean))
  await supabaseRequest('categories', { method: 'DELETE' }, `?id=eq.${encodeURIComponent(id)}`)
}
export async function syncProductsCategoryName(categoryId: string, categoryName: string) {
  await supabaseRequest('products', {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ category_name: categoryName, updated_at: new Date().toISOString() }),
  }, `?category_id=eq.${encodeURIComponent(categoryId)}`)
}
export async function moveProductsToCategoryAndDeleteCategory(
  sourceCategoryId: string,
  targetCategoryId: string,
  targetCategoryName: string,
): Promise<number> {
  const linked = await supabaseFetch<any>('products', `?category_id=eq.${encodeURIComponent(sourceCategoryId)}&select=id`)
  const count = Array.isArray(linked) ? linked.length : 0
  if (count > 0) {
    await supabaseRequest('products', {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({
        category_id: targetCategoryId,
        category_name: targetCategoryName,
        updated_at: new Date().toISOString(),
      }),
    }, `?category_id=eq.${encodeURIComponent(sourceCategoryId)}`)
  }
  await deleteCategory(sourceCategoryId)
  return count
}
const orderPayload = (o: any) => {
  const p: Record<string, any> = {
    ...(o.id ? { id: o.id } : {}),
    customer: o.customer ?? '',
    phone: o.phone ?? null,
    email: o.email ?? null,
    governorate: o.governorate ?? null,
    city: o.city ?? null,
    address: o.address ?? null,
    delivery_notes: o.delivery_notes ?? o.deliveryNotes ?? null,
    fulfillment_method: o.fulfillment_method ?? o.fulfillmentMethod ?? 'delivery',
    pickup_at: o.pickup_at ?? o.pickupAt ?? null,
    notes: o.notes ?? null,
    items: o.items ?? [],
    total: Number(o.total) || 0,
    items_count: Number(o.items_count ?? o.itemsCount ?? (Array.isArray(o.items) ? o.items.reduce((s: number, i: any) => s + (i.quantity || 1), 0) : 0)),
    display_currency: o.display_currency ?? o.displayCurrency ?? null,
    display_rate: o.display_rate ?? o.displayRate ? Number(o.display_rate ?? o.displayRate) : null,
    display_total: o.display_total ?? o.displayTotal ? Number(o.display_total ?? o.displayTotal) : null,
    shipping_status: o.shipping_status ?? o.shippingStatus ?? null,
    shipping_threshold: o.shipping_threshold ?? o.shippingThreshold ? Number(o.shipping_threshold ?? o.shippingThreshold) : null,
    shipping_fee: Number(o.shipping_fee ?? o.shippingFee ?? 0) || 0,
    shipping_fee_included: o.shipping_fee_included ?? o.shippingFeeIncluded ?? true,
    payment_status: o.payment_status ?? o.paymentStatus ?? null,
    requested_payment_method: o.requested_payment_method ?? o.requestedPaymentMethod ?? null,
    payment_method: o.payment_method ?? o.paymentMethod ?? null,
    payment_method_label: o.payment_method_label ?? o.paymentMethodLabel ?? null,
    payment_details: o.payment_details ?? o.paymentDetails ?? {},
    payment_reference: o.payment_reference ?? o.paymentReference ?? null,
    payment_receipt_url: o.payment_receipt_url ?? o.paymentReceiptUrl ?? null,
    payment_confirmed_at: o.payment_confirmed_at ?? o.paymentConfirmedAt ?? null,
    coupon_code: o.coupon_code ?? o.couponCode ?? null,
    discount_amount: o.discount_amount ?? o.discountAmount ? Number(o.discount_amount ?? o.discountAmount) : 0,
    status: o.status ?? 'جديد',
    updated_at: new Date().toISOString(),
  }
  return p
}

export const atomicOrdersEnabled = import.meta.env.VITE_ATOMIC_ORDERS_ENABLED === 'true'
export async function addOrder(o: any) {
  const payload = orderPayload(o)
  if (!atomicOrdersEnabled) {
    throw new Error('ATOMIC_ORDERS_REQUIRED: استقبال الطلبات يتطلب المسار الذري لتحديث المخزون.')
  }
  try {
    return String(await supabaseRpc<string>('create_order_and_decrement_stock_v2', { p_order: payload }))
  } catch (rpcErr) {
    console.error('Atomic order RPC failed; order was not created:', rpcErr)
    throw rpcErr
  }
}
export async function cancelOrderAndRestoreStock(orderId: string): Promise<void> {
  await supabaseRpc('cancel_order_and_restore_stock', { p_order_id: orderId })
}
export async function updateOrderStatus(id: string, status: any, paymentStatus?: any) { await supabaseRequest('orders', { method: 'PATCH', body: JSON.stringify({ status, ...(paymentStatus ? { payment_status: paymentStatus } : {}) }) }, `?id=eq.${encodeURIComponent(id)}`) }
export async function updateOrder(id: string, o: any) {
  const payload = orderPayload(o)
  try {
    await supabaseRequest('orders', { method: 'PATCH', body: JSON.stringify(payload) }, `?id=eq.${encodeURIComponent(id)}`)
  } catch (err: any) {
    // If the database is missing payment_confirmed_at column, retry without it
    if (payload.payment_confirmed_at) {
      delete payload.payment_confirmed_at
      await supabaseRequest('orders', { method: 'PATCH', body: JSON.stringify(payload) }, `?id=eq.${encodeURIComponent(id)}`)
      return
    }
    throw err
  }
}
export async function deleteOrder(id: string) {
  await supabaseRequest('orders', {
    method: 'PATCH',
    body: JSON.stringify({ is_archived: true, updated_at: new Date().toISOString() }),
  }, `?id=eq.${encodeURIComponent(id)}`)
}
export async function fetchOrderForTracking(orderQuery: string, phoneQuery?: string) {
  const cleanId = orderQuery.trim().replace(/^#/, '')
  const cleanPhone = (phoneQuery || '').replace(/\D/g, '').slice(-7)
  if (!cleanId && cleanPhone.length < 7) return null
  if (import.meta.env.VITE_DATA_MODE === 'supabase') {
    try {
      const tracked = await supabaseRpc<any>('track_order', { p_order_query: cleanId, p_phone: phoneQuery?.trim() || '' })
      if (tracked) return tracked
      const query = cleanId
        ? (cleanId.length < 32
          ? `?id=ilike.${encodeURIComponent(cleanId)}%&is_archived=eq.false&limit=5`
          : `?id=eq.${encodeURIComponent(cleanId)}&is_archived=eq.false&limit=5`)
        : `?phone=eq.${encodeURIComponent(phoneQuery?.trim() || '')}&is_archived=eq.false&limit=5`
      let rows = await supabaseFetch<any>('orders', query)
      // Phone numbers may be stored with spaces, dashes, or a country prefix.
      // If an exact REST match fails, load a bounded recent set and compare
      // only the normalized last seven digits locally.
      if (!cleanId && rows.length === 0) {
        rows = await supabaseFetch<any>('orders', '?is_archived=eq.false&order=created_at.desc&limit=1000')
      }
      if (!rows || rows.length === 0) return null
      // An order ID is the strongest identifier; do not let an optional,
      // stale phone field invalidate a valid order-number search.
      if (cleanId) return fromRow(rows[0])
      if (cleanPhone.length >= 7) {
        const matched = rows.find((row: any) => String(row.phone || '').replace(/\D/g, '').slice(-7) === cleanPhone)
        return matched ? fromRow(matched) : null
      }
      return fromRow(rows[0])
    } catch (err) {
      console.error('Secure order tracking failed:', err)
      return null
    }
  }
  let query = cleanId ? `?id=eq.${encodeURIComponent(cleanId)}` : `?phone=eq.${encodeURIComponent(phoneQuery?.trim() || '')}`
  if (cleanId && cleanId.length < 32) {
    query = `?id=ilike.${encodeURIComponent(cleanId)}%`
  }
  try {
    const rows = await supabaseFetch<any>('orders', `${query}&limit=5`)
    if (!rows || rows.length === 0) return null
    const list = rows.map(fromRow)
    const matched = cleanId ? list[0] : cleanPhone.length >= 7 ? list.find((o: any) => {
      if (!o.phone) return false
      const p = String(o.phone).replace(/\D/g, '')
      return p.slice(-7) === cleanPhone
    }) : list[0]
    return matched || null
  } catch (err) {
    console.error('Error fetching order for tracking:', err)
    return null
  }
}
const invoicePayload = (i: any) => {
  let notes = (i.notes ?? '').trim()
  const pm = i.payment_method ?? i.paymentMethod
  const pmLabel = i.payment_method_label ?? i.paymentMethodLabel
  if (pm) {
    notes = notes.replace(/\[محفظة:\s*[^\]]+\]\s*/g, '').trim()
    notes = `${notes ? notes + '\n' : ''}[محفظة:${pm}${pmLabel ? `|${pmLabel}` : ''}]`
  }
  return {
    invoice_number: i.invoice_number ?? i.invoiceNumber ?? '',
    type: 'sale',
    order_id: i.order_id ?? i.orderId ?? null,
    customer_name: i.customer_name ?? i.customerName ?? '',
    customer_phone: i.customer_phone ?? i.customerPhone ?? '',
    delivery_address: i.delivery_address ?? i.deliveryAddress ?? '',
    items: i.items ?? [],
    extra_discount: i.extra_discount ?? i.extraDiscount ?? 0,
    notes: notes || null,
    signature: i.signature ?? null,
    updated_at: new Date().toISOString()
  }
}
export async function addInvoice(i: any) {
  if (!i?.orderId && !i?.order_id) throw new Error('ORDER_INVOICE_REQUIRED: لا يمكن إنشاء فاتورة بدون طلب من المتجر.')
  const rows = await supabaseRequest<any[]>('invoices', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(invoicePayload(i)) })
  return String(rows[0].id)
}
export async function updateInvoice(id: string, i: any) { await supabaseRequest('invoices', { method: 'PATCH', body: JSON.stringify(invoicePayload(i)) }, `?id=eq.${encodeURIComponent(id)}`) }
export async function deleteInvoice(id: string) {
  await supabaseRequest('invoices', { method: 'DELETE' }, `?id=eq.${encodeURIComponent(id)}`)
}
export async function addSubscriber(name: string, phone: string, source = 'storefront_whatsapp') { const rows = await supabaseRequest<any[]>('subscribers', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ name, phone, source, status: 'active' }) }); return String(rows[0].id) }
export async function deleteSubscriber(id: string) { await supabaseRequest('subscribers', { method: 'DELETE' }, `?id=eq.${encodeURIComponent(id)}`) }
const couponPayload = (c: any) => ({
  code: c.code ?? '',
  description: c.description ?? '',
  discount_type: c.discount_type ?? c.type ?? 'percentage',
  discount_value: c.discount_value ?? c.value ?? 0,
  min_order_value: c.min_order_value ?? c.minOrderValue ?? 0,
  max_discount: c.max_discount ?? c.maxDiscount ?? null,
  usage_limit: c.usage_limit ?? c.usageLimit ?? null,
  times_used: c.times_used ?? c.usedCount ?? 0,
  is_active: c.is_active ?? c.isActive ?? true,
  expires_at: c.expires_at ?? c.expiresAt ?? c.endDate ?? c.end_date ?? null,
})
export async function addCoupon(c: any) { const rows = await supabaseRequest<any[]>('coupons', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(couponPayload(c)) }); return String(rows[0].id) }
export async function updateCoupon(id: string, c: any) { await supabaseRequest('coupons', { method: 'PATCH', body: JSON.stringify(couponPayload(c)) }, `?id=eq.${encodeURIComponent(id)}`) }
export async function deleteCoupon(id: string) { await supabaseRequest('coupons', { method: 'DELETE' }, `?id=eq.${encodeURIComponent(id)}`) }
const promotionPayload = (p: any) => ({
  title: p.title ?? '',
  description: p.description ?? null,
  image_url: p.imageUrl ?? p.image_url ?? '',
  button_text: p.buttonText ?? p.button_text ?? 'تسوق الآن',
  button_url: p.targetLink ?? p.buttonUrl ?? p.button_url ?? '/products',
  display_order: p.displayOrder ?? p.display_order ?? 0,
  type: p.type ?? 'banner',
  start_date: p.startDate ?? p.start_date ?? null,
  end_date: p.endDate ?? p.end_date ?? null,
  is_active: p.isActive ?? p.is_active ?? true,
})
export async function addPromotion(p: any) { const rows = await supabaseRequest<any[]>('promotions', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(promotionPayload(p)) }); return String(rows[0].id) }
export async function updatePromotion(id: string, p: any) {
  const previousRows = await supabaseFetch<any>('promotions', `?id=eq.${encodeURIComponent(id)}&limit=1`)
  const previous = previousRows[0]
  if (!previous) throw new Error('لم يتم العثور على الترويج المطلوب في قاعدة البيانات.')

  // PATCH handlers often receive only one changed field (for example
  // { isActive: false }). Build the payload from the persisted row first so
  // omitted fields are never replaced with empty defaults.
  const merged = {
    ...promotionFromRow(previous),
    ...p,
    id,
  }
  const rows = await supabaseRequest<any[]>('promotions', {
    method: 'PATCH',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(promotionPayload(merged)),
  }, `?id=eq.${encodeURIComponent(id)}`)
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error('لم يتم تحديث الترويج في قاعدة البيانات.')
  }
  const oldUrl = previousRows[0]?.imageUrl || previousRows[0]?.image_url || ''
  const nextUrl = merged.imageUrl || merged.image_url || ''
  await deleteStorageUrls(oldUrl && oldUrl !== nextUrl && isPromotionOwnedImage(oldUrl) ? [oldUrl] : [])
}
export async function deletePromotion(id: string) {
  const rows = await supabaseFetch<any>('promotions', `?id=eq.${encodeURIComponent(id)}&limit=1`)
  await deleteStorageUrls(promotionStorageUrls(rows[0]).filter(isPromotionOwnedImage))
  await supabaseRequest('promotions', { method: 'DELETE' }, `?id=eq.${encodeURIComponent(id)}`)
}

export async function logStoreVisits(payloads: Array<{
  path: string
  device: string
  os?: string
  browser?: string
  source?: string
  city?: string
}>) {
  if (payloads.length === 0) return
  try {
    await supabaseRequest('visits', {
      method: 'POST',
      body: JSON.stringify(payloads.map(payload => ({
        path: payload.path || '/',
        device: payload.device || 'mobile',
        os: payload.os || null,
        browser: payload.browser || null,
        source: payload.source || 'direct',
        city: payload.city || null,
      }))),
    })
  } catch (err) {
    // Non-blocking background log
    console.debug('Supabase visit log skipped or table not initialized:', err)
  }
}

export async function logStoreVisit(payload: {
  path: string
  device: string
  os?: string
  browser?: string
  source?: string
  city?: string
}) {
  return logStoreVisits([payload])
}

export async function fetchStoreVisits(): Promise<any[]> {
  return fetchAllRows<any>('visits', '?select=id,path,device,os,browser,source,city,created_at&order=created_at.desc')
}

function normalizeReview(row: any): import('./types').CustomerReview {
  return {
    id: String(row.id),
    customerName: String(row.customer_name ?? row.customerName ?? 'عميل فيولا'),
    city: row.city ? String(row.city) : '',
    rating: Number(row.rating ?? 5),
    comment: String(row.comment ?? ''),
    orderId: row.order_id ?? row.orderId ?? '',
    isVisible: Boolean(row.is_visible ?? row.isVisible ?? false),
    createdAt: String(row.created_at ?? row.createdAt ?? new Date().toISOString()),
  }
}

export const subscribeToPublicReviews = (
  onSuccess: (items: import('./types').CustomerReview[]) => void,
  onError?: (e: Error) => void,
) => {
  void supabaseFetch<any>('reviews', '?select=id,customer_name,city,rating,comment,order_id,is_visible,created_at&is_visible=eq.true&order=created_at.desc&limit=12')
    .then(data => onSuccess(data.map(normalizeReview)))
    .catch(e => {
      onError?.(e)
      onSuccess([])
    })
  return () => {}
}

export const subscribeToAllReviews = (
  onSuccess: (items: import('./types').CustomerReview[]) => void,
  onError?: (e: Error) => void,
) => {
  void fetchAllRows<any>('reviews', '?select=id,customer_name,city,rating,comment,order_id,is_visible,created_at&order=created_at.desc')
    .then(data => onSuccess(data.map(normalizeReview)))
    .catch(e => {
      onError?.(e)
      onSuccess([])
    })
  return () => {}
}

export async function addReview(review: {
  customerName: string
  city?: string
  rating: number
  comment: string
  orderId?: string
}) {
  const clampedRating = Math.min(5, Math.max(0.5, Math.round(review.rating * 2) / 2))
  await supabaseRequest('reviews', {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({
      customer_name: review.customerName.trim(),
      city: review.city?.trim() || '',
      rating: clampedRating,
      comment: review.comment.trim(),
      order_id: review.orderId?.trim() || '',
      is_visible: false,
    }),
  })
}

export async function updateReviewVisibility(id: string, isVisible: boolean) {
  await supabaseRequest(
    'reviews',
    {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ is_visible: isVisible }),
    },
    `?id=eq.${encodeURIComponent(id)}`,
  )
}

export async function deleteReview(id: string) {
  await supabaseRequest('reviews', { method: 'DELETE' }, `?id=eq.${encodeURIComponent(id)}`)
}

export async function seedInitialDatabase() {}
export async function clearAllData() {}
