import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Tag, Clock } from 'lucide-react'
import type { Promotion } from '../../types'
import { BRAND } from '../../utils/brand'
import { getOfferRemainingLabel, isPromotionActive } from '../../utils/commerce'

interface Props {
  promotions?: Promotion[]
}

interface HeroSlide {
  id: string
  line1: string
  line2: string
  subtitle: string
  cta: string
  to: string
  isExternal?: boolean
  image: string
  alt: string
  badge?: string
  remainingLabel?: string | null
}

const DEFAULT_HERO_SLIDES: HeroSlide[] = [
  {
    id: 'default-1',
    line1: 'جمالك ..',
    line2: 'بلمسة من الطبيعة',
    subtitle: BRAND.shortTagline,
    cta: 'تسوقي الآن',
    to: '/products',
    image: '/images/hero-products.jpg',
    alt: 'منتجات فيولا الطبيعية للعناية بالبشرة والتجميل',
  },
  {
    id: 'default-2',
    line1: 'جمالك يبدأ',
    line2: 'من الطبيعة',
    subtitle: 'عناية فاخرة بالبشرة والشعر والجسم والعطور',
    cta: 'تصفحي الأقسام',
    to: '/categories',
    image: '/images/cat-perfumes.jpg',
    alt: 'عطور ومستحضرات فيولا الطبيعية',
  },
]

export default function HeroBanner({ promotions = [] }: Props) {
  const slides = useMemo<HeroSlide[]>(() => {
    const activePromos = promotions.filter(isPromotionActive).map<HeroSlide>(promo => ({
      id: `promo-${promo.id}`,
      line1: 'عروض فيولا المميزة',
      line2: promo.title,
      subtitle: promo.description || 'عروض خاصة لفترة محدودة على منتجات العناية والجمال',
      cta: 'استفيدي الآن',
      to: promo.targetLink || '/products?sale=true',
      isExternal: Boolean(promo.targetLink?.startsWith('http')),
      image: promo.imageUrl || '/images/cat-creams.jpg',
      alt: promo.title,
      badge: 'لفترة محدودة',
      remainingLabel: getOfferRemainingLabel(promo.endDate),
    }))
    return [...DEFAULT_HERO_SLIDES, ...activePromos]
  }, [promotions])

  const [slideIdx, setSlideIdx] = useState(0)

  useEffect(() => {
    if (slideIdx >= slides.length) setSlideIdx(0)
  }, [slideIdx, slides.length])

  useEffect(() => {
    if (slides.length <= 1) return
    const timer = window.setInterval(() => {
      setSlideIdx(prev => (prev + 1) % slides.length)
    }, 5500)
    return () => window.clearInterval(timer)
  }, [slides.length])

  const slide = slides[slideIdx] || DEFAULT_HERO_SLIDES[0]

  return (
    <section
      id="home"
      className="relative overflow-hidden border-b border-[#EED5DF]"
      style={{ background: 'linear-gradient(135deg, #FDE7F0 0%, #F7C6D5 55%, #F3A1C0 100%)' }}
    >
      {/* Soft Botanical Leaves on Right Edge */}
      <svg
        viewBox="0 0 220 260"
        className="absolute top-0 right-0 w-44 sm:w-56 h-auto text-[#DF7396] opacity-20 pointer-events-none"
        aria-hidden="true"
      >
        <path d="M220 10 C150 30, 110 80, 90 150 C145 130, 195 80, 220 10 Z" fill="currentColor" />
        <path d="M180 0 C115 20, 70 60, 45 115 C100 105, 150 60, 180 0 Z" fill="#B2456E" opacity="0.5" />
      </svg>

      {/* Carousel Arrows */}
      <button
        type="button"
        onClick={() => setSlideIdx(prev => (prev - 1 + slides.length) % slides.length)}
        aria-label="الشريحة السابقة"
        className="hidden sm:flex absolute right-4 lg:right-6 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-[#B2456E] items-center justify-center shadow-[0_4px_14px_rgba(178,69,110,0.16)] transition-transform hover:scale-105 cursor-pointer"
      >
        <ChevronRight className="w-5 h-5" />
      </button>

      <button
        type="button"
        onClick={() => setSlideIdx(prev => (prev + 1) % slides.length)}
        aria-label="الشريحة التالية"
        className="hidden sm:flex absolute left-4 lg:left-6 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-[#B2456E] items-center justify-center shadow-[0_4px_14px_rgba(178,69,110,0.16)] transition-transform hover:scale-105 cursor-pointer"
      >
        <ChevronLeft className="w-5 h-5" />
      </button>

      <div className="container relative z-10 py-10 sm:py-14 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          {/* Copy (RTL Right) */}
          <div className="lg:col-span-6 text-center animate-fade-in">
            {(slide.badge || slide.remainingLabel) && (
              <div className="flex items-center justify-center gap-2 mb-3">
                {slide.badge && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#B2456E] text-white text-xs font-bold px-3.5 py-1 shadow-xs">
                    <Tag className="w-3.5 h-3.5" />
                    <span>{slide.badge}</span>
                  </span>
                )}
                {slide.remainingLabel && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/90 text-[#B2456E] border border-[#EED5DF] text-xs font-bold px-3 py-1 shadow-xs">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{slide.remainingLabel}</span>
                  </span>
                )}
              </div>
            )}

            <h1 className="text-4xl leading-[1.25] sm:text-5xl lg:text-[52px] lg:leading-[1.2] font-extrabold text-[#B2456E] m-0 mb-3 tracking-tight">
              {slide.line1}
              <br />
              <span className="text-[#4F1B30]">{slide.line2}</span>
            </h1>

            <p className="text-base sm:text-lg text-[#4F1B30] font-bold m-0 mb-7">
              {slide.subtitle}
            </p>

            {slide.isExternal ? (
              <a
                href={slide.to}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary h-[48px] px-9 text-sm inline-flex items-center gap-2 group"
              >
                <span>{slide.cta}</span>
                <ChevronLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
              </a>
            ) : (
              <Link
                to={slide.to}
                className="btn-primary h-[48px] px-9 text-sm inline-flex items-center gap-2 group"
              >
                <span>{slide.cta}</span>
                <ChevronLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
              </Link>
            )}
          </div>

          {/* Product / Promotion Photography Showcase (RTL Left) */}
          <div className="lg:col-span-6 relative flex items-center justify-center">
            <div className="relative w-full max-w-[520px] aspect-[16/10] rounded-[28px] overflow-hidden shadow-[0_14px_36px_rgba(178,69,110,0.16)] border border-white/60 bg-[#F7E3EA]">
              <img
                src={slide.image}
                alt={slide.alt}
                className="w-full h-full object-cover transition-opacity duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-[#F7C6D5]/15 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Carousel Dots */}
        <div className="flex items-center justify-center gap-2 mt-6">
          {slides.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSlideIdx(idx)}
              aria-label={`عرض الشريحة ${idx + 1}`}
              className={`h-2 rounded-full transition-all duration-300 border-0 cursor-pointer ${
                slideIdx === idx ? 'w-6 bg-[#B2456E]' : 'w-2 bg-white/80 hover:bg-white'
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  )
}
