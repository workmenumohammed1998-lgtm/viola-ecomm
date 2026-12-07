import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  TrendingUp,
  ShoppingBag,
  Package,
  Layers,
  ArrowLeft,
  Sparkles,
  Trash2,
  CheckCircle2,
  Clock,
  AlertCircle,
  Phone,
  Star,
  Calendar,
} from 'lucide-react'
import type { Product, Order, CustomerReview, Invoice, AdminUser } from '../../types'
import { calculateInvoiceTotals } from '../../utils/manualInvoice'
import { isOrderPaid } from '../../utils/commerce'
import { hasPermission } from '../../utils/staffRoles'

interface Props {
  products: Product[]
  orders: Order[]
  invoices?: Invoice[]
  categoriesCount?: number
  reviews?: CustomerReview[]
  user?: AdminUser | null
  onNavigate: (tab: string) => void
}

function formatOrderDate(dateStr?: string) {
  if (!dateStr) return '—'
  try {
    const d = new Date(dateStr)
    if (isNaN(d.getTime())) return dateStr
    return d.toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' })
  } catch {
    return dateStr
  }
}

const STATUS_STYLE: Record<string, string> = {
  'جديد':        'status-new',
  'قيد التجهيز': 'status-process',
  'تم التواصل':  'status-contact',
  'مكتمل':       'status-done',
  'ملغي':        'status-cancel',
}

