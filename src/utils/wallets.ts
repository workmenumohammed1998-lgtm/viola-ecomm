import * as XLSX from 'xlsx'
import type { Invoice, Order, PaymentMethod, SiteSettings } from '../types'
import { calculateInvoiceTotals } from './manualInvoice'
import { isOrderPaid } from './commerce'

export interface ResolvedWallet {
  id: string
  label: string
  type: 'wallet' | 'bank' | 'cash' | 'custom' | 'unassigned'
  accountNumber?: string
  accountName?: string
  iban?: string
  branch?: string
  instructions?: string
  enabled: boolean
}

export interface WalletSummaryItem extends ResolvedWallet {
  totalAmount: number
  invoicesCount: number
  percentage: number
  invoices: Invoice[]
}

/**
 * Unifies explicit manual invoices and customer store orders into a single list of financial entries (invoices/receipts).
 * - If an order already has an invoice in `invoices`, that invoice is used.
 * - If an order does not have an explicit invoice yet, the order is included as a sale entry.
 * - Cancelled orders (`ملغي`) are excluded.
 */
export function getAllFinancialInvoices(invoices: Invoice[] = [], orders: Order[] = []): Invoice[] {
  const existingOrderIds = new Set<string>()
  for (const inv of invoices) {
    if (inv.orderId) {
      existingOrderIds.add(inv.orderId)
    }
  }

  const result: Invoice[] = [...invoices]

  for (const order of orders) {
    if (order.status === 'ملغي') continue
    // Wallet totals represent collected money, not unpaid orders.
    if (!isOrderPaid(order)) continue
    if (existingOrderIds.has(order.id)) continue

    const orderItems = Array.isArray(order.items)
      ? order.items.map((it, idx) => ({
          id: `${order.id}-${idx}`,
          productId: it.productId,
          name: it.productName,
          price: Number(it.price) || 0,
          quantity: Number(it.quantity) || 1,
          discount: 0,
        }))
      : []

    // Older orders may have no JSON items even though their total is valid.
    // Keep them visible in wallet totals instead of silently turning them into 0.
    if (orderItems.length === 0 && Number(order.total) > 0) {
      orderItems.push({
        id: `${order.id}-total`,
        productId: order.id,
        name: 'إجمالي الطلب المحصل',
        price: Number(order.total),
        quantity: 1,
        discount: 0,
      })
    }

    const orderInvoice: Invoice = {
      id: `order-${order.id}`,
      invoiceNumber: `ORD-${order.id.slice(0, 8).toUpperCase()}`,
      type: 'sale',
      orderId: order.id,
      customerName: order.customer,
      customerPhone: order.phone || '',
      deliveryAddress: [order.governorate, order.city, order.address].filter(Boolean).join('، '),
      items: [...orderItems, ...(order.shippingFeeIncluded !== false && (order.shippingFee || 0) > 0 ? [{ id: `${order.id}-shipping`, name: 'رسوم التوصيل', price: Number(order.shippingFee), quantity: 1, discount: 0 }] : [])],
      extraDiscount: order.discountAmount || 0,
      notes: [
        `طلب متجر #${order.id.slice(0, 8)}`,
        order.paymentReference ? `مرجع التحويل: ${order.paymentReference}` : '',
        order.notes || '',
      ].filter(Boolean).join(' · '),
      paymentMethod: order.paymentMethod || order.requestedPaymentMethod || 'other',
      paymentMethodLabel: order.paymentMethodLabel || undefined,
      createdAt: order.createdAt,
      updatedAt: order.createdAt,
    }

    result.push(orderInvoice)
  }

  return result.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
}

/**
 * Resolves which configured wallet in `settings.paymentMethods` an invoice belongs to.
 */
