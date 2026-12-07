import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Calendar, Tag, Gift, ChevronLeft, ChevronRight, Clock } from 'lucide-react'
import type { Promotion } from '../../types'
import { getOfferRemainingLabel, isPromotionActive, formatShortDate } from '../../utils/commerce'

interface Props {
  promotions: Promotion[]
}

const AUTO_SLIDE_INTERVAL_MS = 6000

export default function PromotionBanners({ promotions }: Props) {
  // Filter only active promotions within date range
  const activePromotions = promotions.filter(isPromotionActive)

  const [activeIndex, setActiveIndex] = useState(0)
  const [isPaused, setIsPaused] = useState(false)

  const total = activePromotions.length

  useEffect(() => {
    if (activeIndex >= total) {
      setActiveIndex(0)
    }
  }, [activeIndex, total])

  useEffect(() => {
    if (total <= 1 || isPaused) return
    const timer = window.setInterval(() => {
      setActiveIndex(prev => (prev + 1) % total)
    }, AUTO_SLIDE_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [total, isPaused])

  if (total === 0) return null

  const goPrev = () => setActiveIndex(prev => (prev - 1 + total) % total)
  const goNext = () => setActiveIndex(prev => (prev + 1) % total)

  return (
    <section className="py-8">
      <div className="container">
        {/* Section Header */}
        <div className="flex items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#B2456E] text-white flex items-center justify-center shadow-[0_6px_16px_rgba(178,69,110,0.28)]">
              <Gift className="w-5 h-5 text-[#C99E82]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl sm:text-2xl font-bold text-[#B2456E] m-0">
                  عروض فيولا المميزة
                </h2>
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#DF7396] text-white">
                  لفترة محدودة
                </span>
              </div>
              <p className="text-xs text-[#855A6B] m-0 mt-0.5 font-medium">
                عروض خاصة لفترة محدودة على منتجات العناية والجمال
              </p>
            </div>
          </div>

          {total > 1 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={goPrev}
                aria-label="العرض السابق"
                className="w-9 h-9 rounded-full bg-white border border-[#EED5DF] text-[#B2456E] hover:bg-[#F7E3EA] flex items-center justify-center transition-colors shadow-xs cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="العرض التالي"
                className="w-9 h-9 rounded-full bg-white border border-[#EED5DF] text-[#B2456E] hover:bg-[#F7E3EA] flex items-center justify-center transition-colors shadow-xs cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Auto-sliding Promotions Carousel */}
        <div
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          className="relative h-64 sm:h-72 md:h-80 lg:h-[340px] rounded-[28px] overflow-hidden border border-[#EED5DF] bg-[#FBF5F6] shadow-[0_10px_30px_rgba(178,69,110,0.12)]"
        >
          {activePromotions.map((promo, idx) => {
            const isActive = idx === activeIndex
            const remainingLabel = getOfferRemainingLabel(promo.endDate)
            const CardContent = (
              <div className="group relative w-full h-full cursor-pointer">
                {/* Background Image with zoom */}
                <img
                  src={promo.imageUrl}
                  alt={promo.title}
                  className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 opacity-95"
                />

                {/* Gradient overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-[#4F1B30]/90 via-[#4F1B30]/35 to-transparent" />

                {/* Top badges */}
                <div className="absolute top-4 inset-x-4 z-10 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[#DF7396] text-white shadow-sm">
                    <Tag className="w-3.5 h-3.5" />
                    <span>عرض خاص</span>
                  </span>

                  {remainingLabel && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[#B2456E] text-white shadow-sm border border-white/20">
                      <Clock className="w-3.5 h-3.5 text-[#C99E82]" />
                      <span>{remainingLabel}</span>
                    </span>
                  )}
                </div>

                {/* Text Content Bottom */}
                <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8 z-10 flex flex-col justify-end">
                  <div className="space-y-1.5 max-w-2xl">
                    <h3 className="text-2xl sm:text-3xl font-black text-white m-0 group-hover:text-amber-200 transition-colors leading-snug">
                      {promo.title}
                    </h3>

                    {promo.description && (
                      <p className="text-white/85 text-xs sm:text-sm line-clamp-2 m-0 font-medium leading-relaxed">
                        {promo.description}
                      </p>
                    )}
                  </div>

                  {/* CTA Arrow & dates */}
                  <div className="pt-3 mt-3 border-t border-white/20 flex items-center justify-between text-white/90 text-xs">
                    <div className="flex items-center gap-2 text-[11px] text-white/85 font-semibold">
                      <Calendar className="w-3.5 h-3.5 text-amber-300" />
                      <span>ينتهي في: {formatShortDate(promo.endDate)}</span>
                      {remainingLabel && (
                        <span className="hidden sm:inline-flex items-center gap-1 text-amber-200 font-bold">
                          • {remainingLabel}
                        </span>
                      )}
                    </div>

                    <span className="inline-flex items-center gap-2 font-black text-xs text-amber-300 group-hover:translate-x-[-4px] transition-transform">
                      <span>اطّلع على العرض</span>
                      <ArrowLeft className="w-4 h-4" />
                    </span>
                  </div>
                </div>
              </div>
            )

            const slideClass = `absolute inset-0 transition-all duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isActive ? 'opacity-100 scale-100 z-10' : 'opacity-0 scale-[1.02] z-0 pointer-events-none'
            }`

            if (promo.targetLink) {
              const isExternal = promo.targetLink.startsWith('http')
              if (isExternal) {
                return (
                  <a
                    key={promo.id}
                    href={promo.targetLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${slideClass} no-underline block`}
                  >
                    {CardContent}
                  </a>
                )
              }
              return (
                <Link key={promo.id} to={promo.targetLink} className={`${slideClass} no-underline block`}>
                  {CardContent}
                </Link>
              )
            }

            return (
              <div key={promo.id} className={slideClass}>
                {CardContent}
              </div>
            )
          })}

          {/* Pagination dots */}
          {total > 1 && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 bg-black/30 backdrop-blur-xs px-3 py-1.5 rounded-full">
              {activePromotions.map((promo, i) => (
                <button
                  key={promo.id}
                  type="button"
                  onClick={() => setActiveIndex(i)}
                  aria-label={`عرض ${promo.title}`}
                  className={`h-1.5 rounded-full transition-all duration-500 ease-out cursor-pointer ${
                    i === activeIndex ? 'w-6 bg-white' : 'w-2 bg-white/50 hover:bg-white/80'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
