import { useSearchParams } from 'react-router-dom'
import HeroBanner from '../components/store/HeroBanner'
import TrustFeatures from '../components/store/TrustFeatures'
import CategoryGrid from '../components/store/CategoryGrid'
import MobileStoreHero from '../components/store/MobileStoreHero'
import ProductGrid from '../components/store/ProductGrid'
import TechServices from '../components/store/TechServices'
import StorySection from '../components/store/StorySection'
import Testimonials from '../components/store/Testimonials'
import { useScrollReveal } from '../hooks/useScrollReveal'
import type { CartItem, Product, Category, SiteSettings, Promotion, CustomerReview } from '../types'

interface Props {
  products: Product[]
  categories: Category[]
  promotions?: Promotion[]
  reviews?: CustomerReview[]
  onAddToCart: (p: Product) => void
  settings: SiteSettings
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

export default function StorePage({
  products,
  categories,
  promotions = [],
  reviews = [],
  onAddToCart,
  settings,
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
  const query = params.get('q') ?? ''
  useScrollReveal()

  return (
    <div className="animate-fade-in">
      {/* Mobile-only compact identity / auto-sliding promo card */}
      <MobileStoreHero promotions={promotions} />

      {/* Desktop-only top sections */}
      <div className="hidden md:block">
        <HeroBanner promotions={promotions} />
        <TrustFeatures
          freeShippingThreshold={settings.freeShippingThreshold}
          freeShippingEnabled={settings.freeShippingEnabled !== false}
        />
        <CategoryGrid categories={categories} />
      </div>

      <ProductGrid
        products={products}
        categories={categories}
        initialQuery={query}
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
        heading="الأكثر مبيعاً ومختارات فيولا"
        subheading="تشكيلة مختارة من منتجات العناية بالبشرة والشعر والجسم والعطور"
        featured={true}
      />

      {/* Custom Gift WhatsApp Callout (Mobile) & Full Services (Desktop) */}
      <TechServices settings={settings} />

      {/* Story section — compact card on mobile, full showcase on desktop */}
      <StorySection />

      {/* Customer Reviews — Desktop Grid & Mobile Carousel */}
      <Testimonials reviews={reviews} />
    </div>
  )
}
