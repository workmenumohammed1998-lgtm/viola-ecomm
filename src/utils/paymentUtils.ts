import type { DeliveryCity, PaymentMethod, PaymentMethodType } from '../types'
import { DEFAULT_SITE_SETTINGS } from '../types'

/**
 * Checks if a string appears to be corrupted with question marks
 * resulting from ANSI/ASCII encoding conversions (e.g. "??? ???", "?????").
 */
export function isCorruptedEncoding(str?: string | null): boolean {
  if (!str) return false
  const trimmed = str.trim()
  if (!trimmed) return false
  // Count question marks (English '?' and Arabic '؟')
  const questionMarks = (trimmed.match(/[\?؟]/g) || []).length
  const totalCharsWithoutSpaces = trimmed.replace(/\s+/g, '').length
  if (totalCharsWithoutSpaces === 0) return false
  return questionMarks > 0 && questionMarks / totalCharsWithoutSpaces >= 0.5
}

/**
 * Resolves a clean, readable Arabic label for a payment method,
 * repairing any corrupted question-mark strings.
 */
export function resolvePaymentMethodLabel(id: string, currentLabel?: string): string {
  if (currentLabel && !isCorruptedEncoding(currentLabel)) {
    return currentLabel.trim()
  }

  // Known legacy preset IDs
  switch (id) {
    case 'jawwalpay':
      return 'جوال باي (Jawwal Pay)'
    case 'palpay':
      return 'بال باي (PalPay)'
    case 'bank_palestine':
      return 'بنك فلسطين (Bank of Palestine)'
    case 'other':
      return 'طريقة دفع مخصصة / كاش'
    default:
      return currentLabel && !isCorruptedEncoding(currentLabel) ? currentLabel.trim() : 'طريقة دفع جديدة'
  }
}

/**
 * Resolves the payment method type (wallet, bank, or custom)
 */
export function resolvePaymentMethodType(id: string, type?: string, label?: string): PaymentMethodType {
  if (type === 'wallet' || type === 'bank' || type === 'custom') {
    return type
  }
  const cleanLabel = (label || '').toLowerCase()
  if (
    id === 'bank_palestine' ||
    cleanLabel.includes('بنك') ||
    cleanLabel.includes('bank') ||
    cleanLabel.includes('مصرف')
  ) {
    return 'bank'
  }
  if (id === 'other' || cleanLabel.includes('كاش') || cleanLabel.includes('أخرى') || cleanLabel.includes('استلام')) {
    return 'custom'
  }
  return 'wallet'
}

/**
 * Cleans and heals an array of payment methods, restoring corrupted text,
 * ensuring valid types, and falling back safely.
 */
export function sanitizePaymentMethods(rawMethods?: any[]): PaymentMethod[] {
  if (!Array.isArray(rawMethods) || rawMethods.length === 0) {
    return [...DEFAULT_SITE_SETTINGS.paymentMethods]
  }

  return rawMethods.map((m, index) => {
    const id = String(m?.id || `pm-${Date.now()}-${index}`)
    const label = resolvePaymentMethodLabel(id, m?.label)
    const type = resolvePaymentMethodType(id, m?.type, label)

    // Clean accountName and branch if they contain question mark garbage
    const accountName = isCorruptedEncoding(m?.accountName) ? '' : String(m?.accountName ?? '')
    const branch = isCorruptedEncoding(m?.branch) ? '' : String(m?.branch ?? '')
    const instructions = isCorruptedEncoding(m?.instructions)
      ? ''
      : String(m?.instructions ?? m?.details ?? '')

    return {
      id,
      label,
      enabled: Boolean(m?.enabled),
      type,
      accountName,
      accountNumber: String(m?.accountNumber ?? ''),
      iban: String(m?.iban ?? ''),
      branch,
      instructions,
      paymentLink: String(m?.paymentLink ?? ''),
      details: instructions,
    }
  })
}

/**
 * Cleans and heals delivery cities, replacing any corrupted question-mark strings
 * with proper Arabic defaults.
 */
export function sanitizeDeliveryCities(rawCities?: any[]): DeliveryCity[] {
  if (!Array.isArray(rawCities) || rawCities.length === 0) {
    return [...DEFAULT_SITE_SETTINGS.deliveryCities]
  }

  const cleaned = rawCities
    .map(c => {
      const name = typeof c === 'string' ? c.trim() : String(c?.name ?? '').trim()
      const fee = typeof c === 'string' ? 0 : Number(c?.fee ?? 0)
      return { name, fee: Number.isFinite(fee) && fee >= 0 ? fee : 0 }
    })
    .filter(c => c.name && !isCorruptedEncoding(c.name))

  if (cleaned.length === 0) {
    return [...DEFAULT_SITE_SETTINGS.deliveryCities]
  }
  return cleaned
}

export function getDeliveryCityFee(cities: DeliveryCity[] | unknown, city: string, enabled = true): number {
  if (!enabled || !Array.isArray(cities)) return 0
  const match = cities.find((item: any) => (typeof item === 'string' ? item : item?.name)?.trim() === city.trim()) as any
  const fee = typeof match === 'string' ? 0 : Number(match?.fee ?? 0)
  return Number.isFinite(fee) && fee > 0 ? fee : 0
}

export function isCashOnDelivery(method?: { id?: string; label?: string; type?: string } | null): boolean {
  const text = `${method?.id ?? ''} ${method?.label ?? ''}`.toLowerCase()
  return method?.id === 'cash_on_delivery' || text.includes('cash') || text.includes('كاش') || text.includes('استلام') || text.includes('نقد')
}

