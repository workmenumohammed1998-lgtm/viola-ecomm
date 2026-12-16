import { useEffect, useMemo, useState, type FormEvent } from 'react'
import Pagination from '../ui/Pagination'
import {
  ArrowUpDown, CalendarDays, Check, CheckCircle2, Clock, Copy, CreditCard, Download,
  ExternalLink, FilePenLine, ImageDown, LayoutGrid, List, Loader2,
  MapPin, MessageCircle, Package, Phone, Printer, Receipt, ReceiptText,
  Search, Send, ShoppingBag, Sparkles, Ticket, Trash2, Truck, X,
} from 'lucide-react'
import type {
  Invoice, InvoiceDraft, InvoiceSignature, Order, OrderStatus,
  PaymentMethod, PaymentMethodId, Product, SiteSettings,
} from '../../types'
import Modal from '../ui/Modal'
import SelectMenu, { type SelectOption } from '../ui/SelectMenu'
import AdminSelect from './AdminSelect'
import InvoiceEditor from './InvoiceEditor'
import PaymentReceiptModal from './PaymentReceiptModal'
import CustomDateRangeFilter, { type DateRangeValue, isDateWithinFilter } from '../ui/CustomDateRangeFilter'
import { exportOrdersToExcel } from '../../utils/orderExport'
import { isOrderPaid } from '../../utils/commerce'
import { getPickupTimeRange } from '../../utils/pickupTime'
import { printThermalOrder } from '../../utils/invoice'
import {
  buildInvoiceShareText, buildManualInvoiceHtml, createManualInvoiceImage,
  downloadManualInvoiceImage, invoiceDateLabel, invoiceWhatsAppLink,
  nextInvoiceNumber, printManualInvoice,
} from '../../utils/manualInvoice'
import type { AdminUser } from '../../types'
import { hasPermission } from '../../utils/staffRoles'
import { formatStoreDateTime } from '../../utils/dateTime'

// ── Props ────────────────────────────────────────────────────────────────

interface Props {
  orders: Order[]
  invoices: Invoice[]
  products: Product[]
  settings: SiteSettings
  user?: AdminUser | null
  onUpdateStatus: (id: string, status: OrderStatus) => Promise<void>
  onUpdate: (order: Order) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onAddInvoice: (draft: InvoiceDraft) => Promise<Invoice>
  onUpdateInvoice: (invoice: Invoice) => Promise<void>
  onPersistSignature?: (signature: InvoiceSignature) => Promise<void>
  notify: (msg: string, type?: 'success' | 'error') => void
  ordersLoading?: boolean
}

// ── Constants ────────────────────────────────────────────────────────────

const ALL_STATUSES: OrderStatus[] = ['جديد', 'قيد التجهيز', 'تم التواصل', 'مكتمل', 'ملغي']

const STATUS_COLOR: Record<OrderStatus, string> = {
  'جديد':        'bg-amber-50 text-amber-900 border-amber-300',
  'قيد التجهيز': 'bg-blue-50 text-blue-900 border-blue-300',
  'تم التواصل':  'bg-purple-50 text-purple-900 border-purple-300',
  'مكتمل':       'bg-emerald-50 text-emerald-900 border-emerald-300',
  'ملغي':        'bg-red-50 text-red-900 border-red-300',
}
const STATUS_BORDER: Record<OrderStatus, string> = {
  'جديد':        'border-amber-300',
  'قيد التجهيز': 'border-blue-300',
  'تم التواصل':  'border-purple-300',
  'مكتمل':       'border-emerald-300',
  'ملغي':        'border-red-300',
}
const STATUS_DOT: Record<OrderStatus, string> = {
  'جديد':        'bg-amber-500',
  'قيد التجهيز': 'bg-blue-500',
  'تم التواصل':  'bg-purple-500',
  'مكتمل':       'bg-emerald-500',
  'ملغي':        'bg-red-500',
}
const STATUS_OPTIONS: SelectOption[] = ALL_STATUSES.map(status => ({
  value: status,
  label: status,
  icon: <span className={`w-2 h-2 shrink-0 rounded-full ${STATUS_DOT[status]}`} />,
}))

type SortKey  = 'createdAt' | 'total' | 'customer' | 'status'
type SortDir  = 'asc' | 'desc'
type ViewMode = 'table' | 'cards'

// ── Pure helpers ─────────────────────────────────────────────────────────

function localDateKey(value: string) {
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
function todayKey() { return localDateKey(new Date().toISOString()) }

function formatDate(value: string) {
  const d = new Date(value)
  return formatStoreDateTime(d)
}

function formatOrderDateParts(value: string) {
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return { date: '—', weekday: '', time: '' }
  return {
    date: `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`,
    weekday: d.toLocaleDateString('ar-PS', { weekday: 'long' }),
    time: d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false }),
  }
}

function formatDateShort(value: string) {
  const d  = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  const ms = Date.now() - d.getTime()
  const m  = Math.floor(ms / 60_000)
  const h  = Math.floor(ms / 3_600_000)
  const dy = Math.floor(ms / 86_400_000)
  if (m  < 1)  return 'الآن'
  if (m  < 60) return `${m} د`
  if (h  < 24) return `${h} س`
  if (dy < 7)  return `${dy} ي`
  return d.toLocaleDateString('ar-EG', { month: 'short', day: 'numeric' })
}

function formatOrderItems(order: Order) {
  return order.items
    .map(i => `${i.productName}${i.variantTitle ? ` (${i.variantTitle})` : ''} × ${i.quantity ?? 1}`)
    .join('، ') || '—'
}

function formatOrderCurrency(order: Order) {
  if (!order.displayCurrency || order.displayCurrency === 'ILS'
    || typeof order.displayTotal !== 'number' || !Number.isFinite(order.displayTotal)) return null
  const amount = order.displayTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const rate   = typeof order.displayRate === 'number' && Number.isFinite(order.displayRate) && order.displayRate > 0
    ? ` · 1 ${order.displayCurrency} = ${order.displayRate} ₪` : ''
  return `${amount} ${order.displayCurrency} وقت الطلب${rate}`
}

function formatIls(value: number) {
  return `${value.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ₪`
}

function formatPickupAt(value?: string) {
  if (!value) return ''
  const [date, time] = value.split('T')
  const [year, month, day] = date.split('-').map(Number)
  if (!year || !month || !day) return value
  const label = new Date(year, month - 1, day).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' })
  return `${label}${time ? ` — ${getPickupTimeRange(time)}` : ''}`
}

function paymentStatusView(order: Pick<Order, 'status' | 'paymentStatus'>) {
  if (order.status === 'ملغي') return { label: 'ملغاة',          box: 'border-red-300 bg-red-50 text-red-900' }
  if (isOrderPaid(order))      return { label: 'مؤكد',           box: 'border-emerald-300 bg-emerald-50 text-emerald-900' }
  return                              { label: 'بانتظار التأكيد', box: 'border-amber-300 bg-amber-50 text-amber-900' }
}

function getOrderLocation(order: Order) {
  return [order.governorate, order.city, order.address].filter(Boolean).join('، ')
}

function getOrderLocationLabel(order: Order) {
  return order.fulfillmentMethod === 'pickup' ? 'استلام من المعرض' : (getOrderLocation(order) || 'الموقع غير محدد')
}

function getWhatsAppNumber(phone?: string) {
  const d = (phone ?? '').replace(/\D/g, '')
  if (d.startsWith('00')) return d.slice(2)
  if (d.startsWith('0'))  return `972${d.slice(1)}`
  return d
}

function getOrderTrackingUrl(order: Pick<Order, 'id' | 'phone'>) {
  const shortId = order.id.slice(0, 8).toUpperCase()
  const phoneParam = order.phone ? `&phone=${encodeURIComponent(order.phone)}` : ''
  return `${window.location.origin}/track?order=${shortId}${phoneParam}`
}

function buildPaymentConfirmationMessage(order: Order, method: PaymentMethod) {
  const itemCount = order.itemsCount || order.items.reduce((s, i) => s + (i.quantity ?? 1), 0)
  const pd = [
    method.accountName   && `اسم صاحب الحساب: ${method.accountName}`,
    method.accountNumber && `رقم الحساب/المحفظة: ${method.accountNumber}`,
    method.iban          && `IBAN: ${method.iban}`,
    method.branch        && `الفرع: ${method.branch}`,
    method.instructions  && `التعليمات: ${method.instructions}`,
  ].filter(Boolean)
  return [
    `السلام عليكم ${order.customer}`, '',
    'تم استلام طلبك وتأكيد الدفع معنا ✅',
    `رقم الطلب: #${order.id.slice(0, 8).toUpperCase()}`,
    `عدد القطع: ${itemCount}`,
    `الإجمالي: ${formatIls(order.total)}`,
    `طريقة الدفع: ${method.label}`,
    ...(pd.length > 0 ? ['', 'بيانات الدفع:', ...pd] : []),
    '', `رابط تتبع حالة طلبك: ${getOrderTrackingUrl(order)}`,
    'سنبدأ تجهيز طلبك والتواصل معك عند تحديث حالته.',
  ].join('\n')
}

// ── OrderCostBreakdown ───────────────────────────────────────────────────

