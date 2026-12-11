import type { Order, SiteSettings } from '../types'
import { formatPickupAt } from './pickupTime'
import { formatStoreDateTime } from './dateTime'

export function formatInvoiceIls(value: number) {
  return `${value.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ₪`
}

export function getOrderLocation(order: Order) {
  return [order.governorate, order.city].filter(Boolean).join('، ') || order.address || ''
}

export function getInvoiceShippingStatus(order: Order): 'free' | 'standard' {
  if (order.shippingStatus === 'free' || order.shippingStatus === 'standard') return order.shippingStatus
  return order.notes?.includes('شحن مجاني') ? 'free' : 'standard'
}

export function getInvoiceWhatsAppNumber(phone?: string) {
  const digits = (phone ?? '').replace(/\D/g, '')
  if (digits.startsWith('00')) return digits.slice(2)
  if (digits.startsWith('0')) return `972${digits.slice(1)}`
  return digits
}

function formatInvoiceDate(value: string) {
  return formatStoreDateTime(value, value)
}

function formatInvoiceDisplayCurrency(order: Order) {
  if (!order.displayCurrency || order.displayCurrency === 'ILS' || typeof order.displayTotal !== 'number' || !Number.isFinite(order.displayTotal)) return ''
  const amount = order.displayTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const rate = typeof order.displayRate === 'number' && Number.isFinite(order.displayRate) && order.displayRate > 0
    ? ` — 1 ${order.displayCurrency} = ${order.displayRate} ₪`
    : ''
  return `${amount} ${order.displayCurrency} وقت الطلب${rate}`
}

export function buildInvoiceText(order: Order, settings: SiteSettings) {
  const invoiceNumber = `INV-${order.id.slice(0, 8).toUpperCase()}`
  const itemLines = order.items.map(item => {
    const quantity = item.quantity ?? 1
    return `- ${item.productName} × ${quantity} — ${formatInvoiceIls(item.price * quantity)}`
  }).join('\n')
  const shippingStatus = getInvoiceShippingStatus(order)
  const location = [order.governorate, order.city, order.address].filter(Boolean).join('، ')

  return [
    `فاتورة ${settings.storeName}`,
    `رقم الفاتورة: ${invoiceNumber}`,
    `رقم الطلب: #${order.id.slice(0, 8)}`,
    `التاريخ: ${formatInvoiceDate(order.createdAt)}`,
    '',
    'بيانات العميل:',
    `الاسم: ${order.customer}`,
    `الجوال: ${order.phone ?? ''}`,
    ...(order.email ? [`البريد الإلكتروني: ${order.email}`] : []),
    ...(order.fulfillmentMethod === 'pickup' ? [`طريقة الاستلام: استلام من المعرض`, ...(order.pickupAt ? [`موعد الاستلام: ${formatPickupAt(order.pickupAt)}`] : [])] : []),
    ...(location ? [`العنوان: ${location}`] : []),
    '',
    'المنتجات:',
    itemLines || 'لا توجد منتجات',
    '',
    `الإجمالي الأساسي: ${formatInvoiceIls(order.total)}`,
    ...(formatInvoiceDisplayCurrency(order) ? [formatInvoiceDisplayCurrency(order)] : []),
    `الشحن: ${shippingStatus === 'free' ? 'مجاني' : 'عادي — يتم التنسيق مع العميل'}`,
    ...(order.shippingThreshold !== undefined ? [`حد الشحن المجاني: ${formatInvoiceIls(order.shippingThreshold)}`] : []),
    ...(order.deliveryNotes ? [`ملاحظات التوصيل: ${order.deliveryNotes}`] : []),
    ...(order.notes ? [`ملاحظات: ${order.notes}`] : []),
  ].join('\n')
}

function escapeHtml(value: unknown) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')
}