export type PaymentPreset = {
  id: string
  label: string
  type: PaymentMethodType
  placeholderAccountName?: string
  placeholderNumber?: string
  placeholderBranch?: string
  defaultInstructions?: string
}

/**
 * Common presets for Palestinian banks, digital wallets, and cash options
 */
export const PAYMENT_PRESETS: PaymentPreset[] = [
  {
    id: 'jawwalpay',
    label: 'جوال باي (Jawwal Pay)',
    type: 'wallet',
    placeholderAccountName: 'اسم صاحب المحفظة',
    placeholderNumber: 'مثال: 059XXXXXXX',
    defaultInstructions: 'يرجى تحويل المبلغ عبر تطبيق جوال باي ثم إرسال رقم العملية أو لقطة شاشة للتأكيد.',
  },
  {
    id: 'palpay',
    label: 'بال باي (PalPay - محفظتي)',
    type: 'wallet',
    placeholderAccountName: 'اسم صاحب المحفظة',
    placeholderNumber: 'مثال: 059XXXXXXX أو رقم المحفظة',
    defaultInstructions: 'يرجى تحويل المبلغ عبر تطبيق PalPay ثم إرسال رقم الحوالة للتأكيد.',
  },
  {
    id: 'reflect',
    label: 'ريفلكت (Reflect Wallet)',
    type: 'wallet',
    placeholderAccountName: 'اسم صاحب المحفظة',
    placeholderNumber: 'رقم الهاتف المسجل بـ Reflect',
    defaultInstructions: 'يرجى التحويل إلى حساب ريفلكت وإرسال إشعار الدفع.',
  },
  {
    id: 'bank_palestine',
    label: 'بنك فلسطين (Bank of Palestine)',
    type: 'bank',
    placeholderAccountName: 'اسم صاحب الحساب الثلاثي',
    placeholderNumber: 'رقم الحساب (7 خانات)',
    placeholderBranch: 'مثال: فرع غزة الرئيسي أو فرع الرمال',
    defaultInstructions: 'يرجى إيداع أو تحويل المبلغ وكتابة رقم الطلب في خانة الملاحظات إن أمكن.',
  },
  {
    id: 'islamic_arab_bank',
    label: 'البنك الإسلامي العربي (AIB)',
    type: 'bank',
    placeholderAccountName: 'اسم صاحب الحساب الثلاثي',
    placeholderNumber: 'رقم الحساب',
    placeholderBranch: 'مثال: فرع غزة',
    defaultInstructions: 'يرجى التحويل للحساب وإرسال وصل الإيداع عبر واتساب.',
  },
  {
    id: 'palestine_islamic_bank',
    label: 'البنك الإسلامي الفلسطيني (PIB)',
    type: 'bank',
    placeholderAccountName: 'اسم صاحب الحساب',
    placeholderNumber: 'رقم الحساب',
    placeholderBranch: 'اسم الفرع',
  },
  {
    id: 'quds_bank',
    label: 'بنك القدس (Quds Bank)',
    type: 'bank',
    placeholderAccountName: 'اسم صاحب الحساب',
    placeholderNumber: 'رقم الحساب',
  },
  {
    id: 'cairo_amman_bank',
    label: 'بنك القاهرة عمان (CAB)',
    type: 'bank',
    placeholderAccountName: 'اسم صاحب الحساب',
    placeholderNumber: 'رقم الحساب',
  },
  {
    id: 'tnb_bank',
    label: 'البنك الوطني (TNB)',
    type: 'bank',
    placeholderAccountName: 'اسم صاحب الحساب',
    placeholderNumber: 'رقم الحساب',
  },
  {
    id: 'cash_on_delivery',
    label: 'الدفع عند الاستلام (كاش)',
    type: 'custom',
    placeholderAccountName: 'مندوب التوصيل',
    defaultInstructions: 'يتم تسليم المبلغ نقداً لمندوب التوصيل عند استلام الطلب ومعاينته.',
  },
  {
    id: 'custom_wallet',
    label: 'محفظة إلكترونية أخرى',
    type: 'wallet',
    placeholderAccountName: 'اسم صاحب المحفظة',
    placeholderNumber: 'رقم المحفظة / الجوال',
  },
  {
    id: 'custom_bank',
    label: 'حساب بنكي آخر',
    type: 'bank',
    placeholderAccountName: 'اسم صاحب الحساب',
    placeholderNumber: 'رقم الحساب',
  },
  {
    id: 'custom_method',
    label: 'طريقة دفع مخصصة',
    type: 'custom',
    placeholderAccountName: 'اسم المستلم (اختياري)',
    defaultInstructions: 'اكتب تعليمات الدفع والخطوات هنا.',
  },
]

/**
 * Creates a new PaymentMethod instance from a preset or default values
 */
export function createNewPaymentMethod(preset?: Partial<PaymentPreset>): PaymentMethod {
  const uniqueId = `pm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  return {
    id: uniqueId,
    label: preset?.label || 'طريقة دفع جديدة',
    enabled: true,
    type: preset?.type || 'wallet',
    accountName: '',
    accountNumber: '',
    iban: '',
    branch: '',
    instructions: preset?.defaultInstructions || '',
    paymentLink: '',
    details: preset?.defaultInstructions || '',
  }
}