export default function AdminOverview({
  products,
  orders,
  invoices = [],
  categoriesCount = 0,
  reviews = [],
  user,
  onNavigate,
}: Props) {
  const navigate = useNavigate()
  const [isProcessing, setIsProcessing] = useState(false)
  const visibleReviewsCount = reviews.filter(r => r.isVisible).length
  const canOrders = hasPermission(user, 'manage_orders')
  const canProducts = hasPermission(user, 'manage_products')
  const canCategories = hasPermission(user, 'manage_categories')
  const canReviews = hasPermission(user, 'manage_reviews')
  const canAnalytics = hasPermission(user, 'view_analytics')

  function goToTab(tab: string) {
    const pathMap: Record<string, string> = {
      orders: '/admin/orders',
      products: '/admin/products',
      categories: '/admin/categories',
      analytics: '/admin/analytics',
      staff: '/admin/staff',
      logs: '/admin/logs',
      reviews: '/admin/reviews',
    }
    if (pathMap[tab]) {
      navigate(pathMap[tab])
      return
    }
    onNavigate(tab)
  }

  const linkedSaleInvoiceByOrder = new Map<string, Invoice>()
  invoices.forEach(invoice => {
    if (invoice.type === 'sale' && invoice.orderId && !linkedSaleInvoiceByOrder.has(invoice.orderId)) {
      linkedSaleInvoiceByOrder.set(invoice.orderId, invoice)
    }
  })
  const paidOrders      = orders.filter(o => o.status !== 'ملغي' && isOrderPaid(o))
  // When an invoice was issued for an order, its final total (after discounts) is the actual sale value.
  const totalSales      = paidOrders.reduce((sum, order) => {
    const linkedInvoice = linkedSaleInvoiceByOrder.get(order.id)
    return sum + (linkedInvoice ? calculateInvoiceTotals(linkedInvoice).total : Number(order.total) || 0)
  }, 0)
  const newOrders       = orders.filter(o => o.status === 'جديد').length
  const publishedProducts = products.filter(p => p.isPublished).length

  // Keep isProcessing in state for future async operations if needed
  void isProcessing

  const KPI_CARDS = [
    ...(canOrders ? [
      {
        label: 'إجمالي المبيعات',
        value: totalSales.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 }),
        unit: 'شيكل',
        icon: TrendingUp,
        iconBg: 'bg-[#F7E3EA] text-[#B2456E] border border-[#B2456E]/20',
        note: paidOrders.length > 0 ? 'من الطلبات المكتملة أو المؤكدة الدفع' : 'لا توجد مبيعات مؤكدة الدفع بعد',
        noteIcon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />,
        noteColor: paidOrders.length > 0 ? 'text-emerald-800 font-bold' : 'text-[#855A6B]',
      },
      {
        label: 'طلبات جديدة',
        value: newOrders,
        unit: 'طلب',
        icon: Clock,
        iconBg: 'bg-[#B2456E]/15 text-[#B2456E] border border-[#B2456E]/25',
        note: newOrders > 0 ? 'بحاجة للمتابعة' : 'تم الرد على الكل',
        noteColor: 'text-[#B2456E]',
      },
    ] : []),
    ...(canProducts ? [
      {
        label: 'المنتجات المعروضة',
        value: publishedProducts,
        unit: `من ${products.length}`,
        icon: Package,
        iconBg: 'bg-[#FBF5F6] text-[#B2456E] border border-[#EED5DF]',
        note: 'جاهزة للشراء في المتجر',
        noteColor: 'text-[#855A6B]',
      },
    ] : []),
    ...(canCategories ? [
      {
        label: 'أقسام الكتالوج',
        value: categoriesCount,
        unit: 'أقسام',
        icon: Layers,
        iconBg: 'bg-[#F7E3EA] text-[#B2456E] border border-[#EED5DF]',
        note: 'منتجات العناية والجمال',
        noteColor: 'text-[#855A6B]',
      },
    ] : []),
  ]

  return (
    <div className="space-y-5 sm:space-y-6 animate-fade-in max-w-7xl mx-auto">

      {/* ── Welcome Banner ── */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#EED5DF] p-5 sm:p-8 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="eyebrow mb-2">
              <Sparkles className="w-3.5 h-3.5 text-[#B2456E]" />
              <span>نظرة عامة على الأداء والمبيعات</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-4xl font-normal text-[#4F1B30] m-0 mb-2" style={{ fontFamily: 'Cairo, sans-serif' }}>
              مرحباً بك في لوحة الإدارة
            </h1>
            <p className="text-xs sm:text-sm text-[#855A6B] m-0">
              متابعة فورية للطلبات الواردة، كتالوج المنتجات، وحركة المبيعات في متجر فيولا.
            </p>
          </div>

          <div className="flex flex-row sm:flex-col gap-2 sm:gap-2 shrink-0">
            {canProducts && (
              <button
                onClick={() => goToTab('products')}
                className="flex-1 sm:flex-none rounded-full bg-[#B2456E] hover:bg-[#943459] text-white text-xs font-bold px-4 sm:px-5 py-2.5 sm:py-3 shadow-xs hover:shadow-md transition-all flex items-center justify-center gap-2"
              >
                <Package className="w-4 h-4" />
                <span>إدارة المنتجات</span>
              </button>
            )}
            {canOrders && (
              <button
                onClick={() => goToTab('orders')}
                className="flex-1 sm:flex-none rounded-full bg-[#FBF5F6] border border-[#EED5DF] hover:border-[#B2456E] text-[#4F1B30] text-xs font-bold px-4 sm:px-5 py-2.5 sm:py-3 transition-all flex items-center justify-center gap-2"
              >
                <ShoppingBag className="w-4 h-4 text-[#B2456E]" />
                <span>الطلبات ({orders.length})</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── KPI Cards — 2 col on mobile, 4 col on xl ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
        {KPI_CARDS.map(card => {
          const Icon = card.icon
          return (
            <div
              key={card.label}
              className="bg-white rounded-2xl border border-[#EED5DF] p-4 sm:p-5 shadow-xs hover:border-[#B2456E] transition-all"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] sm:text-xs font-bold text-[#855A6B] leading-tight">{card.label}</span>
                <div className={`w-8 h-8 sm:w-10 sm:h-10 rounded-xl ${card.iconBg} flex items-center justify-center shrink-0`}>
                  <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
              </div>
              <div className="flex items-baseline gap-1 mb-1">
                <strong className="text-2xl sm:text-3xl font-serif text-[#4F1B30]" style={{ fontFamily: 'Cairo, sans-serif' }}>
                  {card.value}
                </strong>
                <small className="text-[10px] sm:text-xs text-[#855A6B] font-semibold">{card.unit}</small>
              </div>
              <p className={`text-[10px] sm:text-[11px] font-semibold m-0 flex items-center gap-1 ${card.noteColor}`}>
                {card.noteIcon}
                <span className="leading-tight">{card.note}</span>
              </p>
            </div>
          )
        })}

        {/* Customer Reviews card — navigates to Reviews page */}
        {canReviews && (
        <div
          onClick={() => goToTab('reviews')}
          className="col-span-2 lg:col-span-4 xl:col-span-1 bg-white rounded-2xl border border-[#EED5DF] p-4 sm:p-5 shadow-xs hover:border-[#B2456E] transition-all cursor-pointer group hover:shadow-sm"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] sm:text-xs font-bold text-[#855A6B]">آراء الزبائن</span>
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Star className="w-4 h-4 sm:w-5 sm:h-5 fill-amber-400" />
            </div>
          </div>
          <div className="flex items-baseline gap-1 mb-1">
            <strong className="text-2xl sm:text-3xl font-serif text-[#4F1B30]" style={{ fontFamily: 'Cairo, sans-serif' }}>
              {reviews.length}
            </strong>
            <small className="text-[10px] sm:text-xs text-[#855A6B] font-semibold">
              تقييم ({visibleReviewsCount} معروض)
            </small>
          </div>
          <p className="text-[10px] sm:text-[11px] text-[#B2456E] font-semibold m-0 flex items-center gap-1 group-hover:underline">
            <span>إدارة وعرض التقييمات</span>
            <ArrowLeft className="w-3 h-3" />
          </p>
        </div>
        )}
      </div>

      {/* ── Analytics Quick Preview Card ── */}
      {canAnalytics && (
      <div
        onClick={() => goToTab('analytics')}
        className="bg-white rounded-2xl sm:rounded-3xl border border-[#EED5DF] hover:border-[#B2456E] p-5 sm:p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer transition-all"
      >
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#F7E3EA] text-[#B2456E] border border-[#EED5DF] flex items-center justify-center shrink-0">
            <TrendingUp className="w-6 h-6 stroke-[2]" />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <h3 className="font-bold text-sm sm:text-base text-[#4F1B30] m-0">رصد وتحليلات زيارات المتجر</h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                ● مباشر
              </span>
            </div>
            <p className="text-xs text-[#855A6B] m-0">
              تقارير تفاعلية للأجهزة المستخدمة، قنوات الدخول، وساعات الذروة اليومية للزوار.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); goToTab('analytics') }}
          className="rounded-xl bg-[#B2456E] hover:bg-[#943459] text-white text-xs font-bold px-5 py-2.5 flex items-center justify-center gap-2 shadow-xs transition-all cursor-pointer shrink-0"
        >
          <span>عرض تقرير الزيارات المفصل</span>
          <ArrowLeft className="w-3.5 h-3.5" />
        </button>
      </div>
      )}

      {/* ── Recent Orders Section ── */}
      {canOrders && (
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#EED5DF] overflow-hidden shadow-xs">
        <div className="p-4 sm:p-6 border-b border-[#EED5DF] flex items-center justify-between gap-3">
          <div>
            <h3 className="font-serif text-lg sm:text-xl font-bold text-[#4F1B30] m-0 mb-0.5" style={{ fontFamily: 'Cairo, sans-serif' }}>
              أحدث طلبات الزبائن
            </h3>
            <p className="text-xs text-[#855A6B] m-0 hidden sm:block">
              آخر الطلبات المستلمة عبر المتجر والمحفوظة في قاعدة البيانات
            </p>
          </div>
          <button
            onClick={() => goToTab('orders')}
            className="text-xs font-bold text-[#B2456E] hover:underline flex items-center gap-1.5 shrink-0"
          >
            <span className="hidden sm:inline">عرض كافة الطلبات</span>
            <span className="sm:hidden">الكل</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
        </div>

        {orders.length === 0 ? (
          <div className="text-center py-12 p-6">
            <div className="w-14 h-14 rounded-2xl bg-[#FBF5F6] text-[#B2456E] flex items-center justify-center mx-auto mb-3">
              <ShoppingBag className="w-6 h-6 stroke-[1.5]" />
            </div>
            <h4 className="font-serif text-lg text-[#4F1B30] m-0 mb-1">لا توجد طلبات مسجلة بعد</h4>
            <p className="text-xs text-[#855A6B] m-0">ستظهر هنا تفاصيل طلبات الزبائن بمجرد إرسالها.</p>
          </div>
        ) : (
          <>
            {/* ── Desktop Table (hidden on mobile) ── */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#FBF5F6] text-[#855A6B] font-bold border-b border-[#EED5DF]">
                  <tr>
                    <th className="p-4">العميل</th>
                    <th className="p-4">رقم التواصل</th>
                    <th className="p-4">المنتجات</th>
                    <th className="p-4">الإجمالي</th>
                    <th className="p-4">الحالة</th>
                    <th className="p-4">التاريخ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F7E3EA]">
                  {orders.slice(0, 5).map(o => (
                    <tr key={o.id} className="hover:bg-[#F7E3EA]/50 transition-colors">
                      <td className="p-4 font-bold text-[#4F1B30]">{o.customer}</td>
                      <td className="p-4 text-[#855A6B]" dir="ltr">{o.phone || '—'}</td>
                      <td className="p-4 text-[#855A6B]">{o.itemsCount} منتجات</td>
                      <td className="p-4 font-bold text-[#B2456E]">{o.total} شيكل</td>
                      <td className="p-4">
                        <span className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold ${STATUS_STYLE[o.status] ?? ''}`}>
                          {o.status}
                        </span>
                      </td>
                      <td className="p-4 text-[#855A6B]">{formatOrderDate(o.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* ── Mobile Cards (hidden on sm+) ── */}
            <div className="sm:hidden divide-y divide-[#F7E3EA]">
              {orders.slice(0, 5).map(o => (
                <div key={o.id} className="p-4 space-y-2">
                  {/* Row 1: Name + Status */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#4F1B30] text-sm truncate">{o.customer}</span>
                    <span className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0 ${STATUS_STYLE[o.status] ?? ''}`}>
                      {o.status}
                    </span>
                  </div>
                  {/* Row 2: Phone + Date */}
                  <div className="flex items-center gap-3 text-[11px] text-[#855A6B]">
                    {o.phone && (
                      <span className="flex items-center gap-1" dir="ltr">
                        <Phone className="w-3 h-3 text-[#B2456E]" />
                        {o.phone}
                      </span>
                    )}
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-[#B2456E]" />
                      {formatOrderDate(o.createdAt)}
                    </span>
                  </div>
                  {/* Row 3: Items + Total */}
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#855A6B]">{o.itemsCount} منتجات</span>
                    <span className="font-bold text-[#B2456E]">{o.total} شيكل</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
      )}

    </div>
  )
}
