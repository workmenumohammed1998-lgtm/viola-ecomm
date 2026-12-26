import { useState, useEffect } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import {
  Truck,
  Search,
  Package,
  CheckCircle2,
  Clock,
  MapPin,
  CreditCard,
  MessageCircle,
  Copy,
  Check,
  RefreshCw,
  AlertCircle,
  ShoppingBag,
  ArrowRight,
  Gift,
  Calendar,
  XCircle,
  Sparkles,
} from 'lucide-react'
import type { Order, OrderStatus, SiteSettings } from '../types'
import { fetchOrderForTracking } from '../dataService'
import { getRecentOrders, saveRecentOrder, type RecentOrderRef } from '../utils/recentOrders'
import { BRAND } from '../utils/brand'
import { PRODUCT_PLACEHOLDER } from '../utils/placeholder'
import { formatPickupAt } from '../utils/pickupTime'
import { formatStoreDateTime } from '../utils/dateTime'
import ReviewModal from '../components/store/ReviewModal'

interface Props {
  settings?: SiteSettings
}

interface StepInfo {
  index: number
  title: string
  desc: string
  icon: typeof CheckCircle2
}

const DELIVERY_STEPS: StepInfo[] = [
  {
    index: 1,
    title: 'تم استلام الطلب',
    desc: 'تم تسجيل طلبك بنجاح وفي انتظار مراجعة وتأكيد التفاصيل',
    icon: CheckCircle2,
  },
  {
    index: 2,
    title: 'قيد التجهيز والتغليف',
    desc: 'جاري فحص المنتجات وتغليفها وتجهيزها للتسليم',
    icon: Package,
  },
  {
    index: 3,
    title: 'خرج الطلب للتوصيل',
    desc: 'تم تجهيز طلبك وتسليمه لمندوب التوصيل',
    icon: Truck,
  },
  {
    index: 4,
    title: 'تم التسليم بنجاح',
    desc: 'وصلتك الشحنة بنجاح! شكراً جزيلاً لثقتكم واختياركم لنا',
    icon: CheckCircle2,
  },
]

function getTrackingSteps(order: Pick<Order, 'fulfillmentMethod'>): StepInfo[] {
  if (order.fulfillmentMethod !== 'pickup') return DELIVERY_STEPS
  return [
    DELIVERY_STEPS[0],
    DELIVERY_STEPS[1],
    { index: 3, title: 'جاهز للاستلام من المعرض', desc: 'طلبك جاهز وينتظرك في المعرض حسب الموعد المحدد', icon: MapPin },
    { index: 4, title: 'تم الاستلام من المعرض', desc: 'تم تسليم طلبك بنجاح — شكراً لزيارتكم وثقتكم بنا', icon: CheckCircle2 },
  ]
}

function getStepProgress(status: OrderStatus): { currentStep: number; isCancelled: boolean } {
  if (status === 'ملغي') return { currentStep: 0, isCancelled: true }
  if (status === 'جديد') return { currentStep: 1, isCancelled: false }
  if (status === 'قيد التجهيز') return { currentStep: 2, isCancelled: false }
  if (status === 'تم التواصل') return { currentStep: 3, isCancelled: false }
  if (status === 'مكتمل') return { currentStep: 4, isCancelled: false }
  return { currentStep: 1, isCancelled: false }
}

const STATUS_COLOR_BADGES: Record<OrderStatus, { bg: string; text: string; border: string; label: string }> = {
  'جديد': { bg: 'bg-amber-50', text: 'text-amber-800', border: 'border-amber-200', label: 'طلب جديد — بانتظار المراجعة والاعتماد' },
  'قيد التجهيز': { bg: 'bg-blue-50', text: 'text-blue-800', border: 'border-blue-200', label: 'قيد التجهيز والتغليف' },
  'تم التواصل': { bg: 'bg-purple-50', text: 'text-purple-800', border: 'border-purple-200', label: 'خرج الطلب للتوصيل' },
  'مكتمل': { bg: 'bg-emerald-50', text: 'text-emerald-800', border: 'border-emerald-200', label: 'تم التسليم بنجاح ✓' },
  'ملغي': { bg: 'bg-red-50', text: 'text-red-800', border: 'border-red-200', label: 'الطلب ملغي' },
}

