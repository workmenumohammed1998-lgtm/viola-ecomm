import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, MessageSquarePlus, Quote, Sparkles } from 'lucide-react'
import type { CustomerReview } from '../../types'
import ReviewModal, { StarRatingDisplay } from './ReviewModal'

interface Props {
  reviews?: CustomerReview[]
}

const ACCENTS = [
  'from-[#B2456E] to-[#943459]',
  'from-[#DF7396] to-[#B2456E]',
  'from-[#C99E82] to-[#B2456E]',
]

const AUTO_SLIDE_MS = 4000

export default function Testimonials({ reviews = [] }: Props) {
  const visibleReviews = reviews.filter(r => r.isVisible)
  const [modalOpen, setModalOpen] = useState(false)
  const [mobileIdx, setMobileIdx] = useState(0)
  const touchStartX = useRef<number | null>(null)

  useEffect(() => {
    if (mobileIdx >= visibleReviews.length) {
      setMobileIdx(0)
    }
  }, [mobileIdx, visibleReviews.length])

  useEffect(() => {
    if (visibleReviews.length <= 1) return
    const timer = window.setInterval(() => {
      setMobileIdx(prev => (prev + 1) % visibleReviews.length)
    }, AUTO_SLIDE_MS)
    return () => window.clearInterval(timer)
  }, [visibleReviews.length])

  function handleTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0]?.clientX ?? null
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (visibleReviews.length <= 1 || touchStartX.current === null) return
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current
    const diff = endX - touchStartX.current
    if (Math.abs(diff) > 36) {
      setMobileIdx(prev =>
        diff > 0
          ? (prev + 1) % visibleReviews.length
          : (prev - 1 + visibleReviews.length) % visibleReviews.length,
      )
    }
    touchStartX.current = null
  }

  return (
    <section className="relative py-10 md:py-14 lg:py-20 overflow-hidden" id="reviews">
      <div className="container relative">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6 md:mb-10 lg:mb-12">
          <div className="max-w-2xl">
            <div className="eyebrow">
              <Sparkles className="w-3.5 h-3.5 text-[#C99E82]" />
              <span>تجارب جميلة</span>
            </div>
            <h2 className="text-xl sm:text-3xl lg:text-4xl font-bold text-[#4F1B30] mt-2 mb-1.5 tracking-tight">
              ماذا تقول <span className="text-[#DF7396]">عميلات فيولا</span>؟
            </h2>
            <p className="text-xs sm:text-sm text-[#855A6B] leading-relaxed m-0 font-medium">
              آراء وتجارب حقيقية مع منتجات فيولا للعناية الطبيعية والتجميل.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="btn-primary text-xs sm:text-sm shrink-0 self-start md:self-auto"
          >
            <MessageSquarePlus className="w-4 h-4" />
            <span>شاركينا رأيك وتقييمك</span>
          </button>
        </div>

        {visibleReviews.length === 0 ? (
          <div className="rounded-[28px] border border-dashed border-[#EED5DF] bg-[#FBF5F6] px-5 py-7 sm:px-8 sm:py-8 text-center flex flex-col items-center gap-3.5 shadow-[0_10px_30px_rgba(178,69,110,0.08)]">
            <p className="text-sm font-bold leading-relaxed text-[#4F1B30] m-0 max-w-xl">كوني أول من يشاركنا رأيه وتجربته مع متجر فيولا</p>
            <p className="text-xs leading-relaxed text-[#855A6B] m-0 max-w-lg">رأيك يسعدنا ويساعد الأخريات في اختيار روتين العناية الأنسب لجمالهن.</p>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="btn-primary mt-1 text-xs"
            >
              <MessageSquarePlus className="w-4 h-4" />
              <span>أضيفي تقييمك الآن</span>
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Grid */}
            <div className="hidden md:grid md:grid-cols-3 gap-5">
              {visibleReviews.map((review, index) => {
                const accent = ACCENTS[index % ACCENTS.length]
                const initials = review.customerName.trim().charAt(0) || 'ع'
                return (
                  <article
                    key={review.id}
                    className="group relative rounded-3xl border border-[#EED5DF] bg-[#FBF5F6] p-6 overflow-hidden hover:border-[#B2456E]/40 hover:bg-white hover:shadow-lg transition-all duration-300 flex flex-col"
                  >
                    <div className={`absolute top-0 right-0 left-0 h-1 bg-gradient-to-l ${accent}`} />
                    <Quote className="w-7 h-7 text-[#B2456E]/25 mb-3" />

                    <div className="flex items-center justify-between gap-2 mb-3">
                      <StarRatingDisplay rating={review.rating} />
                      <span className="text-[11px] font-mono font-black text-[#B2456E] bg-white px-2 py-0.5 rounded-full border border-[#EED5DF]" dir="ltr">
                        {review.rating}
                      </span>
                    </div>

                    <p className="text-xs sm:text-[13px] text-[#4F1B30] leading-relaxed m-0 mb-6 font-medium flex-1">
                      “{review.comment}”
                    </p>

                    <div className="flex items-center gap-3 pt-4 border-t border-[#EED5DF]">
                      <div className={`w-10 h-10 rounded-2xl bg-gradient-to-br ${accent} text-white font-black text-sm flex items-center justify-center shrink-0 shadow-xs`}>
                        {initials}
                      </div>
                      <div>
                        <p className="text-xs font-bold text-[#4F1B30] m-0">{review.customerName}</p>
                        <p className="text-[10px] text-[#855A6B] m-0 mt-0.5 font-medium">
                          {review.city ? `${review.city} — فلسطين` : 'عميل متجر فيولا'}
                        </p>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>

            {/* Mobile Carousel (same UX as Promotions) */}
            <div className="md:hidden">
              <div
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
                className="relative overflow-hidden rounded-3xl border border-[#EED5DF] bg-[#FBF5F6] shadow-xs"
              >
                <div className="relative min-h-[210px]">
                  {visibleReviews.map((review, index) => {
                    const isActive = index === mobileIdx
                    const accent = ACCENTS[index % ACCENTS.length]
                    const initials = review.customerName.trim().charAt(0) || 'ع'
                    return (
                      <article
                        key={review.id}
                        className={`p-5 pb-10 flex flex-col justify-between transition-opacity duration-500 ${
                          isActive ? 'relative opacity-100 z-10' : 'absolute inset-0 opacity-0 z-0 pointer-events-none'
                        }`}
                      >
                        <div className={`absolute top-0 right-0 left-0 h-1 bg-gradient-to-l ${accent}`} />
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-2.5">
                            <StarRatingDisplay rating={review.rating} />
                            <span className="text-[11px] font-mono font-black text-[#B2456E] bg-white px-2 py-0.5 rounded-full border border-[#EED5DF]" dir="ltr">
                              {review.rating} / 5
                            </span>
                          </div>
                          <p className="text-xs text-[#4F1B30] leading-relaxed m-0 mb-4 font-medium line-clamp-4">
                            “{review.comment}”
                          </p>
                        </div>

                        <div className="flex items-center gap-2.5 pt-3 border-t border-[#EED5DF]">
                          <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${accent} text-white font-black text-xs flex items-center justify-center shrink-0`}>
                            {initials}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#4F1B30] m-0 truncate">{review.customerName}</p>
                            <p className="text-[10px] text-[#855A6B] m-0 font-medium truncate">
                              {review.city ? `${review.city} — فلسطين` : 'عميل متجر فيولا'}
                            </p>
                          </div>
                        </div>
                      </article>
                    )
                  })}
                </div>

                {visibleReviews.length > 1 && (
                  <div className="absolute bottom-3 inset-x-4 z-20 flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      {visibleReviews.map((r, i) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => setMobileIdx(i)}
                          aria-label={`عرض تقييم ${i + 1}`}
                          className={`h-1.5 rounded-full transition-all cursor-pointer ${
                            i === mobileIdx ? 'w-5 bg-[#B2456E]' : 'w-1.5 bg-[#B2456E]/25'
                          }`}
                        />
                      ))}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setMobileIdx(prev => (prev - 1 + visibleReviews.length) % visibleReviews.length)}
                        className="w-6 h-6 rounded-full bg-white border border-[#EED5DF] text-[#855A6B] flex items-center justify-center cursor-pointer"
                        aria-label="السابق"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setMobileIdx(prev => (prev + 1) % visibleReviews.length)}
                        className="w-6 h-6 rounded-full bg-white border border-[#EED5DF] text-[#855A6B] flex items-center justify-center cursor-pointer"
                        aria-label="التالي"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {modalOpen && <ReviewModal onClose={() => setModalOpen(false)} />}
    </section>
  )
}