export function resolveInvoiceWallet(
  invoice: Invoice,
  orders: Order[] = [],
  settings?: SiteSettings
): ResolvedWallet | null {
  const configuredMethods = settings?.paymentMethods || []
  if (configuredMethods.length === 0) return null

  const normalizeMethodKey = (value?: string) => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '')
  const methodId = invoice.paymentMethod?.toLowerCase().trim()
  const matchingOrder = invoice.orderId ? orders.find(o => o.id === invoice.orderId) : null
  const effectiveId = methodId || matchingOrder?.paymentMethod?.toLowerCase().trim() || matchingOrder?.requestedPaymentMethod?.toLowerCase().trim()
  const effectiveLabel = invoice.paymentMethodLabel || matchingOrder?.paymentMethodLabel || ''

  if (effectiveId) {
    // 1. Exact ID match
    const directMatch = configuredMethods.find(m =>
      m.id.toLowerCase() === effectiveId || normalizeMethodKey(m.id) === normalizeMethodKey(effectiveId),
    )
    if (directMatch) {
      return {
        id: directMatch.id,
        label: directMatch.label,
        type: directMatch.type || (directMatch.id.includes('bank') ? 'bank' : 'wallet'),
        accountNumber: directMatch.accountNumber,
        accountName: directMatch.accountName,
        iban: directMatch.iban,
        branch: directMatch.branch,
        instructions: directMatch.instructions,
        enabled: directMatch.enabled !== false,
      }
    }

    const labelMatch = configuredMethods.find(m =>
      normalizeMethodKey(m.label) === normalizeMethodKey(effectiveLabel) ||
      (effectiveLabel && (normalizeMethodKey(m.label).includes(normalizeMethodKey(effectiveLabel)) || normalizeMethodKey(effectiveLabel).includes(normalizeMethodKey(m.label)))),
    )
    if (labelMatch) {
      return {
        id: labelMatch.id,
        label: labelMatch.label,
        type: labelMatch.type || (labelMatch.id.includes('bank') ? 'bank' : 'wallet'),
        accountNumber: labelMatch.accountNumber,
        accountName: labelMatch.accountName,
        iban: labelMatch.iban,
        branch: labelMatch.branch,
        instructions: labelMatch.instructions,
        enabled: labelMatch.enabled !== false,
      }
    }

    // 2. Cash / other match
    if (['cash', 'other', 'كاش', 'نقدا', 'نقداً'].includes(effectiveId)) {
      const cashMatch = configuredMethods.find(m =>
        m.id.toLowerCase() === 'other' ||
        m.id.toLowerCase() === 'cash' ||
        m.label.includes('كاش') ||
        m.label.includes('نقد')
      )
      if (cashMatch) {
        return {
          id: cashMatch.id,
          label: cashMatch.label,
          type: cashMatch.type || 'custom',
          accountNumber: cashMatch.accountNumber,
          accountName: cashMatch.accountName,
          iban: cashMatch.iban,
          branch: cashMatch.branch,
          instructions: cashMatch.instructions,
          enabled: cashMatch.enabled !== false,
        }
      }
    }
  }

  // 3. Match from notes if mentioning any configured wallet
  const lowerNotes = (invoice.notes || '').toLowerCase()
  for (const m of configuredMethods) {
    if (lowerNotes.includes(m.id.toLowerCase()) || lowerNotes.includes(m.label.toLowerCase())) {
      return {
        id: m.id,
        label: m.label,
        type: m.type || (m.id.includes('bank') ? 'bank' : 'wallet'),
        accountNumber: m.accountNumber,
        accountName: m.accountName,
        iban: m.iban,
        branch: m.branch,
        instructions: m.instructions,
        enabled: m.enabled !== false,
      }
    }
  }

  // 4. Default to 'other' (cash on delivery) or the first configured method
  const fallback = configuredMethods.find(m => m.id === 'other') || configuredMethods[0]
  if (fallback) {
    return {
      id: fallback.id,
      label: fallback.label,
      type: fallback.type || 'custom',
      accountNumber: fallback.accountNumber,
      accountName: fallback.accountName,
      iban: fallback.iban,
      branch: fallback.branch,
      instructions: fallback.instructions,
      enabled: fallback.enabled !== false,
    }
  }

  return null
}

