import { Link } from 'react-router-dom'
import { Sparkles, ArrowLeft, Layers, Home, Gift, RefreshCw, WifiOff } from 'lucide-react'
import type { Category } from '../types'
import { CATEGORY_PLACEHOLDER } from '../utils/placeholder'

interface Props {
  categories: Category[]
  isLoading?: boolean
  loadError?: boolean
  onRetry?: () => void
}

export default function CategoriesPage({ categories, isLoading = false, loadError = false, onRetry }: Props) {
  const visible = [...categories].filter(c => c.isVisible).sort((a, b) => a.order - b.order)

  return (
    <div className="min-h-screen animate-fade-in">
      {/* Header */}
      <div className="relative py-12 sm:py-16 overflow-hidden">
        <div className="container relative text-center max-w-2xl mx-auto">
          <div className="eyebrow mx-auto justify-center mb-3">
            <Sparkles className="w-3.5 h-3.5 text-[#C99E82]" />
            <span>أقسام العناية والجمال</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-[#4F1B30] m-0 mb-3 tracking-tight">
            جميع <span className="text-[#DF7396]">الأصناف</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#855A6B] m-0 leading-relaxed font-medium">
            العناية بالبشرة، منتجات الشعر، العناية بالجسم، مستحضرات التجميل، العطور، ومجموعات مميزة — اختاري ما يناسب جمالك.
          </p>

          <nav className="mt-5 inline-flex items-center gap-2 text-xs text-[#855A6B] font-semibold" aria-label="مسار التصفح">
            <Link to="/" className="inline-flex items-center gap-1 hover:text-[#B2456E] no-underline transition-colors">
              <Home className="w-3.5 h-3.5" />
              الرئيسية
            </Link>
            <span>›</span>
            <span className="text-[#B2456E] font-bold">الأصناف</span>
          </nav>
        </div>
      </div>

      {/* Grid */}
      <section className="py-12 sm:py-16">
        <div className="container">
          {isLoading && visible.length === 0 ? (
            <div className="space-y-6" aria-busy="true" aria-live="polite">
              <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-[#EED5DF] bg-white px-4 py-3 text-xs font-bold text-[#B2456E] shadow-2xs max-w-md mx-auto">
                <span className="w-4 h-4 border-2 border-[#B2456E] border-t-transparent rounded-full animate-spin shrink-0" />
                <span>جارٍ تحميل أقسام الهدايا...</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div key={`cat-page-skel-${idx}`} className="bg-white rounded-3xl p-6 border border-[#EED5DF] flex flex-col items-center gap-3 shadow-xs">
                    <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full skeleton" />
                    <div className="h-4 w-32 rounded-full skeleton" />
                    <div className="h-3 w-44 rounded-full skeleton" />
                  </div>
                ))}
              </div>
            </div>
          ) : loadError && visible.length === 0 ? (
            <div className="text-center py-14 rounded-3xl border border-dashed border-[#EED5DF] bg-white shadow-xs p-8">
              <WifiOff className="w-10 h-10 text-[#B2456E] mx-auto mb-3" />
              <p className="text-base font-black text-[#4F1B30] m-0 mb-1.5">تعذر تحميل الأقسام حالياً</p>
              <p className="text-xs text-[#855A6B] m-0 mb-5">قد يكون اتصال الإنترنت ضعيفاً أو منقطعاً.</p>
              {onRetry && (
                <button type="button" onClick={onRetry} className="btn-primary inline-flex items-center gap-2">
                  <RefreshCw className="w-4 h-4" />
                  <span>إعادة المحاولة</span>
                </button>
              )}
            </div>
          ) : visible.length === 0 ? (
            <div className="text-center py-16 rounded-3xl border border-dashed border-[#EED5DF] bg-white shadow-xs">
              <Gift className="w-10 h-10 text-[#B2456E] mx-auto mb-3" />
              <p className="text-sm font-bold text-[#4F1B30] m-0 mb-1">لا توجد أقسام منشورة حالياً</p>
              <p className="text-xs text-[#855A6B] m-0">يمكنك إضافة الأقسام من لوحة التحكم.</p>
            </div>
          ) : (
            <div className={
              visible.length === 1
                ? 'grid grid-cols-1 max-w-md mx-auto gap-6'
                : visible.length === 2
                  ? 'grid grid-cols-1 sm:grid-cols-2 max-w-3xl mx-auto gap-6'
                  : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6'
            }>
              {visible.map((cat, i) => (
                <Link
                  key={cat.id}
                  to={`/products?category=${cat.id}`}
                  className="group relative bg-white rounded-3xl p-6 border border-[#EED5DF] hover:border-[#B2456E]/40 card-hover flex flex-col items-center text-center no-underline shadow-xs hover:shadow-lg transition-all"
                >
                  <span className="absolute top-4 right-4 z-10 w-8 h-8 rounded-xl bg-[#FBF5F6] border border-[#EED5DF] text-[#B2456E] font-bold text-xs flex items-center justify-center shadow-xs">
                    {String(i + 1).padStart(2, '0')}
                  </span>

                  <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full p-1 bg-gradient-to-tr from-[#EED5DF] via-[#C99E82]/40 to-[#B2456E]/30 group-hover:from-[#B2456E] group-hover:via-[#DF7396] group-hover:to-[#C99E82] transition-all duration-300 shadow-sm mb-4">
                    <div className="w-full h-full rounded-full bg-white overflow-hidden border-2 border-white flex items-center justify-center">
                      <img
                        src={cat.imageUrl || CATEGORY_PLACEHOLDER}
                        alt={cat.name}
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                        loading="lazy"
                      />
                    </div>
                  </div>

                  <h2 className="text-lg sm:text-xl font-black text-[#4F1B30] m-0 mb-2 group-hover:text-[#B2456E] transition-colors">
                    {cat.name}
                  </h2>

                  <p className="text-xs text-[#855A6B] leading-relaxed m-0 mb-5 line-clamp-2 font-medium flex-1">
                    {cat.description || 'باقة وتنسيق مميز من متجر شركة فيولا للمنتجات الطبيعية.'}
                  </p>

                  <div className="w-full pt-3.5 border-t border-[#EED5DF] flex items-center justify-between text-xs font-bold text-[#B2456E]">
                    <span>استكشف القسم</span>
                    <span className="w-7 h-7 rounded-xl bg-[#F7E3EA] border border-[#EED5DF] group-hover:bg-[#B2456E] group-hover:border-[#B2456E] group-hover:text-white flex items-center justify-center transition-colors">
                      <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  )
}