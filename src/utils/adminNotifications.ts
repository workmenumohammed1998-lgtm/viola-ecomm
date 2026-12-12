import type { Order, SiteSettings } from '../types'
import { getPickupTimeRange } from './pickupTime'

const STORAGE_KEY = 'alhuda_admin_notifications_enabled'
let audioContext: AudioContext | null = null

type BrowserWindow = Window & typeof globalThis & {
  webkitAudioContext?: typeof AudioContext
}

function canUseBrowserNotifications() {
  return typeof window !== 'undefined' && 'Notification' in window
}

export function areAdminNotificationsEnabled() {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

function getAudioContext() {
  if (typeof window === 'undefined') return null
  const AudioContextConstructor = window.AudioContext ?? (window as BrowserWindow).webkitAudioContext
  if (!AudioContextConstructor) return null
  audioContext ??= new AudioContextConstructor()
  return audioContext
}

function playNotificationSound() {
  const context = getAudioContext()
  if (!context) return
  if (context.state === 'suspended') void context.resume()

  const now = context.currentTime
  const gain = context.createGain()
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(0.16, now + 0.025)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42)
  gain.connect(context.destination)

  const oscillator = context.createOscillator()
  oscillator.type = 'sine'
  oscillator.frequency.setValueAtTime(740, now)
  oscillator.frequency.setValueAtTime(980, now + 0.18)
  oscillator.connect(gain)
  oscillator.start(now)
  oscillator.stop(now + 0.45)
}

async function showMobileOrBrowserNotification(title: string, options: NotificationOptions & { vibrate?: number[] }) {
  if (!canUseBrowserNotifications() || Notification.permission !== 'granted') return

  // Prefer ServiceWorkerRegistration.showNotification so Android/PWA mobile browsers
  // reliably display native OS notifications even when the tab is backgrounded.
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const registration = await navigator.serviceWorker.ready
      if (registration && typeof registration.showNotification === 'function') {
        await registration.showNotification(title, options)
        return
      }
    } catch (swErr) {
      console.warn('ServiceWorker showNotification fallback to Notification API:', swErr)
    }
  }

  try {
    const notification = new Notification(title, options)
    notification.onclick = () => {
      try {
        window.focus()
        if (!window.location.pathname.startsWith('/admin/orders')) {
          window.location.href = '/admin/orders'
        }
        notification.close()
      } catch {}
    }
  } catch (error) {
    console.warn('Admin order notification failed:', error)
  }
}

export async function enableAdminNotifications() {
  try {
    localStorage.setItem(STORAGE_KEY, 'true')
  } catch {
    // The sound can still work when storage is unavailable.
  }

  const context = getAudioContext()
  if (context?.state === 'suspended') await context.resume()

  let browserNotifications = false
  if (canUseBrowserNotifications()) {
    try {
      const permission = await Notification.requestPermission()
      browserNotifications = permission === 'granted'
      if (browserNotifications) {
        void showMobileOrBrowserNotification('🔔 تم تفعيل تنبيهات الطلبات', {
          body: 'ستصلك إشعارات فورية على هذا الجهاز عند وصول أي طلب أو إشعار دفع جديد.',
          tag: 'admin-notifications-enabled',
          icon: '/viola-logo.png',
          badge: '/viola-logo.png',
          dir: 'rtl',
          lang: 'ar',
        })
      }
    } catch (error) {
      console.warn('Admin notification permission failed:', error)
    }
  }

  return { browserNotifications, sound: Boolean(context) }
}

export function disableAdminNotifications() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignore storage failures.
  }
}

export function notifyNewOrder(order: Order, settings?: SiteSettings) {
  if (areAdminNotificationsEnabled() && canUseBrowserNotifications() && Notification.permission === 'granted') {
    const storeName = settings?.storeName || 'متجر فيولا'
    const itemCount = order.itemsCount || order.items.reduce((sum, item) => sum + (item.quantity ?? 1), 0)
    const hasReceipt = Boolean(order.paymentReceiptUrl)

    void showMobileOrBrowserNotification(`${hasReceipt ? '🚨 إشعار دفع جديد! ' : '🛍️ '}طلب جديد من ${storeName}`, {
      body: `${order.customer} • ${itemCount} قطعة • ${order.total} ₪${hasReceipt ? '\n⚠️ يتطلب التحقق من إشعار الدفع' : ''}`,
      tag: `order-${order.id}`,
      icon: '/viola-logo.png',
      badge: '/viola-logo.png',
      vibrate: [200, 100, 200],
      requireInteraction: hasReceipt,
      dir: 'rtl',
      lang: 'ar',
      data: { url: '/admin/orders' },
    })
  }

  playNotificationSound()
}

/**
 * Sends a rich, immediate mobile push alert to the admin's phone via Telegram Bot.
 * Works even when the admin's browser is completely closed.
 */
