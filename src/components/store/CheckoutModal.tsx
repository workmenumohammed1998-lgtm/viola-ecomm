import { useEffect, useState, type FormEvent, type ReactNode, type ChangeEvent } from 'react'
import {
  User,
  Phone,
  Mail,
  MapPin,
  Home,
  FileText,
  ShoppingBag,
  ArrowLeft,
  MessageCircle,
  Check,
  X,
  ShieldCheck,
  Truck,
  AlertCircle,
  CreditCard,
  Info,
  Copy,
  Ticket,
  Sparkles,
  Upload,
  Trash2,
  Receipt,
} from 'lucide-react'
import type { CartItem, CurrencyCode, PaymentMethod, PaymentMethodId, SiteSettings } from '../../types'
import Modal from '../ui/Modal'
import SelectMenu from '../ui/SelectMenu'
import CustomDatePicker from '../ui/CustomDatePicker'
import { useCurrency } from '../../context/CurrencyContext'
import { getPickupTimeRange, PICKUP_TIME_RANGES } from '../../utils/pickupTime'
import { getEffectiveCartItemPrice, getFreeShippingStatus } from '../../utils/commerce'
import { getDeliveryCityFee, isCashOnDelivery } from '../../utils/paymentUtils'
import { uploadPaymentReceipt } from '../../dataService'

export type CheckoutCurrencyDetails = {
  currency: CurrencyCode
  rate: number
  displayedAmount: number
  displayedTotal: string
}

export type CheckoutCustomerDetails = {
  customer: string
  phone: string
  city: string
  address: string
  deliveryNotes: string
  notes: string
  requestedPaymentMethod: PaymentMethodId
  paymentReference?: string
  paymentReceiptUrl?: string
  couponCode?: string
  discountAmount?: number
  shippingFee?: number
  /** وقت الاستلام المتوقع من المتجر (فقط عند اختيار "استلام من المعرض") */
  pickupAt?: string
  /** طريقة الاستلام: توصيل أو استلام من المعرض */
  fulfillmentMethod?: 'delivery' | 'pickup'
  email?: string
}

interface Props {
  items: CartItem[]
  total: number
  discountAmount?: number
  finalTotal?: number
  couponCode?: string
  onApplyCoupon?: (code: string) => Promise<boolean>
  onRemoveCoupon?: () => void
  settings: SiteSettings
  onSubmit: (details: CheckoutCustomerDetails, currencyDetails: CheckoutCurrencyDetails) => Promise<boolean>
  onClose: () => void
}

function normalizePhoneInput(value: string) {
  return value.replace(/[^\d+\s()-]/g, '')
}

function validateCustomerDetails(details: CheckoutCustomerDetails) {
  if (details.customer.length < 2) return 'يرجى كتابة الاسم الكريم بشكل صحيح (حرفين على الأقل).'
  const phoneDigits = details.phone.replace(/\D/g, '')
  if (phoneDigits.length < 9 || phoneDigits.length > 15) return 'يرجى إدخال رقم جوال صحيح، مثل 0591234567.'
  if (details.fulfillmentMethod === 'pickup') {
    if (!details.pickupAt || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(details.pickupAt)) return 'يرجى تحديد التاريخ والوقت المتوقعين للحضور واستلام طلبك من المعرض.'
  } else {
    if (details.city.length < 2) return 'يرجى اختيار المدينة أو المنطقة لتحديد التوصيل.'
    if (details.address.length < 5) return 'يرجى كتابة عنوان التوصيل بالتفصيل (الشارع، المعلم المميز).'
  }
  return ''
}

async function compressReceiptImage(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || file.size < 300 * 1024) {
    return file
  }
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement('canvas')
        const MAX_DIM = 1600
        let width = img.width
        let height = img.height

        if (width > height) {
          if (width > MAX_DIM) {
            height = Math.round((height * MAX_DIM) / width)
            width = MAX_DIM
          }
        } else {
          if (height > MAX_DIM) {
            width = Math.round((width * MAX_DIM) / height)
            height = MAX_DIM
          }
        }

        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(file)
          return
        }
        ctx.fillStyle = '#FFFFFF'
        ctx.fillRect(0, 0, width, height)
        ctx.drawImage(img, 0, 0, width, height)

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              resolve(file)
              return
            }
            const compressed = new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), {
              type: 'image/jpeg',
              lastModified: Date.now(),
            })
            resolve(compressed)
          },
          'image/jpeg',
          0.85
        )
      }
      img.onerror = () => resolve(file)
      img.src = e.target?.result as string
    }
    reader.onerror = () => resolve(file)
    reader.readAsDataURL(file)
  })
}

