import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { WifiOff, Wifi, RefreshCw, X } from 'lucide-react'
import { flushOfflineQueue, reportNetworkOnline, useOfflineStatus } from '../../utils/offlineSync'

interface Props {
  onReconnect?: () => void
}

export default function OfflineBanner({ onReconnect }: Props) {
  const { pathname } = useLocation()
  const isAdmin = pathname.startsWith('/admin')
  const { isOnline, pendingCount, isSyncing, queue } = useOfflineStatus()
  const relevantPendingCount = isAdmin
    ? pendingCount
    : queue.filter(item => item.type === 'store_order_create').length
  const wasOfflineRef = useRef(!isOnline)
  const onReconnectRef = useRef(onReconnect)
  const [showRestored, setShowRestored] = useState(false)

  useEffect(() => {
    onReconnectRef.current = onReconnect
  }, [onReconnect])

  useEffect(() => {
    if (!isOnline) {
      wasOfflineRef.current = true
      setShowRestored(false)
      return
    }
    if (wasOfflineRef.current) {
      wasOfflineRef.current = false
      setShowRestored(true)
      onReconnectRef.current?.()
    }
  }, [isOnline])

  useEffect(() => {
    if (!showRestored) return
    const timer = window.setTimeout(() => setShowRestored(false), 4000)
    return () => window.clearTimeout(timer)
  }, [showRestored])

  function handleRetry() {
    if (typeof navigator !== 'undefined' && navigator.onLine) {
      reportNetworkOnline(true)
      void flushOfflineQueue()
      onReconnect?.()
    }
  }

  if (isOnline && !showRestored && relevantPendingCount === 0) return null

  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-md z-50 pointer-events-none animate-fade-in">
      {!isOnline ? (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-auto rounded-2xl bg-[#4F1B30] text-white border border-[#B2456E]/40 shadow-2xl px-4 py-3 flex items-center gap-3"
        >
          <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0">
            <WifiOff className="w-4 h-4" />
          </div>
          <div className="flex-1 min-w-0 text-right">
            <p className="text-xs font-bold m-0 text-white">أنت غير متصل بالإنترنت</p>
            <p className="text-[11px] text-white/75 m-0 mt-0.5 leading-snug">
              {isAdmin
                ? (relevantPendingCount > 0
                    ? `توجد ${relevantPendingCount} عمليات إدارية محفوظة محلياً وستُزامن فور عودة الاتصال.`
                    : 'أنت تعمل في وضع الأوفلاين — تعديلاتك محفوظة محلياً وستُرفع تلقائياً عند عودة الاتصال.')
                : (relevantPendingCount > 0
                    ? `تم حفظ ${relevantPendingCount} طلب محلياً وسيُرسل فور عودة الاتصال.`
                    : 'يمكنك تصفح المنتجات المحفوظة، وسيُرسل أي طلب تلقائياً عند عودة الاتصال.')}
            </p>
          </div>
          <button
            type="button"
            onClick={handleRetry}
            className="shrink-0 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
            title="تحقق من الاتصال"
          >
            <RefreshCw className="w-3 h-3" />
            <span>تحديث</span>
          </button>
        </div>
      ) : (isSyncing && relevantPendingCount > 0) || relevantPendingCount > 0 ? (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-auto rounded-2xl bg-blue-950 text-white border border-blue-400/30 shadow-2xl px-4 py-3 flex items-center gap-3"
        >
          <RefreshCw className="w-4 h-4 text-blue-300 animate-spin shrink-0" />
          <p className="text-xs font-bold m-0">
            {isAdmin
              ? `جاري مزامنة ${relevantPendingCount} عمليات محفوظة...`
              : 'جاري إرسال طلبك المحفوظ تلقائياً...'}
          </p>
        </div>
      ) : showRestored ? (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-auto rounded-2xl bg-emerald-700 text-white border border-emerald-400/30 shadow-2xl px-4 py-3 flex items-center gap-3"
        >
          <Wifi className="w-4 h-4 text-emerald-200 shrink-0" />
          <p className="text-xs font-bold m-0 flex-1">تمت استعادة الاتصال بالإنترنت وتحديث المتجر ✓</p>
          <button
            type="button"
            onClick={() => setShowRestored(false)}
            className="w-6 h-6 rounded-lg hover:bg-white/20 flex items-center justify-center text-white/80 hover:text-white transition-colors cursor-pointer shrink-0"
            aria-label="إغلاق"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : null}
    </div>
  )
}