export function buildInvoiceHtml(order: Order, settings: SiteSettings) {
  const invoiceNumber = `INV-${order.id.slice(0, 8).toUpperCase()}`
  const location = [order.governorate, order.city, order.address].filter(Boolean).join('، ')
  const shippingStatus = getInvoiceShippingStatus(order)
  const rows = order.items.length > 0
    ? order.items.map(item => {
      const quantity = item.quantity ?? 1
      return `<tr><td>${escapeHtml(item.productName)}</td><td>× ${quantity}</td><td>${escapeHtml(formatInvoiceIls(item.price))}</td><td>${escapeHtml(formatInvoiceIls(item.price * quantity))}</td></tr>`
    }).join('')
    : '<tr><td colspan="4" class="empty">لا توجد منتجات</td></tr>'
  const displayCurrency = formatInvoiceDisplayCurrency(order)

  return `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="UTF-8"><title>فاتورة ${escapeHtml(invoiceNumber)}</title>
<style>
@page { size: A4; margin: 12mm; }
* { box-sizing: border-box; }
body { margin: 0; color: #4F1B30; background: #fff; font-family: "Cairo", Tahoma, Arial, sans-serif; font-size: 12px; }
.invoice { border: 1px solid #EED5DF; border-radius: 14px; padding: 24px; box-shadow: 0 4px 16px rgba(178,69,110,0.05); }
.header { display: flex; justify-content: space-between; gap: 24px; border-bottom: 2px solid #B2456E; padding-bottom: 18px; }
.store { font-size: 22px; font-weight: bold; color: #B2456E; }
.muted { color: #855A6B; line-height: 1.8; }
.info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin: 18px 0; }
.box { background: #FBF5F6; border: 1px solid #EED5DF; border-radius: 10px; padding: 12px; line-height: 1.9; }
.box strong { display: block; margin-bottom: 4px; color: #B2456E; }
table { width: 100%; border-collapse: collapse; margin-top: 10px; }
th { background: #B2456E; color: #FFFFFF; padding: 10px; text-align: right; }
th:first-child { border-radius: 8px 0 0 0; }
th:last-child { border-radius: 0 8px 0 0; }
td { border-bottom: 1px solid #EED5DF; padding: 10px; text-align: right; color: #4F1B30; }
.empty { text-align: center; color: #855A6B; }
.totals { width: 280px; margin: 18px 0 0 auto; line-height: 2; color: #855A6B; }
.total { border-top: 2px solid #B2456E; font-size: 15px; font-weight: bold; color: #B2456E; padding-top: 4px; margin-top: 4px; }
.notes { margin-top: 18px; background: #FBF5F6; border: 1px dashed #EED5DF; border-radius: 10px; padding: 12px; line-height: 1.9; color: #855A6B; }
.notes strong { color: #B2456E; }
.footer { text-align: center; color: #855A6B; font-size: 10px; margin-top: 20px; }
@media print { body { print-color-adjust: exact; -webkit-print-color-adjust: exact; } .invoice { border: none; box-shadow: none; } }
</style></head><body><main class="invoice">
<header class="header"><div><div class="store">فاتورة مبيعات — ${escapeHtml(settings.storeName)}</div><div class="muted">${escapeHtml(settings.address)}</div><div class="muted" dir="ltr">${escapeHtml(settings.phone)}</div></div><div class="muted"><div>رقم الفاتورة</div><strong>${escapeHtml(invoiceNumber)}</strong><div style="margin-top:8px">التاريخ</div><strong>${escapeHtml(formatInvoiceDate(order.createdAt))}</strong></div></header>
<section class="info-grid"><div class="box"><strong>بيانات العميل</strong><div>الاسم: ${escapeHtml(order.customer)}</div><div>الجوال: ${escapeHtml(order.phone || '—')}</div>${order.email ? `<div dir="ltr">${escapeHtml(order.email)}</div>` : ''}${location ? `<div>العنوان: ${escapeHtml(location)}</div>` : ''}</div><div class="box"><strong>بيانات الطلب</strong><div>الحالة: ${escapeHtml(order.status)}</div><div>عدد القطع: ${order.itemsCount}</div><div>الشحن: ${shippingStatus === 'free' ? 'مجاني' : 'عادي — يتم التنسيق'}</div>${order.shippingThreshold !== undefined ? `<div>حد الشحن المجاني: ${escapeHtml(formatInvoiceIls(order.shippingThreshold))}</div>` : ''}</div></section>
<table><thead><tr><th>المنتج</th><th>الكمية</th><th>سعر الوحدة</th><th>الإجمالي</th></tr></thead><tbody>${rows}</tbody></table>
<section class="totals"><div>المجموع الأساسي: <strong>${escapeHtml(formatInvoiceIls(order.total))}</strong></div>${displayCurrency ? `<div>${escapeHtml(displayCurrency)}</div>` : ''}<div>الشحن: <strong>${shippingStatus === 'free' ? 'مجاني' : 'يُنسق مع العميل'}</strong></div><div class="total">الإجمالي: ${escapeHtml(formatInvoiceIls(order.total))}</div></section>
${(order.deliveryNotes || order.notes) ? `<section class="notes"><strong>ملاحظات</strong>${order.deliveryNotes ? `<div>التوصيل: ${escapeHtml(order.deliveryNotes)}</div>` : ''}${order.notes ? `<div>ملاحظات الطلب: ${escapeHtml(order.notes)}</div>` : ''}</section>` : ''}
<div class="footer">شكراً لثقتك بمتجر ${escapeHtml(settings.storeName)} — الفاتورة الأساسية محفوظة بالشيكل.</div>
</main><script>window.onload = () => setTimeout(() => window.print(), 250);</script></body></html>`
}

type CanvasContext = CanvasRenderingContext2D