function OrderCostBreakdown({ order }: { order: Order }) {
  const itemsTotal  = (order.items || []).reduce((s, i) => s + (Number(i.price) || 0) * (i.quantity ?? 1), 0)
  const shippingFee = Number(order.shippingFee) || 0
  const hasShipping = shippingFee > 0 || Boolean(order.city)
  return (
    <div className="space-y-1.5 text-xs">
      {(order.items || []).map((item, idx) => {
        const qty = item.quantity ?? 1
        return (
          <div key={`${item.productId}-${idx}`} className="flex items-center justify-between gap-3 text-[#855A6B]">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={item.image || '/viola-icon.svg'}
                alt={item.productName}
                className="w-11 h-11 rounded-xl border border-[#EED5DF] bg-white object-cover shrink-0"
                onError={event => { event.currentTarget.src = '/viola-icon.svg' }}
              />
              <span className="leading-relaxed min-w-0">{item.productName}{item.variantTitle ? ` (${item.variantTitle})` : ''} × {qty}</span>
            </div>
            <span className="font-semibold text-[#4F1B30] whitespace-nowrap shrink-0" dir="ltr">{formatIls((Number(item.price) || 0) * qty)}</span>
          </div>
        )
      })}
      {hasShipping && (
        <div className="flex items-center justify-between gap-3 pt-1.5 mt-1 border-t border-[#EED5DF] text-[#B2456E] font-bold">
          <span>التوصيل{order.city ? ` إلى ${order.city}` : ''}{order.shippingFeeIncluded === false ? ' (عند الاستلام)' : ''}</span>
          <span dir="ltr">{shippingFee > 0 ? formatIls(shippingFee) : 'مجاني'}</span>
        </div>
      )}
      <div className="flex items-center justify-between gap-3 pt-1.5 border-t border-[#EED5DF] font-bold text-[#4F1B30]">
        <span>مجموع المنتجات</span><span dir="ltr">{formatIls(itemsTotal)}</span>
      </div>
      <div className="flex items-center justify-between gap-3 font-black text-[#B2456E]">
        <span>الإجمالي المحفوظ</span><span dir="ltr">{formatIls(order.total)}</span>
      </div>
    </div>
  )
}

// ── Main Component ───────────────────────────────────────────────────────

