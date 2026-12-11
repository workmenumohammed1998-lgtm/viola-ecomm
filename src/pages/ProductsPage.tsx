import { Link, useSearchParams } from 'react-router-dom'
import { Sparkles, Home, Gift } from 'lucide-react'
import ProductGrid from '../components/store/ProductGrid'
import type { CartItem, Product, Category } from '../types'

interface Props {
  products: Product[]
  categories: Category[]
  onAddToCart: (p: Product) => void
  cartItems?: CartItem[]
  favoriteIds?: string[]
  onToggleFavorite?: (product: Product) => void
  isLoading?: boolean
  loadError?: boolean
  onRetry?: () => void
  onLoadMoreProducts?: () => void
  hasMoreProducts?: boolean
  isLoadingMoreProducts?: boolean
}

export default function ProductsPage({
  products,
  categories,
  onAddToCart,
  cartItems = [],
  favoriteIds = [],
  onToggleFavorite,
  isLoading = false,
  loadError = false,
  onRetry,
  onLoadMoreProducts,
  hasMoreProducts,
  isLoadingMoreProducts,
}: Props) {
  const [params] = useSearchParams()
  const cat = params.get('category') ?? ''
  const q = params.get('q') ?? ''

  const hasActiveCategory = categories.some(category => category.id === cat)
  const effectiveCategory = hasActiveCategory ? cat : ''
  const activeCategoryName = categories.find(c => c.id === effectiveCategory)?.name

  return (
    <div className="min-h-screen animate-fade-in">
      {/* Header */}
      <div className="relative py-12 sm:py-16 overflow-hidden">
        <div className="container relative text-center max-w-2xl mx-auto">
          <div className="eyebrow mx-auto justify-center mb-3">
            <Sparkles className="w-3.5 h-3.5 text-[#C99E82]" />
            <span>منتجات فيولا الطبيعية</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-[#4F1B30] m-0 mb-3 tracking-tight">
            {activeCategoryName ? (
              <>قسم <span className="text-[#DF7396]">«{activeCategoryName}»</span></>
            ) : q ? (
              <>نتائج البحث عن <span className="text-[#DF7396]">«{q}»</span></>
            ) : (
              <>متجر <span className="text-[#DF7396]">فيولا</span></>
            )}
          </h1>
          <p className="text-xs sm:text-sm text-[#855A6B] m-0 leading-relaxed font-medium">
            تشكيلة راقية من منتجات العناية بالبشرة والجسم والشعر ومستحضرات التجميل والعطور الطبيعية.
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-4 text-xs text-[#855A6B] font-semibold">
            <nav className="inline-flex items-center gap-2" aria-label="مسار التصفح">
              <Link to="/" className="inline-flex items-center gap-1 hover:text-[#B2456E] no-underline transition-colors">
                <Home className="w-3.5 h-3.5" />
                الرئيسية
              </Link>
              <span>›</span>
              <span className="text-[#B2456E] font-bold">المنتجات</span>
            </nav>
          </div>
        </div>
      </div>

      <ProductGrid
        products={products}
        categories={categories}
        initialCategory={effectiveCategory}
        initialQuery={q}
        onAddToCart={onAddToCart}
        cartItems={cartItems}
        favoriteIds={favoriteIds}
        onToggleFavorite={onToggleFavorite}
        isLoading={isLoading}
        loadError={loadError}
        onRetry={onRetry}
        onLoadMoreProducts={onLoadMoreProducts}
        hasMoreProducts={hasMoreProducts}
        isLoadingMoreProducts={isLoadingMoreProducts}
        heading="تشكيلة الهدايا والبوكسات"
        subheading="اختر هديتك المفضلة"
      />
    </div>
  )
}
