import { useState } from 'react'
import { CheckCircle2, Loader2, Sparkles, Star, X } from 'lucide-react'
import Modal from '../ui/Modal'
import { addReview } from '../../dataService'

interface StarRatingDisplayProps {
  rating: number
  sizeClass?: string
}

/**
 * Renders 5 stars with support for half-star ratings (e.g. 4.5).
 */
export function StarRatingDisplay({ rating, sizeClass = 'w-4 h-4' }: StarRatingDisplayProps) {
  return (
    <div className="inline-flex items-center gap-0.5" dir="ltr" aria-label={`تقييم ${rating} من 5`}>
      {[1, 2, 3, 4, 5].map(star => {
        const fill = Math.max(0, Math.min(1, rating - (star - 1)))
        return (
          <span key={star} className={`relative inline-block ${sizeClass}`}>
            <Star className={`${sizeClass} text-[#E8D5D8]`} aria-hidden="true" />
            {fill > 0 && (
              <span
                className="absolute inset-y-0 left-0 overflow-hidden"
                style={{ width: `${fill * 100}%` }}
              >
                <Star className={`${sizeClass} text-[#C99E82] fill-[#C99E82]`} aria-hidden="true" />
              </span>
            )}
          </span>
        )
      })}
    </div>
  )
}

interface ReviewModalProps {
  onClose: () => void
  initialName?: string
  initialCity?: string
  orderId?: string
  onSubmitted?: () => void
}

const RATING_LABELS: Record<number, string> = {
  0.5: 'يحتاج لتحسين كبير',
  1: 'غير راضٍ',
  1.5: 'أقل من المتوسط',
  2: 'مقبول',
  2.5: 'متوسط',
  3: 'جيد',
  3.5: 'جيد جداً',
  4: 'ممتاز',
  4.5: 'رائع جداً',
  5: 'تجربة استثنائية!',
}

export default function ReviewModal({
  onClose,
  initialName = '',
  initialCity = '',
  orderId,
  onSubmitted,
}: ReviewModalProps) {
  const [customerName, setCustomerName] = useState(initialName)
  const [city, setCity] = useState(initialCity)
  const [rating, setRating] = useState<number>(5)
  const [hoverRating, setHoverRating] = useState<number | null>(null)
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)

  const displayRating = hoverRating ?? rating

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (customerName.trim().length < 2) {
      setError('يرجى كتابة اسمك الكريم')
      return
    }
    if (comment.trim().length < 5) {
      setError('يرجى كتابة رأيك وتجربتك (5 أحرف على الأقل)')
      return
    }

    setSubmitting(true)
    setError('')
    try {
      await addReview({
        customerName,
        city,
        rating,
        comment,
        orderId,
      })
      setSubmitted(true)
      onSubmitted?.()
    } catch (err) {
      console.error('Submit review failed:', err)
      setError('تعذر إرسال التقييم الآن. يرجى المحاولة مرة أخرى.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal onClose={onClose} size="md" className="p-0 overflow-hidden">
      <div className="bg-gradient-to-l from-[#B2456E] to-[#9E162C] text-white px-5 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-[#C99E82]" />
          <h3 className="text-base font-black m-0">شاركنا رأيك وتجربتك</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-8 h-8 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
          aria-label="إغلاق"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {submitted ? (
        <div className="p-7 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <div className="space-y-1.5">
            <h4 className="text-lg font-black text-[#4F1B30] m-0">شكراً لتقييمك الجميل!</h4>
            <p className="text-xs text-[#855A6B] leading-relaxed m-0">
              تم استلام رأيك بنجاح ({rating} من 5)، وسيتم مراجعته وتفعيله للعرض في المتجر قريباً.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-full py-3 rounded-2xl bg-[#B2456E] hover:bg-[#943459] text-white text-xs font-bold transition-colors cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 text-right">
          {/* Interactive Half-Star Selector */}
          <div className="rounded-2xl bg-[#FBF5F6] border border-[#EED5DF] p-4 text-center space-y-2">
            <span className="text-xs font-bold text-[#4F1B30] block">كم نجمة تمنح تجربتك؟ (يدعم أنصاف النجوم)</span>
            <div
              className="flex items-center justify-center gap-1.5 py-1"
              dir="ltr"
              onMouseLeave={() => setHoverRating(null)}
            >
              {[1, 2, 3, 4, 5].map(star => {
                const halfVal = star - 0.5
                const fullVal = star
                const fill = Math.max(0, Math.min(1, displayRating - (star - 1)))
                return (
                  <div key={star} className="relative w-9 h-9 cursor-pointer select-none">
                    <Star className="w-9 h-9 text-[#E8D5D8]" aria-hidden="true" />
                    {fill > 0 && (
                      <span
                        className="absolute inset-y-0 left-0 overflow-hidden pointer-events-none"
                        style={{ width: `${fill * 100}%` }}
                      >
                        <Star className="w-9 h-9 text-[#C99E82] fill-[#C99E82]" aria-hidden="true" />
                      </span>
                    )}
                    {/* Left half = star - 0.5 */}
                    <button
                      type="button"
                      onMouseEnter={() => setHoverRating(halfVal)}
                      onClick={() => setRating(halfVal)}
                      className="absolute inset-y-0 left-0 w-1/2 opacity-0 cursor-pointer"
                      aria-label={`تقييم ${halfVal} من 5`}
                    />
                    {/* Right half = star */}
                    <button
                      type="button"
                      onMouseEnter={() => setHoverRating(fullVal)}
                      onClick={() => setRating(fullVal)}
                      className="absolute inset-y-0 right-0 w-1/2 opacity-0 cursor-pointer"
                      aria-label={`تقييم ${fullVal} من 5`}
                    />
                  </div>
                )
              })}
            </div>
            <div className="flex items-center justify-center gap-2 text-xs">
              <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#EED5DF] font-mono font-black text-[#B2456E]" dir="ltr">
                {displayRating} / 5
              </span>
              <span className="font-bold text-[#855A6B]">{RATING_LABELS[displayRating] || ''}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#4F1B30] mb-1.5">
                الاسم الكريم <span className="text-[#B2456E]">*</span>
              </label>
              <input
                type="text"
                value={customerName}
                onChange={e => setCustomerName(e.target.value)}
                placeholder="مثال: سارة أحمد"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EED5DF] bg-[#FBF5F6]/60 focus:bg-white focus:border-[#B2456E] focus:outline-none text-xs"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#4F1B30] mb-1.5">المدينة (اختياري)</label>
              <input
                type="text"
                value={city}
                onChange={e => setCity(e.target.value)}
                placeholder="مثال: غزة، رام الله..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EED5DF] bg-[#FBF5F6]/60 focus:bg-white focus:border-[#B2456E] focus:outline-none text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#4F1B30] mb-1.5">
              رأيك وتجربتك <span className="text-[#B2456E]">*</span>
            </label>
            <textarea
              rows={3}
              value={comment}
              onChange={e => setComment(e.target.value)}
              placeholder="احكِ لنا عن جودة الهدية، التغليف، وسرعة التوصيل..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#EED5DF] bg-[#FBF5F6]/60 focus:bg-white focus:border-[#B2456E] focus:outline-none text-xs resize-none"
              required
            />
          </div>

          {error && (
            <p className="text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2 m-0">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-2xl bg-[#B2456E] hover:bg-[#943459] disabled:opacity-60 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{submitting ? 'جاري إرسال التقييم...' : 'إرسال التقييم'}</span>
          </button>
        </form>
      )}
    </Modal>
  )
}
