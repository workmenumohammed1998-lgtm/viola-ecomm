import { useEffect, useState } from 'react'

interface Props {
  src: string
  label?: string
  file?: File | null
  className?: string
}

const imageSizeCache = new Map<string, number | null>()
const SAFE_MAX_BYTES = 200 * 1024
const DANGER_MIN_BYTES = 600 * 1024

function shortName(src: string, label?: string, file?: File | null): string {
  if (file?.name) return file.name
  try {
    const value = decodeURIComponent(new URL(src, window.location.origin).pathname.split('/').pop() || '')
    if (value && value !== 'borno-logo.jpg') return value
  } catch { }
  return label || 'صورة'
}

export function formatImageBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) {
    const kb = bytes / 1024
    return `${kb >= 10 ? Math.round(kb) : kb.toFixed(1)} KB`
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function getImageSizeStatus(bytes: number) {
  if (bytes < SAFE_MAX_BYTES) {
    return {
      level: 'safe' as const,
      dotClass: 'bg-emerald-400',
      textClass: 'text-emerald-200',
      barClass: 'bg-black/65 border-transparent',
      pillClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      title: 'حجم مثالي (أقل من 200 KB)',
    }
  }
  if (bytes <= DANGER_MIN_BYTES) {
    return {
      level: 'warn' as const,
      dotClass: 'bg-amber-400',
      textClass: 'text-amber-200',
      barClass: 'bg-black/70 border-amber-400/50',
      pillClass: 'bg-amber-50 text-amber-800 border-amber-300',
      title: 'حجم مقبول (من 200 إلى 600 KB)',
    }
  }
  return {
    level: 'danger' as const,
    dotClass: 'bg-red-500',
    textClass: 'text-red-200',
    barClass: 'bg-red-950/85 border-red-400/80',
    pillClass: 'bg-red-50 text-red-700 border-red-300',
    title: 'حجم كبير / خطر (أكثر من 600 KB)',
  }
}

export function useImageSize(src: string, file?: File | null): number | null {
  const [sizeBytes, setSizeBytes] = useState<number | null>(() => {
    if (file && typeof file.size === 'number') return file.size
    if (src && imageSizeCache.has(src)) return imageSizeCache.get(src) ?? null
    return null
  })

  useEffect(() => {
    if (file && typeof file.size === 'number') {
      setSizeBytes(file.size)
      return
    }
    if (!src || src.startsWith('blob:') || src.startsWith('data:')) {
      setSizeBytes(null)
      return
    }
    if (imageSizeCache.has(src)) {
      setSizeBytes(imageSizeCache.get(src) ?? null)
      return
    }

    let cancelled = false
    const controller = new AbortController()

    void fetch(src, { method: 'HEAD', signal: controller.signal })
      .then(res => {
        if (!res.ok) return null
        const len = res.headers.get('content-length')
        const parsed = len ? Number(len) : NaN
        return Number.isFinite(parsed) && parsed > 0 ? parsed : null
      })
      .catch(() => null)
      .then(bytes => {
        if (cancelled) return
        imageSizeCache.set(src, bytes)
        setSizeBytes(bytes)
      })

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [src, file])

  return sizeBytes
}

export function ImageSizeBadge({ src, file }: { src: string; file?: File | null }) {
  const sizeBytes = useImageSize(src, file)
  if (sizeBytes === null) return null
  const status = getImageSizeStatus(sizeBytes)
  return (
    <span
      title={status.title}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-bold ${status.pillClass}`}
      dir="ltr"
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${status.dotClass}`} />
      <span>{formatImageBytes(sizeBytes)}</span>
    </span>
  )
}

export default function AdminImageInfo({ src, label, file, className = '' }: Props) {
  const [dimensions, setDimensions] = useState('')
  const sizeBytes = useImageSize(src, file)

  useEffect(() => {
    if (!src) return
    const image = new Image()
    image.onload = () => setDimensions(`${image.naturalWidth}×${image.naturalHeight}`)
    image.src = src
    return () => { image.onload = null }
  }, [src])

  if (!src) return null

  const status = sizeBytes !== null ? getImageSizeStatus(sizeBytes) : null

  return (
    <div
      title={status?.title}
      className={`absolute bottom-1 left-1 right-1 z-10 flex min-w-0 items-center justify-between gap-1 rounded-md border px-1.5 py-1 text-[8px] leading-tight text-white backdrop-blur-sm ${status ? status.barClass : 'bg-black/65 border-transparent'} ${className}`}
    >
      <span className="min-w-0 truncate" title={shortName(src, label, file)}>{shortName(src, label, file)}</span>
      <span className="shrink-0 whitespace-nowrap flex items-center gap-1 text-white/90" dir="ltr">
        <span>{dimensions || '—'}</span>
        {sizeBytes !== null && status && (
          <>
            <span>·</span>
            <span className={`inline-flex items-center gap-1 font-bold ${status.textClass}`}>
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${status.dotClass}`} />
              <span>{formatImageBytes(sizeBytes)}</span>
            </span>
          </>
        )}
      </span>
    </div>
  )
}
