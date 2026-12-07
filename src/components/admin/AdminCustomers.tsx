import { useMemo, useState } from 'react'
import Pagination from '../ui/Pagination'
import {
  CalendarDays,
  Eye,
  FileText,
  Filter,
  MessageCircle,
  Phone,
  ReceiptText,
  Search,
  ShoppingBag,
  TrendingUp,
  UserRound,
  Users,
  X,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Invoice, Order } from '../../types'
import Modal from '../ui/Modal'
import CustomDateRangeFilter, { isDateWithinFilter, type DateRangeValue } from '../ui/CustomDateRangeFilter'
import { calculateInvoiceTotals, formatMoney, invoiceTypeLabel } from '../../utils/manualInvoice'
import { formatWhatsAppNumber, normalizeWhatsAppNumber, whatsappLink } from '../../utils/whatsapp'

interface Props {
  orders: Order[]
  invoices: Invoice[]
}

type CustomerRecord = {
  key: string
  name: string
  phone: string
  address: string
  orders: Order[]
  saleInvoices: Invoice[]
  purchaseInvoices: Invoice[]
  totalSpent: number
  firstActivity: string
  lastActivity: string
}

type CustomerFilter = 'all' | 'active_orders' | 'unpaid'

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' })
}

function customerKey(name: string, phone?: string) {
  const normalizedName = name.trim().toLocaleLowerCase('ar').replace(/\s+/g, ' ')
  const digits = normalizeWhatsAppNumber(phone || '')
  // Keep distinct people separate even when they share a family/business phone.
  // The same name+phone pair still merges orders and invoices correctly.
  if (digits) return `customer:${digits}|${normalizedName}`
  return `customer:name:${normalizedName}`
}

function orderAddress(order: Order) {
  return [order.governorate, order.city, order.address].filter(Boolean).join('، ')
}

