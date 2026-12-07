import { useEffect } from 'react'
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react'
import type { Toast } from '../../types'

interface Props {
  toasts: Toast[]
  dismiss: (id: string) => void
}

export default function ToastContainer({ toasts, dismiss }: Props) {
  return (
    <div
      className="fixed bottom-6 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-md z-50 flex flex-col gap-3 pointer-events-none"
      role="region"
      aria-live="polite"
    >
      {toasts.map(t => (
        <ToastItem key={t.id} toast={t} onDismiss={() => dismiss(t.id)} />
      ))}
    </div>
  )
}

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onDismiss, 3200)
    return () => clearTimeout(timer)
  }, [onDismiss])

  const isSuccess = toast.type === 'success'
  const isError = toast.type === 'error'

  // Viola visual identity color tokens per type
  const bg = isSuccess
    ? 'bg-[#B2456E]'          // Viola primary mauve-berry
    : isError
    ? 'bg-[#4F1B30]'          // Viola deep plum
    : 'bg-[#943459]'          // Viola rich berry (info)

  const border = isSuccess
    ? 'border-[#DF7396]/50'
    : isError
    ? 'border-[#DF7396]/40'
    : 'border-[#C99E82]/50'

  const iconColor = isSuccess
    ? 'text-[#F7C6D5]'
    : isError
    ? 'text-[#F7C6D5]'
    : 'text-[#F3E2D5]'

  return (
    <div
      className={`pointer-events-auto animate-slide-up flex items-center gap-3 px-5 py-3.5 rounded-full shadow-[0_10px_30px_rgba(178,69,110,0.28)] backdrop-blur-md text-xs sm:text-sm font-semibold border transition-all ${bg} ${border}`}
    >
      {isSuccess && <CheckCircle2 className={`w-5 h-5 shrink-0 ${iconColor}`} />}
      {isError   && <AlertCircle  className={`w-5 h-5 shrink-0 ${iconColor}`} />}
      {!isSuccess && !isError && <Info className={`w-5 h-5 shrink-0 ${iconColor}`} />}

      <p className="flex-1 leading-snug m-0 text-white">{toast.message}</p>

      <button
        onClick={onDismiss}
        className="w-6 h-6 rounded-lg hover:bg-white/20 flex items-center justify-center text-white/70 hover:text-white transition-colors cursor-pointer"
        aria-label="إغلاق التنبيه"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  )
}
