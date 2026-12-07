import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AlertCircle, X } from 'lucide-react'
import { registerModal } from '../../utils/modalErrorBus'

interface Props {
  onClose: () => void
  children: React.ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl'
  className?: string
  showDefaultClose?: boolean
  /** When true, removes default overflow-y-auto so the caller can manage header/body/footer layout internally */
  structured?: boolean
}

export default function Modal({
  onClose,
  children,
  size = 'md',
  className = '',
  showDefaultClose = false,
  structured = false,
}: Props) {
  const modalId = useId()
  const ref = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  const [modalError, setModalError] = useState<string | null>(null)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    return registerModal(modalId, (message) => {
      setModalError(message)
      if (!structured) {
        ref.current?.scrollTo({ top: 0, behavior: 'smooth' })
      }
    })
  }, [modalId, structured])

  useEffect(() => {
    if (!modalError) return
    const timer = window.setTimeout(() => setModalError(null), 8000)
    return () => window.clearTimeout(timer)
  }, [modalError])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current()
    }
    const previousOverflow = document.body.style.overflow
    const previousPaddingInlineEnd = document.body.style.paddingInlineEnd
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth

    document.addEventListener('keydown', handler)
    // Keep the page from moving behind the dialog without causing a horizontal
    // layout shift when the browser scrollbar disappears.
    document.body.style.overflow = 'hidden'
    if (scrollbarWidth > 0) document.body.style.paddingInlineEnd = `${scrollbarWidth}px`
    ref.current?.focus()

    return () => {
      document.removeEventListener('keydown', handler)
      document.body.style.overflow = previousOverflow
      document.body.style.paddingInlineEnd = previousPaddingInlineEnd
    }
  }, [])

  const maxW = {
    sm: 'max-w-md',
    md: 'max-w-2xl',
    lg: 'max-w-4xl',
    xl: 'max-w-5xl',
    '2xl': 'max-w-6xl',
  }[size]

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-3 sm:p-6 backdrop-blur-xs animate-fade-in"
      onClick={e => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={ref}
        tabIndex={-1}
        className={`relative max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-3rem)] w-full ${maxW} ${structured ? 'flex flex-col overflow-hidden' : 'overflow-y-auto overscroll-contain'} rounded-2xl sm:rounded-3xl bg-white border border-[#EED5DF] shadow-2xl animate-scale-in outline-none text-[#4F1B30] ${className}`}
        role="dialog"
        aria-modal="true"
        onClick={e => e.stopPropagation()}
      >
        {showDefaultClose && (
          <button
            onClick={onClose}
            className="absolute top-4 left-4 z-20 w-9 h-9 rounded-full flex items-center justify-center bg-white/90 hover:bg-[#F7E3EA] text-[#855A6B] hover:text-[#B2456E] border border-[#EED5DF] transition-colors shadow-xs"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        )}
        {modalError && (
          <div
            role="alert"
            className={`${structured ? 'shrink-0' : 'sticky top-0'} z-30 flex items-center gap-3 px-4 py-3 bg-[#FFF5F6] border-b border-rose-200 text-[#8B0000] text-xs sm:text-sm font-bold animate-fade-in`}
          >
            <AlertCircle className="w-5 h-5 text-[#B2456E] shrink-0" />
            <p className="flex-1 m-0 leading-snug">{modalError}</p>
            <button
              type="button"
              onClick={() => setModalError(null)}
              className="w-7 h-7 rounded-lg hover:bg-rose-100 flex items-center justify-center text-[#855A6B] hover:text-[#B2456E] transition-colors shrink-0 cursor-pointer"
              aria-label="إغلاق رسالة الخطأ"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        {children}
      </div>
    </div>,
    document.body,
  )
}
