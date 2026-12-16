import { memo, useMemo, useState } from 'react'
import { Eye, ShoppingCart, Check, Heart, Layers, Sparkles } from 'lucide-react'
import type { CartItem, Product } from '../../types'
import { useCurrency } from '../../context/CurrencyContext'
import { getEffectiveProductPrice } from '../../utils/commerce'
import { PRODUCT_PLACEHOLDER } from '../../utils/placeholder'

interface Props {
  product: Product
  onAddToCart: (product: Product) => void
  onQuickView: (product: Product) => void
  cartItems?: CartItem[]
  cartQuantity?: number
  isFavorite?: boolean
  onToggleFavorite?: (product: Product) => void
}

function ProductCard({
  product,
  onAddToCart,
  onQuickView,
  cartItems,
  cartQuantity: cartQuantityProp,
  isFavorite = false,
  onToggleFavorite,
}: Props) {
  const [imageLoaded, setImageLoaded] = useState(false)
  const [justAdded, setJustAdded] = useState(false)
  const { formatPrice } = useCurrency()

  const effectivePrice = getEffectiveProductPrice(product)
  const hasVariants = Boolean(product.hasVariants && product.variants && product.variants.length > 0)
  const variantPrices = hasVariants
    ? product.variants!.map(variant => {
        const price = Number(variant.price) || 0
        const salePrice = Number(variant.salePrice) || 0
        return {
          price,
          effectivePrice: salePrice > 0 && salePrice < price ? salePrice : price,
        }
      })
    : []
  const displayPrice = hasVariants
    ? Math.min(...variantPrices.map(item => item.effectivePrice))
    : effectivePrice
  const displayBasePrice = hasVariants
    ? Math.min(...variantPrices.map(item => item.price))
    : product.price
  const displayOnSale = displayPrice < displayBasePrice

  const totalStock = hasVariants
    ? product.variants!.reduce((acc, v) => acc + (typeof v.stockQuantity === 'number' ? v.stockQuantity : 0), 0)
    : (typeof product.stockQuantity === 'number' ? product.stockQuantity : (product.isAvailable ? 10 : 0))

  const isCurrentlyInStock = Boolean(product.isAvailable && totalStock > 0)
  const cartQuantity = hasVariants
    ? 0
    : (typeof cartQuantityProp === 'number'
        ? cartQuantityProp
        : (cartItems?.find(item => item.id === product.id)?.quantity || 0))
  const canAddToCart = isCurrentlyInStock && cartQuantity < totalStock

  const mainImage = useMemo(() => {
    if (product.images.length === 0) return null
    if (product.images.length === 1) return product.images[0]
    return [...product.images].sort((a, b) => a.order - b.order)[0]
  }, [product.images])
  const isLogoFallback = !mainImage

  const discountPercent = displayOnSale && displayBasePrice > 0
    ? Math.round(((displayBasePrice - displayPrice) / displayBasePrice) * 100)
    : 0
  const priceLabel = hasVariants ? 'يبدأ من' : ''
  const variantLabel = hasVariants ? `${product.variants!.length} خيارات` : ''
  const lowStock = isCurrentlyInStock && totalStock <= 5

  function handleAdd(e: React.MouseEvent) {
    e.stopPropagation()
    if (!canAddToCart) return
    if (hasVariants) {
      onQuickView(product)
      return
    }
    onAddToCart(product)
    setJustAdded(true)
    setTimeout(() => setJustAdded(false), 1200)
  }

  return (
    <article
      onClick={() => onQuickView(product)}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onQuickView(product) } }}
      role="button"
      tabIndex={0}
      aria-label={`عرض تفاصيل ${product.name}`}
      className={`group cursor-pointer bg-[#FBF5F6] rounded-[20px] p-2.5 sm:p-3 border border-[#EED5DF] hover:border-[#DF7396]/50 shadow-[0_10px_30px_rgba(178,69,110,0.10)] hover:shadow-[0_16px_36px_rgba(178,69,110,0.16)] hover:-translate-y-1 flex flex-col transition-all duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#DF7396] ${
        !isCurrentlyInStock ? 'opacity-80 saturate-[0.85]' : ''
      }`}
    >
      {/* Image Container (1:1 aspect ratio, soft pink #F7E3EA, radius 16) */}
      <div className="relative aspect-square overflow-hidden rounded-[16px] bg-[#F7E3EA] border border-[#EED5DF]/70">
        {!imageLoaded && <div className="absolute inset-0 skeleton rounded-none" />}
        <img
          src={mainImage?.url || PRODUCT_PLACEHOLDER}
          alt={product.name}
          loading="lazy"
          decoding="async"
          onLoad={() => setImageLoaded(true)}
          onError={(e) => { e.currentTarget.src = PRODUCT_PLACEHOLDER; setImageLoaded(true) }}
          className={`w-full h-full transition-[transform,opacity] duration-500 group-hover:scale-105 ${isLogoFallback ? 'object-contain p-5' : 'object-cover'} ${imageLoaded ? 'opacity-100' : 'opacity-0'}`}
        />

        {/* Keep discount and product badge in separate corners to avoid collisions. */}
        {displayOnSale && discountPercent > 0 && (
          <span className="absolute top-12.5 left-2.5 z-10 rounded-full bg-[#DF7396] text-white text-[10px] font-bold px-2.5 py-0.5 shadow-sm font-latin">
            -{discountPercent}%
          </span>
        )}
        {(product.badge || product.isFeatured) && (
          <div className="absolute top-2.5 right-2.5 z-10 max-w-[62%]">
            {product.badge ? (
              <span className="block truncate rounded-full bg-[#C99E82] text-[#4F1B30] text-[10px] font-bold px-2.5 py-0.5 shadow-sm">
                {product.badge}
              </span>
            ) : (
              <span className="inline-flex max-w-full items-center gap-1 rounded-full bg-[#F7E3EA]/95 text-[#B2456E] border border-[#C99E82]/60 text-[10px] font-bold px-2.5 py-0.5 shadow-xs">
                <Sparkles className="w-2.5 h-2.5 text-[#C99E82] shrink-0" />
                <span>مختارة</span>
              </span>
            )}
          </div>
        )}

        {/* Favorite button */}
        {onToggleFavorite && (
          <button
            type="button"
            onClick={e => { e.stopPropagation(); onToggleFavorite(product) }}
            className={`absolute top-2.5 left-2.5 z-10 w-8 h-8 rounded-full border flex items-center justify-center transition-all duration-300 shadow-xs cursor-pointer ${
              isFavorite
                ? 'bg-[#F7E3EA] border-[#DF7396] text-[#DF7396] scale-105'
                : 'bg-white/95 border-[#EED5DF] text-[#B2456E] hover:bg-[#F7E3EA]'
            }`}
            aria-label={isFavorite ? `إزالة ${product.name} من المفضلة` : `إضافة ${product.name} إلى المفضلة`}
            aria-pressed={isFavorite}
            title={isFavorite ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
          >
            <Heart className={`w-4 h-4 transition-transform ${isFavorite ? 'fill-[#DF7396] text-[#DF7396] scale-110' : ''}`} />
          </button>
        )}

        {/* Quick view button */}
        <button
          type="button"
          onClick={e => { e.stopPropagation(); onQuickView(product) }}
          className="absolute bottom-2 left-2 z-10 w-8 h-8 rounded-full bg-white/95 border border-[#EED5DF] text-[#B2456E] hover:bg-[#B2456E] hover:text-white flex items-center justify-center opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300 shadow-xs cursor-pointer"
          aria-label={`عرض سريع لـ ${product.name}`}
        >
          <Eye className="w-4 h-4" />
        </button>

        {!isCurrentlyInStock && (
          <div className="absolute inset-x-0 bottom-0 bg-[#4F1B30]/75 text-white text-[10px] font-bold py-1 text-center backdrop-blur-xs">
            غير متوفر حالياً
          </div>
        )}
      </div>

      {/* Body (Centered per design.md 7.4 & 15.4) */}
      <div className="pt-3 px-1 pb-1 flex flex-col flex-1 text-center">
        {product.categoryName && (
          <span className="text-[10px] tracking-wide text-[#DF7396] font-bold mb-1 truncate">
            {product.categoryName}
          </span>
        )}

        <h3 className="text-sm sm:text-base font-bold text-[#4F1B30] m-0 mb-2 leading-snug line-clamp-2 group-hover:text-[#B2456E] transition-colors">
          {product.name}
        </h3>

        {(variantLabel || lowStock) && (
          <div className="flex items-center justify-center gap-1.5 flex-wrap mb-2">
            {variantLabel && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F7E3EA] border border-[#EED5DF] px-2 py-0.5 text-[10px] font-bold text-[#B2456E]">
                <Layers className="w-2.5 h-2.5" />{variantLabel}
              </span>
            )}
            {lowStock && (
              <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                متبقي {totalStock}
              </span>
            )}
          </div>
        )}

        {/* Price in Montserrat Bold #B2456E */}
        <div className="mt-auto mb-2.5 flex items-baseline justify-center gap-2 flex-wrap" dir="ltr">
          {priceLabel && <span className="text-[10px] text-[#855A6B] font-bold">{priceLabel}</span>}
          <span className="text-base sm:text-lg font-bold text-[#B2456E] font-latin">
            {formatPrice(displayPrice)}
          </span>
          {displayOnSale && (
            <span className="text-xs text-[#855A6B] line-through font-latin">
              {formatPrice(displayBasePrice)}
            </span>
          )}
        </div>

        {/* Primary Small Pill Button (40px height, full card width, "أضف للسلة" + cart icon) */}
        <button
          type="button"
          onClick={handleAdd}
          disabled={!canAddToCart}
          className={`w-full h-[40px] rounded-full px-4 inline-flex items-center justify-center gap-2 text-xs font-bold transition-all cursor-pointer ${
            !canAddToCart
              ? 'bg-[#F7E3EA] text-[#855A6B] cursor-not-allowed border border-[#EED5DF]'
              : justAdded
                ? 'bg-[#943459] text-white shadow-[0_6px_16px_rgba(178,69,110,0.28)]'
                : hasVariants
                  ? 'bg-white hover:bg-[#B2456E] text-[#B2456E] hover:text-white border border-[#B2456E] active:scale-[0.98]'
                  : 'bg-[#B2456E] hover:bg-[#943459] text-white shadow-[0_6px_16px_rgba(178,69,110,0.28)] active:scale-[0.98]'
          }`}
          aria-label={justAdded ? 'تمت الإضافة' : !isCurrentlyInStock ? 'غير متوفر حالياً' : !canAddToCart ? 'تمت إضافة كامل الكمية المتاحة' : hasVariants ? `خيارات ${product.name}` : `أضف ${product.name} للسلة`}
        >
          {justAdded ? (
            <>
              <Check className="w-4 h-4" />
              <span>تمت الإضافة</span>
            </>
          ) : !isCurrentlyInStock ? (
            <span>غير متوفر حالياً</span>
          ) : !canAddToCart ? (
            <span>الكمية مكتملة</span>
          ) : hasVariants ? (
            <>
              <Layers className="w-4 h-4" />
              <span>اختاري النوع</span>
            </>
          ) : (
            <>
              <ShoppingCart className="w-4 h-4" />
              <span>أضف للسلة</span>
            </>
          )}
        </button>
      </div>
    </article>
  )
}

export default memo(ProductCard)