export default function TrackOrderPage({ settings }: Props) {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialOrderId = searchParams.get('order') || searchParams.get('id') || ''
  const initialPhone = searchParams.get('phone') || ''

  const [orderQuery, setOrderQuery] = useState(initialOrderId)
  const [phoneQuery, setPhoneQuery] = useState(initialPhone)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [order, setOrder] = useState<Order | null>(null)
  const [copied, setCopied] = useState(false)
  const [recentOrders, setRecentOrders] = useState<RecentOrderRef[]>([])
  const [reviewModalOpen, setReviewModalOpen] = useState(false)

  const storeName = settings?.storeName || BRAND.fullName
  const whatsappNumber = (settings?.whatsappNumber || '').replace(/[^0-9]/g, '')

  // Load recent orders on mount
  useEffect(() => {
    setRecentOrders(getRecentOrders())
  }, [])

  // Auto-search if query param present
  useEffect(() => {
    if (initialOrderId || initialPhone) {
      setOrderQuery(initialOrderId)
      if (initialPhone) setPhoneQuery(initialPhone)
      void performSearch(initialOrderId, initialPhone || undefined)
    }
  }, [initialOrderId, initialPhone])

  async function performSearch(id: string, phone?: string) {
    const trimmedId = id.trim().replace(/^#/, '')
    const trimmedPhone = phone?.trim() || ''
    if (!trimmedId) {
      if (trimmedPhone.replace(/\D/g, '').length < 7) {
        setError('يرجى إدخال رقم الطلب أو رقم الجوال للبحث.')
        return
      }
    }
    if (trimmedPhone && trimmedPhone.replace(/\D/g, '').length < 7) {
      setError('رقم الجوال يجب أن يحتوي على 7 أرقام على الأقل.')
      return
    }

    setLoading(true)
    setError(null)
    try {
      const found = await fetchOrderForTracking(trimmedId, trimmedPhone)
      if (!found) {
        setError('لم نتمكن من العثور على طلب بهذه البيانات. تأكد من رقم الطلب ورقم الهاتف أو تواصل معنا عبر واتساب.')
        setOrder(null)
      } else {
        setOrder(found)
        // Save to recent orders
        saveRecentOrder({
          id: found.id,
          displayId: found.id.slice(0, 8).toUpperCase(),
          phone: found.phone || phone,
          customer: found.customer,
          total: found.total,
          itemsCount: found.itemsCount || found.items?.length || 1,
          date: formatStoreDateTime(found.createdAt),
        })
        setRecentOrders(getRecentOrders())
      }
    } catch (e) {
      console.error(e)
      setError('حدث خطأ أثناء جلب بيانات الطلب. تحقق من اتصالك وحاول مجدداً.')
      setOrder(null)
    } finally {
      setLoading(false)
    }
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!orderQuery.trim() && phoneQuery.replace(/\D/g, '').length < 7) {
      setError('يرجى إدخال رقم الطلب أو رقم الجوال للبحث.')
      return
    }
    const nextParams: Record<string, string> = {}
    if (orderQuery.trim()) nextParams.order = orderQuery.trim()
    if (phoneQuery.trim()) nextParams.phone = phoneQuery.trim()
    setSearchParams(nextParams)
    void performSearch(orderQuery, phoneQuery.trim())
  }

  function handleRecentOrderClick(rec: RecentOrderRef) {
    setOrderQuery(rec.displayId)
    setPhoneQuery(rec.phone || '')
    const nextParams: Record<string, string> = { order: rec.displayId }
    if (rec.phone) nextParams.phone = rec.phone
    setSearchParams(nextParams)
    void performSearch(rec.displayId, rec.phone)
  }

  async function copyOrderId(idToCopy: string) {
    try {
      await navigator.clipboard.writeText(`#${idToCopy}`)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Ignore
    }
  }

  function openWhatsAppSupport(orderIdText: string) {
    if (!whatsappNumber) return
    const msg = `السلام عليكم، أستفسر بخصوص طلبي #${orderIdText} من ${storeName}`
    window.open(`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer')
  }

  function openWhatsAppFeedback(orderIdText: string) {
    if (!whatsappNumber) return
    const msg = `السلام عليكم، بخصوص طلبي #${orderIdText} من ${storeName}، أود أن أشارككم تقييمي وانطباعي: `
    window.open(`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer')
  }

  const { currentStep, isCancelled } = order ? getStepProgress(order.status) : { currentStep: 0, isCancelled: false }
  const trackingSteps = order ? getTrackingSteps(order) : DELIVERY_STEPS
  const displayId = order ? order.id.slice(0, 8).toUpperCase() : ''
  const statusBadge = order ? (STATUS_COLOR_BADGES[order.status] || STATUS_COLOR_BADGES['جديد']) : null
  const itemsSubtotal = order
    ? (order.items || []).reduce((s, i) => s + (Number(i.price) || 0) * (i.quantity ?? 1), 0)
    : 0
  const shippingFee = order ? (Number(order.shippingFee) || 0) : 0
  const isPickup = order?.fulfillmentMethod === 'pickup'
  const completionTitle = isPickup ? 'تم استلام طلبك بنجاح! 🎉' : 'تم توصيل واكتمال طلبك بنجاح! 🎉'
  const hasUpdatedAt = Boolean(order?.updatedAt && order.updatedAt !== order.createdAt)
  const orderLocation = order ? [order.governorate, order.city].filter(Boolean).join('، ') : ''

  return (
    <div className="min-h-screen pb-20 pt-6 sm:pt-10">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-6">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center gap-2 text-xs font-semibold text-[#855A6B] print:hidden">
          <Link to="/" className="hover:text-[#B2456E] transition-colors no-underline">
            الرئيسية
          </Link>
          <span>/</span>
          <span className="text-[#B2456E]">تتبع حالة الطلب</span>
        </div>

        {/* Page Header */}
        <div className="bg-white rounded-3xl border border-[#EED5DF] p-6 sm:p-8 shadow-xs text-center relative overflow-hidden print:hidden">
          <div className="absolute top-0 right-0 w-48 h-48 bg-gradient-to-br from-[#F7E3EA] to-transparent rounded-full -mr-20 -mt-20 pointer-events-none" />
          <div className="inline-flex w-14 h-14 rounded-2xl bg-gradient-to-br from-[#B2456E] to-[#943459] text-white items-center justify-center shadow-md mb-4">
            <Truck className="w-7 h-7" />
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#4F1B30] m-0 mb-2" style={{ fontFamily: 'Cairo, sans-serif' }}>
            تتبع حالة طلبك
          </h1>
          <p className="text-xs sm:text-sm text-[#855A6B] max-w-lg mx-auto m-0 leading-relaxed">
            أدخل كود التتبع ورقم الهاتف المسجل لمتابعة مراحل تجهيز طلبك وتسليمه خطوة بخطوة
          </p>

          {/* Search Form */}
          <form onSubmit={handleSearchSubmit} className="mt-6 max-w-2xl mx-auto">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#855A6B] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={orderQuery}
                  onChange={(e) => setOrderQuery(e.target.value)}
                  placeholder="كود التتبع (مثال: A1B2C3D4)"
                  className="w-full pr-10 pl-4 py-3 text-xs sm:text-sm rounded-2xl border border-[#EED5DF] bg-[#FBF5F6]/50 focus:bg-white focus:border-[#B2456E] focus:outline-none transition-colors text-right"
                  dir="auto"
                />
              </div>

              <div className="relative sm:w-52">
                <input
                  type="tel"
                  value={phoneQuery}
                  onChange={(e) => setPhoneQuery(e.target.value)}
                  placeholder="رقم الجوال (اختياري إذا وُجد رقم الطلب)"
                  className="w-full px-4 py-3 text-xs sm:text-sm rounded-2xl border border-[#EED5DF] bg-[#FBF5F6]/50 focus:bg-white focus:border-[#B2456E] focus:outline-none transition-colors text-left"
                  dir="ltr"
                />
              </div>

              <button
                type="submit"
                disabled={loading || (!orderQuery.trim() && phoneQuery.replace(/\D/g, '').length < 7)}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-[#B2456E] hover:bg-[#943459] disabled:opacity-50 text-white text-xs sm:text-sm font-bold shadow-xs transition-colors cursor-pointer shrink-0"
              >
                {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                <span>بحث ومتابعة</span>
              </button>
            </div>
          </form>

          <div className="mt-4 rounded-2xl border border-[#EED5DF] bg-[#F7E3EA]/70 px-4 py-3 flex items-start gap-3 text-right">
            <Copy className="w-4 h-4 text-[#B2456E] shrink-0 mt-0.5" />
            <p className="text-[11px] sm:text-xs text-[#855A6B] leading-relaxed m-0">
              <strong className="text-[#4F1B30]">احتفظ بكود التتبع الخاص بطلبك</strong> بعد إتمام الطلب، لأنك ستحتاجه لاحقاً لمتابعة حالة التجهيز والتوصيل أو الاستلام من المعرض.
            </p>
          </div>

          {/* Recent Orders Chips (always accessible) */}
          {recentOrders.length > 0 && (
            <div className="mt-6 pt-5 border-t border-[#EED5DF]/70 text-right">
              <span className="text-[11px] font-bold text-[#855A6B] block mb-2">
                طلباتك الأخيرة على هذا الجهاز:
              </span>
              <div className="flex flex-wrap gap-2">
                {recentOrders.map((rec) => {
                  const isActive = order && (order.id === rec.id || displayId === rec.displayId)
                  return (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => handleRecentOrderClick(rec)}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer shadow-2xs ${
                        isActive
                          ? 'border-[#B2456E] bg-[#F7E3EA] text-[#B2456E]'
                          : 'border-[#EED5DF] bg-[#FBF5F6] hover:bg-white hover:border-[#B2456E] text-[#4F1B30]'
                      }`}
                    >
                      <Package className="w-3.5 h-3.5 text-[#B2456E]" />
                      <span className="font-mono text-[#B2456E]">#{rec.displayId}</span>
                      <span className="text-[11px] text-[#855A6B]">({rec.total} ₪)</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </div>

        {/* Error message */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-xs font-bold text-red-800 flex items-center justify-between gap-3 animate-fade-in">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{error}</span>
            </div>
            {whatsappNumber && (
              <button
                type="button"
                onClick={() => openWhatsAppSupport(orderQuery)}
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-100 hover:bg-red-200 text-red-900 text-[11px] font-bold transition-colors cursor-pointer"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>مساعدة عبر واتساب</span>
              </button>
            )}
          </div>
        )}

        {/* Order Details View */}
        {order && (
          <div className="invoice-print-root space-y-6 animate-fade-in print:space-y-4 print:p-0">
            {/* Print-only Store Header */}
            <div className="hidden print:flex items-center justify-between border-b-2 border-[#B2456E] pb-3 mb-2">
              <div>
                <h2 className="text-lg font-black text-[#B2456E] m-0">{storeName}</h2>
                <p className="text-xs text-[#855A6B] m-0">إيصال تفاصيل الطلب</p>
              </div>
              <div className="text-left text-xs text-[#855A6B]">
                <span className="font-mono font-bold text-[#4F1B30]" dir="ltr">#{displayId}</span>
              </div>
            </div>

            {/* Order Status Header Card */}
            <div className="bg-white rounded-3xl border border-[#EED5DF] p-5 sm:p-7 shadow-xs print:shadow-none print:rounded-xl print:p-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#EED5DF] print:pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#855A6B]">طلب رقم:</span>
                    <strong className="font-mono text-xl sm:text-2xl font-black text-[#B2456E] tracking-wider" dir="ltr">
                      #{displayId}
                    </strong>
                    <button
                      type="button"
                      onClick={() => copyOrderId(displayId)}
                      className="p-1 rounded-lg border border-[#EED5DF] hover:bg-[#FBF5F6] text-[#855A6B] cursor-pointer transition-colors print:hidden"
                      title="نسخ رقم الطلب"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#855A6B] mt-1.5">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#855A6B]" />
                      {formatStoreDateTime(order.createdAt)}
                    </span>
                    {hasUpdatedAt && (
                      <>
                        <span>•</span>
                        <span className="text-[11px] text-[#855A6B]">
                          آخر تحديث: {formatStoreDateTime(order.updatedAt!)}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {statusBadge && (
                    <span className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border ${statusBadge.bg} ${statusBadge.text} ${statusBadge.border}`}>
                      <span className="w-2 h-2 rounded-full bg-current animate-pulse" />
                      {statusBadge.label}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => performSearch(order.id, order.phone || phoneQuery || undefined)}
                    className="p-2 rounded-xl border border-[#EED5DF] bg-[#FBF5F6] hover:bg-white text-[#855A6B] hover:text-[#B2456E] transition-colors cursor-pointer print:hidden"
                    title="تحديث الحالة"
                  >
                    <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              <div className="mt-4 print:hidden rounded-2xl border border-[#EED5DF] bg-[#F7E3EA]/70 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 text-right">
                  <Copy className="w-4 h-4 text-[#B2456E] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-[#4F1B30] m-0">احتفظ بكود التتبع</p>
                    <p className="text-[11px] text-[#855A6B] m-0 mt-0.5">استخدمه لاحقاً لمتابعة طلبك بسرعة.</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void copyOrderId(displayId)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-[#EED5DF] hover:border-[#B2456E] px-3 py-2 text-[11px] font-bold text-[#B2456E] transition-colors cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'تم نسخ الكود' : 'نسخ كود التتبع'}</span>
                </button>
              </div>

              {/* Cancelled Alert or Stepper */}
              {isCancelled ? (
                <div className="mt-5 p-4 rounded-2xl bg-red-50 border border-red-200 text-right space-y-2">
                  <div className="flex items-center gap-2 text-red-800 text-sm font-bold">
                    <XCircle className="w-5 h-5 text-red-600 shrink-0" />
                    <span>تم إلغاء هذا الطلب</span>
                  </div>
                  <p className="text-xs text-red-700 m-0">
                    إذا كان لديك أي استفسار أو ترغب في إعادة تفعيل الطلب، يرجى التواصل معنا عبر واتساب مباشرة.
                  </p>
                </div>
              ) : (
                <div className="mt-6 rounded-3xl border border-[#EED5DF] bg-[#FBF5F6]/55 p-4 sm:p-5 text-right">
                  <div className="flex items-center justify-between gap-3 mb-4">
                    <div>
                      <h3 className="text-sm font-black text-[#4F1B30] m-0">مراحل طلبك</h3>
                      <p className="text-[11px] text-[#855A6B] m-0 mt-1">نتابع تجهيز طلبك خطوة بخطوة حتى يصل إليك بأجمل صورة</p>
                    </div>
                    <span className="shrink-0 text-[10px] font-bold text-[#B2456E] bg-white border border-[#EED5DF] rounded-full px-2.5 py-1">
                      {Math.min(currentStep, trackingSteps.length)} من {trackingSteps.length}
                    </span>
                  </div>

                  <div className="relative">
                    <div className="absolute right-[19px] top-5 bottom-5 w-0.5 rounded-full bg-[#E8C9D0]" aria-hidden="true" />
                    <div className="space-y-3">
                      {trackingSteps.map((s, stepIndex) => {
                        const isCurrent = currentStep === s.index && currentStep < trackingSteps.length
                        const isDone = currentStep >= s.index && !isCurrent
                        const StepIcon = s.icon
                        const nextStepDone = currentStep > s.index

                        return (
                          <div key={s.index} className="relative flex items-start gap-3">
                            {stepIndex < trackingSteps.length - 1 && nextStepDone && (
                              <div className="absolute right-[18px] top-10 h-[calc(100%+0.75rem)] w-1 rounded-full bg-emerald-500 z-0" aria-hidden="true" />
                            )}
                            <div className={`relative z-10 w-10 h-10 rounded-full flex items-center justify-center shrink-0 border-4 border-[#FBF5F6] shadow-sm transition-all ${
                              isDone
                                ? 'bg-emerald-600 text-white'
                                : isCurrent
                                ? `${statusBadge?.bg || 'bg-[#F7E3EA]'} ${statusBadge?.text || 'text-[#B2456E]'} ring-4 ring-[#B2456E]/15`
                                : 'bg-white text-[#855A6B] border-2 border-[#E8C9D0]'
                            }`}>
                              {isDone ? <Check className="w-5 h-5 stroke-[3]" /> : <StepIcon className="w-4 h-4" />}
                            </div>

                            <div className={`relative z-10 flex-1 min-w-0 rounded-2xl border px-3.5 py-3 transition-all ${
                              isCurrent
                                ? `${statusBadge?.bg || 'bg-white'} ${statusBadge?.border || 'border-[#B2456E]'} shadow-sm`
                                : isDone
                                ? 'bg-emerald-50/70 border-emerald-200'
                                : 'bg-white/80 border-[#EED5DF] opacity-70'
                            }`}>
                              <div className="flex items-center justify-between gap-2">
                                <h4 className={`text-xs sm:text-sm font-black m-0 ${isCurrent ? (statusBadge?.text || 'text-[#B2456E]') : isDone ? 'text-emerald-900' : 'text-[#4F1B30]'}`}>
                                  {s.title}
                                </h4>
                                {isDone && <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700"><Check className="w-3 h-3" />تمت</span>}
                                {isCurrent && <span className="text-[10px] font-bold text-[#B2456E]">الحالية</span>}
                              </div>
                              <p className="text-[11px] text-[#855A6B] m-0 mt-1 leading-relaxed">{s.desc}</p>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Payment status — kept separate from the fulfillment timeline */}
              {(order.paymentReceiptUrl || order.paymentStatus === 'paid' || order.paymentMethodLabel) && (
                <div className={`mt-5 p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                  order.paymentStatus === 'paid'
                    ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
                    : order.paymentReceiptUrl
                    ? 'bg-amber-50/80 border-amber-200 text-amber-950'
                    : 'bg-[#FBF5F6] border-[#EED5DF] text-[#4F1B30]'
                }`}>
                  <div className="flex items-center gap-3">
                    {order.paymentStatus === 'paid' ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    ) : order.paymentReceiptUrl ? (
                      <Clock className="w-5 h-5 text-amber-600 shrink-0 animate-pulse" />
                    ) : (
                      <CreditCard className="w-5 h-5 text-[#B2456E] shrink-0" />
                    )}
                    <div>
                      <p className="font-bold m-0 text-xs sm:text-sm">
                        {order.paymentStatus === 'paid'
                          ? 'تم التحقق من إشعار الدفع واعتماده بنجاح من قبل إدارة المتجر'
                          : order.paymentReceiptUrl
                          ? 'إشعار الدفع المرفق قيد التدقيق والمطابقة من قبل الإدارة'
                          : 'طريقة الدفع مسجلة — لا يوجد إيصال مرفق يحتاج إلى مراجعة حالياً'}
                      </p>
                      <p className="text-[11px] opacity-80 m-0 mt-0.5">
                        طريقة الدفع: {order.paymentMethodLabel || 'تحويل بنكي / محفظة'}
                      </p>
                    </div>
                  </div>

                  {order.paymentReceiptUrl && (
                    <a
                      href={order.paymentReceiptUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-current bg-white hover:bg-white/90 text-[11px] font-bold shrink-0 transition-colors shadow-2xs"
                    >
                      <span>معاينة إيصال التحويل</span>
                    </a>
                  )}
                </div>
              )}

              {/* Delivered & Completed Celebration Banner */}
              {order.status === 'مكتمل' && (
                <div className="mt-6 p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-emerald-50 via-[#FBF5F6] to-emerald-100/60 border-2 border-emerald-300 text-center space-y-4 shadow-sm animate-scale-in">
                  <div className="w-16 h-16 rounded-3xl bg-emerald-600 text-white flex items-center justify-center mx-auto shadow-md ring-8 ring-emerald-500/10">
                    <Sparkles className="w-8 h-8 text-amber-300 animate-pulse" />
                  </div>

                  <div className="space-y-2 max-w-lg mx-auto">
                    <h3 className="text-xl sm:text-2xl font-black text-emerald-950 m-0">
                      {completionTitle}
                    </h3>
                    <p className="text-xs sm:text-sm text-emerald-900 leading-relaxed font-semibold m-0">
                      شكراً جزيلاً لتعاملكم وثقتكم بـ <span className="text-[#B2456E] font-black">{storeName}</span>! نسعد دائماً بخدمتكم ونتمنى أن تكون تجربتكم معنا مميزة ونالت كامل رضاكم.
                    </p>
                    <p className="text-xs text-[#855A6B] m-0">
                      سعداء جداً بوجودكم معنا، ونتطلع لتكرار تجربة التسوق معكم قريباً. ✨
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setReviewModalOpen(true)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4 text-amber-200" />
                      <span>مشاركة رأيك أو تقييم التجربة</span>
                    </button>

                    <Link
                      to="/products"
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl border border-[#EED5DF] bg-white hover:bg-[#FBF5F6] text-[#4F1B30] text-xs font-bold transition-all shadow-2xs no-underline cursor-pointer"
                    >
                      <ShoppingBag className="w-4 h-4 text-[#B2456E]" />
                      <span>تسوق المزيد من المنتجات</span>
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Two Column Layout: Order items & Summary */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Items List (2 cols) */}
              <div className="lg:col-span-2 bg-white rounded-3xl border border-[#EED5DF] p-5 sm:p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-[#EED5DF]">
                  <div className="flex items-center gap-2">
                    <ShoppingBag className="w-4 h-4 text-[#B2456E]" />
                    <h3 className="text-sm font-bold text-[#4F1B30] m-0">المنتجات المطلوبة ({order.items.length})</h3>
                  </div>
                  <span className="text-xs font-mono font-bold text-[#B2456E]">{order.total} ₪</span>
                </div>

                <div className="divide-y divide-[#EED5DF]/70">
                  {order.items.map((item, idx) => (
                    <div key={idx} className="py-3 flex items-center gap-3.5">
                      <img
                        src={item.image || PRODUCT_PLACEHOLDER}
                        alt={item.productName}
                        onError={(e) => { (e.target as HTMLImageElement).src = PRODUCT_PLACEHOLDER }}
                        className="w-14 h-14 rounded-2xl object-cover border border-[#EED5DF] shrink-0"
                      />
                      <div className="flex-1 min-w-0 text-right">
                        <p className="text-xs sm:text-sm font-bold text-[#4F1B30] m-0 truncate">{item.productName}</p>
                        {item.variantTitle && (
                          <span className="inline-block text-[11px] font-semibold text-[#855A6B] bg-[#FBF5F6] px-2 py-0.5 rounded-lg border border-[#EED5DF] mt-1">
                            {item.variantTitle}
                          </span>
                        )}
                        <p className="text-xs text-[#855A6B] m-0 mt-1">
                          الكمية: {item.quantity || 1} × {item.price} ₪
                        </p>
                      </div>
                      <div className="text-left shrink-0">
                        <span className="text-xs sm:text-sm font-black text-[#4F1B30]">
                          {(item.price * (item.quantity || 1))} ₪
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Delivery notes if present */}
                {order.fulfillmentMethod === 'pickup' && order.pickupAt && (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
                    <p className="text-amber-900 font-bold m-0 mb-1">موعد الاستلام من المعرض</p>
                    <p className="text-[#855A6B] m-0 font-semibold" dir="rtl">{formatPickupAt(order.pickupAt)}</p>
                  </div>
                )}
                {order.deliveryNotes && (
                  <div className="mt-3 p-3 rounded-2xl bg-[#FBF5F6] border border-[#EED5DF] text-right text-xs">
                    <span className="font-bold text-[#4F1B30] block mb-1">ملاحظات التوصيل:</span>
                    <p className="text-[#855A6B] m-0 whitespace-pre-line leading-relaxed">{order.deliveryNotes}</p>
                  </div>
                )}
              </div>

              {/* Right Column: Customer & Payment summary */}
              <div className="space-y-4">
                {/* Financial Summary */}
                <div className="bg-white rounded-3xl border border-[#EED5DF] p-5 shadow-xs text-right space-y-3">
                  <h3 className="text-xs font-bold text-[#4F1B30] m-0 pb-2 border-b border-[#EED5DF] flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-[#B2456E]" />
                    <span>ملخص الدفع</span>
                  </h3>

                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between text-[#855A6B]">
                      <span>مجموع الأصناف:</span>
                      <span className="font-mono font-bold text-[#4F1B30]">{itemsSubtotal} ₪</span>
                    </div>

                    {order.discountAmount ? (
                      <div className="flex justify-between text-emerald-700 font-bold">
                        <span>خصم الكوبون{order.couponCode ? ` (${order.couponCode})` : ''}:</span>
                        <span className="font-mono">- {order.discountAmount} ₪</span>
                      </div>
                    ) : null}

                    <div className="flex justify-between text-[#855A6B]">
                      <span>التوصيل:</span>
                      <span className="font-bold text-emerald-700">
                        {shippingFee > 0
                          ? `${shippingFee} ₪${order.shippingFeeIncluded === false ? ' (عند الاستلام)' : ''}`
                          : order.shippingStatus === 'free'
                          ? 'شحن مجاني'
                          : 'حسب المنطقة'}
                      </span>
                    </div>

                    <div className="pt-2 border-t border-[#EED5DF] flex justify-between items-baseline">
                      <span className="font-bold text-[#4F1B30]">المبلغ الإجمالي:</span>
                      <span className="font-mono text-lg font-black text-[#B2456E]">{order.total} ₪</span>
                    </div>

                    <div className="pt-2 border-t border-[#EED5DF]/70 flex items-center justify-between text-[11px]">
                      <span className="text-[#855A6B]">طريقة الدفع:</span>
                      <span className="font-bold text-[#4F1B30]">{order.paymentMethodLabel || 'عند الاستلام'}</span>
                    </div>

                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#855A6B]">حالة الدفع:</span>
                      <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                        order.paymentStatus === 'paid'
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}>
                        {order.paymentStatus === 'paid' ? 'مدفوع ومؤكد' : 'بانتظار التأكيد / عند الاستلام'}
                      </span>
                    </div>

                    {order.paymentStatus === 'paid' && order.paymentConfirmedAt && (
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[#855A6B]">تاريخ الاعتماد:</span>
                        <span className="text-emerald-800 font-semibold">
                          {formatStoreDateTime(order.paymentConfirmedAt)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Delivery Information */}
                <div className="bg-white rounded-3xl border border-[#EED5DF] p-5 shadow-xs text-right space-y-2.5">
                  <h3 className="text-xs font-bold text-[#4F1B30] m-0 pb-2 border-b border-[#EED5DF] flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#B2456E]" />
                    <span>بيانات المستلم والتوصيل</span>
                  </h3>

                  <div className="text-xs space-y-1.5 text-[#855A6B]">
                    <p className="m-0 font-bold text-[#4F1B30]">{order.customer}</p>
                    {order.phone && (
                      <p className="m-0 font-mono text-[11px] text-[#855A6B]" dir="ltr">
                        {order.phone}
                      </p>
                    )}
                    {(orderLocation || order.address) && (
                      <p className="m-0 text-[#4F1B30]">
                        {orderLocation}{orderLocation && order.address ? ' — ' : ''}{order.address || ''}
                      </p>
                    )}
                  </div>
                </div>

                {/* Quick Actions Card */}
                <div className="space-y-2 print:hidden">
                  {whatsappNumber && (
                    <button
                      type="button"
                      onClick={() => openWhatsAppSupport(displayId)}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold py-3 shadow-xs transition-colors cursor-pointer"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>استفسار عبر واتساب</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
      {reviewModalOpen && order && (
        <ReviewModal
          onClose={() => setReviewModalOpen(false)}
          initialName={order.customer}
          initialCity={order.city}
          orderId={displayId}
        />
      )}
    </div>
  )
}
