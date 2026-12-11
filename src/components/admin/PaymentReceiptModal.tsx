import { useState } from 'react'
import {
  Receipt,
  X,
  ExternalLink,
  Download,
  RotateCw,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Copy,
  Check,
  CreditCard,
  Phone,
  MessageCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Sparkles,
  Building2,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react'
import Modal from '../ui/Modal'
import type { Order, PaymentMethod, SiteSettings } from '../../types'
import { isOrderPaid } from '../../utils/commerce'
import { formatStoreDateTime } from '../../utils/dateTime'

interface Props {
  url: string
  order: Order
  settings: SiteSettings
  onClose: () => void
  onConfirmPayment?: () => void
  onSendPaymentMessage?: () => void
}

export default function PaymentReceiptModal({
  url,
  order,
  settings,
  onClose,
  onConfirmPayment,
  onSendPaymentMessage,
}: Props) {
  const [zoom, setZoom] = useState(1)
  const [rotation, setRotation] = useState(0)
  const [copiedRef, setCopiedRef] = useState(false)
  const [downloading, setDownloading] = useState(false)

  const isPaid = isOrderPaid(order)
  const displayId = order.id.slice(0, 8).toUpperCase()
  const cleanPhone = (order.phone || '').replace(/[^\d+]/g, '')

  // Find the selected payment method in store settings
  const selectedMethod: PaymentMethod | undefined =
    settings.paymentMethods?.find(m => m.id === order.paymentMethod) ||
    settings.paymentMethods?.find(m => m.id === order.requestedPaymentMethod) ||
    settings.paymentMethods?.find(m => m.enabled)

  function handleRotate() {
    setRotation(prev => (prev + 90) % 360)
  }

  function handleZoomIn() {
    setZoom(prev => Math.min(prev + 0.3, 3))
  }

  function handleZoomOut() {
    setZoom(prev => Math.max(prev - 0.3, 0.7))
  }

  function handleReset() {
    setZoom(1)
    setRotation(0)
  }

  async function copyReference() {
    if (!order.paymentReference) return
    try {
      await navigator.clipboard.writeText(order.paymentReference)
      setCopiedRef(true)
      setTimeout(() => setCopiedRef(false), 2000)
    } catch {
      // Ignore
    }
  }

  async function handleDownload() {
    setDownloading(true)
    try {
      const response = await fetch(url)
      const blob = await response.blob()
      const blobUrl = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = blobUrl
      a.download = `receipt-${displayId}-${order.customer.replace(/\s+/g, '_')}.jpg`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(blobUrl)
    } catch (e) {
      console.warn('Download error:', e)
      window.open(url, '_blank')
    } finally {
      setDownloading(false)
    }
  }

  return (
    <Modal onClose={onClose} size="2xl" structured={true} className="p-0 overflow-hidden border border-[#EED5DF] rounded-3xl max-h-[92vh] flex flex-col shadow-2xl">
      {/* Top Header */}
      <div className="bg-gradient-to-l from-[#F7E3EA] to-[#FBF5F6] border-b border-[#EED5DF] px-5 py-4 sm:px-6 sm:py-4.5 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0 shadow-xs">
            <Receipt className="w-6 h-6 stroke-[2.2]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-serif text-base sm:text-lg font-bold text-[#4F1B30] m-0 truncate" style={{ fontFamily: 'Cairo, sans-serif' }}>
                معاينة وتدقيق إشعار التحويل
              </h2>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                isPaid
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}>
                {isPaid ? 'الدفع مؤكد ومطابق' : 'بانتظار التحقق'}
              </span>
            </div>
            <p className="text-xs text-[#855A6B] m-0 mt-0.5 truncate">
              طلب <strong className="font-mono text-[#B2456E]">#{displayId}</strong> · العميل: <strong className="text-[#4F1B30]">{order.customer}</strong>
            </p>
          </div>
        </div>

        {/* Toolbar & Close Button */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Zoom controls */}
          <div className="hidden sm:flex items-center bg-white border border-[#EED5DF] rounded-xl p-0.5 shadow-2xs">
            <button
              type="button"
              onClick={handleZoomIn}
              className="p-1.5 rounded-lg text-[#855A6B] hover:text-[#B2456E] hover:bg-[#F7E3EA] transition-colors cursor-pointer"
              title="تكبير"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <span className="text-[11px] font-mono font-bold text-[#855A6B] px-1.5 min-w-[42px] text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={handleZoomOut}
              className="p-1.5 rounded-lg text-[#855A6B] hover:text-[#B2456E] hover:bg-[#F7E3EA] transition-colors cursor-pointer"
              title="تصغير"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
          </div>

          {/* Rotate */}
          <button
            type="button"
            onClick={handleRotate}
            className="p-2 rounded-xl border border-[#EED5DF] bg-white text-[#855A6B] hover:text-[#B2456E] hover:bg-[#F7E3EA] transition-colors cursor-pointer shadow-2xs"
            title="تدوير 90 درجة"
          >
            <RotateCw className="w-4 h-4" />
          </button>

          {/* Download */}
          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            className="p-2 rounded-xl border border-[#EED5DF] bg-white text-[#855A6B] hover:text-[#B2456E] hover:bg-[#F7E3EA] transition-colors cursor-pointer shadow-2xs"
            title="تحميل الصورة على الجهاز"
          >
            <Download className="w-4 h-4" />
          </button>

          {/* Open full size in new tab */}
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="p-2 rounded-xl border border-[#EED5DF] bg-white text-[#855A6B] hover:text-[#B2456E] hover:bg-[#F7E3EA] transition-colors cursor-pointer shadow-2xs inline-flex items-center"
            title="فتح في علامة تبويب جديدة"
          >
            <ExternalLink className="w-4 h-4" />
          </a>

          {/* Close modal */}
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl border border-[#EED5DF] bg-white text-[#855A6B] hover:text-[#B2456E] hover:bg-[#F7E3EA] transition-colors cursor-pointer shrink-0 shadow-2xs mr-1"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Content Grid: Image Viewer (Right) + Audit Details (Left) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 min-h-0 overflow-y-auto lg:overflow-hidden bg-[#FAF6F6]">
        {/* Right / Center: Image Canvas */}
        <div className="lg:col-span-7 xl:col-span-8 bg-[#1B1113] relative flex flex-col items-center justify-center p-4 sm:p-6 min-h-[380px] lg:min-h-0 overflow-hidden select-none">
          {/* Dark luxury canvas pattern */}
          <div className="absolute inset-0 opacity-20 pointer-events-none bg-[radial-gradient(#B2456E_1px,transparent_1px)] [background-size:16px_16px]" />

          {/* Image Container with Zoom & Rotate */}
          <div className="relative w-full h-full flex items-center justify-center overflow-auto max-h-[58vh] lg:max-h-[72vh] p-2">
            <img
              src={url}
              alt="إشعار التحويل البنكي المرفوع"
              style={{
                transform: `rotate(${rotation}deg) scale(${zoom})`,
                transition: 'transform 0.25s ease-out',
              }}
              className="max-h-[56vh] lg:max-h-[68vh] max-w-full rounded-2xl shadow-2xl object-contain border border-white/10 bg-white/5 cursor-zoom-in"
              onClick={() => setZoom(prev => (prev === 1 ? 1.6 : 1))}
              title="انقر للتكبير أو استعادة الحجم الطبيعي"
            />
          </div>

          {/* Bottom Floating Canvas Controls */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/15 text-white shadow-lg text-[11px]">
            <button
              type="button"
              onClick={handleRotate}
              className="hover:text-amber-300 transition-colors p-1 flex items-center gap-1 cursor-pointer"
              title="تدوير الصورة"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>تدوير</span>
            </button>
            <span className="text-white/30">|</span>
            <button
              type="button"
              onClick={handleReset}
              className="hover:text-amber-300 transition-colors p-1 cursor-pointer"
              title="إعادة ضبط الحجم والدوران"
            >
              ضبط
            </button>
            <span className="text-white/30">|</span>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-amber-300 transition-colors p-1 flex items-center gap-1 cursor-pointer text-white no-underline"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>كامل الشاشة</span>
            </a>
          </div>
        </div>

        {/* Left / Sidebar: Audit & Verification Panel */}
        <div className="lg:col-span-5 xl:col-span-4 bg-white border-t lg:border-t-0 lg:border-r border-[#EED5DF] p-5 sm:p-6 flex flex-col justify-between overflow-y-auto space-y-5">
          <div className="space-y-4">
            {/* Amount to Match Card */}
            <div className="bg-[#FBF5F6] border border-[#EED5DF] rounded-2xl p-4 text-right">
              <span className="text-[11px] font-bold text-[#855A6B] block">
                المبلغ المطلوب تحويله ومطابقته:
              </span>
              <div className="mt-1 flex items-baseline justify-between">
                <strong className="text-2xl sm:text-3xl font-black text-[#B2456E] font-mono">
                  {order.total} ₪
                </strong>
                <span className="text-xs font-semibold text-[#855A6B] bg-white px-2.5 py-1 rounded-lg border border-[#EED5DF]">
                  {order.itemsCount || order.items.length} منتجات
                </span>
              </div>
              {order.displayCurrency && order.displayCurrency !== 'ILS' && (
                <div className="mt-2 pt-2 border-t border-[#EED5DF]/70 text-[11px] text-[#855A6B] flex justify-between">
                  <span>المبلغ بعملة العرض:</span>
                  <strong className="text-[#4F1B30] font-mono">{order.displayTotal}</strong>
                </div>
              )}
            </div>

            {/* Reference Number Card */}
            <div className="rounded-2xl border border-[#EED5DF] bg-white p-4 text-right shadow-2xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#4F1B30] flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-[#B2456E]" />
                  رقم العملية / الحوالة المسجل:
                </span>
                {order.paymentReference && (
                  <button
                    type="button"
                    onClick={copyReference}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      copiedRef
                        ? 'bg-emerald-100 border-emerald-300 text-emerald-800'
                        : 'bg-[#FBF5F6] border-[#EED5DF] text-[#855A6B] hover:text-[#B2456E]'
                    }`}
                    title="نسخ رقم العملية"
                  >
                    {copiedRef ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedRef ? 'تم النسخ' : 'نسخ'}</span>
                  </button>
                )}
              </div>

              {order.paymentReference ? (
                <div className="bg-[#FBF5F6] border border-[#EED5DF] rounded-xl px-3.5 py-2.5 font-mono text-sm font-black text-[#B2456E] tracking-wider text-center" dir="ltr">
                  {order.paymentReference}
                </div>
              ) : (
                <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-2.5 text-[11px] flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
                  <span>لم يُدخل العميل رقم عملية نصي؛ طابق المبلغ وتاريخ العملية من صورة الإشعار مباشرة.</span>
                </div>
              )}
            </div>

            {/* Store Account Data to Match Against */}
            {selectedMethod && (
              <div className="rounded-2xl border border-[#EED5DF] bg-[#FBF5F6]/60 p-4 text-right space-y-2 shadow-2xs">
                <div className="flex items-center gap-1.5 pb-2 border-b border-[#EED5DF]/80 text-xs font-bold text-[#4F1B30]">
                  <Building2 className="w-4 h-4 text-[#B2456E]" />
                  <span>بيانات حساب المتجر المطلوب التحويل إليه ({selectedMethod.label}):</span>
                </div>

                <div className="space-y-1.5 text-xs text-[#855A6B]">
                  {selectedMethod.accountName && (
                    <div className="flex justify-between items-center py-0.5">
                      <span>اسم صاحب الحساب:</span>
                      <strong className="text-[#4F1B30]">{selectedMethod.accountName}</strong>
                    </div>
                  )}
                  {selectedMethod.accountNumber && (
                    <div className="flex justify-between items-center py-0.5">
                      <span>{selectedMethod.id === 'bank_palestine' ? 'رقم الحساب:' : 'رقم المحفظة / الجوال:'}</span>
                      <strong className="text-[#4F1B30] font-mono" dir="ltr">{selectedMethod.accountNumber}</strong>
                    </div>
                  )}
                  {selectedMethod.iban && (
                    <div className="flex justify-between items-center py-0.5">
                      <span>IBAN:</span>
                      <strong className="text-[#4F1B30] font-mono text-[11px]" dir="ltr">{selectedMethod.iban}</strong>
                    </div>
                  )}
                  {selectedMethod.branch && (
                    <div className="flex justify-between items-center py-0.5">
                      <span>الفرع:</span>
                      <strong className="text-[#4F1B30]">{selectedMethod.branch}</strong>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Customer Details & WhatsApp Direct Contact */}
            <div className="rounded-2xl border border-[#EED5DF] bg-white p-3.5 text-right space-y-2 shadow-2xs">
              <span className="text-xs font-bold text-[#4F1B30] block">بيانات العميل ووقت الطلب:</span>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#855A6B]">الاسم:</span>
                <strong className="text-[#4F1B30]">{order.customer}</strong>
              </div>
              {order.phone && (
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#855A6B]">الجوال:</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[#4F1B30]" dir="ltr">{order.phone}</span>
                    {cleanPhone && (
                      <a
                        href={`https://wa.me/${cleanPhone}?text=${encodeURIComponent(`السلام عليكم ${order.customer}، بخصوص إشعار التحويل لطلبكم #${displayId} من متجر فيولا للهدايا:`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2 py-0.5 rounded-lg transition-colors no-underline"
                        title="مراسلة العميل عبر واتساب بخصوص الإشعار"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                        <span>مراسلة</span>
                      </a>
                    )}
                  </div>
                </div>
              )}
              <div className="flex items-center justify-between text-xs pt-1 border-t border-[#EED5DF]/60 text-[#855A6B]">
                <span>تاريخ وتوقيت الطلب:</span>
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3 text-[#855A6B]" />
                  {formatStoreDateTime(order.createdAt)}
                </span>
              </div>
            </div>
          </div>

          {/* Action Footer */}
          <div className="pt-4 border-t border-[#EED5DF] space-y-2">
            {!isPaid ? (
              <button
                type="button"
                onClick={() => {
                  onClose()
                  onConfirmPayment?.()
                }}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold py-3.5 shadow-md transition-all cursor-pointer active:scale-[0.99]"
              >
                <ShieldCheck className="w-5 h-5" />
                <span>تأكيد صحة الإشعار واعتماد الدفع</span>
              </button>
            ) : (
              <div className="space-y-2">
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold text-center flex items-center justify-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>تم اعتماد هذا الإشعار وتأكيد الدفع مسبقاً</span>
                </div>
                {order.phone && onSendPaymentMessage && (
                  <button
                    type="button"
                    onClick={onSendPaymentMessage}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold py-2.5 transition-colors cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4 text-emerald-600" />
                    <span>إرسال تأكيد الاستلام للعميل عبر واتساب</span>
                  </button>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="w-full inline-flex items-center justify-center py-2.5 rounded-2xl border border-[#EED5DF] bg-white hover:bg-[#FBF5F6] text-xs font-bold text-[#855A6B] hover:text-[#4F1B30] transition-colors cursor-pointer"
            >
              إغلاق النافذة
            </button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