export default function AdminCustomers({ orders, invoices }: Props) {
  const [search, setSearch] = useState('')
  const [customerFilter, setCustomerFilter] = useState<CustomerFilter>('all')
  const [dateRange, setDateRange] = useState<DateRangeValue>({ preset: 'all' })
  const [selected, setSelected] = useState<CustomerRecord | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const customers = useMemo(() => {
    const map = new Map<string, CustomerRecord>()

    function ensure(name: string, phone: string | undefined, date: string) {
      const cleanName = name.trim() || 'زبون'
      const key = customerKey(cleanName, phone)
      const existing = map.get(key)
      if (existing) {
        if (date && new Date(date).getTime() < new Date(existing.firstActivity).getTime()) existing.firstActivity = date
        if (date && new Date(date).getTime() > new Date(existing.lastActivity).getTime()) existing.lastActivity = date
        if (!existing.phone && phone) existing.phone = phone
        return existing
      }
      const record: CustomerRecord = {
        key,
        name: cleanName,
        phone: phone?.trim() || '',
        address: '',
        orders: [],
        saleInvoices: [],
        purchaseInvoices: [],
        totalSpent: 0,
        firstActivity: date,
        lastActivity: date,
      }
      map.set(key, record)
      return record
    }

    const invoicedOrderIds = new Set(
      invoices
        .map(invoice => invoice.orderId)
        .filter((orderId): orderId is string => Boolean(orderId))
    )

    orders.forEach(order => {
      const record = ensure(order.customer || '', order.phone, order.createdAt)
      record.orders.push(order)
      if (!record.address) record.address = orderAddress(order)
      // If an invoice was issued for this order, the invoice total (after discounts) is the actual amount.
      if (order.status !== 'ملغي' && !invoicedOrderIds.has(order.id)) record.totalSpent += order.total
    })

    invoices.forEach(invoice => {
      const record = ensure(invoice.customerName, invoice.customerPhone, invoice.createdAt)
      if (invoice.type === 'sale') {
        record.saleInvoices.push(invoice)
        record.totalSpent += calculateInvoiceTotals(invoice).total
      } else {
        record.purchaseInvoices.push(invoice)
      }
      if (!record.address && invoice.deliveryAddress) record.address = invoice.deliveryAddress
    })

    return [...map.values()].sort((a, b) => new Date(b.lastActivity).getTime() - new Date(a.lastActivity).getTime())
  }, [orders, invoices])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    const digits = search.replace(/\D/g, '')
    return customers.filter(customer => {
      if (!isDateWithinFilter(customer.lastActivity, dateRange)) return false
      if (customerFilter === 'active_orders' && !customer.orders.some(order => ['جديد', 'قيد التجهيز', 'تم التواصل'].includes(order.status))) return false
      if (customerFilter === 'unpaid' && !customer.orders.some(order => order.status !== 'ملغي' && order.paymentStatus !== 'paid')) return false
      if (!term) return true

      const inName = customer.name.toLowerCase().includes(term)
      const inAddress = customer.address.toLowerCase().includes(term)
      const inPhone = digits ? normalizeWhatsAppNumber(customer.phone).includes(digits) : false
      return inName || inAddress || inPhone
    })
  }, [customers, search, customerFilter, dateRange])

  const filterOptions: { id: CustomerFilter; label: string }[] = [
    { id: 'all', label: 'كل العملاء' },
    { id: 'active_orders', label: 'طلبات قيد المتابعة' },
    { id: 'unpaid', label: 'دفع غير مكتمل' },
  ]

  const stats = useMemo(() => ({
    total: customers.length,
    withOrders: customers.filter(customer => customer.orders.length > 0).length,
    totalValue: customers.reduce((sum, customer) => sum + customer.totalSpent, 0),
  }), [customers])

  return (
    <div className="space-y-5 max-w-7xl mx-auto animate-fade-in">
      {/* Header */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#EED5DF] p-5 sm:p-7 shadow-xs">
        <div className="eyebrow mb-2">
          <Users className="w-3.5 h-3.5 text-[#B2456E]" />
          الزبائن
        </div>
        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#4F1B30] m-0" style={{ fontFamily: 'Cairo, sans-serif' }}>
          عملاء فيولا
        </h1>
        <p className="text-xs text-[#855A6B] m-0 mt-1.5 leading-relaxed max-w-2xl">
          كل من يقوم بالطلب من المتجر أو تُنشأ له فاتورة يظهر هنا تلقائياً مع بياناته وسجل تعاملاته.
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl border border-[#B2456E] p-4 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#855A6B]">إجمالي الزبائن</span>
            <span className="w-8 h-8 rounded-xl bg-[#FBF5F6] text-[#B2456E] flex items-center justify-center"><Users className="w-4 h-4" /></span>
          </div>
          <strong className="text-2xl font-serif text-[#4F1B30]" style={{ fontFamily: 'Cairo, sans-serif' }}>{stats.total}</strong>
          <span className="text-[10px] text-[#855A6B] font-semibold mr-1">زبون</span>
        </div>
        <div className="bg-white rounded-2xl border border-[#EED5DF] p-4 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#855A6B]">لديهم طلبات</span>
            <span className="w-8 h-8 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center"><ShoppingBag className="w-4 h-4" /></span>
          </div>
          <strong className="text-2xl font-serif text-[#4F1B30]" style={{ fontFamily: 'Cairo, sans-serif' }}>{stats.withOrders}</strong>
          <span className="text-[10px] text-[#855A6B] font-semibold mr-1">زبون</span>
        </div>
        <div className="bg-white rounded-2xl border border-[#EED5DF] p-4 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#855A6B]">قيمة التعاملات</span>
            <span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center"><TrendingUp className="w-4 h-4" /></span>
          </div>
          <strong className="text-xl font-bold text-emerald-800">{formatMoney(stats.totalValue)}</strong>
          <span className="text-[10px] text-[#855A6B] font-semibold block">طلبات + فواتير بيع</span>
        </div>
      </div>

      {/* Search + useful filters */}
      <div className="bg-white rounded-2xl border border-[#EED5DF] p-3 sm:p-4 shadow-xs space-y-3">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 bg-[#FBF5F6] border border-[#EED5DF] focus-within:border-[#B2456E] rounded-xl px-3 py-2.5 flex-1 transition-colors">
            <Search className="w-4 h-4 text-[#B2456E] shrink-0" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="ابحثي بالاسم، رقم الواتساب، أو العنوان..."
              className="bg-transparent border-0 outline-none text-xs text-[#4F1B30] placeholder-[#64748B] flex-1"
            />
            {search && (
              <button onClick={() => setSearch('')} className="text-[#855A6B] hover:text-[#4F1B30] cursor-pointer" aria-label="مسح البحث">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <span className="text-[11px] text-[#855A6B] font-semibold shrink-0 px-2">{filtered.length} نتيجة</span>
        </div>

      </div>

      {/* List */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#EED5DF] overflow-hidden shadow-xs">
        <div className="p-4 sm:p-5 border-b border-[#EED5DF]">
          <h2 className="font-serif text-lg sm:text-xl font-bold text-[#4F1B30] m-0" style={{ fontFamily: 'Cairo, sans-serif' }}>قائمة الزبائن</h2>
          <p className="text-[11px] text-[#855A6B] m-0 mt-0.5">
            تُحدَّث تلقائياً من طلبات المتجر، وتظهر فواتير كل زبون داخل التفاصيل
          </p>
        </div>

        {customers.length === 0 ? (
          <div className="p-10 sm:p-14 text-center">
            <div className="w-16 h-16 rounded-2xl bg-[#FBF5F6] text-[#B2456E] flex items-center justify-center mx-auto mb-3">
              <Users className="w-7 h-7 stroke-[1.5]" />
            </div>
            <h3 className="font-serif text-xl text-[#4F1B30] m-0 mb-1">لا يوجد زبائن بعد</h3>
            <p className="text-xs text-[#855A6B] m-0 mb-5">سيظهر الزبائن هنا تلقائياً بمجرد استلام أول طلب أو إنشاء أول فاتورة.</p>
            <div className="flex items-center justify-center gap-2">
              <Link to="/admin/orders" className="inline-flex items-center gap-2 rounded-xl border border-[#EED5DF] bg-white text-[#855A6B] hover:text-[#4F1B30] text-xs font-bold px-4 py-2.5 no-underline transition-colors">
                <ShoppingBag className="w-4 h-4" />
                الطلبات
              </Link>
            </div>
        <div className="flex items-center gap-2 text-[11px] font-bold text-[#855A6B]">
          <Filter className="w-3.5 h-3.5 text-[#B2456E]" />
          <span>تصفية العملاء</span>
        </div>
        <CustomDateRangeFilter value={dateRange} onChange={setDateRange} />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {filterOptions.map(option => (
            <button
              key={option.id}
              type="button"
              onClick={() => setCustomerFilter(option.id)}
              aria-pressed={customerFilter === option.id}
              className={`rounded-xl border px-3 py-2.5 text-[11px] font-bold transition-colors cursor-pointer ${customerFilter === option.id ? 'bg-[#B2456E] text-white border-[#B2456E]' : 'bg-[#FBF5F6] text-[#855A6B] border-[#EED5DF] hover:border-[#B2456E] hover:text-[#4F1B30]'}`}
            >
              {option.label}
            </button>
          ))}
        </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#855A6B]">
            لا توجد نتائج مطابقة للبحث أو الفلتر الحالي.
            {(search || customerFilter !== 'all' || dateRange.preset !== 'all') && <button type="button" onClick={() => { setSearch(''); setCustomerFilter('all'); setDateRange({ preset: 'all' }) }} className="block mx-auto mt-3 rounded-lg border border-[#EED5DF] bg-white hover:border-[#B2456E] text-[#B2456E] text-[11px] font-bold px-3 py-1.5 cursor-pointer">مسح البحث والفلاتر</button>}
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#FBF5F6] text-[#855A6B] font-bold border-b border-[#EED5DF]">
                  <tr>
                    <th className="p-4">الزبون</th>
                    <th className="p-4">واتساب</th>
                    <th className="p-4">العنوان</th>
                    <th className="p-4 text-center">الطلبات</th>
                    <th className="p-4 text-center">الفواتير</th>
                    <th className="p-4">قيمة التعاملات</th>
                    <th className="p-4">آخر نشاط</th>
                    <th className="p-4 text-center">تفاصيل</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F7E3EA]">
                  {filtered
                    .slice((currentPage - 1) * pageSize, currentPage * pageSize)
                    .map(customer => (
                    <tr key={customer.key} className="hover:bg-[#F7E3EA]/50 transition-colors">
                      <td className="p-4">
                        <span className="flex items-center gap-2">
                          <span className="w-8 h-8 rounded-full bg-[#FBF5F6] text-[#B2456E] flex items-center justify-center shrink-0"><UserRound className="w-4 h-4" /></span>
                          <span className="font-bold text-[#4F1B30]">{customer.name}</span>
                        </span>
                      </td>
                      <td className="p-4 text-[#855A6B] font-mono" dir="ltr">{customer.phone ? formatWhatsAppNumber(customer.phone) : '—'}</td>
                      <td className="p-4 text-[#855A6B] max-w-[220px]"><span className="block truncate">{customer.address || '—'}</span></td>
                      <td className="p-4 text-center font-bold text-[#4F1B30]">{customer.orders.length}</td>
                      <td className="p-4 text-center font-bold text-[#4F1B30]">{customer.saleInvoices.length + customer.purchaseInvoices.length}</td>
                      <td className="p-4 font-bold text-[#B2456E]">{formatMoney(customer.totalSpent)}</td>
                      <td className="p-4 text-[#855A6B]">{formatDate(customer.lastActivity)}</td>
                      <td className="p-4">
                        <button onClick={() => setSelected(customer)} className="mx-auto w-8 h-8 rounded-lg border border-[#EED5DF] hover:border-[#B2456E] text-[#855A6B] hover:text-[#B2456E] flex items-center justify-center transition-colors cursor-pointer" title="عرض التفاصيل">
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="lg:hidden divide-y divide-[#F7E3EA]">
              {filtered
                .slice((currentPage - 1) * pageSize, currentPage * pageSize)
                .map(customer => (
                <button
                  key={customer.key}
                  onClick={() => setSelected(customer)}
                  className="w-full text-right p-4 space-y-2 hover:bg-[#F7E3EA]/50 transition-colors cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-sm text-[#4F1B30]">{customer.name}</span>
                    <span className="font-bold text-[#B2456E] text-xs">{formatMoney(customer.totalSpent)}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[10px] text-[#855A6B]">
                    <span dir="ltr" className="font-mono">{customer.phone ? formatWhatsAppNumber(customer.phone) : '—'}</span>
                    <span className="flex items-center gap-1"><CalendarDays className="w-3 h-3 text-[#B2456E]" />{formatDate(customer.lastActivity)}</span>
                  </div>
                  <div className="flex items-center gap-3 text-[10px] text-[#855A6B]">
                    <span className="flex items-center gap-1"><ShoppingBag className="w-3 h-3" />{customer.orders.length} طلب</span>
                    <span className="flex items-center gap-1"><ReceiptText className="w-3 h-3" />{customer.saleInvoices.length + customer.purchaseInvoices.length} فاتورة</span>
                    {customer.address && <span className="truncate">{customer.address}</span>}
                  </div>
                </button>
              ))}
            </div>

            <Pagination
              currentPage={currentPage}
              totalItems={filtered.length}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              onPageSizeChange={setPageSize}
            />
          </>
        )}
      </div>

      {/* Customer details */}
      {selected && (
        <Modal onClose={() => setSelected(null)} size="lg" className="p-0 overflow-hidden">
          <div className="bg-[#FBF5F6] p-5 border-b border-[#EED5DF] flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-white border border-[#EED5DF] text-[#B2456E] flex items-center justify-center shrink-0">
                <UserRound className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-serif text-xl font-bold text-[#4F1B30] m-0 truncate" style={{ fontFamily: 'Cairo, sans-serif' }}>{selected.name}</h3>
                <p className="text-[11px] text-[#855A6B] m-0 mt-0.5 flex items-center gap-1" dir="ltr">
                  <Phone className="w-3 h-3 text-[#B2456E]" />
                  {selected.phone ? formatWhatsAppNumber(selected.phone) : 'لا يوجد رقم'}
                </p>
              </div>
            </div>
            <button onClick={() => setSelected(null)} className="w-8 h-8 rounded-lg border border-[#EED5DF] bg-white text-[#855A6B] flex items-center justify-center cursor-pointer shrink-0" aria-label="إغلاق">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 space-y-5 max-h-[70vh] overflow-y-auto">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="rounded-xl bg-[#FBF5F6] border border-[#EED5DF] p-3">
                <span className="text-[10px] text-[#855A6B] block">الطلبات</span>
                <strong className="text-lg text-[#4F1B30]">{selected.orders.length}</strong>
              </div>
              <div className="rounded-xl bg-[#FBF5F6] border border-[#EED5DF] p-3">
                <span className="text-[10px] text-[#855A6B] block">فواتير البيع</span>
                <strong className="text-lg text-[#4F1B30]">{selected.saleInvoices.length}</strong>
              </div>
              <div className="rounded-xl bg-[#FBF5F6] border border-[#EED5DF] p-3">
                <span className="text-[10px] text-[#855A6B] block">فواتير الشراء</span>
                <strong className="text-lg text-[#4F1B30]">{selected.purchaseInvoices.length}</strong>
              </div>
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 p-3">
                <span className="text-[10px] text-emerald-700 font-bold block">قيمة التعاملات</span>
                <strong className="text-sm text-emerald-800">{formatMoney(selected.totalSpent)}</strong>
              </div>
            </div>

            <div className="text-xs text-[#855A6B] space-y-1">
              <p className="m-0"><strong className="text-[#4F1B30]">العنوان:</strong> {selected.address || '—'}</p>
              <p className="m-0"><strong className="text-[#4F1B30]">أول تعامل:</strong> {formatDate(selected.firstActivity)}</p>
              <p className="m-0"><strong className="text-[#4F1B30]">آخر نشاط:</strong> {formatDate(selected.lastActivity)}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {selected.phone && (
                <a
                  href={whatsappLink(selected.phone)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2.5 no-underline transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  محادثة واتساب
                </a>
              )}
              <Link to="/admin/orders" className="inline-flex items-center gap-1.5 rounded-xl border border-[#EED5DF] bg-white text-[#855A6B] hover:text-[#4F1B30] text-xs font-bold px-4 py-2.5 no-underline transition-colors">
                <ShoppingBag className="w-4 h-4" />
                الطلبات
              </Link>
            </div>

            {/* Orders */}
            <div>
              <h4 className="text-xs font-bold text-[#4F1B30] m-0 mb-2 flex items-center gap-1.5">
                <ShoppingBag className="w-3.5 h-3.5 text-[#B2456E]" />
                الطلبات
              </h4>
              {selected.orders.length === 0 ? (
                <p className="text-[11px] text-[#855A6B] m-0 bg-[#FBF5F6] rounded-xl p-3">لا توجد طلبات مسجلة.</p>
              ) : (
                <div className="divide-y divide-[#F7E3EA] border border-[#EED5DF] rounded-xl overflow-hidden">
                  {selected.orders.map(order => (
                    <div key={order.id} className="flex items-center justify-between gap-2 p-3 text-[11px] bg-white">
                      <div className="min-w-0">
                        <span className="font-bold text-[#4F1B30] block">#{order.id.slice(0, 8)}</span>
                        <span className="text-[#855A6B]">{formatDate(order.createdAt)} · {order.status}</span>
                      </div>
                      <strong className="text-[#B2456E] shrink-0">{formatMoney(order.total)}</strong>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Invoices */}
            <div>
              <h4 className="text-xs font-bold text-[#4F1B30] m-0 mb-2 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-[#B2456E]" />
                الفواتير
              </h4>
              {selected.saleInvoices.length + selected.purchaseInvoices.length === 0 ? (
                <p className="text-[11px] text-[#855A6B] m-0 bg-[#FBF5F6] rounded-xl p-3">لا توجد فواتير مسجلة.</p>
              ) : (
                <div className="divide-y divide-[#F7E3EA] border border-[#EED5DF] rounded-xl overflow-hidden">
                  {[...selected.saleInvoices, ...selected.purchaseInvoices]
                    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                    .map(invoice => (
                      <div key={invoice.id} className="flex items-center justify-between gap-2 p-3 text-[11px] bg-white">
                        <div className="min-w-0">
                          <span className="font-bold text-[#4F1B30] block font-mono" dir="ltr">{invoice.invoiceNumber}</span>
                          <span className="text-[#855A6B]">{formatDate(invoice.createdAt)} · {invoiceTypeLabel(invoice.type)}</span>
                        </div>
                        <strong className="text-[#B2456E] shrink-0">{formatMoney(calculateInvoiceTotals(invoice).total)}</strong>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