function setCanvasFont(ctx: CanvasContext, size: number, weight = 'normal') {
  ctx.font = `${weight} ${size}px Tahoma, Arial, sans-serif`
  ctx.direction = 'rtl'
  ctx.textAlign = 'right'
}

function wrapCanvasText(ctx: CanvasContext, text: string, maxWidth: number) {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let current = ''
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (ctx.measureText(candidate).width <= maxWidth || !current) current = candidate
    else {
      lines.push(current)
      current = word
    }
  }
  if (current) lines.push(current)
  return lines.length > 0 ? lines : ['']
}

function drawCanvasLines(ctx: CanvasContext, text: string, x: number, y: number, maxWidth: number, lineHeight: number, maxLines = 4) {
  const lines = wrapCanvasText(ctx, text, maxWidth).slice(0, maxLines)
  lines.forEach((line, index) => ctx.fillText(line, x, y + index * lineHeight))
  return y + lines.length * lineHeight
}

export async function createInvoiceImage(order: Order, settings: SiteSettings): Promise<Blob> {
  if (typeof document === 'undefined') throw new Error('Invoice image can only be created in a browser.')
  const canvas = document.createElement('canvas')
  const width = 1400
  const padding = 70
  const context = canvas.getContext('2d')
  if (!context) throw new Error('تعذر تجهيز مساحة الفاتورة.')

  setCanvasFont(context, 22, 'bold')
  const productLayouts = order.items.map(item => {
    const quantity = item.quantity ?? 1
    return { item, quantity, lines: wrapCanvasText(context, item.productName, 620) }
  })
  const rowsHeight = productLayouts.reduce((sum, row) => sum + Math.max(64, row.lines.length * 25 + 24), 0)
  const notesText = [order.deliveryNotes, order.notes].filter(Boolean).join('\n')
  const notesLines = notesText ? wrapCanvasText(context, notesText.replaceAll('\n', ' '), width - padding * 2 - 40) : []
  const height = Math.max(1300, 720 + rowsHeight + (notesLines.length ? 100 + notesLines.length * 25 : 0))
  canvas.width = width
  canvas.height = height
  const ctx = context
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, width, height)
  ctx.direction = 'rtl'

  const headerGradient = ctx.createLinearGradient(0, 0, width, 190)
  headerGradient.addColorStop(0, '#7A1222')
  headerGradient.addColorStop(0.55, '#B2456E')
  headerGradient.addColorStop(1, '#9E162C')
  ctx.fillStyle = headerGradient
  ctx.fillRect(0, 0, width, 190)
  ctx.fillStyle = '#C99E82'
  ctx.fillRect(0, 190, width, 4)

  setCanvasFont(ctx, 24, 'bold')
  ctx.fillStyle = '#FFFFFF'
  ctx.fillText(`فاتورة مبيعات — ${settings.storeName}`, width - padding, 66)
  setCanvasFont(ctx, 16)
  ctx.fillStyle = 'rgba(255,235,238,0.95)'
  ctx.fillText(`رقم الفاتورة: INV-${order.id.slice(0, 8).toUpperCase()}`, width - padding, 110)
  ctx.fillText(`رقم الطلب: #${order.id.slice(0, 8)}`, width - padding, 140)
  ctx.fillText(`التاريخ: ${formatInvoiceDate(order.createdAt)}`, width - padding, 170)
  if (settings.address) drawCanvasLines(ctx, settings.address, width - padding, 220, 500, 24, 2)

  let y = 300
  ctx.fillStyle = '#FBF5F6'
  ctx.fillRect(padding, y, (width - padding * 2) / 2 - 10, 150)
  ctx.fillRect(width / 2 + 10, y, (width - padding * 2) / 2 - 10, 150)
  ctx.strokeStyle = '#EED5DF'
  ctx.lineWidth = 1
  ctx.strokeRect(padding, y, (width - padding * 2) / 2 - 10, 150)
  ctx.strokeRect(width / 2 + 10, y, (width - padding * 2) / 2 - 10, 150)

  setCanvasFont(ctx, 18, 'bold')
  ctx.fillStyle = '#B2456E'
  ctx.fillText('بيانات العميل', width - padding - 20, y + 32)
  ctx.fillText('بيانات الطلب', width / 2 + 30, y + 32)
  setCanvasFont(ctx, 15)
  const location = [order.governorate, order.city, order.address].filter(Boolean).join('، ')
  ctx.fillStyle = '#4F1B30'
  drawCanvasLines(ctx, `الاسم: ${order.customer}\nالجوال: ${order.phone || '—'}${order.email ? `\nالبريد: ${order.email}` : ''}${location ? `\nالعنوان: ${location}` : ''}`, width - padding - 20, y + 64, 520, 25, 4)
  const shippingStatus = getInvoiceShippingStatus(order)
  drawCanvasLines(ctx, `الحالة: ${order.status}\nعدد القطع: ${order.itemsCount}\nالشحن: ${shippingStatus === 'free' ? 'مجاني' : 'عادي — يتم التنسيق'}${order.shippingThreshold !== undefined ? `\nحد الشحن المجاني: ${formatInvoiceIls(order.shippingThreshold)}` : ''}`, width / 2 + 30, y + 64, 520, 25, 4)

  y += 190
  ctx.fillStyle = '#B2456E'
  ctx.fillRect(padding, y, width - padding * 2, 52)
  setCanvasFont(ctx, 16, 'bold')
  ctx.fillStyle = '#FFFFFF'
  ctx.fillText('المنتج', width - padding - 20, y + 33)
  ctx.textAlign = 'center'
  ctx.fillText('الكمية', width - 770, y + 33)
  ctx.fillText('سعر الوحدة', width - 540, y + 33)
  ctx.fillText('الإجمالي', width - 280, y + 33)
  ctx.textAlign = 'right'
  y += 52

  for (const [index, row] of productLayouts.entries()) {
    const rowHeight = Math.max(64, row.lines.length * 25 + 24)
    ctx.fillStyle = index % 2 === 0 ? '#FFFFFF' : '#FBF5F6'
    ctx.fillRect(padding, y, width - padding * 2, rowHeight)
    setCanvasFont(ctx, 15)
    ctx.fillStyle = '#4F1B30'
    drawCanvasLines(ctx, row.item.productName, width - padding - 20, y + 27, 620, 25, 4)
    ctx.textAlign = 'center'
    ctx.fillStyle = '#855A6B'
    ctx.fillText(`× ${row.quantity}`, width - 770, y + 28)
    ctx.fillText(formatInvoiceIls(row.item.price), width - 540, y + 28)
    ctx.fillStyle = '#B2456E'
    ctx.fillText(formatInvoiceIls(row.item.price * row.quantity), width - 280, y + 28)
    ctx.textAlign = 'right'
    ctx.strokeStyle = '#EED5DF'
    ctx.beginPath()
    ctx.moveTo(padding, y + rowHeight)
    ctx.lineTo(width - padding, y + rowHeight)
    ctx.stroke()
    y += rowHeight
  }

  y += 30
  setCanvasFont(ctx, 17, 'bold')
  ctx.fillStyle = '#4F1B30'
  const totalsX = width - padding
  ctx.fillText(`المجموع الأساسي: ${formatInvoiceIls(order.total)}`, totalsX, y)
  y += 30
  const displayCurrency = formatInvoiceDisplayCurrency(order)
  if (displayCurrency) {
    ctx.fillStyle = '#B2456E'
    ctx.fillText(displayCurrency, totalsX, y)
    y += 30
  }
  ctx.fillStyle = '#855A6B'
  ctx.fillText(`الشحن: ${shippingStatus === 'free' ? 'مجاني' : 'يُنسق مع العميل'}`, totalsX, y)
  y += 38
  ctx.strokeStyle = '#B2456E'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(width - padding - 420, y - 26)
  ctx.lineTo(totalsX, y - 26)
  ctx.stroke()
  setCanvasFont(ctx, 21, 'bold')
  ctx.fillStyle = '#B2456E'
  ctx.fillText(`الإجمالي: ${formatInvoiceIls(order.total)}`, totalsX, y)

  if (notesLines.length > 0) {
    y += 38
    ctx.fillStyle = '#FBF5F6'
    ctx.fillRect(padding, y - 20, width - padding * 2, 70 + notesLines.length * 25)
    ctx.strokeStyle = '#EED5DF'
    ctx.lineWidth = 1
    ctx.strokeRect(padding, y - 20, width - padding * 2, 70 + notesLines.length * 25)
    setCanvasFont(ctx, 16, 'bold')
    ctx.fillStyle = '#B2456E'
    ctx.fillText('ملاحظات', width - padding - 20, y + 8)
    setCanvasFont(ctx, 14)
    ctx.fillStyle = '#855A6B'
    drawCanvasLines(ctx, notesText.replaceAll('\n', ' '), width - padding - 20, y + 36, width - padding * 2 - 40, 25, 5)
  }

  setCanvasFont(ctx, 13)
  ctx.fillStyle = '#855A6B'
  ctx.textAlign = 'center'
  ctx.fillText(`شكراً لثقتك بمتجر ${settings.storeName} — الفاتورة الأساسية محفوظة بالشيكل.`, width / 2, height - 35)

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('تعذر إنشاء صورة الفاتورة.')), 'image/png')
  })
}