export default function CheckoutModal({
  items,
  total,
  discountAmount,
  finalTotal,
  couponCode,
  onApplyCoupon,
  onRemoveCoupon,
  settings,
  onSubmit,
  onClose,
}: Props) {
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [customer, setCustomer] = useState('')
  const [phone, setPhone] = useState('')
  const [fulfillmentMethod, setFulfillmentMethod] = useState<'delivery' | 'pickup'>('delivery')
  const [pickupDate, setPickupDate] = useState('')
  const [pickupTime, setPickupTime] = useState('')
  const [city, setCity] = useState('')
  const [address, setAddress] = useState('')
  const [deliveryNotes, setDeliveryNotes] = useState('')
  const [notes, setNotes] = useState('')
  const [paymentMethodId, setPaymentMethodId] = useState<PaymentMethodId | ''>('')
  const [paymentRefInput, setPaymentRefInput] = useState('')
  const [receiptFile, setReceiptFile] = useState<File | null>(null)
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [couponInput, setCouponInput] = useState(couponCode || '')
  const [couponLoading, setCouponLoading] = useState(false)
  const [couponError, setCouponError] = useState('')
  const { currency, currentRate, convertPrice, formatPrice } = useCurrency()

  const isWhatsApp = settings.orderRouting === 'whatsapp'
  const {
    enabled: freeShippingEnabled,
    threshold: freeShippingLimit,
    isFreeShipping,
    remaining: remainingForFreeShipping,
  } = getFreeShippingStatus(total, settings.freeShippingThreshold, settings.freeShippingEnabled !== false)
  const ordersEnabled = settings.ordersEnabled !== false
  const pickupEnabled = settings.pickupEnabled !== false
  const deliveryCities = settings.deliveryCities.length > 0 ? settings.deliveryCities.map(item => item.name) : ['غزة']
  const enabledPaymentMethods = settings.paymentMethods.filter(method => method.enabled)
  const selectedPaymentMethod = enabledPaymentMethods.find(method => method.id === paymentMethodId)
  const configuredCityFee = getDeliveryCityFee(settings.deliveryCities, city, settings.deliveryFeeEnabled === true)
  const deliveryFee = fulfillmentMethod === 'pickup' || isFreeShipping || (isCashOnDelivery(selectedPaymentMethod) && settings.deliveryFeeOnCashOnDelivery === false)
    ? 0
    : configuredCityFee
  const payableTotal = Math.max(0, (typeof finalTotal === 'number' ? finalTotal : total - (discountAmount || 0)) + (settings.deliveryFeeAddToInvoice !== false ? deliveryFee : 0))
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0)
  const today = new Date()
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`

  useEffect(() => {
    if (!pickupEnabled && fulfillmentMethod === 'pickup') {
      setFulfillmentMethod('delivery')
      setFormError('')
    }
  }, [pickupEnabled, fulfillmentMethod])
  const requiresReceipt = Boolean(
    selectedPaymentMethod &&
    selectedPaymentMethod.id !== 'cash_on_delivery'
  )

  useEffect(() => {
    const selectionIsAvailable = enabledPaymentMethods.some(method => method.id === paymentMethodId)
    if (!selectionIsAvailable && enabledPaymentMethods[0]) {
      setPaymentMethodId(enabledPaymentMethods[0].id)
    }
  }, [settings.paymentMethods, paymentMethodId])

  function handleClose() {
    if (!saving) onClose()
  }

  function goToStep2() {
    const err = validateCustomerDetails({
      customer: customer.trim(),
      phone: phone.trim(),
      city: fulfillmentMethod === 'delivery' ? city.trim() : '',
      address: fulfillmentMethod === 'delivery' ? address.trim() : '',
      deliveryNotes: fulfillmentMethod === 'delivery' ? deliveryNotes.trim() : '',
      notes: notes.trim(),
      requestedPaymentMethod: paymentMethodId || 'other',
      shippingFee: 0,
      fulfillmentMethod,
      pickupAt: fulfillmentMethod === 'pickup' && pickupDate && pickupTime ? `${pickupDate}T${pickupTime}` : undefined,
    })
    if (err) {
      setFormError(err)
      return
    }
    setFormError('')
    setStep(2)
  }

  function goToStep3() {
    if (enabledPaymentMethods.length > 0 && (!selectedPaymentMethod || !paymentMethodId)) {
      setFormError('يرجى اختيار طريقة الدفع المناسبة قبل المتابعة.')
      return
    }
    setFormError('')
    setStep(3)
  }

  async function handleReceiptChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const compressed = await compressReceiptImage(file)
      setReceiptFile(compressed)
      setReceiptPreview(URL.createObjectURL(compressed))
      setFormError('')
    } catch (err) {
      console.warn('Receipt compression error', err)
      setReceiptFile(file)
      setReceiptPreview(URL.createObjectURL(file))
    }
  }

  function handlePaymentMethodChange(value: PaymentMethodId) {
    // A receipt is tied to the payment method it was issued for. Never reuse
    // an attachment after switching to another bank/wallet (or to cash).
    if (value !== paymentMethodId) {
      setReceiptFile(null)
      setReceiptPreview(null)
      setPaymentRefInput('')
    }
    setPaymentMethodId(value)
    setFormError('')
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!ordersEnabled || saving) return

    if (!selectedPaymentMethod || !paymentMethodId) {
      setFormError('يرجى اختيار طريقة الدفع المناسبة قبل تأكيد الطلب.')
      return
    }

    if (requiresReceipt && !receiptFile) {
      setFormError('رفع إشعار الدفع مطلوب قبل تأكيد الطلب لهذه الطريقة.')
      setStep(2)
      return
    }

    setFormError('')
    setSaving(true)

    let uploadedReceiptUrl: string | undefined = undefined
    if (receiptFile) {
      try {
        uploadedReceiptUrl = await uploadPaymentReceipt(receiptFile)
      } catch (err) {
        console.warn('Failed to upload receipt', err)
        setFormError('تعذر رفع صورة إشعار الدفع. لم يتم إرسال الطلب؛ تحقق من الاتصال وحاول رفع الصورة مرة أخرى.')
        setSaving(false)
        return
      }
    }

    const details: CheckoutCustomerDetails = {
      customer: customer.trim(),
      phone: phone.trim(),
      city: fulfillmentMethod === 'delivery' ? city.trim() : '',
      address: fulfillmentMethod === 'delivery' ? address.trim() : '',
      deliveryNotes: fulfillmentMethod === 'delivery' ? deliveryNotes.trim() : '',
      notes: notes.trim(),
      requestedPaymentMethod: paymentMethodId,
      paymentReference: paymentRefInput.trim() || undefined,
      paymentReceiptUrl: uploadedReceiptUrl,
      couponCode: couponCode,
      discountAmount: discountAmount,
      shippingFee: fulfillmentMethod === 'pickup' ? 0 : deliveryFee,
      fulfillmentMethod,
      pickupAt: fulfillmentMethod === 'pickup' && pickupDate && pickupTime ? `${pickupDate}T${pickupTime}` : undefined,
    }
    const validationError = validateCustomerDetails(details)
    if (validationError) {
      setFormError(validationError)
      setSaving(false)
      return
    }

    const payableAmount = payableTotal
    try {
      const saved = await onSubmit(details, {
        currency,
        rate: currentRate,
        displayedAmount: convertPrice(payableAmount, currency),
        displayedTotal: formatPrice(payableAmount, { showCode: true }),
      })
      if (saved) onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal onClose={handleClose} size="lg" className="rounded-3xl overflow-hidden p-0 border border-[#EED5DF]">
      <div className="bg-white flex flex-col min-h-0">
        {/* Header */}
        <div className="bg-gradient-to-l from-[#F7E3EA] to-[#FBF5F6] px-5 py-4 sm:px-7 sm:py-5 border-b border-[#EED5DF] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white text-[#B2456E] flex items-center justify-center border border-[#EED5DF] shadow-xs shrink-0">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-serif text-lg sm:text-xl font-bold text-[#4F1B30] m-0" style={{ fontFamily: 'Cairo, sans-serif' }}>
                  تأكيد وتجهيز الطلب
                </h3>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#F7E3EA] text-[#B2456E] border border-[#EED5DF]">
                  {itemCount} قطع
                </span>
              </div>
              <p className="text-xs text-[#855A6B] m-0 mt-0.5">
                أدخلي بياناتك بدقة لضمان وصول منتجاتك في أسرع وقت.
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            disabled={saving}
            className="w-9 h-9 rounded-full border border-[#EED5DF] bg-white flex items-center justify-center text-[#855A6B] hover:bg-[#F7E3EA] hover:text-[#B2456E] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
            aria-label="إغلاق النافذة"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3-Step Checkout Stepper (Interactive) */}
        <div className="px-5 sm:px-7 py-3 bg-[#FBF5F6] border-b border-[#EED5DF] flex items-center justify-center gap-2 sm:gap-4 text-xs">
          <button
            type="button"
            onClick={() => { if (step > 1) { setFormError(''); setStep(1) } }}
            className={`flex items-center gap-2 bg-transparent border-0 p-0 ${step > 1 ? 'cursor-pointer' : 'cursor-default'}`}
          >
            <span className="w-6 h-6 rounded-full bg-[#B2456E] text-white font-bold flex items-center justify-center text-[11px] font-latin">
              {step > 1 ? '✓' : '1'}
            </span>
            <span className="font-bold text-[#B2456E]">العنوان</span>
          </button>
          <span className={`w-8 sm:w-14 h-[1.5px] ${step >= 2 ? 'bg-[#B2456E]' : 'bg-[#EED5DF]'}`} />
          <button
            type="button"
            onClick={() => { if (step === 3) { setFormError(''); setStep(2) } }}
            className={`flex items-center gap-2 bg-transparent border-0 p-0 ${step === 3 ? 'cursor-pointer' : 'cursor-default'}`}
          >
            <span className={`w-6 h-6 rounded-full font-bold flex items-center justify-center text-[11px] font-latin ${
              step >= 2 ? 'bg-[#B2456E] text-white' : 'border-[1.5px] border-[#B2456E] text-[#B2456E] bg-white'
            }`}>
              {step > 2 ? '✓' : '2'}
            </span>
            <span className={`font-bold ${step >= 2 ? 'text-[#B2456E]' : 'text-[#855A6B]'}`}>الدفع</span>
          </button>
          <span className={`w-8 sm:w-14 h-[1.5px] ${step === 3 ? 'bg-[#B2456E]' : 'bg-[#EED5DF]'}`} />
          <div className="flex items-center gap-2">
            <span className={`w-6 h-6 rounded-full font-bold flex items-center justify-center text-[11px] font-latin ${
              step === 3 ? 'bg-[#B2456E] text-white' : 'border-[1.5px] border-[#B2456E] text-[#B2456E] bg-white'
            }`}>3</span>
            <span className={`font-bold ${step === 3 ? 'text-[#B2456E]' : 'text-[#855A6B]'}`}>تأكيد الطلب</span>
          </div>
        </div>

        {!ordersEnabled && (
          <div className="mx-5 mt-4 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
            <span className="font-semibold">نعتذر، استقبال وتأكيد الطلبات متوقف مؤقتاً في الوقت الحالي. يرجى التواصل معنا لاحقاً.</span>
          </div>
        )}

        {/* Form Body - Grid on Tablet/Desktop, Stack on Mobile */}
        <form onSubmit={submit} noValidate className="p-4 sm:p-6 lg:p-7">
          {formError && (
            <div role="alert" className="mb-5 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-xs font-bold text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{formError}</span>
            </div>
          )}

          <div className="max-w-2xl mx-auto space-y-6">
            {/* ── STEP 1: Customer Info & Address ── */}
            {step === 1 && (
              <div className="space-y-5 animate-fade-in">
              {/* Section 1: Personal Info */}
              <div className="bg-[#FBF5F6]/60 rounded-2xl border border-[#EED5DF] p-4 sm:p-5 space-y-4">
                <div className="flex items-center gap-2 pb-2 border-b border-[#EED5DF]">
                  <User className="w-4 h-4 text-[#B2456E]" />
                  <h4 className="text-xs sm:text-sm font-bold text-[#4F1B30] m-0">البيانات الشخصية للتواصل</h4>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="sm:col-span-2">
                    <CheckoutField id="checkout-name" label="الاسم الكامل" required icon={<User className="w-3.5 h-3.5" />}>
                      <input
                        id="checkout-name"
                        name="name"
                        autoComplete="name"
                        maxLength={80}
                        required
                        disabled={!ordersEnabled}
                        value={customer}
                        onChange={e => { setCustomer(e.target.value); setFormError('') }}
                        placeholder="مثال: محمد أحمد"
                        className={inputClass}
                      />
                    </CheckoutField>
                  </div>

                  <CheckoutField id="checkout-phone" label="رقم الجوال / واتساب" required hint="للتواصل والتوصيل" icon={<Phone className="w-3.5 h-3.5" />}>
                    <input
                      id="checkout-phone"
                      name="phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      enterKeyHint="next"
                      maxLength={25}
                      required
                      disabled={!ordersEnabled}
                      value={phone}
                      onChange={e => { setPhone(normalizePhoneInput(e.target.value)); setFormError('') }}
                      placeholder="0591234567"
                      dir="ltr"
                      className={`${inputClass} text-left font-mono`}
                    />
                  </CheckoutField>

                </div>
              </div>

              {/* Section 2: Fulfillment Method */}
              <div className="bg-[#FBF5F6]/60 rounded-2xl border border-[#EED5DF] p-4 sm:p-5 space-y-4">
                <div className="flex items-center gap-2 pb-2 border-b border-[#EED5DF]">
                  <Truck className="w-4 h-4 text-[#B2456E]" />
                  <h4 className="text-xs sm:text-sm font-bold text-[#4F1B30] m-0">طريقة استلام الطلب</h4>
                </div>

                {/* Toggle buttons */}
                <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="طريقة الاستلام">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={fulfillmentMethod === 'delivery'}
                    disabled={!ordersEnabled}
                    onClick={() => { setFulfillmentMethod('delivery'); setFormError('') }}
                    className={`flex flex-col items-center gap-2 py-3.5 px-3 rounded-2xl border transition-all cursor-pointer ${
                      fulfillmentMethod === 'delivery'
                        ? 'border-[#B2456E] bg-[#F7E3EA] shadow-xs ring-1 ring-[#B2456E]'
                        : 'border-[#EED5DF] bg-white hover:border-[#B2456E]/60'
                    } disabled:opacity-60`}
                  >
                    <Truck className={`w-5 h-5 ${fulfillmentMethod === 'delivery' ? 'text-[#B2456E]' : 'text-[#855A6B]'}`} />
                    <span className={`text-xs font-bold ${fulfillmentMethod === 'delivery' ? 'text-[#B2456E]' : 'text-[#4F1B30]'}`}>توصيل للمنزل</span>
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={fulfillmentMethod === 'pickup'}
                    disabled={!ordersEnabled || !pickupEnabled}
                    onClick={() => { if (pickupEnabled) { setFulfillmentMethod('pickup'); setFormError('') } }}
                    className={`flex flex-col items-center gap-2 py-3.5 px-3 rounded-2xl border transition-all cursor-pointer ${
                      !pickupEnabled
                        ? 'border-[#EED5DF] bg-[#F5F5F5] text-[#9CA3AF] opacity-70 cursor-not-allowed'
                        : fulfillmentMethod === 'pickup'
                        ? 'border-[#B2456E] bg-[#F7E3EA] shadow-xs ring-1 ring-[#B2456E]'
                        : 'border-[#EED5DF] bg-white hover:border-[#B2456E]/60'
                    } disabled:opacity-60`}
                  >
                    <ShoppingBag className={`w-5 h-5 ${!pickupEnabled ? 'text-[#9CA3AF]' : fulfillmentMethod === 'pickup' ? 'text-[#B2456E]' : 'text-[#855A6B]'}`} />
                    <span className={`text-xs font-bold ${!pickupEnabled ? 'text-[#6B7280]' : fulfillmentMethod === 'pickup' ? 'text-[#B2456E]' : 'text-[#4F1B30]'}`}>استلام من المعرض{!pickupEnabled ? ' (غير متاح)' : ''}</span>
                  </button>
                </div>

                {/* Delivery fields */}
                {fulfillmentMethod === 'delivery' && (
                  <div className="space-y-3.5">
                    <CheckoutField id="checkout-city" label="المدينة أو المنطقة" required icon={<Home className="w-3.5 h-3.5" />}>
                      <CitySelect
                        id="checkout-city"
                        value={city}
                        options={deliveryCities}
                        disabled={!ordersEnabled}
                        onChange={value => { setCity(value); setFormError('') }}
                      />
                    </CheckoutField>

                    <CheckoutField id="checkout-address" label="العنوان بالتفصيل" required hint="الحي، الشارع، أو معلم بارز" icon={<MapPin className="w-3.5 h-3.5" />}>
                      <textarea
                        id="checkout-address"
                        name="address"
                        autoComplete="street-address"
                        rows={2}
                        maxLength={240}
                        required
                        disabled={!ordersEnabled}
                        value={address}
                        onChange={e => { setAddress(e.target.value); setFormError('') }}
                        placeholder="مثال: غزة - الرمال - شارع عمر المختار - بجوار بنك فلسطين"
                        className={`${inputClass} resize-none`}
                      />
                    </CheckoutField>

                    <CheckoutField id="checkout-delivery-notes" label="تعليمات التوصيل" hint="اختياري" icon={<Truck className="w-3.5 h-3.5" />}>
                      <textarea
                        id="checkout-delivery-notes"
                        name="deliveryNotes"
                        rows={2}
                        maxLength={500}
                        disabled={!ordersEnabled}
                        value={deliveryNotes}
                        onChange={e => setDeliveryNotes(e.target.value)}
                        placeholder="مثال: وقت مناسب للاستلام، الاتصال مسبقاً قبل القدوم..."
                        className={`${inputClass} resize-none`}
                      />
                    </CheckoutField>
                  </div>
                )}

                {/* Pickup fields */}
                {fulfillmentMethod === 'pickup' && (
                  <div className="space-y-3">
                    <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-800 flex items-start gap-2">
                      <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>يرجى تحديد الموعد المتوقع للحضور واستلام طلبك من داخل المعرض. سنتواصل معك للتأكيد.</span>
                    </div>
                    <CheckoutField id="checkout-pickup-at" label="الموعد المتوقع للحضور" required icon={<MapPin className="w-3.5 h-3.5" />}>
                      <div id="checkout-pickup-at" className="space-y-3" dir="rtl">
                        <CustomDatePicker
                          value={pickupDate}
                          min={todayKey}
                          disabled={!ordersEnabled}
                          placeholder="اختر يوم الحضور"
                          onChange={value => { setPickupDate(value); setFormError('') }}
                        />
                        <div className="rounded-2xl border border-[#EED5DF] bg-white p-3">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-[11px] font-bold text-[#4F1B30]">اختر الوقت</span>
                            <span className="text-[10px] text-[#855A6B]">فترات تقريبية</span>
                          </div>
                          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                            {PICKUP_TIME_RANGES.map(range => {
                              const selected = pickupTime === range.value
                              return <button key={range.value} type="button" disabled={!ordersEnabled} onClick={() => { setPickupTime(range.value); setFormError('') }} className={`rounded-xl border px-2.5 py-2.5 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 ${selected ? 'bg-[#B2456E] border-[#B2456E] text-white' : 'bg-[#FBF5F6] border-[#EED5DF] text-[#4F1B30] hover:border-[#B2456E] hover:text-[#B2456E]'}`} dir="ltr">{range.label}</button>
                            })}
                          </div>
                        </div>
                        {pickupDate && pickupTime && <p className="text-[11px] font-bold text-emerald-700 m-0">الموعد المحدد: {pickupDate.replaceAll('-', '/')} — {getPickupTimeRange(pickupTime)}</p>}
                      </div>
                    </CheckoutField>
                  </div>
                )}
              </div>

              {/* Notes */}
              <CheckoutField id="checkout-notes" label="ملاحظات إضافية على الطلب" hint="اختياري" icon={<FileText className="w-3.5 h-3.5" />}>
                <textarea
                  id="checkout-notes"
                  name="notes"
                  rows={2}
                  maxLength={800}
                  disabled={!ordersEnabled}
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="مثال: كتابة كرت إهداء، أو أي تفاصيل خاصة..."
                  className={`${inputClass} resize-none`}
                />
              </CheckoutField>

              <div className="pt-2 flex items-center justify-end">
                <button
                  type="button"
                  disabled={!ordersEnabled}
                  onClick={goToStep2}
                  className="btn-primary w-full sm:w-auto px-8 text-sm"
                >
                  <span>متابعة للدفع</span>
                  <ArrowLeft className="w-4 h-4" />
                </button>
              </div>
              </div>
            )}

            {/* ── STEP 2: Payment & Coupon ── */}
            {step === 2 && (
              <div className="space-y-5 animate-fade-in">
              <div className="bg-[#FBF5F6]/60 rounded-2xl border border-[#EED5DF] p-4 sm:p-5 space-y-3.5">
                <div className="flex items-center justify-between pb-2 border-b border-[#EED5DF]">
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-[#B2456E]" />
                    <h4 className="text-xs sm:text-sm font-bold text-[#4F1B30] m-0">طريقة الدفع</h4>
                  </div>
                  <span className="text-[10px] text-[#855A6B]">اختر وسيلتك المفضلة</span>
                </div>

                {enabledPaymentMethods.length > 0 ? (
                  <>
                    <PaymentMethodSelect
                      methods={enabledPaymentMethods}
                      value={paymentMethodId}
                      onChange={handlePaymentMethodChange}
                      disabled={!ordersEnabled}
                    />
                    {selectedPaymentMethod && <PaymentDetails method={selectedPaymentMethod} />}

                    {/* Receipt Upload Section for Bank / Wallet Payments */}
                    {requiresReceipt && (
                      <div className="mt-4 rounded-2xl border border-dashed border-[#B2456E]/40 bg-white p-4 space-y-3.5 shadow-2xs">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Receipt className="w-4 h-4 text-[#B2456E]" />
                            <span className="text-xs font-bold text-[#4F1B30]">إشعار أو وصل التحويل <span className="text-red-500">*</span></span>
                          </div>
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                            مطلوب لتأكيد الطلب
                          </span>
                        </div>

                        {receiptPreview ? (
                          <div className="flex items-center gap-3 p-3 rounded-xl bg-[#FBF5F6] border border-[#EED5DF]">
                            <img src={receiptPreview} alt="معاينة إشعار الدفع" className="w-16 h-16 rounded-xl object-cover border border-[#EED5DF] shrink-0" />
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-bold text-[#4F1B30] truncate m-0">{receiptFile?.name || 'إشعار التحويل'}</p>
                              <span className="text-[11px] text-emerald-700 font-semibold block mt-1">✓ تم إرفاق الإشعار بنجاح وسيُرفع مع الطلب</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => { setReceiptFile(null); setReceiptPreview(null) }}
                              className="p-2 rounded-xl border border-[#EED5DF] bg-white text-red-500 hover:bg-red-50 hover:border-red-300 transition-colors cursor-pointer"
                              title="إزالة الإشعار"
                              aria-label="إزالة الإشعار"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <label className="flex flex-col items-center justify-center gap-2 p-5 rounded-2xl border-2 border-dashed border-[#EED5DF] bg-[#FBF5F6]/60 hover:bg-[#F7E3EA] hover:border-[#B2456E] cursor-pointer transition-all text-center group">
                            <div className="w-10 h-10 rounded-xl bg-white border border-[#EED5DF] text-[#B2456E] flex items-center justify-center shadow-2xs group-hover:scale-105 transition-transform">
                              <Upload className="w-5 h-5" />
                            </div>
                            <div>
                              <span className="text-xs font-bold text-[#4F1B30] block">اضغط لاختيار صورة إشعار التحويل أو السكرين شوت</span>
                              <span className="text-[10px] text-[#855A6B] block mt-0.5">يدعم صور الإيصال من الجوال (JPG, PNG, WEBP)</span>
                            </div>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              disabled={!ordersEnabled || saving}
                              onChange={handleReceiptChange}
                            />
                          </label>
                        )}

                        <div className="pt-2 border-t border-[#EED5DF]">
                          <label htmlFor="checkout-payment-ref" className="block text-[11px] font-bold text-[#4F1B30] mb-1.5">
                            رقم الحوالة أو العملية (اختياري)
                          </label>
                          <input
                            id="checkout-payment-ref"
                            type="text"
                            value={paymentRefInput}
                            onChange={e => setPaymentRefInput(e.target.value)}
                            placeholder="مثال: رقم مرجع الحوالة البنكية أو آخر 4 أرقام من المحفظة"
                            className="w-full bg-[#FBF5F6] border border-[#EED5DF] rounded-xl px-3.5 py-2.5 text-xs text-[#4F1B30] outline-none focus:border-[#B2456E] focus:bg-white transition-all font-mono"
                            disabled={!ordersEnabled || saving}
                          />
                        </div>
                      </div>
                    )}

                    <div className="flex items-start gap-2 text-[11px] text-[#855A6B] pt-1 leading-5">
                      <Info className="w-4 h-4 text-[#B2456E] shrink-0 mt-0.5" />
                      <span>يتم التحقق من بيانات الدفع ومطابقة الإشعار من قبل إدارة المتجر فور استلام طلبك.</span>
                    </div>
                  </>
                ) : (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                    لم يتم تفعيل طرق دفع إلكترونية حالياً. سيتم التواصل معك مباشرة لتحديد الدفع.
                  </div>
                )}
              </div>

              {/* Step 2 Navigation */}
              <div className="pt-2 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => { setFormError(''); setStep(1) }}
                  className="btn-outline px-5 text-xs sm:text-sm"
                >
                  <span>السابق (العنوان)</span>
                </button>
                <button
                  type="button"
                  disabled={!ordersEnabled}
                  onClick={goToStep3}
                  className="btn-primary flex-1 sm:flex-none px-8 text-xs sm:text-sm"
                >
                  <span>مراجعة وتأكيد الطلب</span>
                  <ArrowLeft className="w-4 h-4" />
                </button>
              </div>
              </div>
            )}

            {/* ── STEP 3: Final Order Review & Confirmation ── */}
            {step === 3 && (
              <div className="space-y-5 animate-fade-in">
                {/* Customer & Delivery & Payment Quick Review */}
                <div className="bg-[#FBF5F6] rounded-2xl border border-[#EED5DF] p-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#4F1B30]">بيانات الاستلام:</span>
                    <button type="button" onClick={() => setStep(1)} className="text-[#B2456E] font-bold hover:underline bg-transparent border-0 cursor-pointer p-0 text-[11px]">تعديل</button>
                  </div>
                  <p className="m-0 text-[#855A6B] font-medium">
                    {customer} · <span dir="ltr" className="font-mono">{phone}</span>
                  </p>
                  <p className="m-0 text-[#855A6B]">
                    {fulfillmentMethod === 'pickup'
                      ? `استلام من المعرض (${pickupDate} — ${getPickupTimeRange(pickupTime)})`
                      : `توصيل إلى: ${city} - ${address}`}
                  </p>
                  <div className="pt-2 border-t border-[#EED5DF] flex items-center justify-between">
                    <span className="text-[#4F1B30] font-bold">
                      طريقة الدفع: <span className="text-[#B2456E]">{selectedPaymentMethod?.label || 'عند الاستلام'}</span>
                    </span>
                    <button type="button" onClick={() => setStep(2)} className="text-[#B2456E] font-bold hover:underline bg-transparent border-0 cursor-pointer p-0 text-[11px]">تغيير</button>
                  </div>
                </div>

              <div className="bg-white rounded-3xl border border-[#EED5DF] p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-[#EED5DF]">
                  <h4 className="font-bold text-sm text-[#4F1B30] m-0 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#B2456E]" />
                    <span>ملخص محتويات السلة</span>
                  </h4>
                  <span className="text-xs text-[#855A6B] font-medium">{itemCount} قطع</span>
                </div>

                {/* Items List */}
                <div className="max-h-60 overflow-y-auto space-y-2.5 pr-1">
                  {items.map(item => (
                    <div key={item.id} className="flex items-center gap-3 p-2 rounded-xl bg-[#FBF5F6] border border-[#EED5DF]">
                      <div className="relative shrink-0 w-12 h-12 rounded-lg overflow-hidden border border-[#EED5DF] bg-white">
                        <img src={item.images[0]?.url || '/viola-icon.svg'} alt={item.name} className={`w-full h-full ${item.images[0]?.url ? 'object-cover' : 'object-contain p-1.5'}`} />
                        {item.quantity > 1 && (
                          <span className="absolute bottom-0 right-0 bg-[#B2456E] text-white text-[9px] font-bold px-1.5 py-0.5 rounded-tl">
                            ×{item.quantity}
                          </span>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h5 className="text-xs font-bold text-[#4F1B30] truncate m-0">{item.name}</h5>
                        <p className="text-[11px] text-[#855A6B] m-0 mt-0.5">
                          {formatPrice(getEffectiveCartItemPrice(item))} × {item.quantity}
                        </p>
                      </div>
                      <div className="text-left font-bold text-xs text-[#B2456E] shrink-0" dir="ltr">
                        {formatPrice(getEffectiveCartItemPrice(item) * item.quantity)}
                      </div>
                    </div>
                  ))}
                </div>

                {/* ── Coupon Code ── */}
                <div className="pt-3 border-t border-[#EED5DF]">
                  {couponCode && discountAmount && discountAmount > 0 ? (
                    <div className="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-2xl p-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                          <Ticket className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wide">كوبون فعال</span>
                          <p className="text-xs font-mono font-bold text-emerald-800 m-0">{couponCode}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-emerald-700" dir="ltr">-{formatPrice(discountAmount)}</span>
                        <button
                          type="button"
                          onClick={() => { onRemoveCoupon?.(); setCouponInput(''); setCouponError('') }}
                          className="w-7 h-7 rounded-lg hover:bg-emerald-100 text-emerald-700 flex items-center justify-center cursor-pointer transition-colors"
                          title="إزالة الكوبون"
                          aria-label="إزالة الكوبون"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="flex gap-2">
                        <div className={`flex-1 flex items-center gap-2 bg-[#FBF5F6] border rounded-xl px-3 py-2 focus-within:bg-white transition-all ${couponError ? 'border-red-400 focus-within:border-red-500' : 'border-[#EED5DF] focus-within:border-[#B2456E]'}`}>
                          <Ticket className="w-3.5 h-3.5 text-[#B2456E] shrink-0" />
                          <input
                            id="coupon-input"
                            placeholder="كود الخصم (إن وجد)..."
                            className="flex-1 border-0 outline-none text-xs font-mono font-bold text-[#4F1B30] bg-transparent placeholder-[#855A6B] tracking-wider uppercase"
                            value={couponInput}
                            onChange={e => { setCouponInput(e.target.value.toUpperCase()); setCouponError('') }}
                            onKeyDown={e => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                if (!couponInput.trim() || couponLoading) return
                                setCouponLoading(true)
                                setCouponError('')
                                void onApplyCoupon?.(couponInput.trim()).then(ok => {
                                  if (!ok) setCouponError('كود الخصم غير صالح أو منتهي الصلاحية.')
                                }).finally(() => setCouponLoading(false))
                              }
                            }}
                            disabled={couponLoading}
                            maxLength={30}
                            autoComplete="off"
                            spellCheck={false}
                          />
                        </div>
                        <button
                          type="button"
                          disabled={!couponInput.trim() || couponLoading}
                          onClick={() => {
                            if (!couponInput.trim() || couponLoading) return
                            setCouponLoading(true)
                            setCouponError('')
                            void onApplyCoupon?.(couponInput.trim()).then(ok => {
                              if (!ok) setCouponError('كود الخصم غير صالح أو منتهي الصلاحية.')
                            }).finally(() => setCouponLoading(false))
                          }}
                          className="shrink-0 px-4 py-2 rounded-xl text-xs font-bold bg-[#B2456E] hover:bg-[#943459] text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 shadow-xs cursor-pointer"
                        >
                          {couponLoading ? (
                            <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                          ) : (
                            <span>تطبيق</span>
                          )}
                        </button>
                      </div>
                      {couponError && (
                        <p className="text-[11px] font-medium text-red-600 m-0 px-1 flex items-center gap-1">
                          <AlertCircle className="w-3 h-3 shrink-0" />
                          <span>{couponError}</span>
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Price Calculations */}
                <div className="pt-3 border-t border-[#EED5DF] space-y-2 text-xs">
                  <div className="flex items-center justify-between text-[#855A6B]">
                    <span>مجموع المنتجات</span>
                    <span className="font-semibold text-[#4F1B30]" dir="ltr">{formatPrice(total)}</span>
                  </div>

                  {discountAmount && discountAmount > 0 && couponCode && (
                    <div className="flex items-center justify-between text-emerald-700 font-bold">
                      <span>خصم الكوبون ({couponCode})</span>
                      <span dir="ltr">− {formatPrice(discountAmount)}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-[#855A6B]">
                    <span className="flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5 text-[#B2456E]" />
                      <span>رسوم التوصيل</span>
                    </span>
                    {isFreeShipping ? (
                      <span className="text-emerald-700 font-bold bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full text-[10px]">
                        توصيل مجاني 🎉
                      </span>
                    ) : (
                      <span className="text-[#855A6B] font-medium text-[11px]">
                        {deliveryFee > 0
                          ? `+ ${formatPrice(deliveryFee)}`
                          : freeShippingEnabled && remainingForFreeShipping > 0
                            ? `عادي (متبقي ${formatPrice(remainingForFreeShipping)} للمجاني)`
                            : 'يُحسب عند التأكيد'}
                      </span>
                    )}
                  </div>

                  <div className="pt-3 border-t-2 border-[#B2456E] flex items-baseline justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold text-[#4F1B30] block">
                        المبلغ المطلوب دفعه
                      </span>
                      <span className="text-[10px] text-[#855A6B]">شامل كافة الأصناف والخصومات</span>
                    </div>
                    <div className="text-left">
                      <strong className="text-xl sm:text-2xl font-black text-[#B2456E] block" dir="ltr">
                        {formatPrice(payableTotal, { showCode: true })}
                      </strong>
                      {currency !== 'ILS' && (
                        <span className="text-[10px] text-[#855A6B] block">
                          الأساسي: {payableTotal.toLocaleString('en-US')} ₪
                        </span>
                      )}
                    </div>
                  </div>

                  {currency !== 'ILS' && (
                    <p className="text-[10px] leading-relaxed text-[#855A6B] bg-amber-50/80 border border-amber-200/80 rounded-xl p-2.5 m-0">
                      التحويل إلى {currency} تقريبي بسعر {currentRate} ₪ لكل {currency}. يتم تثبيت الحساب النهائي بالشيكل.
                    </p>
                  )}
                </div>

                {/* Submit Action + Back to Step 2 */}
                <div className="pt-2 space-y-3">
                  <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs leading-6 text-amber-900 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-1" />
                    <span><strong>تنبيه مهم:</strong> بعد الضغط على «تأكيد الطلب» لا يمكن إلغاء الطلب أو تعديله نهائياً. يرجى مراجعة البيانات والمنتجات قبل التأكيد.</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => { setFormError(''); setStep(2) }}
                      className="btn-outline px-5 text-xs sm:text-sm shrink-0"
                    >
                      <span>السابق</span>
                    </button>
                    <button
                      type="submit"
                      disabled={saving || !ordersEnabled}
                      className={`flex-1 py-3.5 rounded-full font-bold text-sm shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 text-white cursor-pointer active:scale-[0.99] ${!ordersEnabled
                          ? 'bg-stone-300 text-stone-500 cursor-not-allowed shadow-none'
                          : isWhatsApp
                            ? 'bg-emerald-600 hover:bg-emerald-700'
                            : 'bg-[#B2456E] hover:bg-[#943459]'
                        } disabled:opacity-60`}
                    >
                      {saving ? (
                        <span className="flex items-center gap-2">
                          <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          <span>جارٍ تسجيل طلبك...</span>
                        </span>
                      ) : !ordersEnabled ? (
                        <span>الطلبات متوقفة حالياً</span>
                      ) : isWhatsApp ? (
                        <>
                          <MessageCircle className="w-5 h-5" />
                          <span>إرسال الطلب عبر واتساب مباشرة</span>
                        </>
                      ) : (
                        <>
                          <span>تأكيد الطلب وحفظه</span>
                          <ArrowLeft className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#855A6B]">
                    <ShieldCheck className="w-4 h-4 text-[#B2456E] shrink-0" />
                    <span>بياناتك محمية تماماً ومخصصة لتوصيل طلبك فقط.</span>
                  </div>
                </div>
              </div>
              </div>
            )}
          </div>
        </form>
      </div>
    </Modal>
  )
}

function PaymentMethodSelect({ methods, value, onChange, disabled }: {
  methods: PaymentMethod[]
  value: PaymentMethodId | ''
  onChange: (value: PaymentMethodId) => void
  disabled: boolean
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" role="radiogroup" aria-label="طريقة الدفع">
      {methods.map(method => {
        const selected = method.id === value
        return (
          <button
            key={method.id}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => onChange(method.id)}
            className={`text-right rounded-2xl border p-3.5 transition-all cursor-pointer ${selected
                ? 'border-[#B2456E] bg-[#F7E3EA] shadow-xs ring-1 ring-[#B2456E]'
                : 'border-[#EED5DF] bg-white hover:border-[#B2456E]/60'
              } disabled:opacity-60`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className={`text-xs font-bold ${selected ? 'text-[#B2456E]' : 'text-[#4F1B30]'}`}>
                {method.label}
              </span>
              <span className={`w-4 h-4 rounded-full border flex items-center justify-center ${selected ? 'border-[#B2456E] bg-[#B2456E]' : 'border-[#D4A0A8] bg-white'
                }`}>
                {selected && <Check className="w-2.5 h-2.5 text-white stroke-[3]" />}
              </span>
            </div>
          </button>
        )
      })}
    </div>
  )
}

function CopyablePaymentValue({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false)

  async function copyValue() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value)
      } else {
        const helper = document.createElement('textarea')
        helper.value = value
        helper.style.position = 'fixed'
        helper.style.opacity = '0'
        document.body.appendChild(helper)
        helper.select()
        document.execCommand('copy')
        helper.remove()
      }
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch (error) {
      console.warn('Copy payment value failed:', error)
    }
  }

  return (
    <span className="inline-flex items-center gap-1.5 max-w-[75%]">
      <strong className="text-[#4F1B30] font-mono text-xs font-bold truncate" dir="ltr">{value}</strong>
      <button
        type="button"
        onClick={() => void copyValue()}
        className={`shrink-0 inline-flex items-center justify-center w-6 h-6 rounded-lg transition-colors cursor-pointer ${copied ? 'bg-emerald-100 text-emerald-700' : 'bg-white border border-[#EED5DF] text-[#855A6B] hover:text-[#B2456E]'
          }`}
        title={copied ? 'تم النسخ!' : `نسخ ${label}`}
        aria-label={copied ? `تم نسخ ${label}` : `نسخ ${label}`}
      >
        {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
      </button>
    </span>
  )
}

