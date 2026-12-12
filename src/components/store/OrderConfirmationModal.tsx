import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircle2, MessageCircle, X, Copy, Check, Sparkles, ShoppingBag, Truck, MapPin, CreditCard, ChevronDown, ChevronUp, RefreshCw } from 'lucide-react'
import Modal from '../ui/Modal'
import { BRAND } from '../../utils/brand'
import type { Order } from '../../types'
import { PRODUCT_PLACEHOLDER } from '../../utils/placeholder'
import { getPickupTimeRange } from '../../utils/pickupTime'

interface Props {
  orderId: string
  order?: Order | null
  hasReceipt?: boolean
  whatsappNumber?: string
  storeName?: string
  onRefreshOrder?: (orderId: string, phone?: string) => Promise<Order | null>
  onClose: () => void
}

export default function OrderConfirmationModal({
  orderId,
  order,
  hasReceipt = false,
  whatsappNumber = '',
  storeName = BRAND.fullName,
  onRefreshOrder,
  onClose,
}: Props) {
  const [copied, setCopied] = useState(false)
  const [showItems, setShowItems] = useState(false)
  const [currentOrder, setCurrentOrder] = useState<Order | null>(order || null)
  const [refreshing, setRefreshing] = useState(false)
  const [refreshMessage, setRefreshMessage] = useState('')
  const navigate = useNavigate()
  useEffect(() => { setCurrentOrder(order || null) }, [order])
  const normalizedWhatsApp = whatsappNumber.replace(/[^0-9]/g, '')
  const displayId = orderId.slice(0, 8).toUpperCase()
  const orderStatus = currentOrder?.status || 'جديد'
  const paymentStatus = currentOrder?.paymentStatus || 'pending'
  const isCancelled = orderStatus === 'ملغي'
  const statusStep = isCancelled
    ? -1
    : orderStatus === 'مكتمل'
      ? 3
      : orderStatus === 'تم التواصل'
        ? 2
        : orderStatus === 'قيد التجهيز'
          ? 1
          : 0
  const orderStatusLabel = isCancelled ? 'الطلب ملغي' : orderStatus === 'جديد' ? 'تم استلام الطلب' : orderStatus
  const paymentStatusLabel = paymentStatus === 'paid' ? 'تم اعتماد الدفع' : paymentStatus === 'cancelled' ? 'الدفع ملغي' : hasReceipt ? 'إشعار الدفع بانتظار المراجعة' : 'الدفع بانتظار التأكيد'

  async function refreshOrderStatus() {
    if (!onRefreshOrder || refreshing) return
    setRefreshing(true)
    setRefreshMessage('')
    try {
      const updated = await onRefreshOrder(orderId, currentOrder?.phone || order?.phone)
      if (updated) {
        setCurrentOrder(updated)
        setRefreshMessage('تم تحديث حالة الطلب')
      } else {
        setRefreshMessage('لا يوجد تحديث جديد حالياً')
      }
    } catch {
      setRefreshMessage('تعذر التحديث، تحقق من الاتصال وحاول مرة أخرى')
    } finally {
      setRefreshing(false)
      window.setTimeout(() => setRefreshMessage(''), 3000)
    }
  }

  function openWhatsApp() {
    if (!normalizedWhatsApp) return
    const message = [
      `السلام عليكم، بخصوص طلبي من ${storeName}`,
      `رقم الطلب: #${displayId}`,
      'أود الاستفسار عن تفاصيل تجهيز الطلب والتوصيل.',
    ].join('\n')
    window.open(`https://wa.me/${normalizedWhatsApp}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer')
  }

  async function copyOrderId() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(`#${displayId}`)
      } else {
        const helper = document.createElement('textarea')
        helper.value = `#${displayId}`
        helper.style.position = 'fixed'
        helper.style.opacity = '0'
        document.body.appendChild(helper)
        helper.select()
        document.execCommand('copy')
        helper.remove()
      }
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch (e) {
      console.warn('Copy failed', e)
    }
  }

  function handleGoToTracking() {
    onClose()
    const phoneParam = order?.phone ? `&phone=${encodeURIComponent(order.phone)}` : ''
    navigate(`/track?order=${displayId}${phoneParam}`)
  }

  return (
    <Modal onClose={onClose} size="md" className="overflow-hidden border border-[#EED5DF] rounded-[28px] p-0 max-h-[92vh] flex flex-col bg-[#FBF5F6]">
      {/* Header (design.md 8.7 — 96px burgundy circle + white check) */}
      <div className="relative bg-gradient-to-b from-[#F7E3EA] to-[#FBF5F6] border-b border-[#EED5DF] p-6 text-center shrink-0">
        <button
          onClick={onClose}
          className="absolute top-4 left-4 w-9 h-9 rounded-full border border-[#EED5DF] bg-white hover:bg-[#F7E3EA] text-[#B2456E] flex items-center justify-center transition-colors cursor-pointer"
          aria-label="إغلاق"
        >
          <X className="w-4 h-4" />
        </button>
        <div className="w-24 h-24 rounded-full bg-[#B2456E] text-white flex items-center justify-center mx-auto mb-4 shadow-[0_10px_28px_rgba(178,69,110,0.32)]">
          <Check className="w-12 h-12 stroke-[2.5]" />
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-[#B2456E] m-0">
          تم استلام طلبك بنجاح!
        </h2>
        <p className="text-xs sm:text-sm text-[#4F1B30] m-0 mt-1.5 font-medium">
          شكراً لك على التسوق من متجر فيولا، سيتم التواصل معك قريباً
        </p>
      </div>

      {/* Scrollable Body */}
      <div className="p-5 sm:p-6 text-center space-y-4 overflow-y-auto">
        {/* Order Number Box */}
        <div className="bg-[#FBF5F6] border border-[#EED5DF] rounded-2xl p-4 sm:p-5">
          <span className="text-xs font-semibold text-[#855A6B] block">رقم الطلب الخاص بك</span>
          <div className="mt-1.5 flex items-center justify-center gap-2">
            <strong className="font-mono text-2xl sm:text-3xl font-black tracking-wider text-[#B2456E]" dir="ltr">
              #{displayId}
            </strong>
            <button
              type="button"
              onClick={copyOrderId}
              className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                copied
                  ? 'bg-emerald-100 border-emerald-300 text-emerald-700'
                  : 'bg-white border-[#EED5DF] text-[#855A6B] hover:text-[#B2456E]'
              }`}
              title={copied ? 'تم النسخ!' : 'نسخ رقم الطلب'}
            >
              {copied ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>
          <span className="text-[11px] text-[#855A6B] block mt-1.5">
            تم حفظ الطلب في هذا الجهاز لتتمكن من متابعته بنقرة واحدة في أي وقت
          </span>
        </div>

        {/* Live Stepper preview */}
        <div className="rounded-2xl border border-[#EED5DF] bg-white p-4 text-right shadow-2xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-[#4F1B30] flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-[#B2456E]" />
              مراحل تنفيذ طلبك
            </span>
            <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${isCancelled ? 'text-red-700 bg-red-50 border border-red-200' : statusStep >= 3 ? 'text-emerald-700 bg-emerald-50 border border-emerald-200' : 'text-amber-700 bg-amber-50 border border-amber-200'}`}>
              {orderStatusLabel}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1 sm:gap-2 text-center pt-1">
            <div className={`flex flex-col items-center ${statusStep >= 0 ? '' : 'opacity-40'}`}>
              <div className={`w-7 h-7 rounded-full ${statusStep >= 0 ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-500'} flex items-center justify-center text-xs font-bold shadow-xs`}>
                {statusStep > 0 ? '✓' : '1'}
              </div>
              <span className="text-[10px] sm:text-xs font-bold text-emerald-700 mt-1">تم الاستلام</span>
            </div>
            <div className={`flex flex-col items-center ${statusStep >= 1 ? '' : 'opacity-50'}`}>
              <div className={`w-7 h-7 rounded-full ${statusStep >= 1 ? 'bg-emerald-600 text-white' : 'bg-amber-100 border border-amber-300 text-amber-800'} flex items-center justify-center text-xs font-bold`}>
                {statusStep > 1 ? '✓' : '2'}
              </div>
              <span className="text-[10px] sm:text-xs text-[#855A6B] mt-1">التجهيز والتغليف</span>
            </div>
            <div className={`flex flex-col items-center ${statusStep >= 2 ? '' : 'opacity-40'}`}>
              <div className={`w-7 h-7 rounded-full ${statusStep >= 2 ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-500'} flex items-center justify-center text-xs font-bold`}>
                {statusStep > 2 ? '✓' : '3'}
              </div>
              <span className="text-[10px] sm:text-xs text-gray-500 mt-1">جاري التوصيل</span>
            </div>
            <div className={`flex flex-col items-center ${statusStep >= 3 ? '' : 'opacity-40'}`}>
              <div className={`w-7 h-7 rounded-full ${statusStep >= 3 ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-500'} flex items-center justify-center text-xs font-bold`}>
                {statusStep >= 3 ? '✓' : '4'}
              </div>
              <span className="text-[10px] sm:text-xs text-gray-500 mt-1">تم التسليم</span>
            </div>
          </div>
          {isCancelled && <div className="mt-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[11px] font-bold p-2.5 text-center">تم إلغاء هذا الطلب وإرجاع مخزونه.</div>}
          {onRefreshOrder && (
            <div className="mt-3 pt-3 border-t border-[#EED5DF]/70">
              <button
                type="button"
                onClick={refreshOrderStatus}
                disabled={refreshing}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#EED5DF] bg-white px-3 py-2 text-[11px] font-bold text-[#B2456E] hover:bg-[#F7E3EA] transition-colors disabled:opacity-60 disabled:cursor-wait"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                <span>{refreshing ? 'جارٍ تحديث الحالة...' : 'تحديث حالة الطلب'}</span>
              </button>
              {refreshMessage && <p className="text-[10px] text-[#855A6B] text-center m-0 mt-2">{refreshMessage}</p>}
            </div>
          )}
        </div>

        {/* Current payment status */}
        <div className={`flex items-center gap-2 p-3 rounded-2xl border text-xs font-bold text-right ${paymentStatus === 'paid' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : paymentStatus === 'cancelled' ? 'bg-red-50 border-red-200 text-red-700' : 'bg-amber-50 border-amber-200 text-amber-800'}`}>
          <CreditCard className="w-4 h-4 shrink-0" />
          <span>{paymentStatusLabel}</span>
        </div>

        {/* Receipt note */}
        {hasReceipt && (
          <div className="flex items-center gap-2 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold text-right">
            <Check className="w-4 h-4 text-emerald-600 shrink-0 stroke-[3]" />
            <span>تم إرفاق إشعار الدفع بنجاح وسيتم مطابقته بواسطة الإدارة.</span>
          </div>
        )}

        {/* Order Details Accordion (if order provided) */}
        {currentOrder && currentOrder.items && currentOrder.items.length > 0 && (
          <div className="rounded-2xl border border-[#EED5DF] bg-white overflow-hidden text-right shadow-2xs">
            <button
              type="button"
              onClick={() => setShowItems(!showItems)}
              className="w-full p-3.5 flex items-center justify-between text-xs font-bold text-[#4F1B30] bg-[#FBF5F6]/50 hover:bg-[#FBF5F6] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-[#B2456E]" />
                <span>ملخص محتويات الطلب ({currentOrder.items.length} منتجات)</span>
              </div>
              <div className="flex items-center gap-2 text-[#855A6B]">
                <span className="font-mono text-[#B2456E] font-bold">{currentOrder.total} ₪</span>
                {showItems ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </div>
            </button>

            {showItems && (
              <div className="p-3.5 border-t border-[#EED5DF] space-y-2.5 bg-white">
                <div className="divide-y divide-[#EED5DF]/60 max-h-48 overflow-y-auto">
                  {currentOrder.items.map((item, idx) => (
                    <div key={idx} className="py-2 flex items-center gap-3">
                      <img
                        src={item.image || PRODUCT_PLACEHOLDER}
                        alt={item.productName}
                        onError={(e) => { (e.target as HTMLImageElement).src = PRODUCT_PLACEHOLDER }}
                        className="w-10 h-10 rounded-lg object-cover border border-[#EED5DF] shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-[#4F1B30] truncate m-0">{item.productName}</p>
                        {item.variantTitle && (
                          <span className="text-[10px] text-[#855A6B] bg-[#FBF5F6] px-1.5 py-0.5 rounded border border-[#EED5DF]/60 inline-block mt-0.5">
                            {item.variantTitle}
                          </span>
                        )}
                        <p className="text-[11px] text-[#855A6B] m-0 mt-0.5">
                          الكمية: {item.quantity || 1} × {item.price} ₪
                        </p>
                      </div>
                      <span className="text-xs font-black text-[#4F1B30] shrink-0">
                        {(item.price * (item.quantity || 1))} ₪
                      </span>
                    </div>
                  ))}
                </div>

                {/* Delivery info snippet */}
                <div className="pt-2 border-t border-[#EED5DF]/60 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-[#855A6B]">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#B2456E] shrink-0" />
                  <span className="truncate">{currentOrder.fulfillmentMethod === 'pickup' ? `الاستلام من المعرض${currentOrder.pickupAt ? `: ${currentOrder.pickupAt.split('T')[0]} — ${getPickupTimeRange(currentOrder.pickupAt.split('T')[1])}` : ''}` : `التوصيل إلى: ${currentOrder.city} - ${currentOrder.address}`}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-[#B2456E] shrink-0" />
                    <span>الدفع: {currentOrder.paymentMethodLabel || 'عند الاستلام'}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Action Buttons */}
        <div className="space-y-2 pt-2">
          {/* Track order button */}
          <button
            type="button"
            onClick={handleGoToTracking}
            className="w-full btn-primary text-sm"
          >
            <Truck className="w-5 h-5" />
            <span>تتبع مسار الطلب لحظة بلحظة</span>
          </button>

          {normalizedWhatsApp && (
            <button
              type="button"
              onClick={openWhatsApp}
              className="w-full btn-outline text-xs"
            >
              <MessageCircle className="w-4 h-4" />
              <span>متابعة الطلب واستفسارات عبر واتساب</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="w-full btn-ghost text-xs"
          >
            <ShoppingBag className="w-4 h-4 text-[#B2456E]" />
            <span>العودة إلى المتجر</span>
          </button>
        </div>
      </div>
    </Modal>
  )
}