/** Builds a customer-facing PNG invoice with explicit totals and fulfillment details. */
export async function createCustomerInvoiceImage(order: Order, settings: SiteSettings): Promise<Blob> {
  if (typeof document === 'undefined') throw new Error('Invoice image can only be created in a browser.')
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('تعذر تجهيز صورة الفاتورة.')

  const width = 1400
  const padding = 76
  const contentWidth = width - padding * 2
  const itemsSubtotal = (order.items || []).reduce((sum, item) => sum + (Number(item.price) || 0) * (item.quantity ?? 1), 0)
  const discount = Number(order.discountAmount) || 0
  const shippingFee = Number(order.shippingFee) || 0
  const fulfillment = order.fulfillmentMethod === 'pickup' ? 'استلام من المعرض' : 'توصيل للمنزل'
  const shipping = order.fulfillmentMethod === 'pickup'
    ? 'بدون رسوم'
    : shippingFee > 0 ? formatInvoiceIls(shippingFee) : order.shippingStatus === 'free' ? 'مجاني' : 'حسب المنطقة'
  const payment = order.paymentStatus === 'paid'
    ? 'مدفوع ومؤكد'
    : order.paymentReceiptUrl ? 'إشعار الدفع قيد المراجعة' : 'عند الاستلام / بانتظار الدفع'
  const location = [order.governorate, order.city, order.address].filter(Boolean).join('، ')
  const notes = [order.deliveryNotes, order.notes].filter(Boolean).join(' — ')

  setCanvasFont(ctx, 18, 'bold')
  const rows = (order.items || []).map(item => ({
    item,
    quantity: item.quantity ?? 1,
    title: `${item.productName}${item.variantTitle ? ` — ${item.variantTitle}` : ''}`,
    lines: wrapCanvasText(ctx, `${item.productName}${item.variantTitle ? ` — ${item.variantTitle}` : ''}`, 590),
  }))
  const rowsHeight = rows.reduce((sum, row) => sum + Math.max(78, row.lines.length * 27 + 34), 0)
  const notesLines = notes ? wrapCanvasText(ctx, notes, contentWidth - 40) : []
  const infoHeight = 220
  const totalsHeight = 220
  const notesHeight = notesLines.length ? 85 + notesLines.length * 27 : 0
  const height = Math.max(1500, 280 + infoHeight + 90 + Math.max(rowsHeight, 78) + totalsHeight + notesHeight + 140)
  canvas.width = width
  canvas.height = height
  ctx.direction = 'rtl'
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, width, height)

  const header = ctx.createLinearGradient(0, 0, width, 220)
  header.addColorStop(0, '#7A1222')
  header.addColorStop(0.55, '#B2456E')
  header.addColorStop(1, '#9E162C')
  ctx.fillStyle = header
  ctx.fillRect(0, 0, width, 220)
  ctx.fillStyle = '#C99E82'
  ctx.fillRect(0, 220, width, 5)

  setCanvasFont(ctx, 29, 'bold')
  ctx.fillStyle = '#FFFFFF'
  ctx.fillText(`فاتورة مبيعات — ${settings.storeName}`, width - padding, 66)
  setCanvasFont(ctx, 17, 'bold')
  ctx.fillStyle = '#FFECEF'
  ctx.fillText('نسخة العميل', width - padding, 101)
  setCanvasFont(ctx, 16)
  ctx.fillStyle = '#FFECEF'
  ctx.fillText(`رقم الفاتورة: INV-${order.id.slice(0, 8).toUpperCase()}`, width - padding, 143)
  ctx.fillText(`رقم الطلب: #${order.id.slice(0, 8).toUpperCase()}`, width - padding, 172)
  ctx.fillText(`التاريخ: ${formatInvoiceDate(order.createdAt)}`, width - padding, 201)
  ctx.fillStyle = '#B2456E'
  ctx.fillRect(padding, 62, 250, 70)
  setCanvasFont(ctx, 18, 'bold')
  ctx.fillStyle = '#FFFFFF'
  ctx.textAlign = 'center'
  ctx.fillText('شكراً لثقتكم بنا', padding + 125, 105)
  ctx.textAlign = 'right'

  let y = 275
  const boxWidth = contentWidth / 2 - 10
  ctx.fillStyle = '#FBF5F6'
  ctx.fillRect(padding, y, boxWidth, infoHeight)
  ctx.fillRect(width / 2 + 10, y, boxWidth, infoHeight)
  ctx.strokeStyle = '#EED5DF'
  ctx.lineWidth = 1
  ctx.strokeRect(padding, y, boxWidth, infoHeight)
  ctx.strokeRect(width / 2 + 10, y, boxWidth, infoHeight)
  setCanvasFont(ctx, 19, 'bold')
  ctx.fillStyle = '#B2456E'
  ctx.fillText('بيانات العميل', width - padding - 20, y + 34)
  ctx.fillText('بيانات الطلب', width / 2 + 30, y + 34)
  setCanvasFont(ctx, 16)
  ctx.fillStyle = '#4F1B30'
  drawCanvasLines(ctx, `الاسم: ${order.customer}`, width - padding - 20, y + 70, 520, 28, 1)
  drawCanvasLines(ctx, `الجوال: ${order.phone || '—'}`, width - padding - 20, y + 100, 520, 28, 1)
  if (order.email) drawCanvasLines(ctx, `البريد: ${order.email}`, width - padding - 20, y + 130, 520, 28, 1)
  if (location) drawCanvasLines(ctx, `العنوان: ${location}`, width - padding - 20, y + (order.email ? 160 : 130), 520, 28, 2)
  drawCanvasLines(ctx, `حالة الطلب: ${order.status}`, width / 2 + 30, y + 70, 520, 28, 1)
  drawCanvasLines(ctx, `طريقة الاستلام: ${fulfillment}`, width / 2 + 30, y + 100, 520, 28, 1)
  drawCanvasLines(ctx, `حالة الدفع: ${payment}`, width / 2 + 30, y + 130, 520, 28, 1)
  if (order.pickupAt) drawCanvasLines(ctx, `موعد الاستلام: ${formatPickupAt(order.pickupAt)}`, width / 2 + 30, y + 160, 520, 28, 1)

  y += infoHeight + 30
  ctx.fillStyle = '#B2456E'
  ctx.fillRect(padding, y, contentWidth, 58)
  setCanvasFont(ctx, 17, 'bold')
  ctx.fillStyle = '#FFFFFF'
  ctx.fillText('المنتج', width - padding - 20, y + 37)
  ctx.textAlign = 'center'
  ctx.fillText('الكمية', width - 760, y + 37)
  ctx.fillText('سعر الوحدة', width - 500, y + 37)
  ctx.fillText('الإجمالي', width - 235, y + 37)
  ctx.textAlign = 'right'
  y += 58

  for (const [index, row] of rows.entries()) {
    const rowHeight = Math.max(78, row.lines.length * 27 + 34)
    ctx.fillStyle = index % 2 === 0 ? '#FFFFFF' : '#FBF5F6'
    ctx.fillRect(padding, y, contentWidth, rowHeight)
    setCanvasFont(ctx, 16)
    ctx.fillStyle = '#4F1B30'
    drawCanvasLines(ctx, row.title, width - padding - 20, y + 31, 590, 27, 3)
    ctx.textAlign = 'center'
    ctx.fillStyle = '#855A6B'
    ctx.fillText(`× ${row.quantity}`, width - 760, y + 31)
    ctx.fillText(formatInvoiceIls(row.item.price), width - 500, y + 31)
    ctx.fillStyle = '#B2456E'
    ctx.fillText(formatInvoiceIls(row.item.price * row.quantity), width - 235, y + 31)
    ctx.textAlign = 'right'
    ctx.strokeStyle = '#EED5DF'
    ctx.beginPath()
    ctx.moveTo(padding, y + rowHeight)
    ctx.lineTo(width - padding, y + rowHeight)
    ctx.stroke()
    y += rowHeight
  }

  y += 34
  const totalsWidth = 600
  const totalsTop = y
  ctx.fillStyle = '#FBF5F6'
  ctx.fillRect(width - padding - totalsWidth, totalsTop, totalsWidth, totalsHeight)
  ctx.strokeStyle = '#EED5DF'
  ctx.strokeRect(width - padding - totalsWidth, totalsTop, totalsWidth, totalsHeight)
  const totalsX = width - padding - 25
  setCanvasFont(ctx, 17, 'bold')
  ctx.fillStyle = '#855A6B'
  ctx.fillText(`مجموع المنتجات: ${formatInvoiceIls(itemsSubtotal)}`, totalsX, y + 38)
  y += 36
  if (discount > 0) {
    ctx.fillStyle = '#16805C'
    ctx.fillText(`الخصم${order.couponCode ? ` (${order.couponCode})` : ''}: -${formatInvoiceIls(discount)}`, totalsX, y + 38)
    y += 36
  }
  ctx.fillStyle = '#855A6B'
  ctx.fillText(`الاستلام: ${shipping}`, totalsX, y + 38)
  y += 55
  const displayCurrency = formatInvoiceDisplayCurrency(order)
  if (displayCurrency) {
    setCanvasFont(ctx, 15)
    ctx.fillStyle = '#B2456E'
    ctx.fillText(displayCurrency, totalsX, y)
    y += 28
  }
  ctx.strokeStyle = '#B2456E'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(width - padding - totalsWidth + 20, y - 22)
  ctx.lineTo(totalsX, y - 22)
  ctx.stroke()
  setCanvasFont(ctx, 23, 'bold')
  ctx.fillStyle = '#B2456E'
  ctx.fillText(`الإجمالي المطلوب: ${formatInvoiceIls(order.total)}`, totalsX, y + 18)
  y = totalsTop + totalsHeight + 30

  if (notesLines.length > 0) {
    ctx.fillStyle = '#FBF5F6'
    ctx.fillRect(padding, y, contentWidth, notesHeight)
    ctx.strokeStyle = '#EED5DF'
    ctx.lineWidth = 1
    ctx.strokeRect(padding, y, contentWidth, notesHeight)
    setCanvasFont(ctx, 17, 'bold')
    ctx.fillStyle = '#B2456E'
    ctx.fillText('ملاحظات الطلب', width - padding - 20, y + 34)
    setCanvasFont(ctx, 15)
    ctx.fillStyle = '#855A6B'
    drawCanvasLines(ctx, notes, width - padding - 20, y + 68, contentWidth - 40, 27, 5)
  }

  setCanvasFont(ctx, 13)
  ctx.fillStyle = '#855A6B'
  ctx.textAlign = 'center'
  ctx.fillText(`شكراً لثقتكم بمتجر ${settings.storeName} — هذه الفاتورة مخصصة للعميل.`, width / 2, height - 36)
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('تعذر إنشاء صورة الفاتورة.')), 'image/png')
  })
}

