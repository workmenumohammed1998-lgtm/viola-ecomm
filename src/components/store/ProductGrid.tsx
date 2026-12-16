import { useDeferredValue, useEffect, useRef, useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Search,
  X,
  Sparkles,
  SlidersHorizontal,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  PackageSearch,
  LayoutGrid,
  RefreshCw,
  WifiOff,
  Tag,
  CheckCircle2,
  RotateCcw,
  Star,
  ArrowUpDown,
} from 'lucide-react'
import type { CartItem, Product, Category, ProductVariant } from '../../types'
import ProductCard from './ProductCard'
import ProductModal from './ProductModal'
import { isProductInStock, isProductOnSale, getEffectiveProductPrice } from '../../utils/commerce'

interface Props {
  products: Product[]
  categories: Category[]
  initialCategory?: string
  initialQuery?: string
  onAddToCart: (p: Product, quantity?: number, selectedVariant?: ProductVariant) => void
  heading?: string
  subheading?: string
  featured?: boolean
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

type PriceRangeKey = 'all' | 'under-80' | '80-150' | 'over-150'

const SORT_PILLS = [
  { value: 'newest', label: 'الأحدث' },
  { value: 'price-asc', label: 'الأقل سعراً' },
  { value: 'price-desc', label: 'الأعلى سعراً' },
  { value: 'name', label: 'أبجدياً' },
]

const PRICE_RANGES: Array<{ value: PriceRangeKey; label: string }> = [
  { value: 'all', label: 'كل الأسعار' },
  { value: 'under-80', label: 'أقل من 80 ₪' },
  { value: '80-150', label: '80 – 150 ₪' },
  { value: 'over-150', label: 'أكثر من 150 ₪' },
]

const PAGE_SIZES = [8, 16, 24]

function pageItems(total: number, current: number): Array<number | '…'> {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1)
  const pages = new Set<number>([1, total, current - 1, current, current + 1])
  if (current <= 3) [2, 3, 4].forEach(page => pages.add(page))
  if (current >= total - 2) [total - 1, total - 2, total - 3].forEach(page => pages.add(page))
  const sorted = [...pages].filter(page => page >= 1 && page <= total).sort((a, b) => a - b)
  return sorted.reduce<Array<number | '…'>>((items, page, index) => {
    if (index > 0 && page - sorted[index - 1] > 1) items.push('…')
    items.push(page)
    return items
  }, [])
}