function PaymentDetails({ method }: { method: PaymentMethod }) {
  const isBank = method.type === 'bank' || method.id === 'bank_palestine'
  const isCustom = method.type === 'custom' || method.id === 'other'
  const rows = [
    method.accountName && { label: isBank ? 'اسم صاحب الحساب' : isCustom ? 'المستلم' : 'اسم صاحب المحفظة', value: method.accountName },
    method.accountNumber && { label: isBank ? 'رقم الحساب' : isCustom ? 'رقم التواصل / التحويل' : 'رقم الجوال / المحفظة', value: method.accountNumber, copyable: true },
    method.iban && { label: 'الـ IBAN', value: method.iban, copyable: true },
    method.branch && { label: 'الفرع / البنك', value: method.branch },
    method.paymentLink && { label: 'رابط الدفع المباشر', value: method.paymentLink, link: true },
  ].filter(Boolean) as Array<{ label: string; value: string; link?: boolean; copyable?: boolean }>

  return (
    <div className="mt-3 rounded-2xl border border-[#EED5DF] bg-white p-3.5 space-y-2.5 shadow-2xs">
      <div className="flex items-center justify-between">
        <p className="text-xs font-bold text-[#B2456E] m-0">بيانات التحويل — {method.label}</p>
        <span className="text-[10px] text-[#855A6B]">انقر للنسخ</span>
      </div>
      {rows.length > 0 ? (
        <div className="space-y-2 pt-1 border-t border-[#EED5DF]">
          {rows.map(row => (
            <div key={row.label} className="flex items-center justify-between gap-3 text-xs bg-[#FBF5F6] p-2 rounded-xl">
              <span className="text-[#855A6B] font-medium shrink-0">{row.label}:</span>
              {row.link ? (
                <a href={row.value} target="_blank" rel="noopener noreferrer" className="font-bold text-[#B2456E] underline underline-offset-2 truncate" dir="ltr">{row.value}</a>
              ) : (
                row.copyable ? <CopyablePaymentValue label={row.label} value={row.value} /> : <strong className="text-[#4F1B30] text-left font-bold" dir="rtl">{row.value}</strong>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-amber-800 bg-amber-50 p-2.5 rounded-xl border border-amber-200 m-0">
          لم يتم ضبط بيانات هذه الطريقة بعد. تواصل مع إدارة المتجر قبل إرسال الطلب.
        </p>
      )}
      {method.instructions && (
        <p className="text-[11px] leading-relaxed text-[#855A6B] m-0 pt-1.5 border-t border-[#EED5DF] whitespace-pre-line">
          {method.instructions}
        </p>
      )}
    </div>
  )
}

function CitySelect({ id, value, options, onChange, disabled }: {
  id: string
  value: string
  options: string[]
  onChange: (value: string) => void
  disabled?: boolean
}) {
  const uniqueOptions = Array.from(new Set(options.map(option => option.trim()).filter(Boolean)))

  return (
    <SelectMenu
      id={id}
      name="city"
      value={value}
      options={uniqueOptions.map(option => ({ value: option, label: option }))}
      onChange={onChange}
      placeholder="اختر المدينة أو المنطقة"
      disabled={disabled}
      variant="bare"
      className="w-full min-w-0"
      triggerClassName="min-h-[22px] text-xs font-bold text-[#4F1B30]"
      ariaLabel="المدينة أو المنطقة"
    />
  )
}

const inputClass = 'w-full border-0 outline-none text-xs sm:text-sm font-semibold text-[#4F1B30] bg-transparent placeholder-[#855A6B] disabled:opacity-60'

function CheckoutField({ id, label, required, hint, icon, children }: {
  id: string
  label: string
  required?: boolean
  hint?: string
  icon: ReactNode
  children: ReactNode
}) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label htmlFor={id} className="text-xs font-bold text-[#4F1B30] flex items-center gap-1.5 cursor-pointer">
          <span className="text-[#B2456E]">{icon}</span>
          <span>{label}</span>
          {required && <span className="text-red-500 font-bold">*</span>}
        </label>
        {hint && <span className="text-[10px] text-[#855A6B]">{hint}</span>}
      </div>
      <div className="flex items-start gap-2 bg-[#FBF5F6] border border-[#EED5DF] rounded-xl px-3.5 py-2.5 focus-within:border-[#B2456E] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#B2456E]/10 transition-all">
        {children}
      </div>
    </div>
  )
}
