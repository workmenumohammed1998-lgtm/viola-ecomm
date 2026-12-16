import { useState, useMemo, Fragment, type FormEvent } from 'react'
import Pagination from '../ui/Pagination'
import CustomDatePicker from '../ui/CustomDatePicker'
import {
  Boxes,
  Package,
  Plus,
  Search,
  Filter,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  TrendingUp,
  History,
  Layers,
  Download,
  Clock,
  Truck,
  Sparkles,
  ArrowUpDown,
  Tag,
  FileSpreadsheet,
  Edit2,
  X,
  ChevronDown,
  ChevronUp,
  Info,
  BarChart3,
  Flame,
  ShoppingBag,
  ArrowUpRight,
  PieChart,
  Zap,
  Percent,
  Trash2,
  Loader2,
} from 'lucide-react'
import type { Product, Category, ProductVariant, InventoryBatch, InventoryTransaction, AdminUser, Order } from '../../types'
import { formatStoreDateTime } from '../../utils/dateTime'
import Modal from '../ui/Modal'
import SelectMenu from '../ui/SelectMenu'
import ConfirmDialog from '../ui/ConfirmDialog'

interface Props {
  products: Product[]
  categories: Category[]
  batches: InventoryBatch[]
  transactions: InventoryTransaction[]
  isLoadingBatches?: boolean
  isLoadingTransactions?: boolean
  orders?: Order[]
  user: AdminUser
  onUpdateProduct: (product: Product) => Promise<void>
  onReceiveStock: (input: { productId: string; variantId?: string; quantity: number; batch: Record<string, unknown>; createdBy?: string }) => Promise<void>
  onAdjustStock: (input: { productId: string; variantId?: string; targetQuantity: number; reason: string; createdBy?: string }) => Promise<void>
  onDeleteBatch: (batchId: string) => Promise<void>
  onDeleteTransaction: (transactionId: string) => Promise<void>
  onRefreshProducts: () => void
  onRefreshBatches: () => void
  onRefreshTransactions: () => void
  notify: (msg: string, type?: 'success' | 'error') => void
}

type StockStatusFilter = 'all' | 'in_stock' | 'low_stock' | 'out_of_stock' | 'has_variants'
type DateFilter = 'all' | 'today' | 'last_7_days' | 'last_30_days' | 'never'
type SortOption = 'lowest_stock' | 'highest_stock' | 'newest_batch' | 'highest_price' | 'name'
type ActiveTab = 'overview' | 'sales_analytics' | 'batches' | 'ledger'

type AnalyticsSort = 'top_sold' | 'lowest_remaining' | 'highest_revenue' | 'highest_turnover' | 'lowest_sold'
type AnalyticsVelocityFilter = 'all' | 'fast' | 'medium' | 'stagnant'
type AnalyticsStockStatusFilter = 'all' | 'healthy' | 'low_stock' | 'out_of_stock'

