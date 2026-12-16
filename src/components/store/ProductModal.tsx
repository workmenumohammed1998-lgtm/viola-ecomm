import { useState, useMemo } from 'react'
import {
  X,
  ChevronRight,
  ChevronLeft,
  Maximize2,
  ShoppingBag,
  Check,
  Plus,
  Minus,
  MessageCircle,
  ShieldCheck,
  Heart,
  Sparkles,
  Layers,
  Palette,
  AlertTriangle,
} from 'lucide-react'
import type { CartItem, Product, ProductVariant } from '../../types'
import Modal from '../ui/Modal'
import { useCurrency } from '../../context/CurrencyContext'
import { isProductOnSale, getEffectiveProductPrice, getOfferRemainingLabel, formatShortDate } from '../../utils/commerce'
import { PRODUCT_PLACEHOLDER } from '../../utils/placeholder'
import { BRAND } from '../../utils/brand'

interface Props {
  product: Product
  onAddToCart: (p: Product, quantity?: number, selectedVariant?: ProductVariant) => void
  onClose: () => void
  cartItems?: CartItem[]
  isFavorite?: boolean
  onToggleFavorite?: (product: Product) => void
}

export default function ProductModal({
  product,
  onAddToCart,
  onClose,
  cartItems = [],
  isFavorite = false,
  onToggleFavorite,
}: Props) {
  const images = useMemo(() => {
    if (product.images.length > 0) {
      return [...product.images].sort((a, b) => a.order - b.order)
    }

    const fallbackList: { url: string; alt: string; order: number }[] = []
    if (product.variants) {
      product.variants.forEach(v => {
        if (v.imageUrl && !fallbackList.some(img => img.url === v.imageUrl)) {
          fallbackList.push({ url: v.imageUrl, alt: v.title, order: fallbackList.length })
        }
      })
    }
    return fallbackList.length > 0
      ? fallbackList
      : [{ url: PRODUCT_PLACEHOLDER, alt: product.name, order: 0 }]
  }, [product.images, product.variants, product.name])

  const isLogoFallback = product.images.length === 0

  const hasVariants = Boolean(product.hasVariants && product.variants && product.variants.length > 0)

  // Initialize selected options (e.g. { "الحجم": "كبير", "اللون": "وردي" })
  const initialOptions = useMemo<Record<string, string>>(() => {
    if (!hasVariants || !product.options || product.options.length === 0) return {}
    const map: Record<string, string> = {}
    product.options.forEach(opt => {
      if (opt.values.length > 0) {
        map[opt.name] = opt.values[0]
      }
    })
    return map
  }, [hasVariants, product.options])

  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>(initialOptions)

  // Find matching variant based on selected options
  const activeVariant = useMemo<ProductVariant | undefined>(() => {
    if (!hasVariants || !product.variants) return undefined
    const match = product.variants.find(v => {
      if (!v.optionsValues) return false
      return Object.entries(selectedOptions).every(([optName, optVal]) => v.optionsValues[optName] === optVal)
    })
    return match || product.variants[0]
  }, [hasVariants, product.variants, selectedOptions])

  // Determine pricing based on variant or base product
  const basePrice = activeVariant ? activeVariant.price : product.price
  const baseSalePrice = activeVariant ? activeVariant.salePrice : product.salePrice
  const onSale = typeof baseSalePrice === 'number' && baseSalePrice > 0 && baseSalePrice < basePrice
  const effectivePrice = onSale ? baseSalePrice! : basePrice

  // Determine stock based on variant or base product
  const currentStock = activeVariant
    ? (typeof activeVariant.stockQuantity === 'number' ? activeVariant.stockQuantity : 0)
    : (typeof product.stockQuantity === 'number' ? product.stockQuantity : (product.isAvailable ? 10 : 0))

  const cartKey = activeVariant ? `${product.id}::${activeVariant.id}` : product.id
  const currentCartQuantity = cartItems.find(item => item.id === cartKey)?.quantity || 0
  const hasStock = currentStock > 0 && Boolean(product.isAvailable) && (!activeVariant || activeVariant.isAvailable !== false)
  const remainingStock = Math.max(0, currentStock - currentCartQuantity)

  const isAvailable = hasStock && remainingStock > 0

  const [activeIdx, setActiveIdx] = useState(0)
  const [fullscreen, setFullscreen] = useState(false)
  const [qty, setQty] = useState(1)
  const [added, setAdded] = useState(false)
  const { formatPrice } = useCurrency()

  const prev = () => setActiveIdx(i => (i - 1 + images.length) % images.length)
  const next = () => setActiveIdx(i => (i + 1) % images.length)

  function handleAdd() {
    if (!isAvailable || qty > remainingStock) return
    onAddToCart(product, qty, activeVariant)
    setAdded(true)
    setTimeout(() => {
      setAdded(false)
      onClose()
    }, 900)
  }

  function handleOptionSelect(optionName: string, value: string) {
    const nextOptions = { ...selectedOptions, [optionName]: value }
    setSelectedOptions(nextOptions)

    // Automatically switch main image to match the newly selected color / variant!
    if (product.variants) {
      // 1. Try exact match of all options
      let match = product.variants.find(v => {
        if (!v.optionsValues) return false
        return Object.entries(nextOptions).every(([k, vVal]) => v.optionsValues[k] === vVal) && v.imageUrl
      })

      // 2. If no exact match image, try matching the specific color option image
      if (!match?.imageUrl) {
        match = product.variants.find(v => v.optionsValues?.[optionName] === value && v.imageUrl)
      }

      if (match?.imageUrl) {
        const foundIdx = images.findIndex(img => img.url === match?.imageUrl)
        if (foundIdx >= 0) {
          setActiveIdx(foundIdx)
        }
      }
    }
  }

  const discountPercent = onSale && basePrice > 0
    ? Math.round(((basePrice - effectivePrice) / basePrice) * 100)
    : 0

  return (
    <Modal onClose={onClose} size="lg" className="p-0 overflow-hidden bg-white border border-[#EED5DF] rounded-3xl shadow-2xl">
      {/* Close button */}
      <button
        onClick={onClose}
        className="absolute top-4 left-4 z-20 w-9 h-9 rounded-full bg-white/90 border border-[#EED5DF] text-[#855A6B] hover:text-[#B2456E] hover:bg-[#F7E3EA] flex items-center justify-center transition-all shadow-sm group cursor-pointer"
        aria-label="إغلاق تفاصيل الهدية"
      >
        <X className="w-4 h-4 transition-transform duration-200 group-hover:rotate-90" />
      </button>

      <div className="flex flex-col lg:grid lg:grid-cols-12">

        {/* Image gallery */}
        <div className="lg:col-span-5 bg-[#FBF5F6] p-4 sm:p-6 flex flex-col justify-center border-b lg:border-b-0 lg:border-l border-[#EED5DF]">
          <div className="relative w-full max-w-[340px] sm:max-w-[380px] lg:max-w-full mx-auto h-[290px] sm:h-[340px] lg:h-[380px] rounded-2xl overflow-hidden bg-white border border-[#EED5DF] group shrink-0 shadow-xs flex items-center justify-center">
            <img
              src={images[activeIdx]?.url || PRODUCT_PLACEHOLDER}
              alt={images[activeIdx]?.alt || product.name}
              className={`w-full h-full transition-transform duration-500 group-hover:scale-[1.03] ${isLogoFallback ? 'object-contain p-6' : 'object-cover'}`}
              loading="eager"
              onError={(e) => { e.currentTarget.src = PRODUCT_PLACEHOLDER; e.currentTarget.className = e.currentTarget.className.replace('object-cover', 'object-contain p-6') }}
              onClick={() => setFullscreen(true)}
              style={{ cursor: 'zoom-in' }}
            />

            <button
              onClick={() => setFullscreen(true)}
              className="absolute top-2 left-2 w-8 h-8 rounded-full bg-white/90 backdrop-blur-sm text-[#855A6B] hover:text-[#B2456E] flex items-center justify-center shadow-sm opacity-0 group-hover:opacity-100 transition-opacity"
              title="تكبير الصورة"
              aria-label="تكبير الصورة"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>

            {images.length > 1 && (
              <>
                <button
                  onClick={e => { e.stopPropagation(); prev() }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 backdrop-blur-sm text-[#855A6B] hover:bg-[#B2456E] hover:text-white flex items-center justify-center shadow-md transition-colors"
                  aria-label="الصورة السابقة"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  onClick={e => { e.stopPropagation(); next() }}
                  className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 backdrop-blur-sm text-[#855A6B] hover:bg-[#B2456E] hover:text-white flex items-center justify-center shadow-md transition-colors"
                  aria-label="الصورة التالية"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </>
            )}

            {images.length > 1 && (
              <span className="absolute bottom-2 right-2 bg-black/60 text-white text-[10px] px-2 py-0.5 rounded-full backdrop-blur-sm font-bold">
                {activeIdx + 1}/{images.length}
              </span>
            )}

            {onSale && discountPercent > 0 && (
              <span className="absolute top-2 right-2 rounded-full bg-[#B2456E] text-white text-[10px] font-black px-2.5 py-1 shadow-md">
                خصم {discountPercent}%
              </span>
            )}
          </div>

          {images.length > 1 && (
            <div className="flex items-center justify-center lg:justify-start gap-2 overflow-x-auto no-scrollbar pt-3 pb-1">
              {images.map((img, i) => (
                <button
                  key={i}
                  onClick={() => setActiveIdx(i)}
                  className={`w-14 h-14 rounded-xl overflow-hidden border-2 transition-all shrink-0 bg-white ${
                    i === activeIdx ? 'border-[#B2456E] scale-105' : 'border-[#EED5DF] hover:border-[#B2456E]/50'
                  }`}
                  aria-label={`صورة ${i + 1}`}
                >
                  <img src={img.url} alt="" className="w-full h-full object-cover" loading="lazy" />
                </button>
              ))}
            </div>
          )}

          <div className="hidden sm:flex mt-3 pt-3 border-t border-[#EED5DF] items-center gap-1.5 text-xs text-[#855A6B] font-semibold">
            <ShieldCheck className="w-3.5 h-3.5 text-[#B2456E]" />
            عناية صحية وطبيعية مختارة بعناية
          </div>
        </div>

        {/* Details */}
        <div className="lg:col-span-7 p-5 sm:p-7 lg:p-9 flex flex-col bg-white">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/viola-icon.svg"
                alt="فيولا"
                className="w-10 h-10 rounded-xl border border-[#EED5DF] bg-white object-contain p-1 shrink-0 shadow-xs"
              />
              <div className="min-w-0">
                <p className="text-xs font-black text-[#B2456E] m-0 truncate">فيولا</p>
                <p className="text-[10px] text-[#855A6B] m-0 mt-0.5 font-bold">منتجات عناية صحية وطبيعية</p>
              </div>
            </div>
            <span className="hidden sm:inline-flex text-[10px] font-bold text-[#B2456E] bg-[#F7E3EA] border border-[#EED5DF] rounded-full px-2.5 py-1 shrink-0">
              معلومات المنتج
            </span>
          </div>

          <div className="pt-2">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-[11px] font-black text-[#B2456E] uppercase tracking-wider">
                {product.categoryName}
              </span>
              <div className="flex items-center gap-1.5">
                {product.badge && (
                  <span className="bg-[#F7E3EA] border border-[#EED5DF] text-[#B2456E] text-[10px] font-black px-2.5 py-0.5 rounded-full">
                    {product.badge}
                  </span>
                )}
              </div>
            </div>

            <h2 className="text-xl sm:text-2xl font-black text-[#4F1B30] m-0 mb-3 leading-snug">
              {product.name}
            </h2>

            <div className="flex items-baseline gap-2.5 mb-2 flex-wrap">
              <strong className={`text-2xl sm:text-3xl font-black ${onSale ? 'text-[#B2456E]' : 'text-[#4F1B30]'}`} dir="ltr">
                {formatPrice(effectivePrice * qty)}
              </strong>
              {onSale && (
                <span className="text-base text-[#855A6B] line-through font-medium" dir="ltr">
                  {formatPrice(basePrice * qty)}
                </span>
              )}
              {qty > 1 && (
                <span className="text-xs text-[#855A6B] font-medium">
                  ({formatPrice(effectivePrice)} للقطعة)
                </span>
              )}
            </div>

            {onSale && product.saleEndDate && (
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#B2456E] bg-[#F7E3EA] border border-[#EED5DF] rounded-full px-3 py-1 mb-4">
                <span>⏱ {getOfferRemainingLabel(product.saleEndDate) || 'عرض محدود'}</span>
                <span className="text-[#855A6B] font-semibold">• ينتهي في {formatShortDate(product.saleEndDate)}</span>
              </div>
            )}
            {!(onSale && product.saleEndDate) && <div className="mb-2" />}

            {/* ── Product Variants Selection ── */}
            {hasVariants && product.options && product.options.length > 0 && (
              <div className="mb-5 space-y-4 bg-gradient-to-b from-[#FBF5F6] to-white p-4 rounded-2xl border border-[#EED5DF] shadow-2xs">
                {product.options.map(opt => {
                  const isColor = opt.name.includes('لون') || opt.name.toLowerCase().includes('color')
                  const isSize = opt.name.includes('حجم') || opt.name.includes('مقاس') || opt.name.toLowerCase().includes('size')

                  return (
                    <div key={opt.id || opt.name} className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#4F1B30] flex items-center gap-1.5">
                          {isColor ? (
                            <Palette className="w-3.5 h-3.5 text-[#B2456E]" />
                          ) : isSize ? (
                            <Layers className="w-3.5 h-3.5 text-[#B2456E]" />
                          ) : (
                            <span className="w-2 h-2 rounded-full bg-[#B2456E]" />
                          )}
                          <span>{opt.name}:</span>
                          <strong className="text-[#B2456E] font-black">{selectedOptions[opt.name] || opt.values[0]}</strong>
                        </span>
                        <span className="text-[10px] text-[#855A6B] font-bold">
                          ({opt.values.length} خيارات)
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {opt.values.map(val => {
                          const isSelected = selectedOptions[opt.name] === val
                          const matchingVariant = product.variants?.find(v => v.optionsValues?.[opt.name] === val)
                          const colorHex = matchingVariant?.colorHex

                          // Check if this option value is out of stock in combination with other chosen options
                          const testCombo = { ...selectedOptions, [opt.name]: val }
                          const comboVariant = product.variants?.find(v => {
                            if (!v.optionsValues) return false
                            return Object.entries(testCombo).every(([k, vVal]) => v.optionsValues[k] === vVal)
                          })
                          const isComboOutOfStock = comboVariant && (comboVariant.stockQuantity || 0) <= 0

                          return (
                            <button
                              key={val}
                              type="button"
                              onClick={() => handleOptionSelect(opt.name, val)}
                              className={`relative group px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                                isSelected
                                  ? 'bg-[#B2456E] text-white shadow-sm ring-2 ring-[#B2456E]/30 scale-[1.02]'
                                  : isComboOutOfStock
                                  ? 'bg-gray-100 text-gray-400 border border-gray-200 line-through opacity-70'
                                  : 'bg-white text-[#4F1B30] border border-[#EED5DF] hover:border-[#B2456E] hover:text-[#B2456E] hover:bg-[#F7E3EA]'
                              }`}
                            >
                              {isColor && colorHex && (
                                <span
                                  className={`w-4 h-4 rounded-full border shrink-0 transition-transform ${
                                    isSelected ? 'border-white scale-110 shadow-sm' : 'border-black/20'
                                  }`}
                                  style={{ backgroundColor: colorHex }}
                                />
                              )}
                              <span>{val}</span>
                              {isSelected && (
                                <Check className="w-3.5 h-3.5 text-white mr-0.5 animate-scale-in" />
                              )}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}

                {/* Selected Combo Summary pill */}
                {Object.keys(selectedOptions).length > 0 && (
                  <div className="pt-2 border-t border-[#EED5DF] flex items-center justify-between text-[11px] text-[#855A6B]">
                    <span>المواصفة المحددة:</span>
                    <span className="font-bold text-[#4F1B30] bg-[#FBF5F6] px-2.5 py-0.5 rounded-lg border border-[#EED5DF]">
                      {Object.values(selectedOptions).join(' / ')}
                    </span>
                  </div>
                )}
              </div>
            )}

            <p className="text-xs sm:text-sm text-[#855A6B] leading-relaxed mb-4 whitespace-pre-line font-medium">
              {product.description || 'منتج عناية صحية وطبيعية 100%، مختار بعناية ليمنح بشرتك وشعرك وجسمك عناية لطيفة وفعّالة.'}
            </p>

            {/* Stock status indicator */}
            <div className="flex items-center gap-2 mb-4 p-2.5 rounded-xl bg-[#FBF5F6] border border-[#EED5DF]">
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${isAvailable ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`} />
              <span className={`text-xs font-bold ${isAvailable ? 'text-emerald-700' : 'text-rose-700'}`}>
                {isAvailable
                  ? 'متوفر وجاهز للتجهيز والتوصيل'
                  : hasStock && currentCartQuantity >= currentStock
                  ? 'تمت إضافة كامل الكمية المتاحة إلى السلة'
                  : 'نفذت الكمية — غير متوفر حالياً'}
              </span>
            </div>

            {isAvailable && (
              <div className="flex items-center gap-3 mb-4">
                <span className="text-xs font-bold text-[#4F1B30]">الكمية:</span>
                <div className="flex items-center gap-2 bg-[#FBF5F6] border border-[#EED5DF] rounded-xl px-3 py-1.5 shadow-xs">
                  <button
                    onClick={() => setQty(q => Math.max(1, q - 1))}
                    className="w-6 h-6 rounded-lg hover:bg-white flex items-center justify-center text-[#855A6B] hover:text-[#B2456E] transition-colors"
                    aria-label="تقليل الكمية"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-bold text-sm text-[#4F1B30] w-5 text-center">{qty}</span>
                  <button
                    onClick={() => setQty(q => remainingStock > 0 ? Math.min(remainingStock, q + 1) : q)}
                    disabled={remainingStock <= 0 || qty >= remainingStock}
                    className="w-6 h-6 rounded-lg hover:bg-white flex items-center justify-center text-[#855A6B] hover:text-[#B2456E] transition-colors disabled:opacity-40"
                    aria-label="زيادة الكمية"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4">
              <div className="flex items-center gap-2 text-[11px] text-[#855A6B] bg-[#FBF5F6] p-2.5 rounded-xl border border-[#EED5DF] font-semibold">
                <ShieldCheck className="w-3.5 h-3.5 text-[#B2456E] shrink-0" />
                <span>عناية صحية وطبية موثوقة</span>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-[#855A6B] bg-[#FBF5F6] p-2.5 rounded-xl border border-[#EED5DF] font-semibold">
                <Sparkles className="w-3.5 h-3.5 text-[#C99E82] shrink-0" />
                <span>مكونات طبيعية 100%</span>
              </div>
            </div>
          </div>

          <div className="sticky bottom-0 z-20 -mx-4 sm:-mx-6 mt-auto px-4 sm:px-6 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[#EED5DF] bg-white/95 backdrop-blur-md shadow-[0_-8px_24px_rgba(79,27,48,0.08)] flex items-center gap-2.5 lg:static lg:mx-0 lg:px-0 lg:pb-0 lg:bg-transparent lg:backdrop-blur-none lg:shadow-none">
            {onToggleFavorite && (
              <button
                type="button"
                onClick={() => onToggleFavorite(product)}
                className={`h-12 w-12 shrink-0 rounded-2xl border flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
                  isFavorite
                    ? 'bg-[#F7E3EA] border-[#B2456E]/40 text-[#B2456E] shadow-xs'
                    : 'bg-[#FBF5F6] border-[#EED5DF] text-[#855A6B] hover:border-[#B2456E]/40 hover:text-[#B2456E]'
                }`}
                aria-label={isFavorite ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
                aria-pressed={isFavorite}
                title={isFavorite ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
              >
                <Heart className={`w-5 h-5 ${isFavorite ? 'fill-[#B2456E] text-[#B2456E]' : ''}`} />
              </button>
            )}
            <button
              onClick={handleAdd}
              disabled={!isAvailable}
              className={`flex-1 py-3.5 rounded-2xl font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer ${
                added
                  ? 'bg-emerald-600 text-white'
                  : 'bg-[#B2456E] hover:bg-[#943459] text-white shadow-md active:scale-95'
              } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {added ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>تمت الإضافة إلى السلة بنجاح!</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-4 h-4" />
                  <span>{!isAvailable ? 'غير متوفر حالياً' : hasStock && currentCartQuantity >= currentStock ? 'الكمية مكتملة في السلة' : 'أضف إلى السلة'}</span>
                </>
              )}
            </button>
          </div>
        </div>

      </div>

      {fullscreen && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 cursor-zoom-out"
          onClick={() => setFullscreen(false)}
        >
          <img
            src={images[activeIdx]?.url || PRODUCT_PLACEHOLDER}
            alt={images[activeIdx]?.alt || product.name}
            className="max-h-[90vh] max-w-[90vw] object-contain rounded-2xl shadow-2xl"
          />
        </div>
      )}
    </Modal>
  )
}