/**
 * Builds aggregated summary for ONLY the configured wallets in `settings.paymentMethods`.
 */
export function getWalletsSummary(
  invoices: Invoice[],
  orders: Order[] = [],
  settings?: SiteSettings
): {
  items: WalletSummaryItem[]
  grandTotal: number
  totalInvoicesCount: number
} {
  const configuredMethods = settings?.paymentMethods || []

  // Pre-seed ONLY with configured payment methods from settings
  const summaryMap = new Map<string, WalletSummaryItem>()

  for (const pm of configuredMethods) {
    summaryMap.set(pm.id, {
      id: pm.id,
      label: pm.label,
      type: pm.type || (pm.id.includes('bank') ? 'bank' : 'wallet'),
      accountNumber: pm.accountNumber,
      accountName: pm.accountName,
      iban: pm.iban,
      branch: pm.branch,
      instructions: pm.instructions,
      enabled: pm.enabled !== false,
      totalAmount: 0,
      invoicesCount: 0,
      percentage: 0,
      invoices: [],
    })
  }

  let grandTotal = 0
  let totalInvoicesCount = 0

  for (const inv of invoices) {
    const calc = calculateInvoiceTotals(inv)
    const amount = calc.total
    const wallet = resolveInvoiceWallet(inv, orders, settings)
    if (wallet && summaryMap.has(wallet.id)) {
      const existing = summaryMap.get(wallet.id)!
      existing.totalAmount += amount
      existing.invoicesCount += 1
      existing.invoices.push(inv)
      grandTotal += amount
      totalInvoicesCount += 1
    }
  }

  // Calculate percentages and keep configured wallets
  const items = Array.from(summaryMap.values())
    .map(item => ({
      ...item,
      percentage: grandTotal > 0 ? Math.round((item.totalAmount / grandTotal) * 100) : 0,
      invoices: item.invoices.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    }))
    .sort((a, b) => b.totalAmount - a.totalAmount)

  return {
    items,
    grandTotal,
    totalInvoicesCount,
  }
}

/**
 * Export wallet invoices to an Excel spreadsheet
 */
export function exportWalletInvoicesToExcel(
  walletTitle: string,
  invoices: Invoice[],
  orders: Order[] = []
) {
  const rows = invoices.map((inv, idx) => {
    const calc = calculateInvoiceTotals(inv)
    const matchingOrder = inv.orderId ? orders.find(o => o.id === inv.orderId) : null
    return {
      'م': idx + 1,
      'رقم الفاتورة / السند': inv.invoiceNumber,
      'التاريخ': new Date(inv.createdAt).toLocaleDateString('ar-PS'),
      'نوع المعاملة': inv.type === 'purchase' ? 'مشتريات' : 'مبيعات',
      'اسم العميل': inv.customerName || '—',
      'رقم الهاتف': inv.customerPhone || '—',
      'عنوان التوصيل': inv.deliveryAddress || '—',
      'رقم الطلب المرتبط': matchingOrder ? `#${matchingOrder.id.slice(0, 8)}` : (inv.orderId ? `#${inv.orderId.slice(0, 8)}` : '—'),
      'عدد الأصناف': inv.items.reduce((s, i) => s + (i.quantity || 1), 0),
      'المجموع قبل الخصم (₪)': calc.subtotal,
      'الخصومات (₪)': calc.discountTotal,
      'الصافي المدفوع (₪)': calc.total,
      'المحفظة': inv.paymentMethodLabel || inv.paymentMethod || '—',
      'ملاحظات': inv.notes || '',
    }
  })

  const worksheet = XLSX.utils.json_to_sheet(rows)
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, 'فواتير المحفظة')

  const dateStr = new Date().toISOString().slice(0, 10)
  const safeTitle = walletTitle.replace(/[\\/:*?"<>|]/g, '_')
  XLSX.writeFile(workbook, `محفظة_${safeTitle}_${dateStr}.xlsx`)
}