export default function AdminInventory({
  products,
  categories,
  batches,
  transactions,
  isLoadingBatches = false,
  isLoadingTransactions = false,
  orders = [],
  user,
  onUpdateProduct,
  onReceiveStock,
  onAdjustStock,
  onDeleteBatch,
  onDeleteTransaction,
  onRefreshProducts,
  onRefreshBatches,
  onRefreshTransactions,
  notify,
}: Props) {
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StockStatusFilter>('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [dateFilter, setDateFilter] = useState<DateFilter>('all')
  const [sortOption, setSortOption] = useState<SortOption>('lowest_stock')

  // Analytics filter & sort states
  const [analyticsSearch, setAnalyticsSearch] = useState('')
  const [analyticsCategory, setAnalyticsCategory] = useState('all')
  const [analyticsVelocity, setAnalyticsVelocity] = useState<AnalyticsVelocityFilter>('all')
  const [analyticsStockStatus, setAnalyticsStockStatus] = useState<AnalyticsStockStatusFilter>('all')
  const [analyticsSort, setAnalyticsSort] = useState<AnalyticsSort>('top_sold')
  const [analyticsPage, setAnalyticsPage] = useState(1)
  const [analyticsPageSize, setAnalyticsPageSize] = useState(10)
  const [analyticsExpandedVariants, setAnalyticsExpandedVariants] = useState<Record<string, boolean>>({})

  const toggleAnalyticsVariantExpand = (productId: string) => {
    setAnalyticsExpandedVariants(prev => ({ ...prev, [productId]: !prev[productId] }))
  }

  // Pagination states
  const [overviewPage, setOverviewPage] = useState(1)
  const [overviewPageSize, setOverviewPageSize] = useState(10)
  const [batchesPage, setBatchesPage] = useState(1)
  const [batchesPageSize, setBatchesPageSize] = useState(10)
  const [ledgerPage, setLedgerPage] = useState(1)
  const [ledgerPageSize, setLedgerPageSize] = useState(10)

  // Expandable variants row state
  const [expandedVariants, setExpandedVariants] = useState<Record<string, boolean>>({})

  const toggleVariantExpand = (productId: string) => {
    setExpandedVariants(prev => ({ ...prev, [productId]: !prev[productId] }))
  }

  // Modals state
  const [showBatchModal, setShowBatchModal] = useState(false)
  const [selectedProductForBatch, setSelectedProductForBatch] = useState<Product | null>(null)
  const [selectedVariantIdForBatch, setSelectedVariantIdForBatch] = useState<string>('')
  const [batchDraft, setBatchDraft] = useState({
    batchNumber: '',
    quantity: '20',
    unitCost: '',
    supplierName: '',
    notes: '',
    receivedAt: new Date().toISOString().slice(0, 10),
  })
  const [submittingBatch, setSubmittingBatch] = useState(false)

  // Quick Adjustment Modal
  const [adjustingProduct, setAdjustingProduct] = useState<Product | null>(null)
  const [adjustingVariant, setAdjustingVariant] = useState<ProductVariant | null>(null)
  const [adjustedStock, setAdjustedStock] = useState('0')
  const [adjustmentReason, setAdjustmentReason] = useState('تسوية جرد دوري')
  const [submittingAdjustment, setSubmittingAdjustment] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<{ kind: 'batch' | 'transaction'; item: InventoryBatch | InventoryTransaction } | null>(null)
  const [deletingRecord, setDeletingRecord] = useState(false)

  // Drawer / Details Modal State (derived live from products)
  const [inspectingProductId, setInspectingProductId] = useState<string | null>(null)
  const inspectingProduct = useMemo(
    () => products.find(p => p.id === inspectingProductId) ?? null,
    [products, inspectingProductId]
  )
  const setInspectingProduct = (p: Product | null) => setInspectingProductId(p ? p.id : null)

  const productById = useMemo(() => new Map(products.map(p => [p.id, p])), [products])
  const categoryNameById = useMemo(() => new Map(categories.map(c => [c.id, c.name])), [categories])
  const getCategoryLabel = (p: Product) =>
    (p.categoryId ? categoryNameById.get(p.categoryId) : undefined) || p.categoryName || 'غير مصنف'

  // Map latest batch by product ID
  const latestBatchByProduct = useMemo(() => {
    const map = new Map<string, InventoryBatch>()
    for (const b of batches) {
      if (!map.has(b.productId)) {
        map.set(b.productId, b)
      } else {
        const existing = map.get(b.productId)!
        if (new Date(b.receivedAt).getTime() > new Date(existing.receivedAt).getTime()) {
          map.set(b.productId, b)
        }
      }
    }
    return map
  }, [batches])

  // Keep variant cost visible even for older receipts whose RPC only stored
  // the cost on the inventory batch and not inside the product JSON.
  const latestBatchByVariant = useMemo(() => {
    const map = new Map<string, InventoryBatch>()
    for (const batch of batches) {
      if (!batch.variantId) continue
      const key = `${batch.productId}_${batch.variantId}`
      const existing = map.get(key)
      if (!existing || new Date(batch.receivedAt).getTime() > new Date(existing.receivedAt).getTime()) {
        map.set(key, batch)
      }
    }
    return map
  }, [batches])

  // KPIs
  const totalItemsCount = useMemo(() => {
    return products.reduce((acc, p) => {
      if (p.hasVariants && p.variants && p.variants.length > 0) {
        return acc + p.variants.reduce((vAcc, v) => vAcc + (v.stockQuantity || 0), 0)
      }
      return acc + (p.stockQuantity ?? 0)
    }, 0)
  }, [products])

  const totalValuation = useMemo(() => {
    return products.reduce((acc, p) => {
      if (p.hasVariants && p.variants && p.variants.length > 0) {
        return acc + p.variants.reduce((vAcc, v) => vAcc + (v.stockQuantity || 0) * (v.price || 0), 0)
      }
        return acc + (p.stockQuantity ?? 0) * (p.costPrice || 0)
    }, 0)
  }, [products])

  const lowStockCount = useMemo(() => {
    return products.filter(p => {
      if (p.hasVariants && p.variants && p.variants.length > 0) {
        return p.variants.some(v => (v.stockQuantity || 0) > 0 && (v.stockQuantity || 0) <= (v.lowStockThreshold || 3))
      }
      const qty = p.stockQuantity ?? 0
      return qty > 0 && qty <= (p.lowStockThreshold ?? 3)
    }).length
  }, [products])

  const outOfStockCount = useMemo(() => {
    return products.filter(p => {
      if (p.hasVariants && p.variants && p.variants.length > 0) {
        return p.variants.every(v => (v.stockQuantity || 0) <= 0)
      }
      return (p.stockQuantity ?? 0) <= 0
    }).length
  }, [products])

  // ── Sales Ledger & Quantities per product and variant ──
  const { prodSalesMap, varSalesMap, totalStoreSoldUnits, totalStoreRevenue } = useMemo(() => {
    const prodSales = new Map<string, { soldUnits: number; revenue: number }>()
    const varSales = new Map<string, { soldUnits: number; revenue: number }>()
    let totalSold = 0
    let totalRev = 0

    if (!orders || orders.length === 0) {
      return { prodSalesMap: prodSales, varSalesMap: varSales, totalStoreSoldUnits: 0, totalStoreRevenue: 0 }
    }

    for (const order of orders) {
      if (order.status === 'ملغي') continue
      for (const item of (Array.isArray(order.items) ? order.items : [])) {
        const q = item.quantity || 1
        const price = item.price || 0
        const itemRev = price * q

        totalSold += q
        totalRev += itemRev

        // Product level
        const pPrev = prodSales.get(item.productId) || { soldUnits: 0, revenue: 0 }
        prodSales.set(item.productId, {
          soldUnits: pPrev.soldUnits + q,
          revenue: pPrev.revenue + itemRev,
        })

        // Variant level
        if (item.variantId) {
          const vKey = `${item.productId}_${item.variantId}`
          const vPrev = varSales.get(vKey) || { soldUnits: 0, revenue: 0 }
          varSales.set(vKey, {
            soldUnits: vPrev.soldUnits + q,
            revenue: vPrev.revenue + itemRev,
          })
        }
      }
    }

    return { prodSalesMap: prodSales, varSalesMap: varSales, totalStoreSoldUnits: totalSold, totalStoreRevenue: totalRev }
  }, [orders])

  // Keep historical sales visible even if an old database cascade removed the
  // inventory ledger row. These rows are derived from orders and are read-only;
  // real ledger rows remain the source of truth whenever they exist.
  const ledgerTransactions = useMemo<InventoryTransaction[]>(() => {
    const existingSales = new Set(
      transactions
        .filter(t => t.type === 'order_sale' && t.orderId)
        .map(t => `${t.orderId}|${t.productName}|${t.variantTitle || ''}`)
    )
    const derived: InventoryTransaction[] = []
    for (const order of orders) {
      if (order.status === 'ملغي') continue
      for (const item of (Array.isArray(order.items) ? order.items : [])) {
        const signature = `${order.id}|${item.productName}|${item.variantTitle || ''}`
        if (existingSales.has(signature)) continue
        derived.push({
          id: `derived-sale-${order.id}-${item.productId}-${item.variantId || 'base'}`,
          productId: item.productId,
          productName: item.productName,
          variantId: item.variantId,
          variantTitle: item.variantTitle,
          orderId: order.id,
          type: 'order_sale',
          quantityChange: -(item.quantity || 1),
          balanceAfter: 0,
          reason: `بيع تاريخي من الطلب #${order.id.slice(0, 8)} (مستخرج من الطلب)`,
          createdBy: 'النظام',
          createdAt: order.createdAt,
        })
      }
    }
    return [...transactions, ...derived].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  }, [orders, transactions])

  // Overall store inventory turnover %
  const overallTurnoverPercent = useMemo(() => {
    const totalCirculation = totalStoreSoldUnits + totalItemsCount
    return totalCirculation > 0 ? Math.round((totalStoreSoldUnits / totalCirculation) * 100) : 0
  }, [totalStoreSoldUnits, totalItemsCount])

  // Comprehensive Sales Analytics per Product
  const salesAnalyticsList = useMemo(() => {
    return products.map(product => {
      const pSales = prodSalesMap.get(product.id) || { soldUnits: 0, revenue: 0 }
      const remainingUnits = product.hasVariants && product.variants && product.variants.length > 0
        ? product.variants.reduce((acc, v) => acc + (v.stockQuantity || 0), 0)
        : (product.stockQuantity ?? 0)

      const soldUnits = pSales.soldUnits
      const totalCirculation = remainingUnits + soldUnits
      const turnoverRate = totalCirculation > 0 ? Math.round((soldUnits / totalCirculation) * 100) : 0
      const revenue = pSales.revenue

      // Stock Status
      let stockStatus: 'healthy' | 'low_stock' | 'out_of_stock' = 'healthy'
      if (remainingUnits <= 0) {
        stockStatus = 'out_of_stock'
      } else if (remainingUnits <= (product.lowStockThreshold ?? 3)) {
        stockStatus = 'low_stock'
      }

      // Velocity: fast (>=10 or >=60%), medium (>0), stagnant (0)
      let velocity: 'fast' | 'medium' | 'stagnant' = 'stagnant'
      if (soldUnits >= 10 || (soldUnits > 0 && turnoverRate >= 60)) {
        velocity = 'fast'
      } else if (soldUnits > 0) {
        velocity = 'medium'
      }

      // Variants Analytics
      const variantsStats = (product.variants || []).map(v => {
        const vKey = `${product.id}_${v.id}`
        const vSales = varSalesMap.get(vKey) || { soldUnits: 0, revenue: 0 }
        const vRemaining = v.stockQuantity || 0
        const vSold = vSales.soldUnits
        const vTotal = vRemaining + vSold
        const vTurnover = vTotal > 0 ? Math.round((vSold / vTotal) * 100) : 0

        return {
          variant: v,
          remainingUnits: vRemaining,
          soldUnits: vSold,
          totalCirculation: vTotal,
          turnoverRate: vTurnover,
          revenue: vSales.revenue,
          isOut: vRemaining <= 0,
          isLow: vRemaining > 0 && vRemaining <= (v.lowStockThreshold || 3),
        }
      })

      return {
        product,
        remainingUnits,
        soldUnits,
        totalCirculation,
        turnoverRate,
        revenue,
        stockStatus,
        velocity,
        variantsStats,
      }
    })
  }, [products, prodSalesMap, varSalesMap])

  // Filtered & Sorted Sales Analytics
  const filteredSalesAnalytics = useMemo(() => {
    const query = analyticsSearch.trim().toLowerCase()

    return salesAnalyticsList
      .filter(item => {
        if (analyticsCategory !== 'all' && item.product.categoryId !== analyticsCategory) return false
        if (analyticsVelocity !== 'all' && item.velocity !== analyticsVelocity) return false
        if (analyticsStockStatus !== 'all' && item.stockStatus !== analyticsStockStatus) return false
        if (query) {
          const matchName = item.product.name.toLowerCase().includes(query)
          const matchCat = item.product.categoryName?.toLowerCase().includes(query)
          const matchVariant = item.product.variants?.some(v => v.title.toLowerCase().includes(query) || v.sku?.toLowerCase().includes(query))
          if (!matchName && !matchCat && !matchVariant) return false
        }
        return true
      })
      .sort((a, b) => {
        if (analyticsSort === 'top_sold') return b.soldUnits - a.soldUnits
        if (analyticsSort === 'lowest_remaining') return a.remainingUnits - b.remainingUnits
        if (analyticsSort === 'highest_revenue') return b.revenue - a.revenue
        if (analyticsSort === 'highest_turnover') return b.turnoverRate - a.turnoverRate
        if (analyticsSort === 'lowest_sold') return a.soldUnits - b.soldUnits
        return 0
      })
  }, [salesAnalyticsList, analyticsSearch, analyticsCategory, analyticsVelocity, analyticsStockStatus, analyticsSort])

  // Filtered & Sorted Products
  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase()
    const now = Date.now()
    const oneDay = 24 * 60 * 60 * 1000

    return products.filter(p => {
      // Category filter
      if (categoryFilter !== 'all' && p.categoryId !== categoryFilter) return false

      // Stock status filter
      const totalStock = p.hasVariants && p.variants && p.variants.length > 0
        ? p.variants.reduce((acc, v) => acc + (v.stockQuantity || 0), 0)
        : (p.stockQuantity ?? 0)

      const isLow = p.hasVariants && p.variants && p.variants.length > 0
        ? p.variants.some(v => (v.stockQuantity || 0) > 0 && (v.stockQuantity || 0) <= (v.lowStockThreshold || 3))
        : (totalStock > 0 && totalStock <= (p.lowStockThreshold ?? 3))

      if (statusFilter === 'in_stock' && totalStock <= 0) return false
      if (statusFilter === 'out_of_stock' && totalStock > 0) return false
      if (statusFilter === 'low_stock' && !isLow) return false
      if (statusFilter === 'has_variants' && !p.hasVariants) return false

      // Date filter based on latest batch
      const latestBatch = latestBatchByProduct.get(p.id)
      if (dateFilter === 'never' && latestBatch) return false
      if (dateFilter !== 'all' && dateFilter !== 'never') {
        if (!latestBatch) return false
        const batchTime = new Date(latestBatch.receivedAt).getTime()
        const diffDays = (now - batchTime) / oneDay
        if (dateFilter === 'today' && diffDays > 1) return false
        if (dateFilter === 'last_7_days' && diffDays > 7) return false
        if (dateFilter === 'last_30_days' && diffDays > 30) return false
      }

      // Search query
      if (query) {
        const matchName = p.name.toLowerCase().includes(query)
        const matchCategory = p.categoryName?.toLowerCase().includes(query)
        const matchSku = p.variants?.some(v => v.sku?.toLowerCase().includes(query))
        const matchBatch = latestBatch?.batchNumber?.toLowerCase().includes(query)
        if (!matchName && !matchCategory && !matchSku && !matchBatch) return false
      }

      return true
    }).sort((a, b) => {
      const getStock = (p: Product) => p.hasVariants && p.variants && p.variants.length > 0
        ? p.variants.reduce((acc, v) => acc + (v.stockQuantity || 0), 0)
        : (p.stockQuantity ?? 0)

      if (sortOption === 'lowest_stock') return getStock(a) - getStock(b)
      if (sortOption === 'highest_stock') return getStock(b) - getStock(a)
      if (sortOption === 'highest_price') return b.price - a.price
      if (sortOption === 'name') return a.name.localeCompare(b.name, 'ar')
      if (sortOption === 'newest_batch') {
        const bA = latestBatchByProduct.get(a.id)?.receivedAt ?? ''
        const bB = latestBatchByProduct.get(b.id)?.receivedAt ?? ''
        return bB.localeCompare(bA)
      }
      return 0
    })
  }, [products, search, statusFilter, categoryFilter, dateFilter, sortOption, latestBatchByProduct])

  // Open Receive Batch Modal
  function handleOpenBatchModal(product?: Product, variantId?: string) {
    const targetProd = product || products[0] || null
    setSelectedProductForBatch(targetProd)
    setSelectedVariantIdForBatch(variantId || '')
    setBatchDraft({
      batchNumber: `BAT-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      quantity: '20',
      unitCost: targetProd ? String(targetProd.costPrice || '') : '',
      supplierName: '',
      notes: '',
      receivedAt: new Date().toISOString().slice(0, 10),
    })
    setShowBatchModal(true)
  }

  // Submit Receive Batch
  async function handleSubmitBatch(e: FormEvent) {
    e.preventDefault()
    if (!selectedProductForBatch) return
    const qty = Number(batchDraft.quantity)
    if (!Number.isInteger(qty) || qty <= 0) {
      notify('يرجى إدخال كمية توريد صحيحة أكبر من صفر.', 'error')
      return
    }
    const batchNumber = batchDraft.batchNumber.trim()
    if (!batchNumber) {
      notify('يرجى إدخال رقم الدفعة أو الشحنة.', 'error')
      return
    }
    // The date picker returns YYYY-MM-DD. Construct it locally so the date is
    // not shifted to the previous day in timezones west of UTC.
    const receivedDate = batchDraft.receivedAt
      ? (() => {
          const [year, month, day] = batchDraft.receivedAt.split('-').map(Number)
          if (!year || !month || !day) return null
          const value = new Date(year, month - 1, day)
          return Number.isNaN(value.getTime()) ? null : value
        })()
      : null
    if (!receivedDate) {
      notify('يرجى اختيار تاريخ استلام صحيح.', 'error')
      return
    }
    if (batchDraft.unitCost && (!Number.isFinite(Number(batchDraft.unitCost)) || Number(batchDraft.unitCost) < 0)) {
      notify('يرجى إدخال سعر تكلفة صحيح.', 'error')
      return
    }
    if (selectedProductForBatch.id.startsWith('offline-')) {
      notify('لم يكتمل حفظ هذا الصنف بعد. انتظر المزامنة ثم حدّث صفحة المخزون.', 'error')
      return
    }
    if (selectedProductForBatch.hasVariants && !selectedVariantIdForBatch) {
      notify('يرجى اختيار المتغير الذي سيتم توريده.', 'error')
      return
    }

    setSubmittingBatch(true)
    try {
      const prod = selectedProductForBatch
      const variant = selectedVariantIdForBatch && prod.variants
        ? prod.variants.find(v => v.id === selectedVariantIdForBatch)
        : undefined

      await onReceiveStock({
        productId: prod.id,
        variantId: variant?.id,
        quantity: qty,
        batch: {
          variantTitle: variant?.title,
          variant_title: variant?.title,
          batchNumber,
          batch_number: batchNumber,
          unitCost: batchDraft.unitCost ? Number(batchDraft.unitCost) : 0,
          unit_cost: batchDraft.unitCost ? Number(batchDraft.unitCost) : 0,
          supplierName: batchDraft.supplierName.trim(),
          supplier_name: batchDraft.supplierName.trim(),
          notes: batchDraft.notes.trim(),
          receivedAt: receivedDate.toISOString(),
          received_at: receivedDate.toISOString(),
          reason: `توريد دفعة جديدة (${batchNumber})`,
        },
        createdBy: user?.name || user?.email || 'المسؤول',
      })
      onRefreshProducts()
      onRefreshBatches()
      onRefreshTransactions()

      notify(`تم تسجيل دفعة التوريد (+${qty} قطعة) لـ «${prod.name}» وتحديث الرصيد بنجاح!`, 'success')
      setShowBatchModal(false)
    } catch (err) {
      console.error('Failed to submit batch:', err)
      const rawMessage = err instanceof Error ? err.message : String(err || '')
      const errorCode = String((err as { code?: string } | null)?.code || '').toLowerCase()
      const errorDetails = String((err as { details?: string } | null)?.details || '').toLowerCase()
      const normalizedMessage = `${rawMessage} ${errorCode} ${errorDetails}`.toLowerCase()
      const missingField = `${rawMessage} ${errorDetails}`.match(/(?:column|حقل)\s+["']?([a-zA-Z_][a-zA-Z0-9_]*)["']?/i)?.[1]
      const friendlyMessage = normalizedMessage.includes('product_not_found')
        ? 'تعذر العثور على الصنف. حدّث صفحة المخزون ثم أعد المحاولة.'
        : normalizedMessage.includes('batch_number_exists') || normalizedMessage.includes('duplicate key')
        ? 'رقم الدفعة مستخدم مسبقاً لهذا الصنف/المتغير. أدخل رقم دفعة مختلفاً.'
        : normalizedMessage.includes('incomplete_receiving_data') || normalizedMessage.includes('invalid_receiving_quantity')
        ? 'بيانات التوريد غير مكتملة. راجع الكمية والتاريخ ورقم الدفعة.'
        : normalizedMessage.includes('variant_required')
        ? 'يرجى اختيار المتغير الذي سيتم توريده.'
        : normalizedMessage.includes('variant_not_found')
        ? 'المتغير المحدد غير موجود في بيانات الصنف. حدّث الصفحة ثم أعد المحاولة.'
        : normalizedMessage.includes('product_has_no_variants')
        ? 'هذا الصنف لا يحتوي على متغيرات. أعد اختيار الصنف ثم سجّل التوريد.'
        : normalizedMessage.includes('row-level security') || normalizedMessage.includes('permission denied')
        ? 'لا تملك صلاحية تسجيل التوريد. أعد تسجيل الدخول بحساب الإدارة ثم حاول مجدداً.'
        : normalizedMessage.includes('not-null') || normalizedMessage.includes('null value')
        ? `بيانات التوريد غير مكتملة${missingField ? ` (الحقل: ${missingField})` : ''}. راجع الكمية والتاريخ ورقم الدفعة.`
        : normalizedMessage.includes('invalid input syntax') || normalizedMessage.includes('numeric field overflow')
        ? 'إحدى قيم التوريد غير صحيحة. راجع الكمية والسعر والتاريخ.'
        : normalizedMessage.includes('schema cache') || normalizedMessage.includes('column')
        ? 'بيانات المخزون تحتاج إلى تحديث النظام. حدّث الصفحة ثم حاول مجدداً.'
        : normalizedMessage.includes('receive_inventory_stock') || normalizedMessage.includes('function')
        ? 'تعذر تحديث نظام المخزون. يرجى تحديث صفحة المتجر ثم المحاولة مجدداً.'
        : 'حدث خطأ أثناء تسجيل الدفعة. تحقق من البيانات وحاول مجدداً.'
      notify(friendlyMessage, 'error')
    } finally {
      setSubmittingBatch(false)
    }
  }

  // Quick Adjustment Submit
  async function handleSubmitAdjustment(e: FormEvent) {
    e.preventDefault()
    if (!adjustingProduct) return
    const targetQty = Number(adjustedStock)
    if (isNaN(targetQty) || targetQty < 0) {
      notify('الرجاء إدخال رقم كمية صالح أكبر من أو يساوي صفر.', 'error')
      return
    }

    setSubmittingAdjustment(true)
    try {
      const prod = adjustingProduct
      const variant = adjustingVariant

      await onAdjustStock({
        productId: prod.id,
        variantId: variant?.id,
        targetQuantity: targetQty,
        reason: adjustmentReason.trim() || 'تسوية رصيد يدوي',
        createdBy: user?.name || user?.email || 'المسؤول',
      })
      onRefreshProducts()
      onRefreshTransactions()

      notify(`تم تعديل رصيد المخزون لـ «${prod.name}» إلى ${targetQty} قطعة.`, 'success')
      setAdjustingProduct(null)
      setAdjustingVariant(null)
    } catch (err) {
      console.error('Failed to adjust stock:', err)
      notify('تعذر تعديل الرصيد. حاول مجدداً.', 'error')
    } finally {
      setSubmittingAdjustment(false)
    }
  }

  async function handleDeleteBatch(batch: InventoryBatch) {
    const linkedProduct = productById.get(batch.productId)
    if (linkedProduct && batch.quantityRemaining > 0) {
      notify('لا يمكن حذف دفعة ما زال فيها رصيد. استخدم التسوية أو البيع أولاً.', 'error')
      return
    }
    setDeleteTarget({ kind: 'batch', item: batch })
  }

  async function handleDeleteTransaction(transaction: InventoryTransaction) {
    const linkedProduct = productById.get(transaction.productId)
    if (linkedProduct && (transaction.type === 'order_sale' || transaction.type === 'order_cancel')) {
      notify('حركات البيع والإلغاء المرتبطة بطلب محمية ولا يمكن حذفها من السجل.', 'error')
      return
    }
    setDeleteTarget({ kind: 'transaction', item: transaction })
  }

  async function handleDeleteConfirmed() {
    if (!deleteTarget || deletingRecord) return
    setDeletingRecord(true)
    try {
      if (deleteTarget.kind === 'batch') {
        await onDeleteBatch(deleteTarget.item.id)
        onRefreshBatches()
        onRefreshTransactions()
        notify('تم حذف سجل الدفعة بنجاح.', 'success')
      } else {
        await onDeleteTransaction(deleteTarget.item.id)
        onRefreshTransactions()
        notify('تم حذف حركة المخزن من السجل.', 'success')
      }
      setDeleteTarget(null)
    } catch (err) {
      const message = String((err as { message?: string } | null)?.message || '').toLowerCase()
      if (deleteTarget.kind === 'batch') {
        notify(message.includes('batch_has_remaining_stock') ? 'لا يمكن حذف دفعة ما زال فيها رصيد.' : 'تعذر حذف سجل الدفعة.', 'error')
      } else {
        notify('تعذر حذف حركة المخزن.', 'error')
      }
    } finally {
      setDeletingRecord(false)
    }
  }

  // Export to CSV
  function handleExportCsv() {
    const rows = [
      ['اسم الصنف', 'القسم', 'المتغير/الحجم', 'كود SKU', 'المخزون المتوفر', 'السعر (₪)', 'سعر التكلفة (₪)', 'تاريخ آخر دفعة', 'رقم الدفعة'],
    ]

    filteredProducts.forEach(p => {
      const latestBatch = latestBatchByProduct.get(p.id)
      const batchDate = latestBatch ? formatStoreDateTime(latestBatch.receivedAt) : 'لا توجد دفعات'
      const batchNum = latestBatch?.batchNumber || '—'

      if (p.hasVariants && p.variants && p.variants.length > 0) {
        p.variants.forEach(v => {
          rows.push([
            p.name,
            p.categoryName || '—',
            v.title,
            v.sku || '—',
            String(v.stockQuantity || 0),
            String(v.price),
            String(v.costPrice || 0),
            batchDate,
            batchNum,
          ])
        })
      } else {
        rows.push([
          p.name,
          p.categoryName || '—',
          'صنف موحد',
          '—',
          String(p.stockQuantity ?? 0),
          String(p.price),
          String(p.costPrice || 0),
          batchDate,
          batchNum,
        ])
      }
    })

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + rows.map(e => e.map(val => `"${val.replace(/"/g, '""')}"`).join(',')).join('\n')
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement('a')
    link.setAttribute('href', encodedUri)
    link.setAttribute('download', `كشف_جرد_المخزن_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    notify('تم تصدير تقرير المخزن بنجاح.', 'success')
  }

  // Export Comprehensive Sales & Remaining Audit CSV
  function handleExportFullAuditCsv() {
    const rows = [
      [
        'اسم الصنف',
        'القسم',
        'نوع الصنف',
        'المتغير / المقاس',
        'كود SKU',
        'الرصيد المتبقي (قطع)',
        'الكمية المباعة (قطع)',
        'إجمالي الدورة (المباع + المتبقي)',
        'معدل التصريف (%)',
        'سعر البيع (₪)',
        'إجمالي الإيرادات (₪)',
        'حالة المخزون',
        'سرعة الحركة',
      ],
    ]

    salesAnalyticsList.forEach(item => {
      const p = item.product
      const stockStatusLabel =
        item.stockStatus === 'out_of_stock' ? 'نفد بالكامل' : item.stockStatus === 'low_stock' ? 'منخفض' : 'متوفر'
      const velocityLabel =
        item.velocity === 'fast' ? 'سريع الطلب' : item.velocity === 'medium' ? 'متوسط الحركة' : 'راكد / جديد'

      if (p.hasVariants && item.variantsStats.length > 0) {
        item.variantsStats.forEach(vStat => {
          rows.push([
            p.name,
            p.categoryName || '—',
            'متعدد المتغيرات',
            vStat.variant.title,
            vStat.variant.sku || '—',
            String(vStat.remainingUnits),
            String(vStat.soldUnits),
            String(vStat.totalCirculation),
            `${vStat.turnoverRate}%`,
            String(vStat.variant.price),
            String(vStat.revenue),
            vStat.isOut ? 'نفد' : vStat.isLow ? 'منخفض' : 'متوفر',
            velocityLabel,
          ])
        })
      } else {
        rows.push([
          p.name,
          p.categoryName || '—',
          'صنف موحد',
          'أساسي',
          '—',
          String(item.remainingUnits),
          String(item.soldUnits),
          String(item.totalCirculation),
          `${item.turnoverRate}%`,
          String(p.price),
          String(item.revenue),
          stockStatusLabel,
          velocityLabel,
        ])
      }
    })

    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      rows.map(e => e.map(val => `"${val.replace(/"/g, '""')}"`).join(',')).join('\n')
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement('a')
    link.setAttribute('href', encodedUri)
    link.setAttribute('download', `تقرير_جرد_المبيعات_والمتبقي_الشامل_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    notify('تم تصدير تقرير المبيعات والمخزون الشامل بنجاح.', 'success')
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in">
      {(isLoadingBatches || isLoadingTransactions) && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#EED5DF] bg-white px-4 py-3 text-xs font-bold text-[#855A6B]" aria-busy="true">
          <Loader2 className="h-4 w-4 animate-spin text-[#B2456E]" />
          جاري تحميل بيانات المخزون والعمليات...
        </div>
      )}

      {/* ── Page Header ── */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#EED5DF] p-5 sm:p-8 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <div className="eyebrow mb-1">
              <Boxes className="w-3.5 h-3.5 text-[#B2456E]" />
              <span>إدارة المستودع والجرد</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-normal text-[#4F1B30] m-0" style={{ fontFamily: 'Cairo, sans-serif' }}>
              المخزن وتتبع دفعات التوريد
            </h1>
            <p className="text-xs text-[#855A6B] m-0 mt-1">
              متابعة كميات المخزون المتوفرة لحظياً، تاريخ ومصادر شحنات التوريد، وحركات الصادر والوارد.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 bg-[#FBF5F6] border border-[#EED5DF] hover:border-[#B2456E] text-[#4F1B30] hover:text-[#B2456E] text-xs font-bold px-3.5 py-2.5 rounded-2xl transition-all cursor-pointer shadow-2xs"
              title="تصدير بيانات المخزون الحالية"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              <span>كشف الجرد (Excel)</span>
            </button>

            <button
              onClick={handleExportFullAuditCsv}
              className="inline-flex items-center gap-2 bg-[#F7E3EA] border border-[#EED5DF] hover:border-[#B2456E] text-[#B2456E] text-xs font-bold px-3.5 py-2.5 rounded-2xl transition-all cursor-pointer shadow-2xs"
              title="تقرير متكامل يوضح المباع والمتبقي ونسبة التصريف لكل صنف ومتغير"
            >
              <Download className="w-4 h-4 text-[#B2456E]" />
              <span>تقرير المبيعات والمخزون الشامل</span>
            </button>

            <button
              onClick={() => handleOpenBatchModal()}
              className="inline-flex items-center gap-2 bg-[#B2456E] hover:bg-[#943459] text-white text-xs font-bold px-5 py-2.5 rounded-2xl transition-all shadow-xs hover:shadow-md cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>تسجيل دفعة توريد جديدة</span>
            </button>
          </div>
        </div>
      </div>

      {/* ── KPI Metric Cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl border border-[#EED5DF] p-4 sm:p-5 shadow-2xs flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#F7E3EA] text-[#B2456E] flex items-center justify-center shrink-0">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] text-[#855A6B] font-bold block">إجمالي القطع بالمخزن</span>
            <strong className="text-xl sm:text-2xl font-black text-[#4F1B30]">{totalItemsCount.toLocaleString('en-US')}</strong>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#EED5DF] p-4 sm:p-5 shadow-2xs flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 border border-emerald-100">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] text-[#855A6B] font-bold block">القيمة الإجمالية للمخزون</span>
            <strong className="text-xl sm:text-2xl font-black text-emerald-800 font-mono">
              {totalValuation.toLocaleString('en-US')} <small className="text-xs font-normal">₪</small>
            </strong>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#EED5DF] p-4 sm:p-5 shadow-2xs flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0 border border-amber-100">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] text-[#855A6B] font-bold block">أصناف قاربت على النفاد</span>
            <strong className="text-xl sm:text-2xl font-black text-amber-700">{lowStockCount}</strong>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#EED5DF] p-4 sm:p-5 shadow-2xs flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0 border border-red-100">
            <XCircle className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] text-[#855A6B] font-bold block">أصناف نفدت بالكامل</span>
            <strong className="text-xl sm:text-2xl font-black text-red-600">{outOfStockCount}</strong>
          </div>
        </div>
      </div>

      {/* ── Tabs Navigation ── */}
      <div className="flex items-center gap-2 border-b border-[#EED5DF] pb-1 overflow-x-auto no-scrollbar">
        <button
          onClick={() => setActiveTab('overview')}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'overview'
              ? 'bg-[#B2456E] text-white shadow-xs'
              : 'bg-white text-[#855A6B] border border-[#EED5DF] hover:border-[#B2456E]'
          }`}
        >
          <Boxes className="w-4 h-4" />
          <span>كشف أرصدة المخزون والأصناف ({filteredProducts.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('sales_analytics')}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'sales_analytics'
              ? 'bg-[#B2456E] text-white shadow-xs'
              : 'bg-white text-[#855A6B] border border-[#EED5DF] hover:border-[#B2456E]'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>إحصائيات وحركة المبيعات ({products.length})</span>
          {totalStoreSoldUnits > 0 && (
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                activeTab === 'sales_analytics' ? 'bg-white/20 text-white' : 'bg-[#F7E3EA] text-[#B2456E]'
              }`}
            >
              {totalStoreSoldUnits} مباعة
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('batches')}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'batches'
              ? 'bg-[#B2456E] text-white shadow-xs'
              : 'bg-white text-[#855A6B] border border-[#EED5DF] hover:border-[#B2456E]'
          }`}
        >
          <Truck className="w-4 h-4" />
          <span>سجل دفعات التوريد والشحنات ({batches.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('ledger')}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'ledger'
              ? 'bg-[#B2456E] text-white shadow-xs'
              : 'bg-white text-[#855A6B] border border-[#EED5DF] hover:border-[#B2456E]'
          }`}
        >
          <History className="w-4 h-4" />
          <span>سجل حركات المخزن (Ledger) ({ledgerTransactions.length})</span>
        </button>
      </div>

      {/* ── Filters Section (Overview Tab) ── */}
      {activeTab === 'overview' && (
        <div className="bg-white rounded-2xl border border-[#EED5DF] p-4 sm:p-5 shadow-xs space-y-4">
          <div className="flex flex-col md:flex-row gap-3">
            {/* Search input */}
            <div className="relative flex-1">
              <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#B2456E]" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="ابحث بالاسم، كود الصنف (SKU)، أو رقم الدفعة..."
                className="w-full bg-[#FBF5F6] border border-[#EED5DF] rounded-xl pr-10 pl-4 py-2.5 text-xs text-[#4F1B30] outline-none focus:border-[#B2456E] focus:bg-white transition-all"
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#855A6B] hover:text-[#4F1B30]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Category Dropdown */}
            <div className="w-full md:w-56">
              <SelectMenu
                value={categoryFilter}
                options={[
                  { value: 'all', label: 'جميع الأقسام' },
                  ...categories.map(c => ({ value: c.id, label: c.name })),
                ]}
                onChange={val => setCategoryFilter(val)}
                variant="admin"
                className="w-full"
                ariaLabel="تصفية حسب القسم"
              />
            </div>

            {/* Sorting Dropdown */}
            <div className="w-full md:w-56">
              <SelectMenu
                value={sortOption}
                options={[
                  { value: 'lowest_stock', label: 'الأقل مخزوناً أولاً (أولوية الشراء)' },
                  { value: 'highest_stock', label: 'الأعلى مخزوناً' },
                  { value: 'newest_batch', label: 'أحدث دفعة توريد' },
                  { value: 'highest_price', label: 'الأعلى سعراً' },
                  { value: 'name', label: 'الاسم أبجدياً' },
                ]}
                onChange={val => setSortOption(val as SortOption)}
                variant="admin"
                className="w-full"
                ariaLabel="ترتيب النتائج"
              />
            </div>
          </div>

          {/* Quick Status Chips */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar text-xs">
            <span className="text-[#855A6B] font-bold shrink-0 ml-1">حالة الرصيد:</span>
            {[
              { id: 'all', label: 'الكل' },
              { id: 'in_stock', label: 'متوفر بكثرة' },
              { id: 'low_stock', label: 'منخفض المخزون ⚠️' },
              { id: 'out_of_stock', label: 'نفد بالكامل ❌' },
              { id: 'has_variants', label: 'أصناف بمتغيرات فقط' },
            ].map(chip => (
              <button
                key={chip.id}
                onClick={() => setStatusFilter(chip.id as StockStatusFilter)}
                className={`px-3 py-1.5 rounded-xl font-bold transition-all shrink-0 cursor-pointer ${
                  statusFilter === chip.id
                    ? 'bg-[#B2456E] text-white shadow-2xs'
                    : 'bg-[#FBF5F6] text-[#855A6B] border border-[#EED5DF] hover:border-[#B2456E]'
                }`}
              >
                {chip.label}
              </button>
            ))}

            <span className="text-[#855A6B] font-bold shrink-0 mr-3 ml-1">تاريخ الدفعة:</span>
            {[
              { id: 'all', label: 'أي وقت' },
              { id: 'today', label: 'وردت اليوم' },
              { id: 'last_7_days', label: 'آخر 7 أيام' },
              { id: 'last_30_days', label: 'آخر 30 يوماً' },
              { id: 'never', label: 'لم تسجل لها دفعات' },
            ].map(d => (
              <button
                key={d.id}
                onClick={() => setDateFilter(d.id as DateFilter)}
                className={`px-3 py-1.5 rounded-xl font-bold transition-all shrink-0 cursor-pointer ${
                  dateFilter === d.id
                    ? 'bg-[#4F1B30] text-white shadow-2xs'
                    : 'bg-[#FBF5F6] text-[#855A6B] border border-[#EED5DF] hover:border-[#4F1B30]'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── TAB 1: Stock Overview Table ── */}
      {activeTab === 'overview' && (
        <div className="bg-white rounded-2xl border border-[#EED5DF] shadow-xs overflow-hidden">
          <div className="w-full overflow-x-auto">
            <table className="w-full text-right border-collapse min-w-[950px] text-xs">
              <thead>
                <tr className="bg-gradient-to-l from-[#B2456E]/10 to-[#F7E3EA] border-b-2 border-[#B2456E]/20 text-[#4F1B30]">
                  <th className="py-3.5 px-4 font-bold">الصنف والقسم</th>
                  <th className="py-3.5 px-4 font-bold">المتغيرات (الأحجام/الألوان)</th>
                  <th className="py-3.5 px-4 font-bold w-28">السعر / التكلفة</th>
                  <th className="py-3.5 px-4 font-bold w-32">القطع المباعة</th>
                  <th className="py-3.5 px-4 font-bold w-36">المخزون المتبقي</th>
                  <th className="py-3.5 px-4 font-bold w-44">آخر دفعة توريد</th>
                  <th className="py-3.5 px-4 font-bold w-36 text-center">إجراءات المستودع</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EED5DF]">
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-[#855A6B]">
                      <Boxes className="w-8 h-8 text-[#B2456E] mx-auto mb-2 opacity-60" />
                      <p className="font-bold text-sm text-[#4F1B30] m-0">لا توجد أصناف مطابقة للفلاتر المحددة</p>
                      <span className="text-[11px]">جرب تغيير فلاتر البحث أو حالة المخزون.</span>
                    </td>
                  </tr>
                ) : (
                  filteredProducts
                    .slice((overviewPage - 1) * overviewPageSize, overviewPage * overviewPageSize)
                    .map(p => {
                    const latestBatch = latestBatchByProduct.get(p.id)
                    const totalStock = p.hasVariants && p.variants && p.variants.length > 0
                      ? p.variants.reduce((acc, v) => acc + (v.stockQuantity || 0), 0)
                      : (p.stockQuantity ?? 0)

                    const isOut = totalStock <= 0
                    const isLow = !isOut && totalStock <= (p.lowStockThreshold ?? 3)

                    return (
                      <tr key={p.id} className="hover:bg-[#FBF5F6]/80 transition-colors align-top">
                        {/* Product info */}
                        <td className="py-4 px-4">
                          <div className="flex items-center gap-3">
                            <img
                              src={p.images[0]?.url || '/viola-icon.svg'}
                              alt=""
                              className={`w-12 h-12 rounded-xl object-cover border border-[#EED5DF] shrink-0 bg-white ${!p.images[0]?.url ? 'object-contain p-1.5' : ''}`}
                            />
                            <div>
                              <strong className="text-sm font-bold text-[#4F1B30] block mb-0.5">{p.name}</strong>
                              <span className="inline-block px-2 py-0.5 rounded-md bg-[#FBF5F6] text-[#855A6B] border border-[#EED5DF] text-[10px]">
                                {getCategoryLabel(p)}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Variants column: Clean Badge with Trigger */}
                        <td className="py-4 px-4">
                          {p.hasVariants && p.variants && p.variants.length > 0 ? (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setInspectingProduct(p)}
                                className="group/btn inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[#EED5DF] bg-[#FBF5F6] hover:bg-[#F7E3EA] hover:border-[#B2456E] transition-all cursor-pointer shadow-2xs"
                                title="عرض وإدارة تفاصيل المقاسات والألوان لهذا الصنف"
                              >
                                <span className="w-2 h-2 rounded-full bg-[#B2456E] group-hover/btn:scale-125 transition-transform" />
                                <span className="text-xs font-bold text-[#4F1B30]">
                                  {p.variants.length} متغيرات
                                </span>
                                <span className="text-[10px] text-[#B2456E] font-bold underline mr-1">
                                  عرض وتعديل
                                </span>
                              </button>
                            </div>
                          ) : (
                            <span className="text-[#855A6B] text-xs inline-flex items-center gap-1.5 py-1 text-gray-500">
                              <span className="w-1.5 h-1.5 rounded-full bg-gray-300" />
                              صنف مفرد
                            </span>
                          )}
                        </td>

                        {/* Price & Cost */}
                        <td className="py-4 px-4">
                          <strong className="text-sm font-bold text-[#4F1B30] block">{p.price} ₪</strong>
                          {p.costPrice ? (
                            <span className="text-[10px] text-[#855A6B] block mt-0.5">التكلفة: {p.costPrice} ₪</span>
                          ) : (
                            <span className="text-[10px] text-gray-400 block mt-0.5">التكلفة: غير محددة</span>
                          )}
                        </td>

                        {/* Sold Quantity */}
                        <td className="py-4 px-4">
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-[#F7E3EA] text-[#B2456E] border border-[#EED5DF]">
                                <ShoppingBag className="w-3.5 h-3.5" />
                                <span>{prodSalesMap.get(p.id)?.soldUnits || 0} قطعة</span>
                              </span>
                            </div>
                            {prodSalesMap.get(p.id)?.revenue ? (
                              <span className="text-[10px] text-emerald-700 font-bold block">
                                {prodSalesMap.get(p.id)?.revenue.toLocaleString()} ₪
                              </span>
                            ) : (
                              <span className="text-[10px] text-gray-400 block">بدون مبيعات</span>
                            )}
                          </div>
                        </td>

                        {/* Stock Quantity */}
                        <td className="py-4 px-4">
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-mono font-bold border ${
                                  isOut
                                    ? 'bg-red-50 text-red-700 border-red-300'
                                    : isLow
                                    ? 'bg-amber-50 text-amber-800 border-amber-300'
                                    : 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                }`}
                              >
                                {isOut ? <XCircle className="w-3.5 h-3.5" /> : isLow ? <AlertTriangle className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                                <span>{totalStock} قطعة</span>
                              </span>
                            </div>
                            <span className="text-[10px] text-[#855A6B] block">
                              حد التنبيه: {p.lowStockThreshold ?? 3}
                            </span>
                          </div>
                        </td>

                        {/* Latest Batch */}
                        <td className="py-4 px-4">
                          {latestBatch ? (
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-1 text-[11px] font-bold text-[#4F1B30]">
                                <Clock className="w-3.5 h-3.5 text-[#B2456E]" />
                                <span>{formatStoreDateTime(latestBatch.receivedAt)}</span>
                              </div>
                              <span className="text-[10px] text-[#855A6B] font-mono block">
                                الدفعة: #{latestBatch.batchNumber}
                              </span>
                              {latestBatch.supplierName && (
                                <span className="text-[10px] text-[#855A6B] block">
                                  المورد: {latestBatch.supplierName}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-[11px] text-[#855A6B] italic">لم تسجل دفعات بعد</span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="py-4 px-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => handleOpenBatchModal(p)}
                              className="px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold transition-all flex items-center gap-1 cursor-pointer shadow-2xs"
                              title="تسجيل دفعة توريد جديدة لهذا الصنف"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>توريد</span>
                            </button>

                            <button
                              onClick={() => {
                                setAdjustingProduct(p)
                                setAdjustingVariant(null)
                                setAdjustedStock(String(p.stockQuantity ?? 0))
                              }}
                              className="p-1.5 rounded-xl border border-[#EED5DF] text-[#855A6B] hover:text-[#B2456E] hover:bg-[#F7E3EA] transition-all cursor-pointer"
                              title="تعديل يدوي للرصيد"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>

          <Pagination
            currentPage={overviewPage}
            totalItems={filteredProducts.length}
            pageSize={overviewPageSize}
            onPageChange={setOverviewPage}
            onPageSizeChange={setOverviewPageSize}
          />
        </div>
      )}

      {/* ── TAB 1.5: Detailed Sales & Stock Analytics ── */}
      {activeTab === 'sales_analytics' && (
        <div className="space-y-5 animate-fade-in">
          {/* Analytics Summary Banner */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-gradient-to-br from-[#F7E3EA] to-white rounded-2xl border border-[#EED5DF] p-4 sm:p-5 shadow-2xs">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-[#855A6B]">إجمالي القطع المباعة</span>
                <div className="w-8 h-8 rounded-lg bg-[#B2456E]/10 text-[#B2456E] flex items-center justify-center">
                  <ShoppingBag className="w-4 h-4" />
                </div>
              </div>
              <div className="flex items-baseline gap-2">
                <strong className="text-2xl sm:text-3xl font-black text-[#B2456E] font-mono">
                  {totalStoreSoldUnits.toLocaleString('en-US')}
                </strong>
                <span className="text-xs text-[#855A6B]">قطعة تم بيعها</span>
              </div>
              <span className="text-[11px] text-[#943459] font-medium block mt-1">
                من واقع الطلبات المؤكدة والنشطة
              </span>
            </div>

            <div className="bg-gradient-to-br from-emerald-50/60 to-white rounded-2xl border border-emerald-100 p-4 sm:p-5 shadow-2xs">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-emerald-900">إجمالي عوائد المبيعات</span>
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <TrendingUp className="w-4 h-4" />
                </div>
              </div>
              <div className="flex items-baseline gap-1">
                <strong className="text-2xl sm:text-3xl font-black text-emerald-700 font-mono">
                  {totalStoreRevenue.toLocaleString('en-US')}
                </strong>
                <span className="text-xs font-bold text-emerald-900">₪</span>
              </div>
              <span className="text-[11px] text-emerald-700/80 font-medium block mt-1">
                قيمة البضائع المباعة بالفعل
              </span>
            </div>

            <div className="bg-gradient-to-br from-amber-50/60 to-white rounded-2xl border border-amber-100 p-4 sm:p-5 shadow-2xs">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-amber-900">معدل تصريف المخزون</span>
                <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center">
                  <Percent className="w-4 h-4" />
                </div>
              </div>
              <div className="flex items-baseline gap-1">
                <strong className="text-2xl sm:text-3xl font-black text-amber-800 font-mono">
                  %{overallTurnoverPercent}
                </strong>
                <span className="text-xs text-amber-900">نسبة التصريف</span>
              </div>
              <div className="w-full bg-amber-100 rounded-full h-1.5 mt-2 overflow-hidden">
                <div
                  className="bg-amber-600 h-full rounded-full transition-all"
                  style={{ width: `${Math.min(100, overallTurnoverPercent)}%` }}
                />
              </div>
            </div>

            <div className="bg-gradient-to-br from-indigo-50/60 to-white rounded-2xl border border-indigo-100 p-4 sm:p-5 shadow-2xs">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-indigo-900">المتبقي الجاهز للتسليم</span>
                <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
                  <Boxes className="w-4 h-4" />
                </div>
              </div>
              <div className="flex items-baseline gap-2">
                <strong className="text-2xl sm:text-3xl font-black text-indigo-900 font-mono">
                  {totalItemsCount.toLocaleString('en-US')}
                </strong>
                <span className="text-xs text-indigo-700">قطعة حية بالمخزن</span>
              </div>
              <span className="text-[11px] text-indigo-600 font-medium block mt-1">
                عبر {products.length} صنف مسجل
              </span>
            </div>
          </div>

          {/* Analytics Filters Toolbar */}
          <div className="bg-white rounded-2xl border border-[#EED5DF] p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex flex-col md:flex-row gap-3">
              {/* Search Input */}
              <div className="relative flex-1">
                <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#B2456E]" />
                <input
                  value={analyticsSearch}
                  onChange={e => {
                    setAnalyticsSearch(e.target.value)
                    setAnalyticsPage(1)
                  }}
                  placeholder="ابحث في إحصائيات الأصناف (الاسم، SKU، أو القسم)..."
                  className="w-full bg-[#FBF5F6] border border-[#EED5DF] rounded-xl pr-10 pl-4 py-2.5 text-xs text-[#4F1B30] outline-none focus:border-[#B2456E] focus:bg-white transition-all"
                />
                {analyticsSearch && (
                  <button
                    onClick={() => setAnalyticsSearch('')}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#855A6B] hover:text-[#4F1B30]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Category Filter */}
              <div className="w-full md:w-48">
                <SelectMenu
                  value={analyticsCategory}
                  onChange={val => {
                    setAnalyticsCategory(val)
                    setAnalyticsPage(1)
                  }}
                  options={[
                    { value: 'all', label: 'كافة الأقسام' },
                    ...categories.map(c => ({ value: c.id, label: c.name })),
                  ]}
                />
              </div>

              {/* Velocity Filter */}
              <div className="w-full md:w-48">
                <SelectMenu
                  value={analyticsVelocity}
                  onChange={val => {
                    setAnalyticsVelocity(val as AnalyticsVelocityFilter)
                    setAnalyticsPage(1)
                  }}
                  options={[
                    { value: 'all', label: 'كافة حركات الطلب' },
                    { value: 'fast', label: '🔥 الأكثر طلباً وسريع الحركة' },
                    { value: 'medium', label: '⚡ حركة اعتيادية' },
                    { value: 'stagnant', label: '💤 راكد / بدون مبيعات' },
                  ]}
                />
              </div>

              {/* Stock Status Filter */}
              <div className="w-full md:w-48">
                <SelectMenu
                  value={analyticsStockStatus}
                  onChange={val => {
                    setAnalyticsStockStatus(val as AnalyticsStockStatusFilter)
                    setAnalyticsPage(1)
                  }}
                  options={[
                    { value: 'all', label: 'حالة المخزون (الكل)' },
                    { value: 'healthy', label: '🟢 متوفر ومستقر' },
                    { value: 'low_stock', label: '🟡 قارب على النفاد' },
                    { value: 'out_of_stock', label: '🔴 نفد بالكامل' },
                  ]}
                />
              </div>

              {/* Sort Options */}
              <div className="w-full md:w-52">
                <SelectMenu
                  value={analyticsSort}
                  onChange={val => {
                    setAnalyticsSort(val as AnalyticsSort)
                    setAnalyticsPage(1)
                  }}
                  options={[
                    { value: 'top_sold', label: 'الأكثر مبيعاً (الأعلى قطعاً)' },
                    { value: 'lowest_remaining', label: 'الأقل مخزوناً (للتنبيه)' },
                    { value: 'highest_revenue', label: 'الأعلى إيراداً مالياً (₪)' },
                    { value: 'highest_turnover', label: 'الأعلى في نسبة التصريف %' },
                    { value: 'lowest_sold', label: 'الأقل مبيعاً (الأصناف الراكدة)' },
                  ]}
                />
              </div>
            </div>
          </div>

          {/* Analytics Table View */}
          <div className="bg-white rounded-2xl border border-[#EED5DF] shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-[#EED5DF] bg-[#FBF5F6] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-serif text-base font-bold text-[#4F1B30] m-0">
                  كشف حركة الأصناف والمبيعات والمخزون المتبقي
                </h3>
                <p className="text-xs text-[#855A6B] m-0 mt-0.5">
                  مقارنة فورية بين كميات القطع المباعة والمتبقية بالمستودع لكل صنف ومتغير
                </p>
              </div>
              <button
                onClick={handleExportFullAuditCsv}
                className="inline-flex items-center gap-2 bg-white border border-[#EED5DF] hover:border-[#B2456E] text-[#4F1B30] hover:text-[#B2456E] text-xs font-bold px-3.5 py-2 rounded-xl transition-all shadow-2xs self-start sm:self-auto cursor-pointer"
              >
                <Download className="w-4 h-4 text-[#B2456E]" />
                <span>تصدير التقرير التحليلي (CSV)</span>
              </button>
            </div>

            <div className="w-full overflow-x-auto">
              <table className="w-full text-right border-collapse min-w-[1000px] text-xs">
                <thead>
                  <tr className="bg-gradient-to-l from-[#B2456E]/10 to-[#F7E3EA] border-b-2 border-[#B2456E]/20 text-[#4F1B30]">
                    <th className="py-3.5 px-4 font-bold">الصنف والمعلومات</th>
                    <th className="py-3.5 px-4 font-bold w-36 text-center">المتبقي بالمخزن</th>
                    <th className="py-3.5 px-4 font-bold w-36 text-center">القطع المباعة</th>
                    <th className="py-3.5 px-4 font-bold w-56">مؤشر التصريف [المباع | المتبقي]</th>
                    <th className="py-3.5 px-4 font-bold w-32">عوائد المبيعات</th>
                    <th className="py-3.5 px-4 font-bold w-28 text-center">حركة الطلب</th>
                    <th className="py-3.5 px-4 font-bold w-36 text-center">إجراءات سريعة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EED5DF]">
                  {filteredSalesAnalytics.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-[#855A6B]">
                        <BarChart3 className="w-8 h-8 text-[#B2456E] mx-auto mb-2 opacity-60" />
                        <p className="font-bold text-sm text-[#4F1B30] m-0">لا توجد بيانات مطابقة لمعايير البحث</p>
                        <span className="text-[11px]">جرب تخفيف الفلاتر أو البحث باسم صنف آخر.</span>
                      </td>
                    </tr>
                  ) : (
                    filteredSalesAnalytics
                      .slice((analyticsPage - 1) * analyticsPageSize, analyticsPage * analyticsPageSize)
                      .map(item => {
                        const p = item.product
                        const isExpanded = !!analyticsExpandedVariants[p.id]

                        return (
                          <Fragment key={p.id}>
                            <tr className="hover:bg-[#FBF5F6]/80 transition-colors align-top">
                              {/* Product Info */}
                              <td className="py-4 px-4">
                                <div className="flex items-center gap-3">
                                  <img
                                    src={p.images[0]?.url || '/viola-icon.svg'}
                                    alt=""
                                    className={`w-12 h-12 rounded-xl object-cover border border-[#EED5DF] shrink-0 bg-white ${!p.images[0]?.url ? 'object-contain p-1.5' : ''}`}
                                  />
                                  <div>
                                    <strong className="text-sm font-bold text-[#4F1B30] block mb-0.5">{p.name}</strong>
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span className="inline-block px-2 py-0.5 rounded-md bg-[#FBF5F6] text-[#855A6B] border border-[#EED5DF] text-[10px]">
                                        {getCategoryLabel(p)}
                                      </span>
                                      {p.hasVariants && p.variants && p.variants.length > 0 && (
                                        <button
                                          onClick={() => toggleAnalyticsVariantExpand(p.id)}
                                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#B2456E] hover:underline cursor-pointer"
                                        >
                                          <span>{p.variants.length} متغيرات</span>
                                          {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </td>

                              {/* Remaining Stock */}
                              <td className="py-4 px-4 text-center">
                                <span
                                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-mono font-bold border ${
                                    item.stockStatus === 'out_of_stock'
                                      ? 'bg-red-50 text-red-700 border-red-300'
                                      : item.stockStatus === 'low_stock'
                                      ? 'bg-amber-50 text-amber-800 border-amber-300'
                                      : 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                  }`}
                                >
                                  {item.stockStatus === 'out_of_stock' ? (
                                    <XCircle className="w-3.5 h-3.5" />
                                  ) : item.stockStatus === 'low_stock' ? (
                                    <AlertTriangle className="w-3.5 h-3.5" />
                                  ) : (
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                  )}
                                  <span>{item.remainingUnits} قطعة</span>
                                </span>
                                <span className="text-[10px] text-[#855A6B] block mt-1">
                                  {item.stockStatus === 'out_of_stock'
                                    ? 'غير متوفر حالياً'
                                    : item.stockStatus === 'low_stock'
                                    ? 'مخزون منخفض'
                                    : 'متوفر ومستقر'}
                                </span>
                              </td>

                              {/* Sold Stock */}
                              <td className="py-4 px-4 text-center">
                                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-mono font-bold bg-[#F7E3EA] text-[#B2456E] border border-[#EED5DF]">
                                  <ShoppingBag className="w-3.5 h-3.5" />
                                  <span>{item.soldUnits} قطعة</span>
                                </span>
                                <span className="text-[10px] text-[#855A6B] block mt-1">
                                  إجمالي ما تم بيعه
                                </span>
                              </td>

                              {/* Visual Dual Progress Bar */}
                              <td className="py-4 px-4">
                                <div className="space-y-1.5">
                                  <div className="flex items-center justify-between text-[11px] font-mono">
                                    <span className="text-[#B2456E] font-bold">المباع: %{item.turnoverRate}</span>
                                    <span className="text-emerald-700 font-bold">المتبقي: %{100 - item.turnoverRate}</span>
                                  </div>
                                  <div
                                    className="w-full bg-emerald-100 rounded-full h-3 overflow-hidden flex border border-gray-200"
                                    title={`المباع: ${item.soldUnits} (${item.turnoverRate}%) | المتبقي: ${item.remainingUnits} (${100 - item.turnoverRate}%)`}
                                  >
                                    <div
                                      className="bg-gradient-to-r from-[#B2456E] to-[#E53E5C] h-full transition-all duration-500 rounded-l-full"
                                      style={{ width: `${item.turnoverRate}%` }}
                                    />
                                    <div
                                      className="bg-emerald-400/80 h-full transition-all duration-500 rounded-r-full"
                                      style={{ width: `${100 - item.turnoverRate}%` }}
                                    />
                                  </div>
                                  <div className="flex items-center justify-between text-[10px] text-[#855A6B]">
                                    <span>إجمالي الدورة: {item.totalCirculation} ق</span>
                                    <span>السعر: {p.price} ₪</span>
                                  </div>
                                </div>
                              </td>

                              {/* Sales Revenue */}
                              <td className="py-4 px-4">
                                <strong className="text-sm font-bold text-emerald-800 font-mono block">
                                  {item.revenue.toLocaleString('en-US')} ₪
                                </strong>
                                <span className="text-[10px] text-[#855A6B] block mt-0.5">
                                  من المبيعات المؤكدة
                                </span>
                              </td>

                              {/* Velocity Badge */}
                              <td className="py-4 px-4 text-center">
                                {item.velocity === 'fast' ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-[#B2456E] border border-rose-200 shadow-2xs">
                                    <Flame className="w-3.5 h-3.5 text-[#B2456E] animate-pulse" />
                                    <span>سريع الطلب</span>
                                  </span>
                                ) : item.velocity === 'medium' ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                    <Zap className="w-3 h-3 text-amber-600" />
                                    <span>حركة عادية</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-gray-50 text-gray-500 border border-gray-200">
                                    <span>راكد / جديد</span>
                                  </span>
                                )}
                              </td>

                              {/* Quick Actions */}
                              <td className="py-4 px-4 text-center">
                                <div className="flex items-center justify-center gap-1.5">
                                  <button
                                    onClick={() => handleOpenBatchModal(p)}
                                    className="px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold transition-all flex items-center gap-1 cursor-pointer shadow-2xs"
                                    title="تسجيل توريد فوري"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                    <span>توريد</span>
                                  </button>
                                  <button
                                    onClick={() => {
                                      setAdjustingProduct(p)
                                      setAdjustingVariant(null)
                                      setAdjustedStock(String(p.stockQuantity ?? 0))
                                    }}
                                    className="p-1.5 rounded-xl border border-[#EED5DF] text-[#855A6B] hover:text-[#B2456E] hover:bg-[#F7E3EA] transition-all cursor-pointer"
                                    title="تسوية رصيد الصنف"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>

                            {/* Expandable Variants Breakdown Sub-Table */}
                            {isExpanded && item.variantsStats.length > 0 && (
                              <tr className="bg-[#FBF5F6]/50">
                                <td colSpan={7} className="p-4 sm:pr-14">
                                  <div className="bg-white rounded-2xl border border-[#EED5DF] p-4 shadow-2xs space-y-3">
                                    <div className="flex items-center justify-between border-b border-[#EED5DF] pb-2">
                                      <span className="font-bold text-xs text-[#4F1B30] flex items-center gap-2">
                                        <Layers className="w-4 h-4 text-[#B2456E]" />
                                        <span>تفاصيل حركة المتغيرات لـ «{p.name}»:</span>
                                      </span>
                                      <span className="text-[11px] text-[#855A6B]">
                                        {item.variantsStats.length} متغير مسجل
                                      </span>
                                    </div>

                                    <div className="overflow-x-auto">
                                      <table className="w-full text-right border-collapse text-xs">
                                        <thead>
                                          <tr className="border-b border-[#EED5DF] text-[#855A6B] text-[11px]">
                                            <th className="py-2 px-3 font-bold">المتغير / المقاس / اللون</th>
                                            <th className="py-2 px-3 font-bold w-24">رمز SKU</th>
                                            <th className="py-2 px-3 font-bold w-28 text-center">المتبقي</th>
                                            <th className="py-2 px-3 font-bold w-28 text-center">المباع</th>
                                            <th className="py-2 px-3 font-bold w-44">نسبة التصريف</th>
                                            <th className="py-2 px-3 font-bold w-28">الإيراد</th>
                                            <th className="py-2 px-3 font-bold w-24 text-center">تسوية</th>
                                          </tr>
                                        </thead>
                                        <tbody className="divide-y divide-[#EED5DF]/60">
                                          {item.variantsStats.map(vStat => (
                                            <tr key={vStat.variant.id} className="hover:bg-[#FBF5F6]/60 transition-colors">
                                              <td className="py-2.5 px-3">
                                                <div className="flex items-center gap-2">
                                                  {vStat.variant.colorHex && (
                                                    <span
                                                      className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0"
                                                      style={{ backgroundColor: vStat.variant.colorHex }}
                                                    />
                                                  )}
                                                  <span className="font-bold text-[#4F1B30]">{vStat.variant.title}</span>
                                                </div>
                                              </td>
                                              <td className="py-2.5 px-3 font-mono text-gray-400">
                                                {vStat.variant.sku || '—'}
                                              </td>
                                              <td className="py-2.5 px-3 text-center">
                                                <span
                                                  className={`inline-flex items-center px-2 py-0.5 rounded-full font-mono font-bold text-[11px] border ${
                                                    vStat.isOut
                                                      ? 'bg-red-50 text-red-700 border-red-200'
                                                      : vStat.isLow
                                                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                                                      : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                                  }`}
                                                >
                                                  {vStat.remainingUnits} ق
                                                </span>
                                              </td>
                                              <td className="py-2.5 px-3 text-center">
                                                <span className="inline-flex items-center px-2 py-0.5 rounded-full font-mono font-bold text-[11px] bg-[#F7E3EA] text-[#B2456E] border border-[#EED5DF]">
                                                  {vStat.soldUnits} ق
                                                </span>
                                              </td>
                                              <td className="py-2.5 px-3">
                                                <div className="space-y-1">
                                                  <div className="flex items-center justify-between text-[10px] font-mono">
                                                    <span className="text-[#B2456E] font-bold">%{vStat.turnoverRate}</span>
                                                    <span className="text-gray-500">{vStat.totalCirculation} ق إجمالي</span>
                                                  </div>
                                                  <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden flex border border-gray-200">
                                                    <div
                                                      className="bg-[#B2456E] h-full rounded-l-full"
                                                      style={{ width: `${vStat.turnoverRate}%` }}
                                                    />
                                                    <div
                                                      className="bg-emerald-400 h-full rounded-r-full"
                                                      style={{ width: `${100 - vStat.turnoverRate}%` }}
                                                    />
                                                  </div>
                                                </div>
                                              </td>
                                              <td className="py-2.5 px-3 font-mono font-bold text-emerald-800">
                                                {vStat.revenue.toLocaleString('en-US')} ₪
                                              </td>
                                              <td className="py-2.5 px-3 text-center">
                                                <button
                                                  onClick={() => {
                                                    setAdjustingProduct(p)
                                                    setAdjustingVariant(vStat.variant)
                                                    setAdjustedStock(String(vStat.remainingUnits))
                                                  }}
                                                  className="p-1 rounded-lg border border-[#EED5DF] hover:border-[#B2456E] hover:text-[#B2456E] text-[#855A6B] transition-all cursor-pointer"
                                                  title="تعديل رصيد هذا المتغير"
                                                >
                                                  <Edit2 className="w-3 h-3" />
                                                </button>
                                              </td>
                                            </tr>
                                          ))}
                                        </tbody>
                                      </table>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        )
                      })
                  )}
                </tbody>
              </table>
            </div>

            <Pagination
              currentPage={analyticsPage}
              totalItems={filteredSalesAnalytics.length}
              pageSize={analyticsPageSize}
              onPageChange={setAnalyticsPage}
              onPageSizeChange={setAnalyticsPageSize}
            />
          </div>
        </div>
      )}

      {/* ── TAB 2: Inward Batches History ── */}
      {activeTab === 'batches' && (
        <div className="bg-white rounded-2xl border border-[#EED5DF] shadow-xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-[#EED5DF] bg-[#FBF5F6] flex items-center justify-between">
            <div>
              <h3 className="font-serif text-base font-bold text-[#4F1B30] m-0">سجل دفعات التوريد والشحنات المستلمة</h3>
              <p className="text-xs text-[#855A6B] m-0 mt-0.5">أرشيف زمني لكافة كميات البضائع التي تم استلامها وتوريدها للمخزن</p>
            </div>
            <button
              onClick={() => handleOpenBatchModal()}
              className="px-4 py-2 rounded-xl bg-[#B2456E] text-white text-xs font-bold hover:bg-[#943459] transition-all flex items-center gap-1.5 shadow-2xs"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة دفعة</span>
            </button>
          </div>

          <div className="w-full overflow-x-auto">
            <table className="w-full text-right border-collapse min-w-[850px] text-xs">
              <thead>
                <tr className="bg-[#FBF5F6] border-b border-[#EED5DF] text-[#4F1B30]">
                  <th className="py-3 px-4 font-bold">رقم الدفعة</th>
                  <th className="py-3 px-4 font-bold">اسم الصنف</th>
                  <th className="py-3 px-4 font-bold">المتغير المورد</th>
                  <th className="py-3 px-4 font-bold w-24">الكمية</th>
                  <th className="py-3 px-4 font-bold w-28">سعر التكلفة</th>
                  <th className="py-3 px-4 font-bold">المورد / المصدر</th>
                  <th className="py-3 px-4 font-bold">تاريخ الاستلام</th>
                  <th className="py-3 px-4 font-bold">ملاحظات</th>
                  <th className="py-3 px-4 font-bold text-center">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EED5DF]">
                {batches.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-[#855A6B]">
                      <Truck className="w-8 h-8 text-[#B2456E] mx-auto mb-2 opacity-60" />
                      <p className="font-bold text-sm text-[#4F1B30] m-0">لم تسجل أي دفعات توريد حتى الآن</p>
                      <span className="text-[11px]">اضغط على «تسجيل دفعة توريد جديدة» لبدء توثيق استلام البضائع.</span>
                    </td>
                  </tr>
                ) : (
                  batches
                    .slice((batchesPage - 1) * batchesPageSize, batchesPage * batchesPageSize)
                    .map(b => {
                      const liveProd = productById.get(b.productId)
                      const liveVar = b.variantId ? liveProd?.variants?.find(v => v.id === b.variantId) : undefined
                      return (
                    <tr key={b.id} className="hover:bg-[#FBF5F6]/60 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-[#B2456E]">
                        #{b.batchNumber}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-[#4F1B30]">
                        {liveProd?.name || b.productName}
                      </td>
                      <td className="py-3.5 px-4 text-[#855A6B]">
                        <span className="inline-flex items-center gap-1.5">
                          {liveVar?.colorHex && (
                            <span className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0" style={{ backgroundColor: liveVar.colorHex }} />
                          )}
                          <span>{liveVar?.title || b.variantTitle || 'صنف كامل / أساسي'}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-emerald-700">
                        +{b.quantityReceived} ق
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[#4F1B30]">
                        {b.unitCost ? `${b.unitCost} ₪` : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-[#855A6B]">
                        {b.supplierName || '—'}
                      </td>
                      <td className="py-3.5 px-4 text-[#855A6B] whitespace-nowrap">
                                  {formatStoreDateTime(b.receivedAt)}
                      </td>
                      <td className="py-3.5 px-4 text-[#855A6B] max-w-44 truncate">
                        {b.notes || '—'}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <button
                          onClick={() => void handleDeleteBatch(b)}
                          disabled={Boolean(productById.get(b.productId) && b.quantityRemaining > 0)}
                          className="w-8 h-8 rounded-lg border border-red-200 text-red-500 hover:bg-red-50 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                          title={productById.get(b.productId) && b.quantityRemaining > 0 ? 'لا يمكن حذف دفعة فيها رصيد' : 'حذف سجل الدفعة'}
                        >
                          <Trash2 className="w-3.5 h-3.5 mx-auto" />
                        </button>
                      </td>
                    </tr>
                      )
                    })
                )}
              </tbody>
            </table>
          </div>

          <Pagination
            currentPage={batchesPage}
            totalItems={batches.length}
            pageSize={batchesPageSize}
            onPageChange={setBatchesPage}
            onPageSizeChange={setBatchesPageSize}
          />
        </div>
      )}

      {/* ── TAB 3: Inventory Ledger / Transactions ── */}
      {activeTab === 'ledger' && (
        <div className="bg-white rounded-2xl border border-[#EED5DF] shadow-xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-[#EED5DF] bg-[#FBF5F6]">
            <h3 className="font-serif text-base font-bold text-[#4F1B30] m-0">سجل قيود وحركات المخزن (Inventory Ledger)</h3>
            <p className="text-xs text-[#855A6B] m-0 mt-0.5">توثيق دقيق لكل عملية إضافة أو خصم تمت في النظام</p>
          </div>

          <div className="w-full overflow-x-auto">
            <table className="w-full text-right border-collapse min-w-[750px] text-xs">
              <thead>
                <tr className="bg-[#FBF5F6] border-b border-[#EED5DF] text-[#4F1B30]">
                  <th className="py-3 px-4 font-bold">التاريخ والوقت</th>
                  <th className="py-3 px-4 font-bold">الصنف</th>
                  <th className="py-3 px-4 font-bold">نوع الحركة</th>
                  <th className="py-3 px-4 font-bold w-24">الكمية</th>
                  <th className="py-3 px-4 font-bold w-28">الرصيد بعدها</th>
                  <th className="py-3 px-4 font-bold">السبب / الملاحظة</th>
                  <th className="py-3 px-4 font-bold">المسؤول</th>
                  <th className="py-3 px-4 font-bold text-center">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EED5DF]">
                {ledgerTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-[#855A6B]">
                      <History className="w-8 h-8 text-[#B2456E] mx-auto mb-2 opacity-60" />
                      <p className="font-bold text-sm text-[#4F1B30] m-0">لا توجد حركات مسجلة في دفتر الأستاذ</p>
                    </td>
                  </tr>
                ) : (
                  ledgerTransactions
                    .slice((ledgerPage - 1) * ledgerPageSize, ledgerPage * ledgerPageSize)
                    .map(t => {
                      const liveProd = productById.get(t.productId)
                      const isDerivedSale = t.id.startsWith('derived-sale-')
                      const liveVar = t.variantId ? liveProd?.variants?.find(v => v.id === t.variantId) : undefined
                      const displayVarTitle = liveVar?.title || t.variantTitle
                      return (
                    <tr key={t.id} className="hover:bg-[#FBF5F6]/60 transition-colors">
                      <td className="py-3.5 px-4 text-[#855A6B] whitespace-nowrap">
                                                {formatStoreDateTime(t.createdAt)}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-[#4F1B30]">
                        <span>{liveProd?.name || t.productName}</span>
                        {displayVarTitle && (
                          <span className="inline-flex items-center gap-1 text-[#B2456E] font-normal mr-1">
                            ({liveVar?.colorHex && (
                              <span className="w-2 h-2 rounded-full border border-black/20 inline-block" style={{ backgroundColor: liveVar.colorHex }} />
                            )}
                            {displayVarTitle})
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          t.type === 'inward_batch'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : t.type === 'order_sale'
                            ? 'bg-blue-50 text-blue-700 border border-blue-200'
                            : t.type === 'order_cancel'
                            ? 'bg-violet-50 text-violet-700 border border-violet-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}>
                          {t.type === 'inward_batch' ? 'توريد بضاعة' : t.type === 'order_sale' ? 'بيع لطلب' : t.type === 'order_cancel' ? 'إرجاع بعد إلغاء' : 'تسوية جرد'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold">
                        <span className={t.quantityChange > 0 ? 'text-emerald-700' : 'text-red-600'}>
                          {t.quantityChange > 0 ? `+${t.quantityChange}` : t.quantityChange}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-[#4F1B30]">
                        {isDerivedSale ? <span className="text-[#855A6B]">غير متاح</span> : `${t.balanceAfter} ق`}
                      </td>
                      <td className="py-3.5 px-4 text-[#855A6B]">
                        {t.reason || '—'}
                      </td>
                      <td className="py-3.5 px-4 text-[#855A6B]">
                        {t.createdBy || 'النظام'}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <button
                          onClick={() => { if (!isDerivedSale) void handleDeleteTransaction(t) }}
                          disabled={isDerivedSale || Boolean(liveProd && (t.type === 'order_sale' || t.type === 'order_cancel'))}
                          className="w-8 h-8 rounded-lg border border-red-200 text-red-500 hover:bg-red-50 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                          title={isDerivedSale ? 'سجل بيع مستخرج من الطلب للعرض فقط' : liveProd && (t.type === 'order_sale' || t.type === 'order_cancel') ? 'حركة بيع محمية' : 'حذف الحركة من السجل'}
                        >
                          <Trash2 className="w-3.5 h-3.5 mx-auto" />
                        </button>
                      </td>
                    </tr>
                      )
                    })
                )}
              </tbody>
            </table>
          </div>

          <Pagination
            currentPage={ledgerPage}
            totalItems={ledgerTransactions.length}
            pageSize={ledgerPageSize}
            onPageChange={setLedgerPage}
            onPageSizeChange={setLedgerPageSize}
          />
        </div>
      )}

      {/* ── Modal: Receive New Batch ── */}
      {showBatchModal && (
        <Modal onClose={() => !submittingBatch && setShowBatchModal(false)} size="md">
          <form onSubmit={handleSubmitBatch} className="p-6 sm:p-8 space-y-4">
            <div className="flex items-center justify-between border-b border-[#EED5DF] pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-200">
                  <Truck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-serif text-lg font-bold text-[#4F1B30] m-0">تسجيل دفعة توريد جديدة</h3>
                  <p className="text-xs text-[#855A6B] m-0 mt-0.5">إضافة بضاعة للمستودع وزيادة رصيد الصنف</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowBatchModal(false)}
                className="w-8 h-8 rounded-xl border border-[#EED5DF] flex items-center justify-center text-[#855A6B] hover:bg-[#F7E3EA]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Select Product */}
            <div>
              <label className="block text-xs font-bold text-[#4F1B30] mb-1.5">
                الصنف المستلم <span className="text-red-500">*</span>
              </label>
              <SelectMenu
                value={selectedProductForBatch?.id || ''}
                options={products.map(p => ({ value: p.id, label: p.name }))}
                onChange={pId => {
                  const found = products.find(p => p.id === pId) || null
                  setSelectedProductForBatch(found)
                  setSelectedVariantIdForBatch('')
                  if (found) setBatchDraft(d => ({ ...d, unitCost: String(found.costPrice || '') }))
                }}
                variant="admin"
                className="w-full"
                ariaLabel="اختر الصنف"
              />
            </div>

            {/* Select Variant (if product has variants) */}
            {selectedProductForBatch?.hasVariants && selectedProductForBatch.variants && selectedProductForBatch.variants.length > 0 && (
              <div>
                <label className="block text-xs font-bold text-[#4F1B30] mb-1.5">
                  المتغير المحدد (الحجم / اللون) <span className="text-red-500">*</span>
                </label>
                <SelectMenu
                  value={selectedVariantIdForBatch}
                  options={[
                    { value: '', label: 'اختر المتغير المورد...' },
                    ...selectedProductForBatch.variants.map(v => ({
                      value: v.id,
                      label: `${v.title} (الرصيد الحالي: ${v.stockQuantity || 0})`,
                    })),
                  ]}
                  onChange={vId => {
                    setSelectedVariantIdForBatch(vId)
                    const v = selectedProductForBatch.variants?.find(item => item.id === vId)
                    if (v && v.costPrice) setBatchDraft(d => ({ ...d, unitCost: String(v.costPrice) }))
                  }}
                  variant="admin"
                  className="w-full"
                  ariaLabel="اختر المتغير"
                />
              </div>
            )}

            {/* Quantity & Unit Cost */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#4F1B30] mb-1.5">
                  الكمية الموردة <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={batchDraft.quantity}
                  onChange={e => setBatchDraft(d => ({ ...d, quantity: e.target.value }))}
                  placeholder="مثال: 50"
                  className="w-full bg-[#FBF5F6] border border-[#EED5DF] rounded-xl px-3 py-2 text-xs font-mono font-bold text-[#4F1B30] outline-none focus:border-[#B2456E]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#4F1B30] mb-1.5">
                  سعر التكلفة للقطعة (₪)
                </label>
                <input
                  type="number"
                  min="0"
                  value={batchDraft.unitCost}
                  onChange={e => setBatchDraft(d => ({ ...d, unitCost: e.target.value }))}
                  placeholder="مثال: 85"
                  className="w-full bg-[#FBF5F6] border border-[#EED5DF] rounded-xl px-3 py-2 text-xs font-mono text-[#4F1B30] outline-none focus:border-[#B2456E]"
                />
              </div>
            </div>

            {/* Batch Number & Date */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#4F1B30] mb-1.5">
                  رقم الدفعة / الشحنة <span className="text-red-500">*</span>
                </label>
                <input
                  required
                  value={batchDraft.batchNumber}
                  onChange={e => setBatchDraft(d => ({ ...d, batchNumber: e.target.value }))}
                  placeholder="رقم الدفعة"
                  dir="ltr"
                  className="w-full bg-[#FBF5F6] border border-[#EED5DF] rounded-xl px-3 py-2 text-xs font-mono text-[#4F1B30] outline-none focus:border-[#B2456E]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#4F1B30] mb-1.5">
                  تاريخ الاستلام <span className="text-red-500">*</span>
                </label>
                <CustomDatePicker
                  value={batchDraft.receivedAt}
                  onChange={v => setBatchDraft(d => ({ ...d, receivedAt: v ?? '' }))}
                  placeholder="اختر تاريخ الاستلام"
                />
              </div>
            </div>

            {/* Supplier Name */}
            <div>
              <label className="block text-xs font-bold text-[#4F1B30] mb-1.5">
                المورد أو المصدر <span className="text-[#855A6B] font-normal">(اختياري)</span>
              </label>
              <input
                value={batchDraft.supplierName}
                onChange={e => setBatchDraft(d => ({ ...d, supplierName: e.target.value }))}
                placeholder="اسم شركة التوريد أو التاجر"
                className="w-full bg-[#FBF5F6] border border-[#EED5DF] rounded-xl px-3.5 py-2 text-xs text-[#4F1B30] outline-none focus:border-[#B2456E]"
              />
            </div>

            {/* Notes */}
            <div>
              <label className="block text-xs font-bold text-[#4F1B30] mb-1.5">
                ملاحظات الشحنة
              </label>
              <textarea
                rows={2}
                value={batchDraft.notes}
                onChange={e => setBatchDraft(d => ({ ...d, notes: e.target.value }))}
                placeholder="رقم الفاتورة الورقية، الجودة، أو أي ملاحظات أخرى..."
                className="w-full bg-[#FBF5F6] border border-[#EED5DF] rounded-xl px-3.5 py-2 text-xs text-[#4F1B30] outline-none focus:border-[#B2456E] resize-none"
              />
            </div>

            {/* Submit */}
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#EED5DF]">
              <button
                type="button"
                onClick={() => setShowBatchModal(false)}
                disabled={submittingBatch}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-[#855A6B] hover:bg-[#F7E3EA]"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={submittingBatch}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white transition-all shadow-xs disabled:opacity-50"
              >
                {submittingBatch ? 'جارٍ تسجيل الدفعة...' : 'تسجيل واستلام الدفعة'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ── Modal: Quick Stock Adjustment ── */}
      {adjustingProduct && (
        <Modal onClose={() => !submittingAdjustment && setAdjustingProduct(null)} size="sm">
          <form onSubmit={handleSubmitAdjustment} className="p-6 sm:p-7 space-y-4">
            <div className="flex items-center justify-between border-b border-[#EED5DF] pb-3">
              <h3 className="font-serif text-base font-bold text-[#4F1B30] m-0">تعديل رصيد المخزون</h3>
              <button
                type="button"
                onClick={() => setAdjustingProduct(null)}
                className="w-7 h-7 rounded-lg border border-[#EED5DF] flex items-center justify-center text-[#855A6B]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="bg-[#FBF5F6] p-3 rounded-xl border border-[#EED5DF] text-xs">
              <p className="font-bold text-[#4F1B30] m-0">{adjustingProduct.name}</p>
              {adjustingVariant && (
                <p className="text-[#B2456E] m-0 mt-0.5 font-bold">المتغير: {adjustingVariant.title}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-[#4F1B30] mb-1.5">
                الرصيد الفعلي الجديد بالمخزن <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min="0"
                required
                value={adjustedStock}
                onChange={e => setAdjustedStock(e.target.value)}
                className="w-full bg-[#FBF5F6] border border-[#EED5DF] rounded-xl px-3 py-2 text-sm font-mono font-bold text-[#4F1B30] outline-none focus:border-[#B2456E]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#4F1B30] mb-1.5">
                سبب التعديل
              </label>
              <input
                value={adjustmentReason}
                onChange={e => setAdjustmentReason(e.target.value)}
                placeholder="مثال: تسوية جرد دوري، تلف صنف..."
                className="w-full bg-[#FBF5F6] border border-[#EED5DF] rounded-xl px-3 py-2 text-xs text-[#4F1B30] outline-none focus:border-[#B2456E]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAdjustingProduct(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-[#855A6B] hover:bg-[#F7E3EA]"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={submittingAdjustment}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-[#B2456E] hover:bg-[#943459] text-white"
              >
                {submittingAdjustment ? 'جارٍ الحفظ...' : 'تحديث الرصيد'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ── Modal / Drawer: Inspect Product Variants Details ── */}
      {inspectingProduct && (
        <Modal onClose={() => setInspectingProduct(null)} size="lg">
          <div className="p-6 sm:p-8 space-y-5">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#EED5DF] pb-4">
              <div className="flex items-center gap-3">
                <img
                  src={inspectingProduct.images[0]?.url || '/viola-icon.svg'}
                  alt=""
                  className={`w-12 h-12 rounded-xl object-cover border border-[#EED5DF] bg-white ${
                    !inspectingProduct.images[0]?.url ? 'object-contain p-1' : ''
                  }`}
                />
                <div>
                  <h3 className="font-serif text-lg font-bold text-[#4F1B30] m-0">
                    تفاصيل مقاسات وألوان: {inspectingProduct.name}
                  </h3>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs text-[#855A6B]">
                      القسم: <strong className="text-[#4F1B30]">{getCategoryLabel(inspectingProduct)}</strong>
                    </span>
                    <span className="text-xs text-[#855A6B]">•</span>
                    <span className="text-xs text-[#855A6B]">
                      إجمالي المخزون:{' '}
                      <strong className="text-[#B2456E] font-bold">
                        {inspectingProduct.variants?.reduce((sum, v) => sum + (v.stockQuantity || 0), 0) ?? inspectingProduct.stockQuantity ?? 0} قطعة
                      </strong>
                    </span>
                  </div>
                </div>
              </div>
              <button
                onClick={() => setInspectingProduct(null)}
                className="w-8 h-8 rounded-lg border border-[#EED5DF] text-[#855A6B] hover:text-[#B2456E] hover:bg-[#F7E3EA] flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Actions Bar */}
            <div className="flex items-center justify-between bg-[#FBF5F6] p-3 rounded-xl border border-[#EED5DF] text-xs">
              <span className="text-[#855A6B]">
                يحتوي هذا الصنف على <strong className="text-[#4F1B30] font-bold">{inspectingProduct.variants?.length || 0}</strong> تركيبة/متغير.
              </span>
              <button
                type="button"
                onClick={() => {
                  const p = inspectingProduct
                  setInspectingProduct(null)
                  handleOpenBatchModal(p)
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold transition-all shadow-2xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>توريد دفعة لهذا الصنف</span>
              </button>
            </div>

            {/* Variants Detailed Table */}
            <div className="border border-[#EED5DF] rounded-2xl overflow-hidden bg-white shadow-2xs">
              <div className="max-h-[50vh] overflow-y-auto">
                <table className="w-full text-right text-xs border-collapse">
                  <thead className="bg-[#FBF5F6] text-[#4F1B30] border-b border-[#EED5DF] sticky top-0 z-10 font-bold">
                    <tr>
                      <th className="py-3 px-3.5">المتغير / التفصيل</th>
                      <th className="py-3 px-3 w-20 text-center">الصورة</th>
                      <th className="py-3 px-3 w-24">سعر البيع</th>
                      <th className="py-3 px-3 w-24">سعر التكلفة</th>
                      <th className="py-3 px-3 w-28">المخزون الحالي</th>
                      <th className="py-3 px-3 w-24 text-center">إجراء سريع</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EED5DF]">
                    {inspectingProduct.variants?.map(v => (
                      <tr key={v.id} className="hover:bg-[#FBF5F6]/60 transition-colors">
                        <td className="py-3 px-3.5">
                          <div className="flex items-center gap-2">
                            {v.colorHex && (
                              <span
                                className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0 shadow-2xs"
                                style={{ backgroundColor: v.colorHex }}
                                title={v.title}
                              />
                            )}
                            <div>
                              <strong className="text-xs text-[#4F1B30] block font-bold">{v.title}</strong>
                              {v.sku && <span className="text-[10px] text-gray-400 font-mono block">SKU: {v.sku}</span>}
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-3 text-center">
                          <div className="w-8 h-8 rounded-lg border border-[#EED5DF] overflow-hidden bg-[#FBF5F6] inline-flex items-center justify-center">
                            {v.imageUrl ? (
                              <img src={v.imageUrl} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <span className="text-[10px] text-gray-400">بدون</span>
                            )}
                          </div>
                        </td>

                        <td className="py-3 px-3 font-mono font-bold text-[#4F1B30]">
                          {v.price} ₪
                        </td>

                        <td className="py-3 px-3 font-mono text-[#855A6B]">
                          {(() => {
                            const batchCost = latestBatchByVariant.get(`${inspectingProduct.id}_${v.id}`)?.unitCost
                            const cost = typeof v.costPrice === 'number' && v.costPrice > 0 ? v.costPrice : batchCost
                            return typeof cost === 'number' && cost > 0 ? `${cost} ₪` : 'غير محدد'
                          })()}
                        </td>

                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-bold border ${
                              (v.stockQuantity || 0) <= 0
                                ? 'bg-red-50 text-red-700 border-red-200'
                                : (v.stockQuantity || 0) <= 3
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            }`}
                          >
                            <span>{v.stockQuantity || 0} قطعة</span>
                          </span>
                        </td>

                        <td className="py-3 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              const p = inspectingProduct
                              setAdjustingProduct(p)
                              setAdjustingVariant(v)
                              setAdjustedStock(String(v.stockQuantity || 0))
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#EED5DF] bg-white hover:border-[#B2456E] hover:text-[#B2456E] text-xs font-bold transition-all cursor-pointer shadow-2xs"
                          >
                            <Edit2 className="w-3 h-3" />
                            <span>تعديل</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setInspectingProduct(null)}
                className="px-5 py-2.5 rounded-xl bg-[#4F1B30] text-white text-xs font-bold hover:bg-black transition-all cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </Modal>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title={deleteTarget?.kind === 'batch' ? 'تأكيد حذف سجل الدفعة' : 'تأكيد حذف حركة المخزن'}
        message={deleteTarget?.kind === 'batch'
          ? `هل تريد حذف سجل الدفعة «${(deleteTarget.item as InventoryBatch).batchNumber}» نهائياً؟ سيتم حذف سجل التوريد المرتبط بها فقط.`
          : 'هل تريد حذف حركة المخزن من السجل؟ لن يتغير رصيد الصنف تلقائياً.'}
        confirmText={deleteTarget?.kind === 'batch' ? 'حذف سجل الدفعة' : 'حذف الحركة'}
        loading={deletingRecord}
        onConfirm={() => void handleDeleteConfirmed()}
        onCancel={() => { if (!deletingRecord) setDeleteTarget(null) }}
      />

    </div>
  )
}