export function downloadInvoiceImage(blob: Blob, order: Order) {
  if (typeof document === 'undefined') return
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `invoice-${order.id.slice(0, 8)}.png`
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function printInvoice(order: Order, settings: SiteSettings) {
  if (typeof window === 'undefined') return false
  const printWindow = window.open('', '_blank')
  if (!printWindow) return false
  printWindow.opener = null
  printWindow.document.open()
  printWindow.document.write(buildInvoiceHtml(order, settings))
  printWindow.document.close()
  return true
}

/**
 * Builds a dedicated 80mm black-and-white thermal receipt HTML for order fulfillment.
 */
export function buildThermalOrderHtml(order: Order, settings: SiteSettings, printedBy?: string) {
  const shortId = order.id.slice(0, 8).toUpperCase()
  const location = [order.governorate, order.city, order.address].filter(Boolean).join('، ')
  const shippingStatus = getInvoiceShippingStatus(order)
  const subtotal = order.total + (order.discountAmount || 0)
  const paymentLabel = order.paymentMethodLabel || 'عند الاستلام'
  const paymentState = order.paymentStatus === 'paid' ? 'مدفوع ومؤكد' : 'عند الاستلام / قيد التأكيد'

  const itemsHtml = order.items.length > 0
    ? order.items.map(item => {
      const qty = item.quantity ?? 1
      const name = item.variantTitle ? `${item.productName} (${item.variantTitle})` : item.productName
      return `<tr>
        <td class="item-name">${escapeHtml(name)}</td>
        <td class="item-qty" dir="ltr">${qty}</td>
        <td class="item-price" dir="ltr">${escapeHtml(formatInvoiceIls(item.price))}</td>
        <td class="item-total" dir="ltr">${escapeHtml(formatInvoiceIls(item.price * qty))}</td>
      </tr>`
    }).join('')
    : '<tr><td colspan="4" style="text-align:center;padding:8px 0;">لا توجد منتجات</td></tr>'

  return `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="UTF-8"><title>إيصال حراري #${escapeHtml(shortId)}</title>
<style>
@page { size: 80mm auto; margin: 2mm; }
* { box-sizing: border-box; }
body {
  width: 74mm;
  margin: 0 auto;
  padding: 2mm 1mm;
  color: #000;
  background: #fff;
  font-family: Tahoma, Arial, sans-serif;
  font-size: 11px;
  line-height: 1.45;
}
.center { text-align: center; }
.store-name { font-size: 15px; font-weight: 900; margin: 0 0 2px; }
.store-sub { font-size: 10px; margin: 0; }
.divider { border: 0; border-top: 1px dashed #000; margin: 7px 0; }
.divider-solid { border: 0; border-top: 1.5px solid #000; margin: 7px 0; }
.meta-row { display: flex; justify-content: space-between; gap: 6px; font-size: 10.5px; margin-bottom: 2px; }
.meta-label { font-weight: 700; }
.box { border: 1px solid #000; padding: 5px 6px; margin: 6px 0; font-size: 10.5px; }
.box-title { font-weight: 900; font-size: 11px; border-bottom: 1px dashed #000; padding-bottom: 2px; margin-bottom: 4px; }
table { width: 100%; border-collapse: collapse; margin: 4px 0; font-size: 10.5px; }
th { border-top: 1.5px solid #000; border-bottom: 1.5px solid #000; padding: 4px 2px; text-align: right; font-weight: 900; font-size: 10px; }
 th.num, td.item-qty, td.item-price, td.item-total { text-align: left; white-space: nowrap; }
td { border-bottom: 1px dotted #000; padding: 4px 2px; vertical-align: top; }
td.item-name { font-weight: 700; word-break: break-word; }
.totals { margin-top: 6px; font-size: 11px; }
.total-row { display: flex; justify-content: space-between; margin-bottom: 2px; }
.grand-total {
  border: 1.5px solid #000;
  padding: 5px 6px;
  margin-top: 5px;
  display: flex;
  justify-content: space-between;
  font-size: 14px;
  font-weight: 900;
}
.notes { border: 1px dashed #000; padding: 5px 6px; margin-top: 6px; font-size: 10px; }
.footer { text-align: center; font-size: 10px; margin-top: 8px; }
</style></head><body>
  <div class="center">
    <div class="store-name">${escapeHtml(settings.storeName)}</div>
    ${settings.address ? `<p class="store-sub">${escapeHtml(settings.address)}</p>` : ''}
    ${settings.phone ? `<p class="store-sub" dir="ltr">${escapeHtml(settings.phone)}</p>` : ''}
  </div>

  <hr class="divider-solid" />

  <div class="meta-row"><span class="meta-label">رقم الطلب:</span><strong dir="ltr">#${escapeHtml(shortId)}</strong></div>
  <div class="meta-row"><span class="meta-label">التاريخ:</span><span>${escapeHtml(formatInvoiceDate(order.createdAt))}</span></div>
  ${printedBy ? `<div class="meta-row"><span class="meta-label">طبع بواسطة:</span><span>${escapeHtml(printedBy)}</span></div>` : ''}
  <div class="meta-row"><span class="meta-label">عدد القطع:</span><span>${order.itemsCount || order.items.length}</span></div>

  <div class="box">
    <div class="box-title">بيانات المستلم والتوصيل</div>
    <div><strong>الاسم:</strong> ${escapeHtml(order.customer)}</div>
    ${order.phone ? `<div><strong>الجوال:</strong> <span dir="ltr">${escapeHtml(order.phone)}</span></div>` : ''}
    ${order.fulfillmentMethod === 'pickup' ? `<div><strong>طريقة الاستلام:</strong> استلام من المعرض${order.pickupAt ? ` — ${escapeHtml(formatPickupAt(order.pickupAt))}` : ''}</div>` : ''}
    ${location ? `<div><strong>العنوان:</strong> ${escapeHtml(location)}</div>` : ''}
  </div>

  <table>
    <thead>
      <tr>
        <th>الصنف</th>
        <th class="num">الكمية</th>
        <th class="num">السعر</th>
        <th class="num">إجمالي المبلغ</th>
      </tr>
    </thead>
    <tbody>${itemsHtml}</tbody>
  </table>

  <div class="totals">
    ${order.discountAmount ? `<div class="total-row"><span>المجموع قبل الخصم:</span><span dir="ltr">${escapeHtml(formatInvoiceIls(subtotal))}</span></div>` : ''}
    ${order.discountAmount ? `<div class="total-row"><span>خصم${order.couponCode ? ` (${escapeHtml(order.couponCode)})` : ''}:</span><span dir="ltr">-${escapeHtml(formatInvoiceIls(order.discountAmount))}</span></div>` : ''}
    <div class="total-row"><span>الشحن:</span><span>${shippingStatus === 'free' ? 'مجاني' : 'حسب المنطقة'}</span></div>
    <div class="total-row"><span>الدفع:</span><span>${escapeHtml(paymentLabel)} (${escapeHtml(paymentState)})</span></div>
    <div class="grand-total">
       <span>إجمالي المبلغ</span>
      <span dir="ltr">${escapeHtml(formatInvoiceIls(order.total))}</span>
    </div>
  </div>

  ${(order.deliveryNotes || order.notes) ? `<div class="notes">
    ${order.deliveryNotes ? `<div><strong>ملاحظات التوصيل:</strong> ${escapeHtml(order.deliveryNotes)}</div>` : ''}
    ${order.notes ? `<div><strong>ملاحظات:</strong> ${escapeHtml(order.notes)}</div>` : ''}
  </div>` : ''}

  <hr class="divider" />
  <div class="footer">
    <div>شكراً لاختياركم ${escapeHtml(settings.storeName)}</div>
  </div>
  <script>window.onload = () => setTimeout(() => window.print(), 200);</script>
</body></html>`
}

export function printThermalOrder(order: Order, settings: SiteSettings, printedBy?: string) {
  if (typeof window === 'undefined') return false
  const printWindow = window.open('', '_blank', 'width=420,height=680')
  if (!printWindow) return false
  printWindow.opener = null
  printWindow.document.open()
  printWindow.document.write(buildThermalOrderHtml(order, settings, printedBy))
  printWindow.document.close()
  return true
}
