import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, Tag, ArrowLeft, Clock } from 'lucide-react'
import type { Promotion } from '../../types'
import { getOfferRemainingLabel, isPromotionActive, formatShortDate } from '../../utils/commerce'
import { BRAND } from '../../utils/brand'

interface Props {
  promotions?: Promotion[]
}

const AUTO_SLIDE_INTERVAL_MS = 5000

export default function MobileStoreHero({ promotions = [] }: Props) {
  const activePromotions = promotions.filter(isPromotionActive)

  const totalSlides = 1 + activePromotions.length
  const [activeIndex, setActiveIndex] = useState(0)
  const touchStartX = useRef<number | null>(null)

  useEffect(() => {
    if (activeIndex >= totalSlides) {
      setActiveIndex(0)
    }
  }, [activeIndex, totalSlides])

  useEffect(() => {
    if (totalSlides <= 1) return
    const timer = window.setInterval(() => {
      setActiveIndex(prev => (prev + 1) % totalSlides)
    }, AUTO_SLIDE_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [totalSlides])

  function handleTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0]?.clientX ?? null
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (totalSlides <= 1 || touchStartX.current === null) return
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current
    const diff = endX - touchStartX.current
    if (Math.abs(diff) > 36) {
      setActiveIndex(prev => (diff > 0 ? (prev + 1) % totalSlides : (prev - 1 + totalSlides) % totalSlides))
    }
    touchStartX.current = null
  }

  return (
    <section className="md:hidden pt-3 pb-2" aria-label="هوية فيولا والعروض">
      <div className="container">
        {/* Mini Hero Card (without duplicate category circles — ProductGrid below shows the unified categories) */}
        <div
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="relative h-[196px] rounded-[24px] overflow-hidden border border-[#EED5DF] shadow-[0_10px_28px_rgba(178,69,110,0.14)]"
          style={{ background: 'linear-gradient(135deg, #FDE7F0 0%, #F7C6D5 55%, #F3A1C0 100%)' }}
        >
          {/* Slide 0: Viola Pink Hero */}
          <div
            className={`absolute inset-0 p-4 flex items-center justify-between gap-3 transition-all duration-700 ease-[cubic-bezier(0.22,0.61,0.36,1)] ${
              activeIndex === 0 ? 'opacity-100 scale-100 z-10' : 'opacity-0 scale-[1.02] z-0 pointer-events-none'
            }`}
          >
            <div className="flex-1 min-w-0 text-right z-10">
              <h1 className="text-[22px] leading-[1.2] font-extrabold text-[#B2456E] m-0">
                جمالك ..
                <br />
                بلمسة من الطبيعة
              </h1>
              <p className="text-[11px] text-[#4F1B30] font-bold m-0 mt-1.5 mb-3">
                {BRAND.shortTagline}
              </p>
              <Link
                to="/products"
                className="inline-flex items-center gap-1 rounded-full bg-[#B2456E] text-white text-[11px] font-bold px-4 py-2 no-underline shadow-[0_6px_14px_rgba(178,69,110,0.28)]"
              >
                <span>تسوقي الآن</span>
                <ChevronLeft className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="w-[128px] h-[148px] rounded-[18px] overflow-hidden shrink-0 border border-white/70 shadow-sm bg-[#F7E3EA]">
              <img
                src="/images/hero-products.jpg"
                alt="منتجات فيولا الطبيعية"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          {/* Slides 1..N: Active Promotion Cards */}
          {activePromotions.map((promo, idx) => {
            const slideIdx = idx + 1
            const isActive = activeIndex === slideIdx
            const remainingLabel = getOfferRemainingLabel(promo.endDate)
            const inner = (
              <div className="relative w-full h-full">
                <img
                  src={promo.imageUrl}
                  alt={promo.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#4F1B30]/90 via-[#4F1B30]/30 to-transparent" />
                <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#DF7396] text-white shadow-xs">
                    <Tag className="w-3 h-3" />
                    <span>عرض خاص</span>
                  </span>
                  {remainingLabel && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#B2456E]/95 text-white shadow-xs">
                      <Clock className="w-3 h-3 text-[#C99E82]" />
                      <span>{remainingLabel}</span>
                    </span>
                  )}
                </div>
                <div className="absolute inset-x-0 bottom-0 p-4 pb-7 flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-white m-0 line-clamp-1">
                      {promo.title}
                    </h2>
                    <p className="text-[10px] text-[#F7C6D5] font-semibold m-0 mt-0.5">
                      ينتهي في: {formatShortDate(promo.endDate)}
                    </p>
                  </div>
                  {promo.targetLink && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#C99E82] shrink-0">
                      <span>استفيدي الآن</span>
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>
              </div>
            )

            const wrapperClass = `absolute inset-0 transition-all duration-700 ease-[cubic-bezier(0.22,0.61,0.36,1)] ${
              isActive ? 'opacity-100 scale-100 z-10' : 'opacity-0 scale-[1.02] z-0 pointer-events-none'
            }`

            if (promo.targetLink) {
              const isExternal = promo.targetLink.startsWith('http')
              return isExternal ? (
                <a key={promo.id} href={promo.targetLink} target="_blank" rel="noopener noreferrer" className={wrapperClass}>
                  {inner}
                </a>
              ) : (
                <Link key={promo.id} to={promo.targetLink} className={wrapperClass}>
                  {inner}
                </Link>
              )
            }
            return (
              <div key={promo.id} className={wrapperClass}>
                {inner}
              </div>
            )
          })}

          {totalSlides > 1 && (
            <div className="absolute bottom-2 inset-x-0 z-20 flex items-center justify-center gap-1.5">
              {Array.from({ length: totalSlides }).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`عرض الشريحة ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer border-0 ${
                    activeIndex === idx ? 'w-5 bg-[#B2456E]' : 'w-1.5 bg-white/75'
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
