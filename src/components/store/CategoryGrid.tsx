import { Link } from 'react-router-dom'
import { ArrowLeft, ChevronLeft, Leaf } from 'lucide-react'
import type { Category } from '../../types'

interface Props {
  categories: Category[]
}

const FALLBACK_CATEGORY_IMAGES = [
  '/images/cat-creams.jpg',
  '/images/cat-makeup.jpg',
  '/images/cat-perfumes.jpg',
]

export default function CategoryGrid({ categories }: Props) {
  const visible = [...categories].filter(c => c.isVisible).sort((a, b) => a.order - b.order)

  return (
    <section className="relative py-10 lg:py-14 overflow-hidden" id="categories">
      <div className="container relative">
        {/* Section Title with Gold Lines (matching mockup) */}
        <div className="text-center mb-8 lg:mb-10">
          <h2 className="section-title text-2xl sm:text-3xl font-bold m-0 mb-2">
            الأقسام الرئيسية
          </h2>
          <p className="text-xs sm:text-sm text-[#855A6B] m-0 max-w-xl mx-auto font-medium">
            اختاري القسم المناسب لجمالك وتصفحي منتجات العناية الطبيعية المختارة بعناية.
          </p>
        </div>

        {/* Categories */}
        {visible.length === 0 ? (
          <div className="rounded-[24px] border border-dashed border-[#EED5DF] bg-[#FBF5F6] p-10 text-center shadow-[0_10px_30px_rgba(178,69,110,0.08)]">
            <Leaf className="w-10 h-10 text-[#B2456E] mx-auto mb-3" />
            <p className="text-sm font-bold text-[#4F1B30] m-0 mb-1">الأقسام قادمة قريباً</p>
            <p className="text-xs text-[#855A6B] m-0">يمكنك إضافة الأقسام من لوحة التحكم.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {visible.map((cat, i) => {
              const fallbackImg = FALLBACK_CATEGORY_IMAGES[i % FALLBACK_CATEGORY_IMAGES.length]
              return (
                <Link
                  key={cat.id}
                  to={`/products?category=${cat.id}`}
                  data-reveal
                  data-delay={String((i % 3) + 1)}
                  className="group relative flex flex-col rounded-[22px] bg-white border border-[#EED5DF] overflow-hidden shadow-[0_10px_30px_rgba(178,69,110,0.10)] hover:shadow-[0_16px_36px_rgba(178,69,110,0.16)] hover:-translate-y-1 transition-all duration-300 no-underline"
                >
                  <div className="relative aspect-[16/10] bg-[#F7E3EA] overflow-hidden">
                    <img
                      src={cat.imageUrl || fallbackImg}
                      alt={cat.name}
                      loading="lazy"
                      onError={(e) => { e.currentTarget.src = fallbackImg }}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    {/* White circular arrow badge on left edge matching mockup */}
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/95 text-[#B2456E] flex items-center justify-center shadow-sm group-hover:bg-[#B2456E] group-hover:text-white transition-colors">
                      <ChevronLeft className="w-4 h-4" />
                    </span>
                  </div>
                  <div className="bg-white px-4 py-3.5 text-center border-t border-[#EED5DF]/60 flex-1 flex items-center justify-center">
                    <h3 className="text-sm sm:text-base font-bold text-[#4F1B30] m-0 group-hover:text-[#B2456E] transition-colors leading-snug break-words">
                      {cat.name}
                    </h3>
                  </div>
                </Link>
              )
            })}
          </div>
        )}

        <div className="text-center mt-8">
          <Link to="/categories" className="btn-outline text-xs h-[42px] px-7">
            <span>استعراض جميع الأصناف</span>
            <ArrowLeft className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </section>
  )
}
