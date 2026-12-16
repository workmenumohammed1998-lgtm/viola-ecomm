import { useMemo, useState } from 'react'
import { Eye, FileText, Loader2, Printer, Search, Trash2, X } from 'lucide-react'
import type { AdminUser, Invoice, SiteSettings } from '../../types'
import { hasPermission } from '../../utils/staffRoles'
import Modal from '../ui/Modal'
import ConfirmDialog from '../ui/ConfirmDialog'
import CustomDateRangeFilter, { isDateWithinFilter, type DateRangeValue } from '../ui/CustomDateRangeFilter'
import { buildManualInvoiceHtml, calculateInvoiceTotals, formatMoney, invoiceDateLabel, printManualInvoice } from '../../utils/manualInvoice'

interface Props { invoices: Invoice[]; settings: SiteSettings; user: AdminUser; isLoading?: boolean; onDelete: (invoice: Invoice) => Promise<void>; notify: (message: string, type?: 'success' | 'error') => void }

export default function AdminInvoices({ invoices, settings, user, isLoading = false, onDelete, notify }: Props) {
  const [search, setSearch] = useState('')
  const [dateRange, setDateRange] = useState<DateRangeValue>({ preset: 'all' })
  const [selected, setSelected] = useState<Invoice | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Invoice | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return invoices.filter(invoice => Boolean(invoice.orderId) && invoice.type === 'sale').filter(invoice => {
      if (!isDateWithinFilter(invoice.createdAt, dateRange)) return false
      if (!query) return true
      return [invoice.invoiceNumber, invoice.orderId, invoice.customerName, invoice.customerPhone, ...invoice.items.map(item => item.name)]
        .some(value => String(value ?? '').toLowerCase().includes(query))
    })
  }, [invoices, search, dateRange])

  const canDeleteInvoices = hasPermission(user, 'delete_invoices')
  function requestDelete(invoice: Invoice) {
    if (!canDeleteInvoices) return
    setDeleteTarget(invoice)
  }

  async function handleDeleteConfirmed() {
    if (!deleteTarget || !canDeleteInvoices) return
    setIsDeleting(true)
    try {
      await onDelete(deleteTarget)
      if (selected?.id === deleteTarget.id) setSelected(null)
      setDeleteTarget(null)
      notify('تم حذف الفاتورة بنجاح')
    } catch {
      notify('تعذر حذف الفاتورة. لم يتم تغيير أي بيانات.', 'error')
    } finally {
      setIsDeleting(false)
    }
  }

  return <div className="space-y-6 max-w-7xl mx-auto animate-fade-in">
    <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#EED5DF] p-5 sm:p-8 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-5">
      <div><div className="eyebrow mb-1"><FileText className="w-3.5 h-3.5 text-[#B2456E]" /><span>الأرشيف المالي للطلبات</span></div><h1 className="font-serif text-2xl sm:text-3xl font-normal text-[#4F1B30] m-0" style={{ fontFamily: 'Cairo, sans-serif' }}>فواتير طلبات المتجر</h1><p className="text-xs text-[#855A6B] m-0 mt-1">عرض الفواتير التي تم إصدارها من طلبات الزبائن فقط.</p></div>
      <div className="rounded-2xl bg-[#F7E3EA] border border-[#EED5DF] px-5 py-3 text-center"><strong className="block text-2xl text-[#B2456E]">{filtered.length}</strong><span className="text-[11px] font-bold text-[#855A6B]">فاتورة معروضة</span></div>
    </div>
    <div className="bg-white rounded-2xl border border-[#EED5DF] p-4 shadow-xs space-y-3">
      <div className="relative"><Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#B2456E]" /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="ابحث برقم الفاتورة، الطلب، اسم الزبون، الهاتف أو الصنف..." className="w-full bg-[#FBF5F6] border border-[#EED5DF] rounded-xl pr-10 pl-10 py-3 text-xs text-[#4F1B30] outline-none focus:border-[#B2456E] focus:bg-white" />{search && <button onClick={() => setSearch('')} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#855A6B] cursor-pointer" aria-label="مسح البحث"><X className="w-4 h-4" /></button>}</div>
      <CustomDateRangeFilter value={dateRange} onChange={setDateRange} />
    </div>
    {isLoading && <div className="flex items-center justify-center gap-2 rounded-2xl border border-[#EED5DF] bg-white p-10 text-sm font-bold text-[#4F1B30]" aria-busy="true"><Loader2 className="h-5 w-5 animate-spin text-[#B2456E]" />جاري تحميل الفواتير...</div>}
      <div className="bg-white rounded-2xl border border-[#EED5DF] shadow-xs overflow-hidden">{filtered.length === 0 ? <div className="p-14 text-center text-sm text-[#855A6B]">لا توجد فواتير طلبات مطابقة للبحث.</div> : <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-right text-xs"><thead><tr className="bg-[#F7E3EA] border-b border-[#EED5DF] text-[#4F1B30]"><th className="p-4">الفاتورة</th><th className="p-4">الطلب</th><th className="p-4">الزبون</th><th className="p-4">الأصناف</th><th className="p-4">الإجمالي</th><th className="p-4">التاريخ</th><th className="p-4">إجراء</th></tr></thead><tbody className="divide-y divide-[#EED5DF]">{filtered.map(invoice => { const totals = calculateInvoiceTotals(invoice); return <tr key={invoice.id} className="hover:bg-[#FBF5F6]"><td className="p-4 font-bold font-mono" dir="ltr">{invoice.invoiceNumber}</td><td className="p-4 font-mono text-[#B2456E]" dir="ltr">#{invoice.orderId?.slice(0, 8)}</td><td className="p-4"><span className="font-bold block">{invoice.customerName || '—'}</span><span className="text-[#855A6B]" dir="ltr">{invoice.customerPhone || '—'}</span></td><td className="p-4">{totals.itemsCount} قطعة</td><td className="p-4 font-bold text-[#B2456E]">{formatMoney(totals.total)}</td><td className="p-4 text-[#855A6B]">{invoiceDateLabel(invoice.createdAt)}</td><td className="p-4"><div className="flex items-center gap-2"><button onClick={() => setSelected(invoice)} className="w-9 h-9 rounded-lg border border-[#EED5DF] hover:border-[#B2456E] text-[#855A6B] hover:text-[#B2456E] flex items-center justify-center cursor-pointer" title="عرض"><Eye className="w-4 h-4" /></button><button onClick={() => printManualInvoice(invoice, settings)} className="w-9 h-9 rounded-lg border border-[#EED5DF] hover:border-[#B2456E] text-[#855A6B] hover:text-[#B2456E] flex items-center justify-center cursor-pointer" title="طباعة"><Printer className="w-4 h-4" /></button>{canDeleteInvoices && <button onClick={() => requestDelete(invoice)} className="w-9 h-9 rounded-lg border border-red-200 hover:border-red-500 text-red-500 hover:bg-red-50 flex items-center justify-center cursor-pointer" title="حذف الفاتورة"><Trash2 className="w-4 h-4" /></button>}</div></td></tr> })}</tbody></table></div>}</div>
    {selected && <Modal onClose={() => setSelected(null)} size="2xl" structured className="p-0 overflow-hidden"><div className="flex items-center justify-between p-4 border-b border-[#EED5DF] bg-[#FBF5F6]"><div><strong className="block text-sm text-[#4F1B30]">{selected.invoiceNumber}</strong><span className="text-[10px] text-[#855A6B]">فاتورة مرتبطة بالطلب #{selected.orderId?.slice(0, 8)}</span></div><button onClick={() => setSelected(null)} className="w-8 h-8 rounded-lg border border-[#EED5DF] cursor-pointer"><X className="w-4 h-4 mx-auto" /></button></div><div className="border-b border-[#EED5DF] bg-white p-4"><p className="text-xs font-black text-[#4F1B30] mb-3">أصناف الفاتورة</p><div className="grid grid-cols-1 sm:grid-cols-2 gap-2">{selected.items.map(item => <div key={item.id} className="flex items-center gap-3 rounded-xl border border-[#EED5DF] bg-[#FBF5F6] p-2.5"><img src={item.image || '/viola-icon.svg'} alt={item.name} className="w-12 h-12 rounded-lg object-cover border border-[#EED5DF] bg-white" onError={event => { event.currentTarget.src = '/viola-icon.svg' }} /><div className="min-w-0"><p className="text-xs font-bold text-[#4F1B30] truncate m-0">{item.name}</p><p className="text-[10px] text-[#855A6B] m-0 mt-1">{item.quantity} × {formatMoney(item.price)}</p></div></div>)}</div></div><iframe title={`معاينة ${selected.invoiceNumber}`} srcDoc={buildManualInvoiceHtml(selected, settings)} className="w-full min-h-[70vh] bg-white" /></Modal>}
    <ConfirmDialog
      isOpen={Boolean(deleteTarget)}
      title="تأكيد حذف الفاتورة"
      message={deleteTarget ? `هل تريد حذف الفاتورة «${deleteTarget.invoiceNumber}» نهائياً؟ لن يتم حذف الطلب أو تعديل المخزون.` : ''}
      confirmText="حذف الفاتورة"
      loading={isDeleting}
      onConfirm={() => void handleDeleteConfirmed()}
      onCancel={() => { if (!isDeleting) setDeleteTarget(null) }}
    />
  </div>
}