export default function AdminOrders({
  orders, invoices, products, settings, user,
  onUpdateStatus, onUpdate, onDelete,
  onAddInvoice, onUpdateInvoice, onPersistSignature, notify, ordersLoading = false,
}: Props) {
  const canDeleteOrders = hasPermission(user, 'delete_orders')
  const canExportData = hasPermission(user, 'export_data')
  const [statusFilter,    setStatusFilter]    = useState<'الكل' | OrderStatus>('الكل')
  const [dateRange,       setDateRange]       = useState<DateRangeValue>({ preset: 'all' })
  const [search,          setSearch]          = useState('')
  const [viewMode,        setViewMode]        = useState<ViewMode>(() => (
    typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches
      ? 'cards'
      : 'table'
  ))
  const [sortKey,         setSortKey]         = useState<SortKey>('createdAt')
  const [sortDir,         setSortDir]         = useState<SortDir>('desc')

  const [selectedOrder,   setSelectedOrder]   = useState<Order | null>(null)
  const [editingOrder,    setEditingOrder]    = useState<Order | null>(null)
  const [deletingOrder,   setDeletingOrder]   = useState<Order | null>(null)
  const [invoiceOrder,    setInvoiceOrder]    = useState<Order | null>(null)
  const [paymentOrder,    setPaymentOrder]    = useState<Order | null>(null)
  const [viewingReceipt,  setViewingReceipt]  = useState<{ url: string; order: Order } | null>(null)

  const [isDeleting,          setIsDeleting]          = useState(false)
  const [isConfirmingPayment, setIsConfirmingPayment] = useState(false)
  const [updatingStatusId,    setUpdatingStatusId]    = useState<string | null>(null)
  const [currentPage,         setCurrentPage]         = useState(1)
  const [pageSize,            setPageSize]            = useState(15)

  // ── Derived data ────────────────────────────────────────────────────────

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase()
    return orders.filter(o => {
      const dateOk   = isDateWithinFilter(o.createdAt, dateRange)
      const statusOk = statusFilter === 'الكل' || o.status === statusFilter
      const searchOk = !q || [o.customer, o.phone, o.id, o.items.map(i => i.productName).join(' ')].join(' ').toLowerCase().includes(q)
      return dateOk && statusOk && searchOk
    })
  }, [orders, statusFilter, dateRange, search])

  const sortedOrders = useMemo(() => {
    return [...filteredOrders].sort((a, b) => {
      let cmp = 0
      if      (sortKey === 'createdAt') cmp = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      else if (sortKey === 'total')     cmp = a.total - b.total
      else if (sortKey === 'customer')  cmp = a.customer.localeCompare(b.customer, 'ar')
      else if (sortKey === 'status')    cmp = ALL_STATUSES.indexOf(a.status) - ALL_STATUSES.indexOf(b.status)
      return sortDir === 'asc' ? cmp : -cmp
    })
  }, [filteredOrders, sortKey, sortDir])

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setSortDir('desc') }
  }

  const pagedOrders = sortedOrders.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  // ── Handlers ────────────────────────────────────────────────────────────

  async function handleExport() {
    if (!filteredOrders.length) return notify('لا توجد طلبات مطابقة للفلاتر لتصديرها.')
    try {
      await exportOrdersToExcel(filteredOrders)
      notify(`تم تصدير ${filteredOrders.length} طلب إلى ملف Excel.`)
    } catch {
      notify('تعذر إنشاء ملف Excel. حاول مرة أخرى.', 'error')
    }
  }

  async function confirmDelete() {
    if (!deletingOrder) return
    setIsDeleting(true)
    try { await onDelete(deletingOrder.id); setDeletingOrder(null) } catch { } finally { setIsDeleting(false) }
  }

  async function handleStatusChange(id: string, status: OrderStatus) {
    if (updatingStatusId) return
    const order = orders.find(o => o.id === id)
    if (!order) return
    if (status === 'مكتمل' && order.status !== 'مكتمل' && !isOrderPaid(order)) {
      setSelectedOrder(null); setPaymentOrder(order); return
    }
    setUpdatingStatusId(id)
    try { await onUpdateStatus(id, status) } catch { } finally { setUpdatingStatusId(null) }
  }

  async function confirmPayment(methodId: PaymentMethodId, reference: string, targetStatus?: OrderStatus) {
    if (!paymentOrder || isConfirmingPayment) return
    const method = (settings.paymentMethods ?? []).find(m => m.id === methodId)
    const methodLabel = method?.label || paymentOrder.paymentMethodLabel || 'طريقة دفع مخصصة / محفظة'
    setIsConfirmingPayment(true)
    try {
      const nextStatus: OrderStatus = targetStatus || (paymentOrder.status === 'جديد' ? 'قيد التجهيز' : paymentOrder.status)
      await onUpdate({
        ...paymentOrder, status: nextStatus, paymentStatus: 'paid',
        paymentMethod: methodId || 'other', paymentMethodLabel: methodLabel,
        paymentReference: (reference || '').trim() || 'تم التحقق والاعتماد بنجاح',
        paymentConfirmedAt: new Date().toISOString(),
      })
      setPaymentOrder(null)
      notify('تم تأكيد الدفع واعتماد العملية بنجاح.', 'success')
    } catch { notify('تعذر حفظ تأكيد الدفع.', 'error') } finally { setIsConfirmingPayment(false) }
  }

  function handleSendPaymentMessage(order: Order) {
    const phone = getWhatsAppNumber(order.phone)
    if (!phone) { notify('لا يوجد رقم واتساب مسجل لهذا العميل.', 'error'); return }
    const method = settings.paymentMethods.find(m => m.id === order.paymentMethod)
      ?? settings.paymentMethods.find(m => m.id === order.requestedPaymentMethod)
      ?? settings.paymentMethods.find(m => m.enabled)
    if (!method) { notify('لا توجد طريقة دفع مفعّلة.', 'error'); return }
    const w = window.open(`https://wa.me/${phone}?text=${encodeURIComponent(buildPaymentConfirmationMessage(order, method))}`, '_blank', 'noopener,noreferrer')
    notify(w ? 'تم فتح واتساب برسالة تأكيد الدفع.' : 'تعذر فتح واتساب. اسمح بالنوافذ المنبثقة.', w ? 'success' : 'error')
  }

  // Shared action bridge — always closes drawer before opening modal
  const act = {
    edit:     (o: Order) => { setSelectedOrder(null); setEditingOrder(o) },
    delete:   (o: Order) => { setSelectedOrder(null); setDeletingOrder(o) },
    invoice:  (o: Order) => { setSelectedOrder(null); setInvoiceOrder(o) },
    payment:  (o: Order) => { setSelectedOrder(null); setPaymentOrder(o) },
    receipt:  (url: string, o: Order) => { setSelectedOrder(null); setViewingReceipt({ url, order: o }) },
    thermal:  (o: Order) => {
      const printedBy = user?.name || user?.username || user?.email || 'المستخدم الحالي'
      if (!printThermalOrder(o, settings, printedBy)) notify('يرجى السماح بالنوافذ المنبثقة لطباعة الإيصال.', 'error')
    },
    whatsapp: (o: Order) => handleSendPaymentMessage(o),
    status:   (id: string, s: OrderStatus) => void handleStatusChange(id, s),
  }

  // Local sort-button component (uses closure over sortKey/sortDir/toggleSort)
  function SortBtn({ col, label }: { col: SortKey; label: string }) {
    const active = sortKey === col
    return (
      <button type="button" onClick={() => toggleSort(col)}
        className={`flex items-center gap-1 hover:text-[#B2456E] transition-colors ${active ? 'text-[#B2456E]' : 'text-[#4F1B30]'}`}>
        {label}
        <ArrowUpDown className={`w-3 h-3 ${active ? 'opacity-100' : 'opacity-30'}`} />
        {active && <span className="text-[9px]">{sortDir === 'desc' ? '↓' : '↑'}</span>}
      </button>
    )
  }

  // ── Render ──────────────────────────────────────────────────────────────

  return (
    <div className="w-full min-w-0 space-y-4 max-w-7xl mx-auto animate-fade-in">

      {/* Header */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#EED5DF] p-5 sm:p-7 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="eyebrow mb-1"><Sparkles className="w-3.5 h-3.5 text-[#B2456E]" /><span>طلبات الزبائن والمتابعة</span></div>
            <h1 className="font-serif text-2xl sm:text-3xl font-normal text-[#4F1B30] m-0" style={{ fontFamily: 'Cairo, sans-serif' }}>إدارة الطلبات</h1>
            <p className="text-xs text-[#855A6B] m-0 mt-1">استعرض الطلبات، تابع حالتها، وأدِر كل تفاصيلها من مكان واحد.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 bg-[#FBF5F6] border border-[#EED5DF] text-[#B2456E] text-sm font-bold px-4 py-2 rounded-full">
              <ShoppingBag className="w-4 h-4" />{filteredOrders.length} من {orders.length} طلب
            </span>
            <div className="flex rounded-xl border border-[#EED5DF] p-1 bg-[#FBF5F6]">
              <button onClick={() => setViewMode('table')} title="جدول"
                className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${viewMode === 'table' ? 'bg-white text-[#B2456E] shadow-xs' : 'text-[#855A6B]'}`}>
                <List className="w-4 h-4" />
              </button>
              <button onClick={() => setViewMode('cards')} title="بطاقات"
                className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${viewMode === 'cards' ? 'bg-white text-[#B2456E] shadow-xs' : 'text-[#855A6B]'}`}>
                <LayoutGrid className="w-4 h-4" />
              </button>
            </div>
            {canExportData && (
              <button onClick={handleExport} className="inline-flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-colors">
                <Download className="w-4 h-4" />تصدير Excel
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-[#EED5DF] p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <CustomDateRangeFilter value={dateRange} onChange={v => { setDateRange(v); setCurrentPage(1) }} />
          <div className="relative flex-1 min-w-0 sm:max-w-72">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#B2456E]" />
            <input value={search} onChange={e => { setSearch(e.target.value); setCurrentPage(1) }}
              placeholder="بحث بالاسم أو الهاتف أو رقم الطلب..."
              className="w-full bg-[#FBF5F6] border border-[#EED5DF] rounded-xl pr-9 pl-3 py-2.5 text-xs outline-none focus:border-[#B2456E]" />
          </div>
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {(['الكل', ...ALL_STATUSES] as const).map(s => (
            <button key={s} onClick={() => { setStatusFilter(s); setCurrentPage(1) }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 ${statusFilter === s ? 'bg-[#B2456E] text-white' : 'text-[#855A6B] hover:bg-[#F7E3EA]'}`}>
              {s} ({s === 'الكل' ? orders.length : orders.filter(o => o.status === s).length})
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      {ordersLoading ? (
        <div className="bg-white rounded-2xl border border-[#EED5DF] shadow-xs p-12 text-center" aria-busy="true">
          <Loader2 className="w-8 h-8 text-[#B2456E] mx-auto mb-3 animate-spin" />
          <h3 className="font-serif text-xl text-[#4F1B30] m-0 mb-1">جاري تحميل الطلبات</h3>
          <p className="text-xs text-[#855A6B] m-0">نحضر أحدث الطلبات والتحديثات.</p>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#EED5DF] shadow-xs p-12 text-center">
          <ShoppingBag className="w-9 h-9 text-[#B2456E] mx-auto mb-3" />
          <h3 className="font-serif text-xl text-[#4F1B30] m-0 mb-1">لا توجد طلبات مطابقة</h3>
          <p className="text-xs text-[#855A6B] m-0">غيّر الفلاتر أو اختر فترة أخرى.</p>
        </div>

      ) : viewMode === 'table' ? (
        /* ── Table View ── */
        <div className="w-full bg-white rounded-2xl border border-[#EED5DF] shadow-xs overflow-hidden">
          <div className="overflow-x-auto overscroll-x-contain">
            <table className="w-full min-w-[920px] text-right border-collapse">
              <thead className="bg-gradient-to-l from-[#B2456E]/10 to-[#F7E3EA] border-b-2 border-[#B2456E]/20 text-xs select-none">
                <tr>
                  <th className="px-4 py-3 font-bold w-28"><SortBtn col="createdAt" label="الطلب" /></th>
                  <th className="px-4 py-3 font-bold"><SortBtn col="customer" label="العميل" /></th>
                  <th className="px-4 py-3 font-bold min-w-52 text-[#4F1B30]">الموقع</th>
                  <th className="px-4 py-3 font-bold w-32"><SortBtn col="total" label="الإجمالي" /></th>
                  <th className="px-4 py-3 font-bold w-28 text-[#4F1B30]">الدفع</th>
                  <th className="px-4 py-3 font-bold w-36"><SortBtn col="status" label="الحالة" /></th>
                  <th className="px-4 py-3 font-bold w-28 text-[#4F1B30]">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EED5DF]">
                {pagedOrders.map(order => (
                  <OrderRow key={order.id} order={order}
                    updatingStatus={updatingStatusId === order.id}
                    onSelect={() => setSelectedOrder(order)}
                    onUpdateStatus={act.status}
                  />
                ))}
              </tbody>
            </table>
          </div>
          <Pagination currentPage={currentPage} totalItems={filteredOrders.length} pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={size => { setPageSize(size); setCurrentPage(1) }} />
        </div>

      ) : (
        /* ── Cards View ── */
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {pagedOrders.map(order => (
              <OrderCard key={order.id} order={order}
                updatingStatus={updatingStatusId === order.id}
                onSelect={() => setSelectedOrder(order)}
                onUpdateStatus={act.status}
              />
            ))}
          </div>
          <div className="bg-white rounded-2xl border border-[#EED5DF] overflow-hidden shadow-xs">
            <Pagination currentPage={currentPage} totalItems={filteredOrders.length} pageSize={pageSize}
              onPageChange={setCurrentPage}
              onPageSizeChange={size => { setPageSize(size); setCurrentPage(1) }} />
          </div>
        </div>
      )}

      {/* Order Detail Drawer */}
      {selectedOrder && (
        <OrderDrawer
          order={selectedOrder}
          settings={settings}
          updatingStatus={updatingStatusId === selectedOrder.id}
          onClose={() => setSelectedOrder(null)}
          onEdit={() => act.edit(selectedOrder)}
          canDelete={canDeleteOrders}
          onDelete={() => act.delete(selectedOrder)}
          onOpenInvoice={() => act.invoice(selectedOrder)}
          onPrintThermal={() => act.thermal(selectedOrder)}
          onConfirmPayment={() => act.payment(selectedOrder)}
          onSendPaymentMessage={() => act.whatsapp(selectedOrder)}
          onViewReceipt={url => act.receipt(url, selectedOrder)}
          onUpdateStatus={act.status}
        />
      )}

      {/* Modals */}
      {editingOrder && (
        <OrderEditor order={editingOrder} onClose={() => setEditingOrder(null)}
          onSave={async o => { await onUpdate(o); setEditingOrder(null) }} />
      )}
      {deletingOrder && (
        <Modal onClose={() => !isDeleting && setDeletingOrder(null)} size="sm">
          <div className="p-6 sm:p-8">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center text-red-600 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <h2 className="font-serif text-xl m-0 text-[#4F1B30]">حذف الطلب</h2>
            </div>
            <p className="text-sm text-[#855A6B] leading-relaxed">هل تريد حذف طلب <strong>{deletingOrder.customer}</strong> نهائياً؟ لا يمكن استرجاعه.</p>
            <div className="flex justify-end gap-2 mt-6">
              <button disabled={isDeleting} onClick={() => setDeletingOrder(null)} className="px-4 py-2.5 rounded-xl text-xs font-bold text-[#855A6B] hover:bg-[#F7E3EA]">إلغاء</button>
              <button disabled={isDeleting} onClick={confirmDelete} className="px-4 py-2.5 rounded-xl text-xs font-bold bg-red-700 hover:bg-red-800 text-white disabled:opacity-60">
                {isDeleting ? 'جارٍ الحذف...' : 'حذف نهائياً'}
              </button>
            </div>
          </div>
        </Modal>
      )}
      {invoiceOrder && (
        <OrderInvoiceModal order={invoiceOrder}
          existingInvoice={invoices.find(inv => inv.orderId === invoiceOrder.id) ?? null}
          invoices={invoices} products={products} settings={settings}
          onAdd={onAddInvoice} onUpdate={onUpdateInvoice} onPersistSignature={onPersistSignature}
          notify={notify} onClose={() => setInvoiceOrder(null)} />
      )}
      {paymentOrder && (
        <PaymentConfirmationModal order={paymentOrder} settings={settings} busy={isConfirmingPayment}
          onClose={() => !isConfirmingPayment && setPaymentOrder(null)} onConfirm={confirmPayment} />
      )}
      {viewingReceipt && (
        <PaymentReceiptModal url={viewingReceipt.url} order={viewingReceipt.order} settings={settings}
          onClose={() => setViewingReceipt(null)}
          onConfirmPayment={() => { const o = viewingReceipt.order; setViewingReceipt(null); setPaymentOrder(o) }}
          onSendPaymentMessage={() => handleSendPaymentMessage(viewingReceipt.order)} />
      )}
    </div>
  )
}

// ── OrderDetailModal ──────────────────────────────────────────────────────

function OrderDrawer({
  order, settings, updatingStatus, canDelete = true, onClose,
  onEdit, onDelete, onOpenInvoice, onPrintThermal,
  onConfirmPayment, onSendPaymentMessage, onViewReceipt, onUpdateStatus,
}: {
  order: Order
  settings: SiteSettings
  updatingStatus: boolean
  canDelete?: boolean
  onClose: () => void
  onEdit: () => void
  onDelete: () => void
  onOpenInvoice: () => void
  onPrintThermal: () => void
  onConfirmPayment: () => void
  onSendPaymentMessage: () => void
  onViewReceipt: (url: string) => void
  onUpdateStatus: (id: string, status: OrderStatus) => void
}) {
  const cleanPhone = (order.phone || '').replace(/[^\d+]/g, '')
  const payment    = paymentStatusView(order)
  const location   = getOrderLocation(order)
  const itemCount  = order.itemsCount ?? order.items.reduce((s, i) => s + (i.quantity ?? 1), 0)
  const [copiedTrack, setCopiedTrack] = useState(false)
  const trackUrl = getOrderTrackingUrl(order)
  const trackSteps: OrderStatus[] = ['جديد', 'قيد التجهيز', 'تم التواصل', 'مكتمل']
  const activeStepIdx = trackSteps.indexOf(order.status)

  async function copyTrackingUrl() {
    try {
      await navigator.clipboard.writeText(trackUrl)
      setCopiedTrack(true)
      setTimeout(() => setCopiedTrack(false), 2000)
    } catch { }
  }

  return (
    <Modal onClose={onClose} size="md" structured>
      {/* ── Header ── */}
      <div className="shrink-0 bg-gradient-to-l from-[#B2456E]/8 to-[#F7E3EA] border-b border-[#EED5DF] px-4 sm:px-5 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            {/* Icon */}
            <div className="w-9 h-9 rounded-xl bg-[#B2456E]/10 border border-[#B2456E]/20 flex items-center justify-center shrink-0">
              <ShoppingBag className="w-4 h-4 text-[#B2456E]" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] text-[#855A6B] m-0 font-mono leading-none mb-1" dir="ltr">#{order.id.slice(0, 8)}</p>
              <h2 className="font-bold text-lg text-[#4F1B30] m-0 leading-tight truncate">{order.customer}</h2>
              <div className="flex items-center flex-wrap gap-x-2.5 gap-y-0 mt-0.5">
                <span className="text-[10px] text-[#855A6B] flex items-center gap-1" title={formatDate(order.createdAt)}>
                  <CalendarDays className="w-2.5 h-2.5 text-[#B2456E]" />{formatDate(order.createdAt)}
                </span>
                {location && (
                  <span className="text-[10px] text-[#855A6B] flex items-center gap-1">
                    <MapPin className="w-2.5 h-2.5 text-[#B2456E]" />{location}
                  </span>
                )}
              </div>
            </div>
          </div>
          <button onClick={onClose} aria-label="إغلاق"
            className="w-8 h-8 rounded-lg hover:bg-[#EED5DF] text-[#855A6B] flex items-center justify-center shrink-0 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Status + Total pill row */}
        <div className="flex items-center justify-between gap-3 mt-2.5 pt-2.5 border-t border-[#EED5DF]/70">
          <SelectMenu value={order.status} options={STATUS_OPTIONS}
            onChange={v => onUpdateStatus(order.id, v as OrderStatus)}
            disabled={updatingStatus}
            triggerClassName={`border rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${STATUS_COLOR[order.status]}`}
            chevronClassName="text-current" ariaLabel="حالة الطلب" />
          <div className="text-left">
            <strong className="text-xl text-[#B2456E] font-black leading-none">{formatIls(order.total)}</strong>
            <span className="text-[10px] text-[#855A6B] block mt-0.5">{itemCount} قطعة</span>
          </div>
        </div>
      </div>

      {/* ── Scrollable body ── */}
      <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-4">

        {/* ── Tracking Progress & Link ── */}
        <section>
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#B2456E]" />
              <span className="text-sm font-bold text-[#4F1B30]">مسار التتبع للزبون</span>
            </div>
            {order.updatedAt && order.updatedAt !== order.createdAt && (
              <span className="text-[11px] text-[#855A6B] flex items-center gap-1">
                <Clock className="w-3 h-3 text-[#855A6B]" />
                آخر تحديث: {formatDate(order.updatedAt)}
              </span>
            )}
          </div>
          <div className="rounded-2xl border border-[#EED5DF] bg-[#FBF5F6] p-4 space-y-3">
            {order.status === 'ملغي' ? (
              <p className="text-xs font-bold text-red-700 m-0">الطلب ملغي — يظهر للزبون كطلب ملغي.</p>
            ) : (
              <div className="grid grid-cols-4 gap-1.5 text-center">
                {trackSteps.map((st, idx) => {
                  const done = activeStepIdx > idx
                  const current = activeStepIdx === idx
                  return (
                    <div key={st} className={`rounded-xl px-1.5 py-2 border text-[11px] font-bold transition-colors ${
                      current
                        ? 'bg-white border-[#B2456E] text-[#B2456E] shadow-2xs'
                        : done
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-white/60 border-[#EED5DF] text-[#855A6B]'
                    }`}>
                      {done ? '✓ ' : `${idx + 1}. `}{st}
                    </div>
                  )
                })}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#EED5DF]">
              <button type="button" onClick={copyTrackingUrl}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-white hover:bg-[#F7E3EA] border border-[#EED5DF] text-xs font-bold text-[#4F1B30] transition-colors cursor-pointer">
                {copiedTrack ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-[#B2456E]" />}
                <span>{copiedTrack ? 'تم نسخ رابط التتبع' : 'نسخ رابط التتبع'}</span>
              </button>
              <a href={trackUrl} target="_blank" rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-white hover:bg-[#F7E3EA] border border-[#EED5DF] text-xs font-bold text-[#B2456E] transition-colors no-underline">
                <ExternalLink className="w-3.5 h-3.5" />
                <span>معاينة صفحة التتبع</span>
              </a>
            </div>
          </div>
        </section>

        {/* Coupon */}
        {order.couponCode && (
          <div className="flex items-center gap-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 px-4 py-3">
            <Ticket className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="text-xs font-bold text-emerald-800 font-mono">{order.couponCode}</span>
            {order.discountAmount
              ? <span className="text-xs text-emerald-700 mr-auto">خصم {order.discountAmount} ₪</span>
              : null}
          </div>
        )}

        {order.fulfillmentMethod === 'pickup' && order.pickupAt && (
          <section>
            <div className="flex items-center gap-2 mb-3">
              <Clock className="w-4 h-4 text-[#B2456E]" />
              <span className="text-sm font-bold text-[#4F1B30]">موعد الاستلام من المعرض</span>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-900">
              {formatPickupAt(order.pickupAt)}
            </div>
          </section>
        )}

        {/* ── Items & Cost ── */}
        <section>
          <div className="flex items-center gap-2 mb-3">
            <Package className="w-4 h-4 text-[#B2456E]" />
            <span className="text-sm font-bold text-[#4F1B30]">المنتجات والتكاليف</span>
          </div>
          <div className="rounded-2xl border border-[#EED5DF] bg-[#FBF5F6] p-4">
            <OrderCostBreakdown order={order} />
            {formatOrderCurrency(order) && (
              <p className="text-[11px] text-[#B2456E] mt-3 m-0 pt-3 border-t border-[#EED5DF]">
                {formatOrderCurrency(order)}
              </p>
            )}
          </div>
        </section>

        {/* ── Payment ── */}
        <section>
          <div className="flex items-center gap-2 mb-3">
            <CreditCard className="w-4 h-4 text-[#B2456E]" />
            <span className="text-sm font-bold text-[#4F1B30]">الدفع</span>
          </div>
          <div className="space-y-2.5">
            {/* Status badge */}
            <div className={`rounded-2xl border px-4 py-3 text-sm flex items-center justify-between gap-3 ${payment.box}`}>
              <span className="font-semibold text-xs">{order.paymentMethodLabel || order.requestedPaymentMethod || 'لم يُحدد طريقة الدفع'}</span>
              <span className="font-bold text-xs">{payment.label}</span>
            </div>
            {/* Receipt preview */}
            {order.paymentReceiptUrl && (
              <button onClick={() => onViewReceipt(order.paymentReceiptUrl!)}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-bold transition-colors cursor-pointer">
                <Receipt className="w-4 h-4 text-emerald-600" />
                معاينة إشعار التحويل المرفوع 📎
              </button>
            )}
            {/* Confirm payment */}
            {order.status !== 'ملغي' && !isOrderPaid(order) && (
              <button onClick={onConfirmPayment}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer shadow-sm">
                <CheckCircle2 className="w-4 h-4" />تأكيد واعتماد الدفع
              </button>
            )}
            {/* Send WA message */}
            {order.status !== 'ملغي' && isOrderPaid(order) && order.phone && (
              <button onClick={onSendPaymentMessage}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-bold transition-colors cursor-pointer">
                <Send className="w-4 h-4 text-emerald-600" />
                إرسال رسالة تأكيد الدفع عبر واتساب
              </button>
            )}
            {/* Reference & Confirmed At */}
            {(order.paymentReference || (isOrderPaid(order) && order.paymentConfirmedAt)) && (
              <div className="bg-[#FBF5F6] border border-[#EED5DF] rounded-xl px-3 py-2 space-y-1">
                {order.paymentReference && (
                  <p className="text-[11px] text-[#855A6B] m-0 font-mono">
                    مرجع: {order.paymentReference}
                  </p>
                )}
                {isOrderPaid(order) && order.paymentConfirmedAt && (
                  <p className="text-[11px] text-emerald-800 font-semibold m-0">
                    تم اعتماد الدفع: {formatDate(order.paymentConfirmedAt)}
                  </p>
                )}
              </div>
            )}
          </div>
        </section>

        {/* ── Contact ── */}
        {(order.phone || order.email) && (
          <section>
            <div className="flex items-center gap-2 mb-3">
              <Phone className="w-4 h-4 text-[#B2456E]" />
              <span className="text-sm font-bold text-[#4F1B30]">التواصل</span>
            </div>
            <div className="rounded-2xl border border-[#EED5DF] bg-[#FBF5F6] p-4 space-y-2.5">
              {order.phone && (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm text-[#4F1B30] font-mono" dir="ltr">{order.phone}</span>
                  {cleanPhone && (
                    <a href={`https://wa.me/${cleanPhone}`} target="_blank" rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1.5 rounded-xl transition-colors">
                      <MessageCircle className="w-3.5 h-3.5" />واتساب
                    </a>
                  )}
                </div>
              )}
              {order.email && (
                <div className="text-sm text-[#855A6B]" dir="ltr">{order.email}</div>
              )}
            </div>
          </section>
        )}

        {/* ── Notes ── */}
        {order.notes && (
          <section>
            <div className="flex items-center gap-2 mb-3">
              <span className="text-base">📋</span>
              <span className="text-sm font-bold text-[#4F1B30]">ملاحظات الطلب</span>
            </div>
            <p className="text-sm text-[#855A6B] bg-amber-500/10 border border-amber-500/20 rounded-2xl px-4 py-3 m-0 leading-relaxed">{order.notes}</p>
          </section>
        )}

        {/* ── Delivery notes ── */}
        {order.deliveryNotes && (
          <section>
            <div className="flex items-center gap-2 mb-3">
              <span className="text-base">🚚</span>
              <span className="text-sm font-bold text-[#4F1B30]">ملاحظات التوصيل</span>
            </div>
            <p className="text-sm text-[#855A6B] bg-blue-500/10 border border-blue-500/20 rounded-2xl px-4 py-3 m-0 leading-relaxed">{order.deliveryNotes}</p>
          </section>
        )}
      </div>

      {/* ── Footer actions ── */}
      <div className="shrink-0 border-t border-[#EED5DF] bg-[#FBF5F6] px-4 py-2.5">
        <div className="grid grid-cols-4 gap-1.5">
          <button onClick={onEdit}
            className="flex items-center justify-center gap-1 py-2 px-1 rounded-xl bg-white hover:bg-[#F7E3EA] border border-[#EED5DF] hover:border-[#B2456E]/30 text-[11px] font-bold text-[#B2456E] transition-all cursor-pointer shadow-xs">
            <FilePenLine className="w-3.5 h-3.5" />تعديل
          </button>
          <button onClick={onOpenInvoice}
            className="flex items-center justify-center gap-1 py-2 px-1 rounded-xl bg-white hover:bg-emerald-50 border border-[#EED5DF] hover:border-emerald-300 text-[11px] font-bold text-emerald-700 transition-all cursor-pointer shadow-xs">
            <ReceiptText className="w-3.5 h-3.5" />فاتورة
          </button>
          <button onClick={onPrintThermal}
            className="flex items-center justify-center gap-1 py-2 px-1 rounded-xl bg-white hover:bg-[#F7E3EA] border border-[#EED5DF] text-[11px] font-bold text-[#4F1B30] transition-all cursor-pointer shadow-xs">
            <Printer className="w-3.5 h-3.5" />حرارية
          </button>
          {canDelete && (
            <button onClick={onDelete}
              className="flex items-center justify-center gap-1 py-2 px-1 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 hover:border-red-400 text-[11px] font-bold text-red-600 transition-all cursor-pointer shadow-xs">
              <Trash2 className="w-3.5 h-3.5" />حذف
            </button>
          )}
        </div>
      </div>
    </Modal>
  )
}

// ── OrderRow ──────────────────────────────────────────────────────────────

function OrderDateBadge({ value }: { value: string }) {
  const parts = formatOrderDateParts(value)
  return (
    <div className="inline-flex flex-col items-start rounded-lg border border-[#EED5DF] bg-[#FBF5F6] px-2 py-1 mt-1.5" title={formatDate(value)}>
      <span className="text-[10px] font-bold text-[#B2456E] leading-tight">{parts.weekday}</span>
      <span className="text-[10px] text-[#855A6B] leading-tight mt-0.5" dir="ltr">{parts.date} · {parts.time}</span>
    </div>
  )
}

function PhoneActionMenu({ phone }: { phone?: string }) {
  if (!phone) return null
  const telPhone = phone.replace(/[^\d+]/g, '')
  const whatsappPhone = getWhatsAppNumber(phone)
  return (
    <details className="relative inline-block" onClick={event => event.stopPropagation()}>
      <summary className="list-none cursor-pointer select-none inline-flex items-center gap-1.5 rounded-lg border border-[#EED5DF] bg-[#FBF5F6] px-2 py-1 text-[11px] text-[#4F1B30] hover:border-[#B2456E] hover:bg-[#F7E3EA] font-mono transition-colors" dir="ltr" title="اضغط لاختيار طريقة التواصل">
        <Phone className="w-3 h-3 text-[#B2456E]" />
        <span>{phone}</span>
      </summary>
      <div className="absolute z-30 top-full right-0 mt-1 min-w-36 rounded-xl border border-[#EED5DF] bg-white p-1.5 shadow-lg" dir="rtl">
        <p className="px-2.5 py-1 text-[10px] font-bold text-[#855A6B] m-0">اختيار طريقة التواصل</p>
        <a href={`tel:${telPhone}`} className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[11px] font-bold text-[#4F1B30] hover:bg-[#FBF5F6] no-underline">
          <Phone className="w-3.5 h-3.5" /> اتصال هاتفي
        </a>
        {whatsappPhone && <a href={`https://wa.me/${whatsappPhone}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[11px] font-bold text-emerald-700 hover:bg-emerald-50 no-underline">
          <MessageCircle className="w-3.5 h-3.5" /> واتساب
        </a>}
      </div>
    </details>
  )
}

function OrderRow({ order, updatingStatus, onSelect, onUpdateStatus }: {
  order: Order
  updatingStatus: boolean
  onSelect: () => void
  onUpdateStatus: (id: string, status: OrderStatus) => void
}) {
  const payment    = paymentStatusView(order)

  return (
    <tr onClick={onSelect} className="hover:bg-[#FBF5F6] transition-colors cursor-pointer">
      {/* ID + relative time */}
      <td className="px-4 py-3.5">
        <span className="text-xs font-mono text-[#855A6B]" dir="ltr">#{order.id.slice(0, 8)}</span>
        <OrderDateBadge value={order.createdAt} />
        <span className="block text-[10px] text-[#B2456E] mt-0.5" title={formatDate(order.createdAt)}>
          {formatDateShort(order.createdAt)}
        </span>
      </td>

      {/* Customer */}
      <td className="px-4 py-3.5">
        <strong className="block text-sm text-[#4F1B30]">{order.customer}</strong>
        {order.phone && (
          <div className="flex items-center gap-1.5 mt-0.5">
            <PhoneActionMenu phone={order.phone} />
          </div>
        )}
      </td>

      {/* Location */}
      <td className="px-4 py-3.5 align-middle">
        <div className="flex items-start gap-1.5 text-xs text-[#4F1B30] leading-relaxed">
          <MapPin className="w-3.5 h-3.5 text-[#B2456E] shrink-0 mt-0.5" />
          <span className="max-w-64 break-words">{getOrderLocationLabel(order)}</span>
        </div>
        {order.fulfillmentMethod !== 'pickup' && order.deliveryNotes && (
          <span className="block text-[10px] text-[#855A6B] mt-1">ملاحظة توصيل: {order.deliveryNotes}</span>
        )}
        {order.fulfillmentMethod === 'pickup' && order.pickupAt && (
          <span className="block text-[10px] text-amber-700 mt-1 font-bold">الموعد: {formatPickupAt(order.pickupAt)}</span>
        )}
      </td>

      {/* Total */}
      <td className="px-4 py-3.5">
        <strong className="text-sm text-[#B2456E] block">{formatIls(order.total)}</strong>
        <span className="text-[11px] text-[#855A6B]">
          {order.itemsCount ?? order.items.reduce((s, i) => s + (i.quantity ?? 1), 0)} قطعة
        </span>
      </td>

      {/* Payment */}
      <td className="px-4 py-3.5">
        <span className={`inline-flex items-center px-2 py-0.5 rounded-lg border text-[11px] font-bold ${payment.box}`}>
          {payment.label}
        </span>
        {order.paymentReceiptUrl && (
          <span title="يوجد إشعار تحويل"><Receipt className="w-3 h-3 text-emerald-600 block mt-1" /></span>
        )}
      </td>

      {/* Status dropdown */}
      <td className="px-4 py-3.5" onClick={e => e.stopPropagation()}>
        <SelectMenu value={order.status} options={STATUS_OPTIONS}
          onChange={v => onUpdateStatus(order.id, v as OrderStatus)}
          disabled={updatingStatus}
          triggerClassName={`border rounded-xl px-2.5 py-1.5 text-xs font-bold ${STATUS_COLOR[order.status]}`}
          chevronClassName="text-current" ariaLabel="حالة الطلب" />
      </td>

      {/* Actions */}
      <td className="px-4 py-3.5" onClick={e => e.stopPropagation()}>
        <div className="flex items-center gap-1.5">
          <button onClick={onSelect}
            className="px-2.5 py-1.5 rounded-lg bg-[#FBF5F6] hover:bg-[#F7E3EA] border border-[#EED5DF] text-xs font-bold text-[#B2456E] transition-colors whitespace-nowrap">
            تفاصيل
          </button>
        </div>
      </td>
    </tr>
  )
}

// ── OrderCard ─────────────────────────────────────────────────────────────

function OrderCard({ order, updatingStatus, onSelect, onUpdateStatus }: {
  order: Order
  updatingStatus: boolean
  onSelect: () => void
  onUpdateStatus: (id: string, status: OrderStatus) => void
}) {
  const payment    = paymentStatusView(order)
  const itemCount  = order.itemsCount ?? order.items.reduce((s, i) => s + (i.quantity ?? 1), 0)

  return (
    <article onClick={onSelect}
      className={`bg-white rounded-2xl border-2 ${STATUS_BORDER[order.status]} shadow-xs p-4 flex flex-col gap-3 hover:shadow-md transition-all cursor-pointer`}>

      {/* Customer + total */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <span className="text-[10px] font-mono text-[#855A6B]" dir="ltr">#{order.id.slice(0, 8)}</span>
          <OrderDateBadge value={order.createdAt} />
          <h3 className="font-bold text-base text-[#4F1B30] m-0 mt-0.5 truncate">{order.customer}</h3>
          {order.phone && (
            <div className="flex items-center gap-1.5 mt-0.5" onClick={e => e.stopPropagation()}>
              <PhoneActionMenu phone={order.phone} />
            </div>
          )}
          <div className="flex items-start gap-1.5 text-[10px] text-[#855A6B] mt-1 font-semibold leading-relaxed">
            <MapPin className="w-3 h-3 text-[#B2456E] shrink-0 mt-0.5" />
            <span>{getOrderLocationLabel(order)}</span>
          </div>
          {order.fulfillmentMethod === 'pickup' && order.pickupAt && <div className="text-[10px] text-amber-700 mt-0.5 font-bold">موعد الاستلام: {formatPickupAt(order.pickupAt)}</div>}
        </div>
        <div className="text-left shrink-0">
          <strong className="text-lg text-[#B2456E] block font-black">{formatIls(order.total)}</strong>
          <span className="text-[11px] text-[#855A6B]">{itemCount} قطعة</span>
        </div>
      </div>

      {/* Badges */}
      <div className="flex items-center gap-2 flex-wrap" onClick={e => e.stopPropagation()}>
        <span className={`px-2 py-0.5 rounded-lg border text-[11px] font-bold ${payment.box}`}>{payment.label}</span>
        {order.paymentReceiptUrl && <span title="يوجد إشعار تحويل"><Receipt className="w-3.5 h-3.5 text-emerald-600" /></span>}
        {order.couponCode && (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 text-[10px] font-mono font-bold border border-emerald-500/20">
            <Ticket className="w-2.5 h-2.5" />{order.couponCode}
          </span>
        )}
        {order.notes && <span className="text-[10px] text-amber-700 bg-amber-500/10 border border-amber-500/20 rounded px-1.5 py-0.5">ملاحظة</span>}
        {order.fulfillmentMethod === 'pickup' && <span className="text-[10px] text-[#B2456E] bg-[#F7E3EA] border border-[#EED5DF] rounded px-1.5 py-0.5">استلام من المعرض</span>}
      </div>

      {/* Footer: date + status + actions */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EED5DF]">
        <span className="text-[10px] text-[#855A6B]">تحديث الحالة</span>
        <div className="flex items-center gap-1.5" onClick={e => e.stopPropagation()}>
          <SelectMenu value={order.status} options={STATUS_OPTIONS}
            onChange={v => onUpdateStatus(order.id, v as OrderStatus)}
            disabled={updatingStatus}
            triggerClassName={`border rounded-xl px-2 py-1 text-[11px] font-bold ${STATUS_COLOR[order.status]}`}
            chevronClassName="text-current" ariaLabel="حالة الطلب" />
          <button onClick={onSelect}
            className="px-2.5 py-1 rounded-lg bg-[#B2456E] text-white text-[11px] font-bold hover:bg-[#943459] transition-colors">
            تفاصيل
          </button>
        </div>
      </div>
    </article>
  )
}

// ── PaymentMethodData ─────────────────────────────────────────────────────

function PaymentMethodData({ method }: { method: PaymentMethod }) {
  const rows = [
    method.accountName   && { label: 'اسم صاحب الحساب', value: method.accountName },
    method.accountNumber && { label: method.id === 'bank_palestine' ? 'رقم الحساب' : 'رقم المحفظة / الجوال', value: method.accountNumber },
    method.iban          && { label: 'IBAN', value: method.iban },
    method.branch        && { label: 'الفرع', value: method.branch },
    method.paymentLink   && { label: 'رابط الدفع', value: method.paymentLink },
  ].filter((r): r is { label: string; value: string } => Boolean(r))
  if (!rows.length) return null
  return (
    <div className="mt-3 rounded-xl border border-[#EED5DF] bg-[#FBF5F6]/60 p-3 text-xs text-[#855A6B]">
      <p className="font-bold text-[#4F1B30] m-0 mb-2">بيانات التحويل</p>
      {rows.map(r => (
        <div key={r.label} className="flex justify-between gap-3 py-0.5">
          <span>{r.label}</span>
          <strong className="text-[#4F1B30] text-left" dir={r.label.includes('رقم') || r.label.includes('IBAN') ? 'ltr' : 'rtl'}>{r.value}</strong>
        </div>
      ))}
    </div>
  )
}

// ── PaymentConfirmationModal ──────────────────────────────────────────────

function PaymentConfirmationModal({ order, settings, busy, onClose, onConfirm }: {
  order: Order; settings: SiteSettings; busy: boolean
  onClose: () => void
  onConfirm: (methodId: PaymentMethodId, reference: string, targetStatus?: OrderStatus) => Promise<void>
}) {
  const enabledMethods   = (settings.paymentMethods ?? []).filter(m => m.enabled)
  const availableMethods = enabledMethods.length > 0 ? enabledMethods : (settings.paymentMethods ?? [])
  const initialMethod    = availableMethods.find(m => m.id === order.paymentMethod || m.id === order.requestedPaymentMethod)?.id
    ?? availableMethods[0]?.id ?? (order.paymentMethod || 'other')

  const [methodId,     setMethodId]     = useState<PaymentMethodId>(initialMethod)
  const [reference,    setReference]    = useState(order.paymentReference ?? '')
  const [targetStatus, setTargetStatus] = useState<OrderStatus>(order.status === 'جديد' ? 'قيد التجهيز' : order.status)
  const [confirmed,    setConfirmed]    = useState(true)
  const [error,        setError]        = useState('')
  const selectedMethod = availableMethods.find(m => m.id === methodId)
  const methodOptions  = availableMethods.length > 0
    ? availableMethods.map(m => ({ value: m.id, label: m.label }))
    : [{ value: 'other', label: order.paymentMethodLabel || 'طريقة دفع مخصصة / محفظة' }]

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!confirmed) { setError('يرجى تأكيد التحقق من الدفع للمتابعة.'); return }
    setError('')
    await onConfirm(methodId || 'other', reference.trim() || 'تم التحقق والاعتماد بنجاح', targetStatus)
  }

  return (
    <Modal onClose={onClose} size="md">
      <form onSubmit={submit} className="p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4 border-b border-[#EED5DF] pb-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-serif text-xl font-bold text-[#4F1B30] m-0">تأكيد واعتماد الدفع</h2>
              <p className="text-xs text-[#855A6B] m-0 mt-1">تسجيل وصول المبلغ وتحديث حالة الطلب.</p>
            </div>
          </div>
          <button type="button" onClick={onClose} disabled={busy} className="w-9 h-9 rounded-xl hover:bg-[#F7E3EA] text-[#855A6B] flex items-center justify-center disabled:opacity-50" aria-label="إغلاق">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 rounded-2xl border border-[#EED5DF] bg-[#FBF5F6]/60 p-4 flex items-center justify-between gap-3">
          <div><p className="text-xs text-[#855A6B] m-0">العميل</p><strong className="text-sm text-[#4F1B30]">{order.customer}</strong></div>
          <div className="text-left"><p className="text-xs text-[#855A6B] m-0">الإجمالي</p><strong className="text-lg text-[#B2456E]">{formatIls(order.total)}</strong></div>
        </div>

        {order.paymentReceiptUrl && (
          <div className="mt-4 rounded-2xl border border-emerald-300 bg-emerald-50/70 p-3.5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                <Receipt className="w-4 h-4 text-emerald-700" />إشعار التحويل المرفوع:
              </span>
              <a href={order.paymentReceiptUrl} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:underline">
                <ExternalLink className="w-3.5 h-3.5" />عرض بالحجم الكامل
              </a>
            </div>
            <div className="rounded-xl overflow-hidden border border-emerald-200 bg-white max-h-48 flex items-center justify-center p-1">
              <img src={order.paymentReceiptUrl} alt="إشعار التحويل"
                className="max-h-44 w-auto object-contain cursor-pointer hover:opacity-95 transition-opacity rounded-lg"
                onClick={() => window.open(order.paymentReceiptUrl, '_blank', 'noopener,noreferrer')} />
            </div>
          </div>
        )}

        <div className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#4F1B30] mb-1.5">طريقة الدفع المستلمة <span className="text-red-500">*</span></label>
            <AdminSelect value={methodId} options={methodOptions} onChange={v => { setMethodId(v as PaymentMethodId); setError('') }} />
          </div>
          {selectedMethod && <PaymentMethodData method={selectedMethod} />}
          <div>
            <label className="block text-xs font-bold text-[#4F1B30] mb-1.5" htmlFor="payment-ref">رقم العملية / ملاحظة التأكيد (اختياري)</label>
            <input id="payment-ref" value={reference} onChange={e => { setReference(e.target.value); setError('') }}
              placeholder="مثال: رقم الحوالة أو آخر أربعة أرقام"
              className="w-full bg-[#FBF5F6] border border-[#EED5DF] rounded-xl px-3.5 py-2.5 text-xs text-[#4F1B30] outline-none focus:border-[#B2456E] focus:bg-white transition-all" />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#4F1B30] mb-1.5">حالة الطلب بعد اعتماد الدفع</label>
            <div className="grid grid-cols-2 gap-2.5">
              {(['قيد التجهيز', 'مكتمل'] as OrderStatus[]).map(s => (
                <button key={s} type="button" onClick={() => setTargetStatus(s)}
                  className={`p-3 rounded-xl border text-xs font-bold text-center transition-all cursor-pointer ${
                    targetStatus === s
                      ? (s === 'مكتمل' ? 'border-emerald-600 bg-emerald-50 text-emerald-800' : 'border-[#B2456E] bg-[#F7E3EA] text-[#B2456E]')
                      : 'border-[#EED5DF] bg-white text-[#855A6B] hover:border-[#B2456E]'
                  }`}>
                  {s === 'قيد التجهيز' ? 'قيد التجهيز والتغليف' : 'مكتمل (تم التسليم)'}
                </button>
              ))}
            </div>
          </div>
          <label className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 cursor-pointer">
            <input type="checkbox" checked={confirmed} onChange={e => { setConfirmed(e.target.checked); setError('') }} className="w-4 h-4 mt-0.5 rounded text-emerald-600 focus:ring-emerald-500" />
            <span className="text-xs text-emerald-950 leading-relaxed font-semibold">أؤكد استلام المبلغ والتحقق من صحة العملية واعتمادها.</span>
          </label>
        </div>

        {error && <p role="alert" className="mt-4 rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2.5 text-xs text-red-600 m-0">{error}</p>}
        <div className="mt-5 rounded-xl bg-[#FBF5F6] border border-[#EED5DF] p-3 text-xs text-[#855A6B] flex items-start gap-2">
          <Send className="w-4 h-4 text-[#B2456E] shrink-0 mt-0.5" />
          <span>يُحفظ تأكيد الدفع في قاعدة البيانات فوراً. ويمكنك إرسال رسالة شكر للعميل عبر واتساب بعد التأكيد.</span>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="px-4 py-2.5 rounded-xl text-xs font-bold text-[#855A6B] hover:bg-[#F7E3EA] disabled:opacity-50">إلغاء</button>
          <button type="submit" disabled={busy} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-all cursor-pointer disabled:opacity-60">
            <CheckCircle2 className="w-4 h-4" />{busy ? 'جارٍ حفظ التأكيد...' : 'تأكيد واعتماد الدفع الآن'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

// ── OrderInvoiceModal ─────────────────────────────────────────────────────

function OrderInvoiceModal({ order, existingInvoice, invoices, products, settings, onAdd, onUpdate, onPersistSignature, notify, onClose }: {
  order: Order; existingInvoice: Invoice | null; invoices: Invoice[]; products: Product[]
  settings: SiteSettings
  onAdd: (draft: InvoiceDraft) => Promise<Invoice>
  onUpdate: (invoice: Invoice) => Promise<void>
  onPersistSignature?: (signature: InvoiceSignature) => Promise<void>
  notify: (msg: string, type?: 'success' | 'error') => void
  onClose: () => void
}) {
  const [saving, setSaving]  = useState(false)
  const [created, setCreated] = useState<Invoice | null>(null)

  const initialDraft = useMemo<InvoiceDraft>(() => {
    const savedSig = settings.invoiceSignature
    const address  = [order.governorate, order.city, order.address].filter(Boolean).join('، ')
    const notes    = [
      `رقم الطلب: #${order.id.slice(0, 8)}`,
      order.couponCode    ? `كوبون الخصم: ${order.couponCode} (خصم: ${order.discountAmount || 0} ₪)` : '',
      order.deliveryNotes ? `التوصيل: ${order.deliveryNotes}` : '',
      order.notes         ? `ملاحظات الطلب: ${order.notes}` : '',
    ].filter(Boolean).join('\n')
    return {
      invoiceNumber: nextInvoiceNumber(invoices, 'sale'),
      type: 'sale', orderId: order.id,
      customerName: order.customer || '', customerPhone: order.phone || '',
      deliveryAddress: address,
      items: [
        ...order.items.map((item, idx) => ({
          id: `${order.id}-${idx}`,
          ...(item.productId ? { productId: item.productId } : {}),
          name: item.productName, image: item.image || undefined, price: Number(item.price) || 0, quantity: item.quantity ?? 1, discount: 0,
        })),
        ...(order.shippingFeeIncluded !== false && (order.shippingFee || 0) > 0
          ? [{ id: `${order.id}-shipping`, name: 'رسوم التوصيل', price: Number(order.shippingFee), quantity: 1, discount: 0 }]
          : []),
      ],
      extraDiscount: Number(order.discountAmount) || 0,
      notes,
      paymentMethod: order.paymentMethod || order.requestedPaymentMethod || undefined,
      paymentMethodLabel: order.paymentMethodLabel || undefined,
      ...(Boolean(savedSig?.drawing || savedSig?.image) && savedSig ? { signature: { ...savedSig } } : {}),
      createdAt: new Date().toISOString(),
    }
  }, [invoices, order, settings.invoiceSignature])

  async function handleSave(draft: InvoiceDraft) {
    setSaving(true)
    try {
      if (existingInvoice) {
        const updated: Invoice = { ...draft, id: existingInvoice.id, createdAt: draft.createdAt || existingInvoice.createdAt }
        await onUpdate(updated); notify(`تم تحديث الفاتورة ${updated.invoiceNumber} وحفظ الخصومات بنجاح`)
        setCreated(updated)
      } else {
        const inv = await onAdd(draft); notify(`تم إصدار الفاتورة ${inv.invoiceNumber} وحفظها بنجاح`)
        setCreated(inv)
      }
    } catch (err) {
      console.error('Invoice save error:', err)
      notify('تعذر حفظ الفاتورة. تحقق من الاتصال والصلاحيات.', 'error')
    } finally { setSaving(false) }
  }

  if (created) return <InvoicePreviewModal invoice={created} settings={settings} notify={notify} onClose={onClose} />

  return (
    <Modal onClose={onClose} size="2xl" structured className="p-0">
      <InvoiceEditor existing={existingInvoice} initialDraft={initialDraft} lockType
        invoices={invoices} products={products} settings={settings}
        saving={saving} onSave={handleSave} onPersistSignature={onPersistSignature}
        onClose={onClose} notify={notify}
        contextLabel={`من الطلب #${order.id.slice(0, 8)} · ${existingInvoice ? 'عدّل الخصومات ثم احفظ التحديث' : 'عدّل خصم أي صنف أو الخصم الكلي ثم احفظ الفاتورة'}`}
      />
    </Modal>
  )
}

// ── InvoicePreviewModal ───────────────────────────────────────────────────

function InvoicePreviewModal({ invoice, settings, notify, onClose }: {
  invoice: Invoice; settings: SiteSettings
  notify: (msg: string, type?: 'success' | 'error') => void
  onClose: () => void
}) {
  const [imageSaving, setImageSaving] = useState(false)
  const whatsapp = invoiceWhatsAppLink(invoice)

  function shareInvoice() {
    if (!whatsapp) { notify('لا يوجد رقم واتساب صالح لهذه الفاتورة', 'error'); return }
    window.open(`${whatsapp}?text=${encodeURIComponent(buildInvoiceShareText(invoice, settings))}`, '_blank', 'noopener,noreferrer')
  }

  async function saveAsImage() {
    setImageSaving(true)
    try { downloadManualInvoiceImage(await createManualInvoiceImage(invoice, settings), invoice); notify(`تم حفظ ${invoice.invoiceNumber} كصورة`) }
    catch { notify('تعذر إنشاء صورة الفاتورة.', 'error') } finally { setImageSaving(false) }
  }

  return (
    <Modal onClose={onClose} size="xl" structured className="p-0">
      <div className="bg-[#FBF5F6] p-4 border-b border-[#EED5DF] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <ReceiptText className="w-4 h-4 text-[#B2456E]" />
          <span className="font-bold text-sm text-[#4F1B30]">{invoice.invoiceNumber}</span>
          <span className="text-[10px] text-[#855A6B]">{invoiceDateLabel(invoice.createdAt)}</span>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={shareInvoice} className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold px-3 py-2 flex items-center gap-1.5 cursor-pointer">
            <MessageCircle className="w-3.5 h-3.5" />واتساب
          </button>
          <button onClick={() => printManualInvoice(invoice, settings)} className="rounded-lg bg-[#B2456E] hover:bg-[#943459] text-white text-[11px] font-bold px-3 py-2 flex items-center gap-1.5 cursor-pointer">
            <Printer className="w-3.5 h-3.5" />طباعة / PDF
          </button>
          <button onClick={() => { void saveAsImage() }} disabled={imageSaving} className="rounded-lg bg-[#F7E3EA] hover:bg-[#14243A] text-[#C99E82] text-[11px] font-bold px-3 py-2 flex items-center gap-1.5 cursor-pointer disabled:opacity-60">
            {imageSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImageDown className="w-3.5 h-3.5" />}حفظ كصورة
          </button>
          <button onClick={onClose} className="w-8 h-8 rounded-lg border border-[#EED5DF] bg-white text-[#855A6B] flex items-center justify-center cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
      </div>
      <iframe title={`معاينة ${invoice.invoiceNumber}`} srcDoc={buildManualInvoiceHtml(invoice, settings)} className="w-full flex-1 min-h-[60vh] bg-white" />
    </Modal>
  )
}

// ── OrderEditor ───────────────────────────────────────────────────────────

function OrderEditor({ order, onClose, onSave }: { order: Order; onClose: () => void; onSave: (order: Order) => Promise<void> }) {
  const [draft, setDraft]   = useState(order)
  const [saving, setSaving] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!draft.customer.trim() || draft.total < 0) return
    setSaving(true)
    try {
      await onSave({
        ...draft,
        customer: draft.customer.trim(), phone: draft.phone?.trim(), email: draft.email?.trim(),
        governorate: draft.governorate?.trim(), city: draft.city?.trim(), address: draft.address?.trim(),
        deliveryNotes: draft.deliveryNotes?.trim(), notes: draft.notes?.trim(),
        total: Number(draft.total) || 0,
      })
    } catch { } finally { setSaving(false) }
  }

  const ic = 'w-full bg-[#FBF5F6] border border-[#EED5DF] rounded-xl px-3.5 py-2.5 text-xs text-[#4F1B30] outline-none focus:border-[#B2456E]'

  return (
    <Modal onClose={onClose} size="lg">
      <form onSubmit={submit} className="p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4 border-b border-[#EED5DF] pb-4">
          <div>
            <h2 className="font-serif text-2xl text-[#4F1B30] m-0">تعديل الطلب</h2>
            <p className="text-xs text-[#855A6B] m-0 mt-1" dir="ltr">#{order.id}</p>
          </div>
          <button type="button" onClick={onClose} className="w-9 h-9 rounded-xl hover:bg-[#F7E3EA] text-[#855A6B] flex items-center justify-center"><X className="w-5 h-5" /></button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
          <Field label="اسم العميل"><input required value={draft.customer} onChange={e => setDraft(c => ({ ...c, customer: e.target.value }))} className={ic} /></Field>
          <Field label="رقم الهاتف"><input value={draft.phone ?? ''} dir="ltr" onChange={e => setDraft(c => ({ ...c, phone: e.target.value }))} className={`${ic} text-left`} /></Field>
          <Field label="إجمالي الطلب (شيكل)"><input required min="0" type="number" value={draft.total} onChange={e => setDraft(c => ({ ...c, total: Number(e.target.value) }))} className={ic} /></Field>
          <Field label="حالة الطلب">
            <SelectMenu value={draft.status} options={STATUS_OPTIONS} onChange={v => setDraft(c => ({ ...c, status: v as OrderStatus }))} variant="admin" className="w-full" ariaLabel="حالة الطلب" />
          </Field>
          <div className="sm:col-span-2 rounded-xl border border-[#EED5DF] bg-[#FBF5F6] p-3 text-xs">
            <strong className="text-[#4F1B30]">الدفع:</strong>{' '}
            <span className="text-[#855A6B]">{draft.paymentMethodLabel || 'غير محدد'} — {paymentStatusView(draft).label}</span>
            {draft.paymentReceiptUrl && (
              <div className="mt-2 pt-2 border-t border-[#EED5DF] flex items-center justify-between">
                <span className="text-emerald-700 font-bold flex items-center gap-1.5"><Receipt className="w-3.5 h-3.5" /> إشعار التحويل مرفوع</span>
                <a href={draft.paymentReceiptUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[#B2456E] hover:underline font-bold text-[11px]">
                  <ExternalLink className="w-3 h-3" /> فتح الإشعار
                </a>
              </div>
            )}
          </div>
          <CustomerDetailsEditor draft={draft} onChange={setDraft} />
          <div className="sm:col-span-2">
            <Field label="المنتجات المسجلة">
              <div className="bg-[#FBF5F6] border border-[#EED5DF] rounded-xl px-3.5 py-3 text-xs text-[#855A6B]">
                {order.items.length > 0 ? formatOrderItems(order) : 'لا توجد منتجات مسجلة'}
              </div>
            </Field>
          </div>
          {formatOrderCurrency(order) && (
            <div className="sm:col-span-2">
              <Field label="عملة العرض وقت الطلب">
                <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl px-3.5 py-3 text-xs text-[#B2456E]">{formatOrderCurrency(order)}</div>
              </Field>
            </div>
          )}
          <div className="sm:col-span-2">
            <Field label="الملاحظات"><textarea rows={4} value={draft.notes ?? ''} onChange={e => setDraft(c => ({ ...c, notes: e.target.value }))} className={`${ic} resize-y`} /></Field>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-5 mt-6 border-t border-[#EED5DF]">
          <button type="button" onClick={onClose} className="px-5 py-3 rounded-xl text-xs font-bold text-[#855A6B] hover:bg-[#F7E3EA]">إلغاء</button>
          <button disabled={saving} className="px-5 py-3 rounded-xl text-xs font-bold text-white bg-[#B2456E] hover:bg-[#943459] disabled:opacity-60">
            {saving ? 'جارٍ الحفظ...' : 'حفظ التعديلات'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function CustomerDetailsEditor({ draft, onChange }: { draft: Order; onChange: (o: Order) => void }) {
  const ic = 'w-full bg-[#FBF5F6] border border-[#EED5DF] rounded-xl px-3.5 py-2.5 text-xs text-[#4F1B30] outline-none focus:border-[#B2456E]'
  return (
    <div className="sm:col-span-2 rounded-2xl border border-[#EED5DF] bg-[#FBF5F6] p-4 space-y-3">
      <p className="text-xs font-bold text-[#4F1B30] m-0">بيانات العميل والتوصيل</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="البريد الإلكتروني"><input type="email" dir="ltr" value={draft.email ?? ''} onChange={e => onChange({ ...draft, email: e.target.value })} className={`${ic} text-left`} /></Field>
        <Field label="المحافظة"><input value={draft.governorate ?? ''} onChange={e => onChange({ ...draft, governorate: e.target.value })} className={ic} /></Field>
        <Field label="المدينة"><input value={draft.city ?? ''} onChange={e => onChange({ ...draft, city: e.target.value })} className={ic} /></Field>
        <Field label="العنوان"><textarea rows={2} value={draft.address ?? ''} onChange={e => onChange({ ...draft, address: e.target.value })} className={`${ic} resize-none`} /></Field>
        <div className="sm:col-span-2">
          <Field label="ملاحظات التوصيل"><textarea rows={2} value={draft.deliveryNotes ?? ''} onChange={e => onChange({ ...draft, deliveryNotes: e.target.value })} className={`${ic} resize-none`} /></Field>
        </div>
      </div>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block text-xs font-bold text-[#4F1B30]">{label}<span className="block mt-1.5">{children}</span></label>
}

function DateFilterButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={`px-3 py-2 rounded-xl text-xs font-bold transition-all ${active ? 'bg-[#B2456E] text-white' : 'border border-[#EED5DF] text-[#855A6B] hover:border-[#B2456E]'}`}>
      {children}
    </button>
  )
}