export default function ProductGrid({
  products,
  categories,
  initialCategory = '',
  initialQuery = '',
  onAddToCart,
  heading = 'منتجات فيولا المختارة',
  subheading = 'عناية طبيعية متكاملة بلمسة أنثوية راقية',
  featured = false,
  cartItems = [],
  favoriteIds = [],
  onToggleFavorite,
  isLoading = false,
  loadError = false,
  onRetry,
  onLoadMoreProducts,
  hasMoreProducts = false,
  isLoadingMoreProducts = false,
}: Props) {
  const [query, setQuery] = useState(initialQuery)
  const deferredQuery = useDeferredValue(query)
  const [selectedCat, setSelectedCat] = useState(initialCategory)
  const [onlyOnSale, setOnlyOnSale] = useState(false)
  const [onlyInStock, setOnlyInStock] = useState(false)
  const [onlyFeatured, setOnlyFeatured] = useState(false)
  const [priceRange, setPriceRange] = useState<PriceRangeKey>('all')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [sort, setSort] = useState('newest')
  const [pageSize, setPageSize] = useState(16)
  const [page, setPage] = useState(1)
  const [quickView, setQuickView] = useState<Product | null>(null)
  const sectionRef = useRef<HTMLElement>(null)
  const categoryRailRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setSelectedCat(initialCategory)
    setPage(1)
  }, [initialCategory])

  useEffect(() => {
    setQuery(initialQuery)
    setPage(1)
  }, [initialQuery])

  const published = useMemo(() => products.filter(p => p.isPublished), [products])
  const visibleCategories = useMemo(() => categories.filter(c => c.isVisible), [categories])
  const categoryCountMap = useMemo(() => {
    const map = new Map<string, number>()
    for (const p of published) {
      map.set(p.categoryId, (map.get(p.categoryId) || 0) + 1)
    }
    return map
  }, [published])

  const cartQtyMap = useMemo(() => {
    const map = new Map<string, number>()
    for (const item of cartItems) {
      map.set(item.id, (map.get(item.id) || 0) + item.quantity)
    }
    return map
  }, [cartItems])
  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds])

  const filtered = useMemo(() => {
    let list = published
    if (selectedCat) list = list.filter(p => p.categoryId === selectedCat)
    if (onlyOnSale) list = list.filter(p => isProductOnSale(p))
    if (onlyInStock) list = list.filter(p => isProductInStock(p))
    if (onlyFeatured) list = list.filter(p => Boolean(p.isFeatured))
    if (priceRange !== 'all') {
      list = list.filter(p => {
        const price = getEffectiveProductPrice(p)
        if (priceRange === 'under-80') return price < 80
        if (priceRange === '80-150') return price >= 80 && price <= 150
        return price > 150
      })
    }
    if (deferredQuery.trim()) {
      const q = deferredQuery.trim().toLowerCase()
      list = list.filter(p =>
        p.name.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      )
    }

    const sortFn = (a: Product, b: Product) => {
      if (featured && Boolean(a.isFeatured) !== Boolean(b.isFeatured)) {
        return a.isFeatured ? -1 : 1
      }
      switch (sort) {
        case 'price-asc':  return getEffectiveProductPrice(a) - getEffectiveProductPrice(b)
        case 'price-desc': return getEffectiveProductPrice(b) - getEffectiveProductPrice(a)
        case 'name':       return a.name.localeCompare(b.name)
        default:           return (b.createdAt ?? '').localeCompare(a.createdAt ?? '')
      }
    }

    const inStock: Product[] = []
    const outOfStock: Product[] = []
    for (const p of list) {
      if (isProductInStock(p)) inStock.push(p)
      else outOfStock.push(p)
    }
    inStock.sort(sortFn)
    outOfStock.sort(sortFn)

    return [...inStock, ...outOfStock]
  }, [published, selectedCat, onlyOnSale, onlyInStock, onlyFeatured, priceRange, deferredQuery, sort, featured])

  const activeFilterCount =
    (onlyOnSale ? 1 : 0) +
    (onlyInStock ? 1 : 0) +
    (onlyFeatured ? 1 : 0) +
    (priceRange !== 'all' ? 1 : 0)

  const hasAnyFilter = Boolean(query || selectedCat || activeFilterCount > 0)

  function resetAllFilters() {
    setQuery('')
    setSelectedCat('')
    setOnlyOnSale(false)
    setOnlyInStock(false)
    setOnlyFeatured(false)
    setPriceRange('all')
    setPage(1)
  }

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const startIndex = (currentPage - 1) * pageSize
  const displayList = useMemo(
    () => filtered.slice(startIndex, startIndex + pageSize),
    [filtered, startIndex, pageSize]
  )

  useEffect(() => {
    setPage(1)
  }, [selectedCat, query, sort, onlyOnSale, onlyInStock, onlyFeatured, priceRange])

  useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  function goToPage(nextPage: number) {
    const target = Math.min(Math.max(1, nextPage), totalPages)
    if (target === currentPage) return
    setPage(target)
    window.requestAnimationFrame(() => {
      sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  const showLoadingSkeleton = isLoading && products.length === 0
  const showLoadError = !showLoadingSkeleton && loadError && products.length === 0

  function centerCategoryTab(tab: HTMLButtonElement) {
    const rail = categoryRailRef.current
    if (!rail) return

    const target = tab.offsetLeft - (rail.clientWidth - tab.offsetWidth) / 2
    rail.scrollTo({ left: Math.max(0, target), behavior: 'smooth' })
  }

  return (
    <section ref={sectionRef} className="relative py-6 md:py-14 lg:py-16" id="products">
      <div className="container relative">

        {/* Section heading */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 sm:gap-4 mb-5 md:mb-7">
          <div>
            <div className="eyebrow hidden md:inline-flex">
              <Sparkles className="w-3.5 h-3.5 text-[#C99E82]" />
              <span>{subheading}</span>
            </div>
            <h2 className="text-xl sm:text-3xl lg:text-4xl font-extrabold text-[#4F1B30] m-0 tracking-tight">
              {heading}
            </h2>
            <p className="md:hidden text-[11px] text-[#855A6B] font-medium mt-1.5 mb-0 leading-relaxed">
              {subheading}
            </p>
          </div>

          {featured && (
            <Link
              to="/products"
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-bold text-[#B2456E] hover:text-[#943459] no-underline pb-1 border-b border-[#B2456E]/30 hover:border-[#B2456E] transition-colors group w-fit"
            >
              <span>تصفحي جميع المنتجات ({published.length} منتج)</span>
              <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
            </Link>
          )}
        </div>

        {/* Circular Category Tabs (Circle + Name Underneath) */}
        <div className="mb-4 md:mb-6 -mx-4 md:mx-0">
          <div
            ref={categoryRailRef}
            aria-label="تصفية المنتجات حسب القسم"
            className="flex items-start gap-3 sm:gap-4 overflow-x-auto overscroll-x-contain touch-pan-x no-scrollbar py-2 px-4 md:px-1 snap-x snap-mandatory scroll-px-4 md:scroll-px-1"
          >
            {/* "All" Circular Tab */}
            <button
              type="button"
              onClick={(e) => {
                setSelectedCat('')
                setPage(1)
                centerCategoryTab(e.currentTarget)
              }}
              className="snap-center shrink-0 flex flex-col items-center gap-1.5 cursor-pointer group active:scale-95 transition-transform"
            >
                <div className={`w-[72px] h-[72px] sm:w-20 sm:h-20 rounded-full flex items-center justify-center transition-colors border-2 ${
                !selectedCat
                  ? 'border-[#B2456E] bg-gradient-to-br from-[#B2456E] to-[#943459] text-white shadow-sm'
                  : 'border-[#EED5DF] bg-gradient-to-br from-white to-[#F7E3EA] text-[#B2456E] group-hover:border-[#B2456E]/60'
              }`}>
                <LayoutGrid className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2]" />
              </div>
              <span className={`text-[11px] sm:text-xs font-bold leading-snug text-center transition-colors ${
                !selectedCat ? 'text-[#B2456E]' : 'text-[#855A6B] group-hover:text-[#4F1B30]'
              }`}>
                الكل
              </span>
            </button>

            {/* Dynamic Category Circular Tabs */}
            {showLoadingSkeleton && visibleCategories.length === 0 ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <div key={`cat-skel-${idx}`} className="flex flex-col items-center gap-1.5 shrink-0">
                  <div className="w-[72px] h-[72px] sm:w-20 sm:h-20 rounded-full skeleton border border-[#EED5DF]" />
                  <div className="w-12 h-2.5 rounded-full skeleton" />
                </div>
              ))
            ) : (
              visibleCategories.map(cat => {
                const isSelected = selectedCat === cat.id
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={(e) => {
                      setSelectedCat(cat.id)
                      setPage(1)
                      centerCategoryTab(e.currentTarget)
                    }}
                    className="snap-center shrink-0 flex flex-col items-center gap-1.5 cursor-pointer group active:scale-95 transition-transform"
                  >
                    <div className={`w-[72px] h-[72px] sm:w-20 sm:h-20 rounded-full overflow-hidden transition-colors border-2 bg-white ${
                      isSelected
                        ? 'border-[#B2456E] shadow-sm'
                        : 'border-[#EED5DF] group-hover:border-[#B2456E]/60'
                    }`}>
                      {cat.imageUrl ? (
                        <img
                          src={cat.imageUrl}
                          alt={cat.name}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className={`w-full h-full flex items-center justify-center transition-colors ${
                          isSelected
                            ? 'bg-gradient-to-br from-[#B2456E] to-[#943459] text-white'
                            : 'bg-gradient-to-br from-[#F7E3EA] to-[#EED5DF] text-[#B2456E]'
                        }`}>
                          <span className="text-base sm:text-lg font-extrabold">{cat.name.charAt(0)}</span>
                        </div>
                      )}
                    </div>
                    <span className={`text-[11px] sm:text-xs font-bold leading-snug text-center max-w-[78px] sm:max-w-[92px] break-words transition-colors ${
                      isSelected ? 'text-[#B2456E]' : 'text-[#855A6B] group-hover:text-[#4F1B30]'
                    }`}>
                      {cat.name}
                    </span>
                  </button>
                )
              })
            )}
          </div>
        </div>

        {/* Ground-up Redesigned Search & Diverse Filters */}
        <div className="mb-6 md:mb-8 space-y-3">
          {/* Row 1: Elevated Pill Search + Filter Panel Toggle */}
          <div className="flex items-center gap-2.5">
            <div className="flex-1 flex items-center gap-2.5 bg-white border-2 border-[#EED5DF] rounded-full h-[50px] pr-2.5 pl-4 focus-within:border-[#B2456E] focus-within:shadow-[0_0_0_4px_rgba(178,69,110,0.10)] transition-all shadow-[0_6px_20px_rgba(178,69,110,0.06)]">
              <span className="w-8 h-8 rounded-full bg-[#F7E3EA] text-[#B2456E] flex items-center justify-center shrink-0">
                <Search className="w-4 h-4" />
              </span>
              <input
                value={query}
                onChange={e => { setQuery(e.target.value); setPage(1) }}
                placeholder="ابحثي عن سيروم، كريم، عطر، أو منتج عناية..."
                className="border-0 outline-none flex-1 text-xs sm:text-sm text-[#4F1B30] placeholder-[#855A6B] bg-transparent font-medium"
                aria-label="بحث في المنتجات"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => { setQuery(''); setPage(1) }}
                  className="w-7 h-7 rounded-full bg-[#F7E3EA] text-[#B2456E] hover:bg-[#B2456E] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                  aria-label="مسح البحث"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Filter Drawer Toggle Button */}
            <button
              type="button"
              onClick={() => setFiltersOpen(prev => !prev)}
              aria-expanded={filtersOpen}
              className={`h-[50px] px-4 sm:px-5 rounded-full border-2 inline-flex items-center gap-2 text-xs sm:text-sm font-bold transition-all cursor-pointer shrink-0 shadow-[0_6px_20px_rgba(178,69,110,0.06)] ${
                filtersOpen || activeFilterCount > 0
                  ? 'bg-[#B2456E] text-white border-[#B2456E]'
                  : 'bg-white text-[#4F1B30] border-[#EED5DF] hover:border-[#B2456E]'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span className="hidden sm:inline">تصفية متقدمة</span>
              <span className="sm:hidden">فلاتر</span>
              {activeFilterCount > 0 && (
                <span className={`text-[10px] font-bold min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center font-latin ${
                  filtersOpen || activeFilterCount > 0 ? 'bg-[#DF7396] text-white' : 'bg-[#B2456E] text-white'
                }`}>
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>

          {/* Row 2: Segmented Sort Pills + Quick Status Toggles (No bulky dropdowns!) */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {/* Segmented Sort Bar */}
            <div className="flex items-center gap-1 bg-white border border-[#EED5DF] rounded-full p-1 overflow-x-auto no-scrollbar max-w-full shadow-2xs">
              <span className="inline-flex items-center gap-1 px-2.5 text-[11px] font-bold text-[#855A6B] shrink-0">
                <ArrowUpDown className="w-3.5 h-3.5 text-[#B2456E]" />
                <span className="hidden sm:inline">ترتيب:</span>
              </span>
              {SORT_PILLS.map(option => {
                const active = sort === option.value
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => { setSort(option.value); setPage(1) }}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                      active
                        ? 'bg-[#B2456E] text-white shadow-xs'
                        : 'text-[#4F1B30] hover:bg-[#F7E3EA]'
                    }`}
                  >
                    {option.label}
                  </button>
                )
              })}
            </div>

            {/* Results Count + Page Size Compact Pills */}
            <div className="flex items-center gap-2.5 mr-auto">
              <span className="text-[11px] sm:text-xs text-[#855A6B] font-medium">
                <strong className="text-[#B2456E] font-bold font-latin">{filtered.length}</strong> منتج
              </span>

              <div className="hidden sm:flex items-center gap-1 bg-white border border-[#EED5DF] rounded-full p-1">
                <span className="text-[10px] font-bold text-[#855A6B] px-2">عرض:</span>
                {PAGE_SIZES.map(size => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => { setPageSize(size); setPage(1) }}
                    className={`w-7 h-7 rounded-full text-[11px] font-bold font-latin transition-colors cursor-pointer ${
                      pageSize === size
                        ? 'bg-[#B2456E] text-white'
                        : 'text-[#4F1B30] hover:bg-[#F7E3EA]'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Expandable Diverse Filter Panel (Price Range + Offers + Availability + Featured) */}
          {filtersOpen && (
            <div className="rounded-[24px] bg-white border border-[#EED5DF] p-4 sm:p-5 shadow-[0_12px_30px_rgba(178,69,110,0.10)] animate-fade-in space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Price Range Filter */}
                <div>
                  <p className="text-xs font-bold text-[#4F1B30] m-0 mb-2">نطاق السعر</p>
                  <div className="flex flex-wrap gap-2">
                    {PRICE_RANGES.map(range => {
                      const active = priceRange === range.value
                      return (
                        <button
                          key={range.value}
                          type="button"
                          onClick={() => { setPriceRange(range.value); setPage(1) }}
                          className={`rounded-full px-3.5 py-1.5 text-xs font-bold border transition-all cursor-pointer ${
                            active
                              ? 'bg-[#B2456E] text-white border-[#B2456E] shadow-xs'
                              : 'bg-[#FBF5F6] text-[#4F1B30] border-[#EED5DF] hover:border-[#B2456E]'
                          }`}
                        >
                          {range.label}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Attributes & Offers Filter */}
                <div>
                  <p className="text-xs font-bold text-[#4F1B30] m-0 mb-2">خيارات التصفية</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => { setOnlyOnSale(prev => !prev); setPage(1) }}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold border transition-all cursor-pointer ${
                        onlyOnSale
                          ? 'bg-[#DF7396] text-white border-[#DF7396] shadow-xs'
                          : 'bg-[#FBF5F6] text-[#4F1B30] border-[#EED5DF] hover:border-[#DF7396]'
                      }`}
                    >
                      <Tag className="w-3.5 h-3.5" />
                      <span>عروض وخصومات</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => { setOnlyInStock(prev => !prev); setPage(1) }}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold border transition-all cursor-pointer ${
                        onlyInStock
                          ? 'bg-[#B2456E] text-white border-[#B2456E] shadow-xs'
                          : 'bg-[#FBF5F6] text-[#4F1B30] border-[#EED5DF] hover:border-[#B2456E]'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>متوفر حالياً</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => { setOnlyFeatured(prev => !prev); setPage(1) }}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold border transition-all cursor-pointer ${
                        onlyFeatured
                          ? 'bg-[#C99E82] text-white border-[#C99E82] shadow-xs'
                          : 'bg-[#FBF5F6] text-[#4F1B30] border-[#EED5DF] hover:border-[#C99E82]'
                      }`}
                    >
                      <Star className="w-3.5 h-3.5" />
                      <span>مختارات فيولا</span>
                    </button>
                  </div>
                </div>
              </div>

              {hasAnyFilter && (
                <div className="pt-3 border-t border-[#EED5DF] flex items-center justify-between">
                  <span className="text-[11px] text-[#855A6B] font-medium">
                    يتم عرض {displayList.length} من أصل {filtered.length} منتج
                  </span>
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold text-[#B2456E] bg-[#F7E3EA] hover:bg-[#F7C6D5]/60 border border-[#EED5DF] transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>مسح جميع الفلاتر</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Active Filter Tags Strip (when panel is collapsed and filters are active) */}
          {!filtersOpen && hasAnyFilter && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {selectedCat && (
                <button
                  type="button"
                  onClick={() => setSelectedCat('')}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#F7E3EA] text-[#B2456E] border border-[#EED5DF] px-3 py-1 text-[11px] font-bold cursor-pointer"
                >
                  <span>القسم: {categories.find(c => c.id === selectedCat)?.name}</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              {priceRange !== 'all' && (
                <button
                  type="button"
                  onClick={() => setPriceRange('all')}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#F7E3EA] text-[#B2456E] border border-[#EED5DF] px-3 py-1 text-[11px] font-bold cursor-pointer"
                >
                  <span>{PRICE_RANGES.find(r => r.value === priceRange)?.label}</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              {onlyOnSale && (
                <button
                  type="button"
                  onClick={() => setOnlyOnSale(false)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#DF7396] text-white px-3 py-1 text-[11px] font-bold cursor-pointer"
                >
                  <span>عروض وخصومات</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              {onlyInStock && (
                <button
                  type="button"
                  onClick={() => setOnlyInStock(false)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#B2456E] text-white px-3 py-1 text-[11px] font-bold cursor-pointer"
                >
                  <span>متوفر حالياً</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              {onlyFeatured && (
                <button
                  type="button"
                  onClick={() => setOnlyFeatured(false)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#C99E82] text-white px-3 py-1 text-[11px] font-bold cursor-pointer"
                >
                  <span>مختارات فيولا</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              <button
                type="button"
                onClick={resetAllFilters}
                className="text-[11px] font-bold text-[#B2456E] hover:underline cursor-pointer px-1"
              >
                مسح الكل
              </button>
            </div>
          )}
        </div>

        {/* Products */}
        {showLoadingSkeleton ? (
          <div className="space-y-5" aria-busy="true" aria-live="polite">
            <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-[#EED5DF] bg-white px-4 py-3 text-xs font-bold text-[#B2456E] shadow-2xs">
              <span className="w-4 h-4 border-2 border-[#B2456E] border-t-transparent rounded-full animate-spin shrink-0" />
              <span>جارٍ تحميل منتجات فيولا الطبيعية...</span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-5">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={`prod-skel-${idx}`}
                  className="bg-white rounded-[20px] overflow-hidden border border-[#EED5DF] flex flex-col p-3 gap-3 shadow-xs"
                >
                  <div className="aspect-square rounded-xl skeleton" />
                  <div className="h-3 w-16 rounded-full skeleton" />
                  <div className="h-4 w-3/4 rounded-full skeleton" />
                  <div className="mt-auto pt-2 flex items-center justify-between gap-2 border-t border-[#F7E3EA]">
                    <div className="h-5 w-20 rounded-full skeleton" />
                    <div className="h-9 w-20 rounded-full skeleton" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : showLoadError ? (
          <div className="text-center py-14 rounded-[28px] border border-dashed border-[#EED5DF] bg-white p-8 shadow-xs">
            <div className="w-16 h-16 rounded-full bg-[#F7E3EA] border border-[#EED5DF] flex items-center justify-center mx-auto mb-4 text-[#B2456E]">
              <WifiOff className="w-7 h-7" />
            </div>
            <h3 className="text-xl font-bold text-[#4F1B30] mb-1.5">تعذر تحميل المنتجات حالياً</h3>
            <p className="text-xs text-[#855A6B] max-w-md mx-auto mb-6 font-medium">
              قد يكون اتصال الإنترنت ضعيفاً أو منقطعاً. تحققي من الشبكة ثم أعيدي المحاولة.
            </p>
            {onRetry && (
              <button type="button" onClick={onRetry} className="btn-primary inline-flex items-center gap-2">
                <RefreshCw className="w-4 h-4" />
                <span>إعادة المحاولة</span>
              </button>
            )}
          </div>
        ) : displayList.length === 0 ? (
          <div className="text-center py-20 rounded-[28px] border border-dashed border-[#EED5DF] bg-white p-8 shadow-xs">
            <div className="w-16 h-16 rounded-full bg-[#F7E3EA] border border-[#EED5DF] flex items-center justify-center mx-auto mb-4 text-[#B2456E]">
              <PackageSearch className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold text-[#4F1B30] mb-1.5">لا توجد نتائج مطابقة</h3>
            <p className="text-xs text-[#855A6B] max-w-md mx-auto mb-6 font-medium">
              {published.length === 0
                ? 'لم يتم نشر منتجات بعد في المتجر.'
                : 'جرّبي تعديل كلمات البحث أو إزالة بعض الفلاتر للوصول إلى منتجات أخرى.'}
            </p>
            {hasAnyFilter && (
              <button
                onClick={resetAllFilters}
                className="btn-primary"
              >
                عرض جميع المنتجات
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5">
            {displayList.map(p => (
              <ProductCard
                key={p.id}
                product={p}
                onAddToCart={onAddToCart}
                onQuickView={setQuickView}
                cartQuantity={cartQtyMap.get(p.id) || 0}
                isFavorite={favoriteSet.has(p.id)}
                onToggleFavorite={onToggleFavorite}
              />
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mt-10 flex items-center justify-center gap-1.5 flex-wrap">
            <button
              onClick={() => goToPage(currentPage - 1)}
              disabled={currentPage === 1}
              className="h-9 px-3.5 rounded-full border border-[#EED5DF] bg-white text-xs font-bold text-[#4F1B30] hover:border-[#B2456E] hover:text-[#B2456E] disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
              <span>السابق</span>
            </button>

            {pageItems(totalPages, currentPage).map((item, idx) =>
              item === '…' ? (
                <span key={`dots-${idx}`} className="w-9 h-9 flex items-center justify-center text-[#855A6B] text-xs font-bold">
                  …
                </span>
              ) : (
                <button
                  key={item}
                  onClick={() => goToPage(item)}
                  className={`w-9 h-9 rounded-full text-xs font-bold font-latin transition-all cursor-pointer ${
                    item === currentPage
                      ? 'bg-[#B2456E] text-white shadow-md border border-[#B2456E]'
                      : 'bg-white border border-[#EED5DF] text-[#4F1B30] hover:border-[#B2456E] hover:text-[#B2456E]'
                  }`}
                >
                  {item}
                </button>
              )
            )}

            <button
              onClick={() => goToPage(currentPage + 1)}
              disabled={currentPage === totalPages}
              className="h-9 px-3.5 rounded-full border border-[#EED5DF] bg-white text-xs font-bold text-[#4F1B30] hover:border-[#B2456E] hover:text-[#B2456E] disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 transition-colors cursor-pointer"
            >
              <span>التالي</span>
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {hasMoreProducts && onLoadMoreProducts && (
          <div className="mt-5 flex justify-center">
            <button
              type="button"
              onClick={onLoadMoreProducts}
              disabled={isLoadingMoreProducts}
              className="inline-flex items-center gap-2 rounded-full border border-[#EED5DF] bg-white px-5 py-2.5 text-xs font-bold text-[#B2456E] shadow-sm transition-colors hover:border-[#B2456E] hover:bg-[#F7E3EA] disabled:cursor-wait disabled:opacity-60"
            >
              {isLoadingMoreProducts && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
              <span>{isLoadingMoreProducts ? 'جارٍ تحميل المزيد...' : 'تحميل المزيد من المنتجات'}</span>
            </button>
          </div>
        )}

      </div>

      {quickView && (
        <ProductModal
          product={quickView}
          cartItems={cartItems}
          onAddToCart={onAddToCart}
          onClose={() => setQuickView(null)}
          isFavorite={favoriteSet.has(quickView.id)}
          onToggleFavorite={onToggleFavorite}
        />
      )}
    </section>
  )
}
