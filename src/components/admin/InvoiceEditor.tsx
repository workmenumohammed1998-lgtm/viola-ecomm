import { useMemo, useState } from 'react'
import {
  AlertCircle,
  Check,
  Loader2,
  Plus,
  ReceiptText,
  Save,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react'
import type { Invoice, InvoiceDraft, InvoiceItem, InvoiceSignature, InvoiceType, Product, SiteSettings } from '../../types'
import { isValidWhatsAppNumber } from '../../utils/whatsapp'
import {
  calculateInvoiceTotals,
  formatMoney,
  invoiceLineTotal,
  invoiceTypeLabel,
  nextInvoiceNumber,
} from '../../utils/manualInvoice'
import { loadSavedSignature } from '../../utils/signatureStorage'
import SelectMenu from '../ui/SelectMenu'

interface Props {
  existing?: Invoice | null
  /** Pre-filled data for a new invoice, e.g. when issuing an invoice from an order. */
  initialDraft?: InvoiceDraft | null
  /** Small explanatory line shown under the editor title. */
  contextLabel?: string
  /** Prevent changing the invoice type, e.g. for an invoice issued from a sale order. */
  lockType?: boolean
  invoices: Invoice[]
  products: Product[]
  settings: SiteSettings
  saving?: boolean
  onSave: (draft: InvoiceDraft) => Promise<void>
  onPersistSignature?: (signature: InvoiceSignature) => Promise<void>
  onClose: () => void
  notify: (msg: string, type?: 'success' | 'error') => void
}

function createItem(): InvoiceItem {
  return {
    id: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    name: '',
    price: 0,
    quantity: 1,
    discount: 0,
  }
}

function toDraft(invoice: Invoice): InvoiceDraft {
  const { id: _id, ...rest } = invoice
  void _id
  return normalizeDraft(rest)
}

function normalizeDraft(draft: InvoiceDraft): InvoiceDraft {
  return {
    ...draft,
    extraDiscount: Number(draft.extraDiscount) || 0,
    items: draft.items.map(item => ({
      ...item,
      price: Number(item.price) || 0,
      quantity: Number(item.quantity) || 1,
      discount: Number(item.discount) || 0,
    })),
    signature: draft.signature ? { ...draft.signature } : {},
  }
}

function fieldClass(extra = '') {
  return `w-full bg-[#FBF5F6] border border-[#EED5DF] focus:border-[#B2456E] focus:bg-white rounded-xl px-3 py-2.5 text-xs text-[#4F1B30] outline-none transition-all ${extra}`
}

export default function InvoiceEditor({
  existing,
  initialDraft,
  contextLabel,
  lockType = false,
  invoices,
  products,
  settings,
  saving = false,
  onSave,
  onPersistSignature,
  onClose,
  notify,
}: Props) {
  const isEditing = Boolean(existing)
  const [draft, setDraft] = useState<InvoiceDraft>(() => {
    if (existing) return toDraft(existing)
    if (initialDraft) {
      const normalized = normalizeDraft(initialDraft)
      const savedSignature = settings.invoiceSignature
      const hasDraftSignature = Boolean(normalized.signature?.drawing || normalized.signature?.image)
      if (!hasDraftSignature && (savedSignature?.drawing || savedSignature?.image)) {
        return { ...normalized, signature: { ...savedSignature } }
      }
      return normalized
    }
    const localSignature = loadSavedSignature()
    const savedSignature = settings.invoiceSignature
    const canUseSaved = Boolean(savedSignature?.drawing || savedSignature?.image)
    return {
      invoiceNumber: nextInvoiceNumber(invoices, 'sale'),
      type: 'sale',
      customerName: '',
      customerPhone: '',
      deliveryAddress: '',
      items: [createItem()],
      extraDiscount: 0,
      notes: '',
      signature: canUseSaved ? { ...savedSignature } : localSignature,
      createdAt: new Date().toISOString(),
    }
  })
  const [errorMsg, setErrorMsg] = useState('')

  const totals = useMemo(() => calculateInvoiceTotals(draft), [draft])
  const signature = draft.signature ?? {}
  const hasSignature = Boolean(signature.drawing || signature.image)

  function updateDraft(patch: Partial<InvoiceDraft>) {
    setDraft(current => ({ ...current, ...patch }))
  }

  function setType(type: InvoiceType) {
    setDraft(current => ({
      ...current,
      type,
      invoiceNumber: isEditing ? current.invoiceNumber : nextInvoiceNumber(invoices, type),
    }))
  }

  function updateItem(id: string, patch: Partial<InvoiceItem>) {
    setDraft(current => ({
      ...current,
      items: current.items.map(item => item.id === id ? { ...item, ...patch } : item),
    }))
  }

  function addItem() {
    setDraft(current => ({ ...current, items: [...current.items, createItem()] }))
  }

  function addProductItem(productId: string) {
    const product = products.find(item => item.id === productId)
    if (!product) return
    setDraft(current => ({
      ...current,
      items: [
        ...current.items.filter(item => item.name.trim() || item.price > 0),
        {
          id: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`,
          productId: product.id,
          name: product.name,
          price: product.price,
          quantity: 1,
          discount: 0,
        },
      ],
    }))
  }

  function removeItem(id: string) {
    setDraft(current => ({
      ...current,
      items: current.items.length > 1 ? current.items.filter(item => item.id !== id) : [createItem()],
    }))
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setErrorMsg('')

    const customerName = draft.customerName.trim()
    if (customerName.length < 2) {
      setErrorMsg('الرجاء إدخال اسم الزبون')
      return
    }

    if (!isValidWhatsAppNumber(draft.customerPhone)) {
      setErrorMsg('الرجاء إدخال رقم واتساب صحيح للزبون')
      return
    }

    const items = draft.items
      .map(item => ({
        ...item,
        name: item.name.trim(),
        price: Number(item.price) || 0,
        quantity: Number(item.quantity) || 0,
        discount: Number(item.discount) || 0,
      }))
      .filter(item => item.name)

    if (items.length === 0) {
      setErrorMsg('أضف صنفاً واحداً على الأقل إلى الفاتورة')
      return
    }

    if (items.some(item => item.quantity <= 0)) {
      setErrorMsg('كمية كل صنف يجب أن تكون أكبر من صفر')
      return
    }

    if (items.some(item => item.price < 0 || item.discount < 0)) {
      setErrorMsg('الأسعار والخصومات لا يمكن أن تكون سالبة')
      return
    }

    const previewTotals = calculateInvoiceTotals({ items, extraDiscount: Number(draft.extraDiscount) || 0 })
    if ((Number(draft.extraDiscount) || 0) > previewTotals.subtotal - previewTotals.itemsDiscount) {
      setErrorMsg('الخصم الإضافي أكبر من قيمة الفاتورة')
      return
    }

    const cleanSignature = hasSignature
      ? {
        ...(signature.drawing ? { drawing: signature.drawing } : {}),
        ...(signature.image ? { image: signature.image } : {}),
      }
      : undefined

    const payload: InvoiceDraft = {
      invoiceNumber: draft.invoiceNumber,
      type: draft.type,
      ...(draft.orderId ? { orderId: draft.orderId } : {}),
      customerName,
      customerPhone: draft.customerPhone.trim(),
      deliveryAddress: draft.deliveryAddress.trim(),
      items,
      extraDiscount: Number(draft.extraDiscount) || 0,
      notes: draft.notes?.trim() || '',
      paymentMethod: draft.paymentMethod,
      paymentMethodLabel: draft.paymentMethodLabel,
      ...(cleanSignature ? { signature: cleanSignature } : {}),
      createdAt: draft.createdAt || new Date().toISOString(),
    }

    await onSave(payload)
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
      <div className="p-4 sm:p-6 border-b border-[#EED5DF] bg-[#FBF5F6] flex items-start justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-[#B2456E] text-white flex items-center justify-center shrink-0 shadow-sm">
            <ReceiptText className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="font-serif text-lg sm:text-2xl font-bold text-[#4F1B30] m-0" style={{ fontFamily: 'Cairo, sans-serif' }}>
              {isEditing ? 'تعديل الفاتورة' : 'إنشاء فاتورة جديدة'}
            </h3>
            <p className="text-[11px] text-[#855A6B] m-0 mt-0.5">
              {draft.invoiceNumber} · {invoiceTypeLabel(draft.type)}
            </p>
            {contextLabel && <p className="text-[10px] text-[#B2456E] font-semibold m-0 mt-1">{contextLabel}</p>}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-9 h-9 rounded-xl border border-[#EED5DF] bg-white flex items-center justify-center text-[#855A6B] hover:text-[#4F1B30] hover:border-[#B2456E] transition-colors cursor-pointer shrink-0"
          aria-label="إغلاق"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
        {/* Invoice type */}
        <section>
          <p className="text-[11px] font-bold text-[#855A6B] mb-2">نوع الفاتورة</p>
          {lockType ? (
            <div className="inline-flex items-center gap-2 rounded-xl border border-[#B2456E] bg-[#B2456E] text-white px-4 py-3 text-xs font-bold shadow-sm">
              <ShoppingBag className="w-4 h-4" />
              فاتورة بيع مرتبطة بالطلب
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 max-w-md">
              {(['sale', 'purchase'] as InvoiceType[]).map(type => {
                const active = draft.type === type
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setType(type)}
                    className={`rounded-xl border px-4 py-3 text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      active
                        ? 'bg-[#B2456E] border-[#B2456E] text-white shadow-sm'
                        : 'bg-white border-[#EED5DF] text-[#855A6B] hover:border-[#B2456E]'
                    }`}
                  >
                    <ShoppingBag className="w-4 h-4" />
                    {invoiceTypeLabel(type)}
                  </button>
                )
              })}
            </div>
          )}
        </section>

        {/* Customer */}
        <section>
          <div className="flex items-center justify-between mb-2">
            <p className="text-[11px] font-bold text-[#855A6B]">بيانات الزبون</p>
            <span className="text-[10px] text-[#855A6B]">سيُضاف تلقائياً إلى صفحة الزبائن</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[10px] font-semibold text-[#855A6B] mb-1">اسم الزبون *</label>
              <input
                value={draft.customerName}
                onChange={e => updateDraft({ customerName: e.target.value })}
                placeholder="مثال: أم محمد"
                className={fieldClass()}
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-[#855A6B] mb-1">رقم التواصل واتساب *</label>
              <input
                value={draft.customerPhone}
                onChange={e => updateDraft({ customerPhone: e.target.value })}
                placeholder="0599 123 456"
                dir="ltr"
                inputMode="tel"
                className={fieldClass('text-right')}
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-[#855A6B] mb-1">مكان التوصيل</label>
              <input
                value={draft.deliveryAddress}
                onChange={e => updateDraft({ deliveryAddress: e.target.value })}
                placeholder="المدينة، الحي، عنوان مختصر"
                className={fieldClass()}
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-[#855A6B] mb-1">المحفظة / طريقة الاستلام</label>
              <SelectMenu
                value={draft.paymentMethod || ''}
                onChange={val => {
                  const found = settings.paymentMethods?.find(m => m.id === val)
                  updateDraft({
                    paymentMethod: val || undefined,
                    paymentMethodLabel: found?.label || (val === 'cash' ? 'نقداً / كاش' : val ? 'أخرى' : undefined),
                  })
                }}
                options={[
                  { value: '', label: '(غير محددة)' },
                  { value: 'cash', label: '💵 نقداً / كاش' },
                  ...(settings.paymentMethods || []).map(method => ({
                    value: method.id,
                    label: `💳 ${method.label}${method.accountNumber ? ` (${method.accountNumber})` : ''}`,
                  })),
                ]}
                variant="admin"
                className="w-full"
                ariaLabel="المحفظة أو طريقة الاستلام"
              />
            </div>
          </div>
        </section>

        {/* Items */}
        <section>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <p className="text-[11px] font-bold text-[#855A6B]">الأصناف والأسعار</p>
            <div className="flex flex-wrap items-center gap-2">
              <SelectMenu
                value=""
                options={products.map(product => ({
                  value: product.id,
                  label: product.name,
                  description: formatMoney(product.price),
                }))}
                onChange={productId => addProductItem(productId)}
                placeholder="+ اختيار صنف من المتجر"
                variant="admin"
                className="max-w-[220px]"
                triggerClassName="bg-[#FBF5F6] border border-[#EED5DF] hover:border-[#B2456E] focus-visible:border-[#B2456E] rounded-xl px-3 py-2 text-[11px] text-[#4F1B30]"
                menuMinWidth={260}
                ariaLabel="اختيار صنف من المتجر"
              />
              <button
                type="button"
                onClick={addItem}
                className="rounded-xl border border-[#EED5DF] bg-white hover:border-[#B2456E] text-[#B2456E] text-[11px] font-bold px-3 py-2 flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                صنف يدوي
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-[#EED5DF] overflow-hidden">
            <div className="hidden sm:grid grid-cols-12 gap-2 bg-[#FBF5F6] border-b border-[#EED5DF] px-3 py-2 text-[10px] font-bold text-[#855A6B]">
              <span className="col-span-4">الصنف</span>
              <span className="col-span-1 text-center">الكمية</span>
              <span className="col-span-2 text-center">السعر</span>
              <span className="col-span-2 text-center">خصم الصنف</span>
              <span className="col-span-2 text-center">الإجمالي</span>
              <span className="col-span-1" />
            </div>

            <div className="divide-y divide-[#F7E3EA]">
              {draft.items.map(item => {
                const lineTotal = invoiceLineTotal(item)
                return (
                  <div key={item.id} className="grid grid-cols-12 gap-2 items-end sm:items-center px-3 py-3 bg-white">
                    <div className="col-span-12 sm:col-span-4">
                      <label className="sm:hidden block text-[10px] font-semibold text-[#855A6B] mb-1">الصنف</label>
                      <input
                        value={item.name}
                        onChange={e => updateItem(item.id, { name: e.target.value })}
                        placeholder="اسم الصنف"
                        className={fieldClass()}
                      />
                      {item.productId && <span className="text-[9px] text-[#B2456E] font-semibold">مرتبط بصنف المتجر</span>}
                    </div>
                    <div className="col-span-3 sm:col-span-1">
                      <label className="sm:hidden block text-[10px] font-semibold text-[#855A6B] mb-1">الكمية</label>
                      <input
                        type="number"
                        min={1}
                        value={item.quantity}
                        onChange={e => updateItem(item.id, { quantity: Number(e.target.value) })}
                        className={fieldClass('text-center px-1')}
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-2">
                      <label className="sm:hidden block text-[10px] font-semibold text-[#855A6B] mb-1">السعر (₪)</label>
                      <input
                        type="number"
                        min={0}
                        step="0.5"
                        value={item.price}
                        onChange={e => updateItem(item.id, { price: Number(e.target.value) })}
                        className={fieldClass('text-center px-1')}
                      />
                    </div>
                    <div className="col-span-3 sm:col-span-2">
                      <label className="sm:hidden block text-[10px] font-semibold text-[#855A6B] mb-1">خصم (₪)</label>
                      <input
                        type="number"
                        min={0}
                        step="0.5"
                        value={item.discount}
                        onChange={e => updateItem(item.id, { discount: Number(e.target.value) })}
                        className={fieldClass('text-center px-1 text-red-700 font-semibold')}
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-2 text-left sm:text-center font-bold text-xs text-[#B2456E] pb-2.5 sm:pb-0">
                      {formatMoney(lineTotal)}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="col-span-1 w-8 h-8 mx-auto rounded-lg border border-[#EED5DF] hover:border-red-500/40 hover:bg-red-500/10 text-[#855A6B] hover:text-red-400 flex items-center justify-center transition-colors cursor-pointer"
                      title="حذف الصنف"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* Totals + notes */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-3">
            <div>
              <label className="block text-[10px] font-semibold text-[#855A6B] mb-1">ملاحظات على الفاتورة</label>
              <textarea
                value={draft.notes}
                onChange={e => updateDraft({ notes: e.target.value })}
                rows={3}
                placeholder="تفاصيل الطلب، موعد التسليم، أي ملاحظات أخرى..."
                className={fieldClass('resize-none leading-relaxed')}
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-[#855A6B] mb-1">خصم إضافي على كامل الفاتورة (₪)</label>
              <input
                type="number"
                min={0}
                step="0.5"
                value={draft.extraDiscount}
                onChange={e => updateDraft({ extraDiscount: Number(e.target.value) })}
                className={fieldClass('border-red-500/20 focus:border-red-400')}
              />
            </div>
          </div>

          <div className="rounded-2xl bg-[#FBF5F6] border border-[#EED5DF] p-4 space-y-2 self-start">
            <div className="flex justify-between text-xs text-[#855A6B]"><span>المجموع</span><span>{formatMoney(totals.subtotal)}</span></div>
            <div className="flex justify-between text-xs text-[#B91C1C]"><span>خصم الأصناف</span><span>− {formatMoney(totals.itemsDiscount)}</span></div>
            <div className="flex justify-between text-xs text-[#B91C1C]"><span>خصم إضافي</span><span>− {formatMoney(totals.extraDiscount)}</span></div>
            <div className="flex justify-between items-center border-t-2 border-[#B2456E] pt-2 mt-1">
              <span className="text-sm font-bold text-[#4F1B30]">الإجمالي النهائي</span>
              <span className="text-xl font-bold text-[#B2456E]">{formatMoney(totals.total)}</span>
            </div>
            <p className="text-[10px] text-[#855A6B] m-0 pt-1">{totals.itemsCount} قطعة · {draft.items.filter(item => item.name.trim()).length} صنف</p>
          </div>
        </section>

        {/* Signature status note */}
        <div className="rounded-2xl border border-[#EED5DF] bg-[#FBF5F6] p-3.5 text-xs text-[#855A6B] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ReceiptText className="w-4 h-4 text-[#B2456E] shrink-0" />
            <span>
              {hasSignature
                ? 'التوقيع والاعتماد: سيتم إدراج توقيعك وختمك المعتمد تلقائياً في هذه الفاتورة.'
                : 'التوقيع والاعتماد: يمكنك تعيين التوقيع والختم المعتمد للمتجر من صفحة الإعدادات.'}
            </span>
          </div>
          {hasSignature && (
            <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full shrink-0">
              ✓ توقيع معتمد
            </span>
          )}
        </div>

        {errorMsg && (
          <div className="flex items-center gap-2 text-xs text-red-800 font-medium bg-red-50 border border-red-300 rounded-xl px-3 py-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      <div className="p-4 sm:p-5 border-t border-[#EED5DF] bg-[#FBF5F6] flex items-center justify-between gap-3 shrink-0">
        <div className="text-xs text-[#855A6B] hidden sm:block">
          الإجمالي: <strong className="text-[#B2456E]">{formatMoney(totals.total)}</strong>
          <span className="text-[10px] text-[#855A6B]"> · {settings.storeName}</span>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 sm:flex-none rounded-xl border border-[#EED5DF] bg-white text-[#855A6B] hover:text-[#4F1B30] text-xs font-semibold px-5 py-2.5 transition-colors cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex-1 sm:flex-none rounded-xl bg-[#B2456E] hover:bg-[#943459] disabled:opacity-60 text-white text-xs font-bold px-6 py-2.5 shadow-sm transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {isEditing ? 'حفظ التعديلات' : 'حفظ الفاتورة'}
          </button>
        </div>
      </div>
    </form>
  )
}