export async function sendTelegramOrderAlert(order: Order, settings: SiteSettings): Promise<boolean> {
  const token = settings.telegramBotToken?.trim()
  const chatId = settings.telegramChatId?.trim()

  if (!token || !chatId || settings.telegramNotificationsEnabled === false) {
    return false
  }

  const storeName = settings.storeName || 'متجر فيولا'
  const displayId = order.id.slice(0, 8).toUpperCase()
  const hasReceipt = Boolean(order.paymentReceiptUrl)
  const itemsText = order.items
    .map(i => `• <b>${escapeHtml(i.productName)}</b> ${i.variantTitle ? `(${escapeHtml(i.variantTitle)})` : ''} × ${i.quantity || 1} [${(i.price * (i.quantity || 1))} ₪]`)
    .join('\n')

  let message = `🛒 <b>طلب جديد من ${escapeHtml(storeName)}</b>\n`
  message += `━━━━━━━━━━━━━━━━━━━━━\n`
  message += `🆔 <b>رقم الطلب:</b> <code>#${displayId}</code>\n`
  message += `👤 <b>العميل:</b> ${escapeHtml(order.customer)}\n`
  message += `📞 <b>رقم الجوال:</b> <a href="tel:${escapeHtml(order.phone || '')}">${escapeHtml(order.phone || 'غير محدد')}</a>\n`
  if (order.city || order.address) {
    message += `📍 <b>العنوان:</b> ${escapeHtml(order.city || '')} ${order.address ? `— ${escapeHtml(order.address)}` : ''}\n`
  }
  message += `💰 <b>المبلغ الإجمالي:</b> <b>${order.total} ₪</b> (${order.itemsCount || order.items.length} قطع)\n`
  message += `💳 <b>طريقة الدفع:</b> ${escapeHtml(order.paymentMethodLabel || 'عند الاستلام')}\n`

  if (hasReceipt) {
    message += `\n🚨 <b>تنبيه عاجل: تم إرفاق سند / إشعار تحويل بنكي أو محفظة!</b>\n`
    message += `⚠️ <b>يرجى فتح الصورة والتحقق من وصول المبلغ إلى الحساب قبل التأكيد.</b>\n`
    message += `📎 <a href="${escapeHtml(order.paymentReceiptUrl!)}">اضغط هنا لفتح صورة إشعار الدفع</a>\n`
  } else {
    message += `💵 <i>الدفع عند الاستلام أو بانتظار السند</i>\n`
  }

  if (order.deliveryNotes) {
    message += `\n📝 <b>ملاحظات العميل:</b>\n<i>${escapeHtml(order.deliveryNotes)}</i>\n`
  }
  if (order.fulfillmentMethod === 'pickup') {
    message += `\n🏬 <b>طريقة الاستلام:</b> استلام من المعرض${order.pickupAt ? `\n🕒 <b>الموعد:</b> ${escapeHtml(`${order.pickupAt.split('T')[0]} — ${getPickupTimeRange(order.pickupAt.split('T')[1])}`)}` : ''}\n`
  }

  message += `\n📦 <b>الأصناف المطلوبة:</b>\n${itemsText}\n`
  message += `\n⏰ <i>${new Date(order.createdAt).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })}</i>`

  // Try sending as photo if receipt URL is provided and looks like an image
  if (hasReceipt && isImageUrl(order.paymentReceiptUrl!)) {
    try {
      const photoRes = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          photo: order.paymentReceiptUrl,
          caption: message.length > 1024 ? message.slice(0, 1020) + '...' : message,
          parse_mode: 'HTML',
        }),
      })
      const data = await photoRes.json()
      if (data.ok) return true
    } catch {
      // Fall through to sendMessage
    }
  }

  // Fallback to text message
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: 'HTML',
        disable_web_page_preview: false,
      }),
    })
    const data = await res.json()
    return Boolean(data.ok)
  } catch (err) {
    console.error('Failed to send Telegram admin notification:', err)
    return false
  }
}

/**
 * Sends a test notification to verify the Telegram Bot credentials.
 */
export async function sendTestTelegramNotification(token: string, chatId: string, storeName = 'متجر فيولا'): Promise<{ success: boolean; message: string }> {
  const cleanToken = token.trim()
  const cleanChatId = chatId.trim()

  if (!cleanToken || !cleanChatId) {
    return { success: false, message: 'يرجى إدخال رمز البوت (Bot Token) ومعرف المحادثة (Chat ID).' }
  }

  const testText = `🔔 <b>تجربة إشعار ناجحة من ${escapeHtml(storeName)}!</b>\n\nتم ربط إشعارات جوال الأدمن بنجاح.\nستصلك إشعارات فورية على هاتفك المحمول عند كل طلب جديد مع تفاصيل سند الدفع وصورته مباشرة. 🎉`

  try {
    const res = await fetch(`https://api.telegram.org/bot${cleanToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: cleanChatId,
        text: testText,
        parse_mode: 'HTML',
      }),
    })
    const data = await res.json()
    if (data.ok) {
      return { success: true, message: 'تم إرسال إشعار تجريبي إلى حسابك على تيليجرام بنجاح! تفقد جوالك الآن.' }
    }
    return { success: false, message: `فشل الإرسال: ${data.description || 'تأكد من صحة الرمز والمعرف ومن أنك بدأت المحادثة مع البوت (/start).'}` }
  } catch (err: any) {
    return { success: false, message: `تعذر الاتصال بـ Telegram API: ${err?.message || err}` }
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function isImageUrl(url: string): boolean {
  return /\.(jpeg|jpg|gif|png|webp)($|\?)/i.test(url) || url.includes('/storage/v1/object/public/')
}

