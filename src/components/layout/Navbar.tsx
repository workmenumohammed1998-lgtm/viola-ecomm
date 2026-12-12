import { useState, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import {
  ShoppingBag,
  ShoppingCart,
  Search,
  Menu,
  X,
  Plus,
  Minus,
  Trash2,
  ArrowLeft,
  Sparkles,
  Truck,
  AlertCircle,
  Leaf,
  Heart,
  Lock,
  Home,
  LayoutGrid,
  Package,
  UserRound,
  MessageCircle,
  Camera,
  ThumbsUp,
} from 'lucide-react'
import type { CartItem, Product, ProductVariant, SiteSettings } from '../../types'
import ProductModal from '../store/ProductModal'
import ViolaLogo from '../ui/ViolaLogo'
import { useCurrency } from '../../context/CurrencyContext'
import { getFreeShippingStatus, isProductOnSale, getEffectiveProductPrice, getEffectiveCartItemPrice } from '../../utils/commerce'
import { BRAND, resolveStoreName } from '../../utils/brand'
import { PRODUCT_PLACEHOLDER } from '../../utils/placeholder'
import { isValidWhatsAppNumber, normalizeWhatsAppNumber, whatsappLink } from '../../utils/whatsapp'

interface Props {
  cartCount: number
  cartTotal: number
  cartItems: CartItem[]
  onRemoveItem: (id: string) => void
  onUpdateQty?: (id: string, qty: number) => void
  onCheckout: () => void
  settings?: SiteSettings
  favoriteCount?: number
  favoriteItems?: Product[]
  onRemoveFavorite?: (id: string) => void
  onClearFavorites?: () => void
  onAddToCart?: (product: Product, quantity?: number, selectedVariant?: ProductVariant) => void
}

const NAV_LINKS = [
  { to: '/', label: 'الرئيسية' },
  { to: '/products', label: 'المنتجات' },
  { to: '/categories', label: 'الأقسام' },
  { to: '/#story', label: 'من نحن' },
  { to: '/#contact', label: 'تواصل معنا' },
]

export default function Navbar({
  cartCount,
  cartTotal,
  cartItems,
  onRemoveItem,
  onUpdateQty,
  onCheckout,
  settings,
  favoriteCount = 0,
  favoriteItems = [],
  onRemoveFavorite,
  onClearFavorites,
  onAddToCart,
}: Props) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const [favoritesOpen, setFavoritesOpen] = useState(false)
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false)
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null)
  const [searchQuery, setSearchQuery] = useState('')

  const { formatPrice } = useCurrency()
  const navigate = useNavigate()
  const location = useLocation()
  const storeName = resolveStoreName(settings?.storeName)

  const whatsappNumber = settings?.whatsappNumber || ''
  const whatsappDigits = normalizeWhatsAppNumber(whatsappNumber)
  const hasWhatsApp = isValidWhatsAppNumber(whatsappNumber)
  const mobileBottomTabs = [
    { to: '/', label: 'الرئيسية', icon: Home },
    { to: '/products', label: 'المنتجات', icon: Package },
    { to: '/categories', label: 'الأقسام', icon: LayoutGrid },
    { to: '/track', label: 'طلباتي', icon: Truck },
    ...(hasWhatsApp ? [{ href: whatsappLink(whatsappNumber), label: 'واتساب', icon: MessageCircle }] : []),
  ]

  useEffect(() => {
    if (!menuOpen && !cartOpen && !favoritesOpen) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previous }
  }, [menuOpen, cartOpen, favoritesOpen])

  function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    if (searchQuery.trim()) {
      navigate(`/products?q=${encodeURIComponent(searchQuery.trim())}`)
      setMenuOpen(false)
      setMobileSearchOpen(false)
    }
  }

  function isActive(to: string) {
    if (to.startsWith('/#')) return location.hash === to.slice(1)
    if (to === '/') return location.pathname === '/' && !location.hash
    return location.pathname.startsWith(to)
  }

  const {
    enabled: freeShippingEnabled,
    isFreeShipping,
    remaining: remainingForFreeShipping,
    progress: freeShippingProgress,
  } = getFreeShippingStatus(cartTotal, settings?.freeShippingThreshold, settings?.freeShippingEnabled !== false)
  const ordersEnabled = settings?.ordersEnabled !== false

  return (
    <>
      {!ordersEnabled && (
        <div className="bg-[#F7E3EA] text-[#B2456E] text-center text-[11px] sm:text-xs py-2 px-4 flex items-center justify-center gap-2 tracking-wide border-b border-[#EED5DF]">
          <AlertCircle className="w-3.5 h-3.5 text-[#B2456E] shrink-0" />
          <span className="font-semibold">استقبال الطلبات متوقف مؤقتاً — يمكنك تصفح المنتجات بالكامل</span>
        </div>
      )}

      {/* Main Sticky Header matching mockup */}
      <header className="sticky top-0 z-40 bg-white/98 backdrop-blur-md border-b border-[#EED5DF] shadow-[0_6px_24px_rgba(178,69,110,0.08)]">
        {/* Desktop Top Pink Wave Strip + Centered Arch Logo */}
        <div className="hidden lg:block relative">
          {/* Pink wave background */}
          <div
            className="h-[46px] w-full relative overflow-hidden"
            style={{ background: 'linear-gradient(90deg, #F7C6D5 0%, #F29CBE 50%, #F7C6D5 100%)' }}
          >
            <div className="container h-full flex items-center justify-between">
              {/* Right side (RTL): Track / Account, Favorites, Cart */}
              <div className="flex items-center gap-3 text-[#4F1B30]">
                <Link
                  to="/track"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#4F1B30] hover:text-[#B2456E] no-underline transition-colors"
                  title="تتبع طلبك"
                >
                  <UserRound className="w-4 h-4 stroke-[1.9]" />
                  <span>تتبع طلبي</span>
                </Link>

                <button
                  type="button"
                  onClick={() => setFavoritesOpen(true)}
                  className="relative inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-white/40 text-[#4F1B30] hover:text-[#B2456E] transition-colors cursor-pointer"
                  title="المفضلة"
                  aria-label={`المفضلة (${favoriteCount})`}
                >
                  <Heart className={`w-4 h-4 stroke-[1.9] ${favoriteCount > 0 ? 'fill-[#B2456E] text-[#B2456E]' : ''}`} />
                  {favoriteCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 bg-[#DF7396] text-white text-[9px] font-bold min-w-[16px] h-[16px] px-1 rounded-full flex items-center justify-center font-latin">
                      {favoriteCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setCartOpen(true)}
                  className="relative inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-white/40 text-[#4F1B30] hover:text-[#B2456E] transition-colors cursor-pointer"
                  title="سلة التسوق"
                  aria-label={`سلة التسوق (${cartCount})`}
                >
                  <ShoppingCart className="w-4 h-4 stroke-[1.9]" />
                  <span className="absolute -top-0.5 -right-0.5 bg-[#B2456E] text-white text-[9px] font-bold min-w-[16px] h-[16px] px-1 rounded-full flex items-center justify-center font-latin">
                    {cartCount}
                  </span>
                </button>
              </div>

              {/* Left side (RTL): Social icons */}
              <div className="flex items-center gap-2.5 text-[#4F1B30]">
                {whatsappDigits && (
                  <a
                    href={whatsappLink(whatsappNumber)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-7 h-7 rounded-full hover:bg-white/40 flex items-center justify-center text-[#4F1B30] hover:text-[#B2456E] transition-colors"
                    aria-label="واتساب"
                  >
                    <MessageCircle className="w-4 h-4 stroke-[1.9]" />
                  </a>
                )}
                {settings?.socialLinks?.instagram && (
                  <a
                    href={settings.socialLinks.instagram}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-7 h-7 rounded-full hover:bg-white/40 flex items-center justify-center text-[#4F1B30] hover:text-[#B2456E] transition-colors"
                    aria-label="إنستغرام"
                  >
                    <Camera className="w-4 h-4 stroke-[1.9]" />
                  </a>
                )}
                {settings?.socialLinks?.facebook && (
                  <a
                    href={settings.socialLinks.facebook}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-7 h-7 rounded-full hover:bg-white/40 flex items-center justify-center text-[#4F1B30] hover:text-[#B2456E] transition-colors"
                    aria-label="فيسبوك"
                  >
                    <ThumbsUp className="w-4 h-4 stroke-[1.9]" />
                  </a>
                )}
                <span className="text-[11px] font-bold text-[#4F1B30] hidden xl:inline">
                  {BRAND.tagline}
                </span>
              </div>
            </div>
          </div>

          {/* Centered White Arch with Full Viola Lockup */}
          <div className="relative bg-white">
            <div className="container flex items-center justify-between h-[56px]">
              {/* Right side (RTL): Nav Links */}
              <nav className="flex items-center gap-6" aria-label="التنقل الرئيسي">
                {NAV_LINKS.map(link => (
                  <HeaderNavLink key={link.to} to={link.to} active={isActive(link.to)}>
                    {link.label}
                  </HeaderNavLink>
                ))}
              </nav>

              {/* Center Arch Logo overlapping the wave */}
              <Link
                to="/"
                onClick={() => setMenuOpen(false)}
                title={storeName}
                className="no-underline group absolute left-1/2 -translate-x-1/2 -top-[42px] z-20 bg-white rounded-t-[80px] rounded-b-[18px] px-5 pt-1.5 pb-1 shadow-[0_6px_22px_rgba(178,69,110,0.08)] flex flex-col items-center"
              >
                <ViolaLogo variant="header" className="h-[72px] sm:h-[78px]" />
              </Link>

              {/* Left side (RTL): Search Bar Pill */}
              <form
                onSubmit={handleSearch}
                className="flex items-center gap-2 bg-[#FBF5F6] border border-[#EED5DF] rounded-full h-[38px] px-4 focus-within:border-[#DF7396] focus-within:bg-white focus-within:shadow-[0_0_0_3px_rgba(214,65,122,0.12)] transition-all w-56 xl:w-64"
                role="search"
              >
                <Search className="w-4 h-4 text-[#B2456E] shrink-0" />
                <input
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="ابحث عن منتج..."
                  className="border-0 outline-none text-xs text-[#4F1B30] placeholder-[#855A6B] bg-transparent flex-1"
                  aria-label="بحث في المتجر"
                />
                {searchQuery && (
                  <button type="button" onClick={() => setSearchQuery('')} className="text-[#855A6B] hover:text-[#B2456E] cursor-pointer" aria-label="مسح البحث">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </form>
            </div>
          </div>
        </div>

        {/* Mobile Header (matching phone in mockup: Hamburger right | Logo center | Search + Cart left) */}
        <div className="lg:hidden">
          <div className="container flex items-center justify-between h-[64px] gap-2">
            {/* Right (RTL): Hamburger */}
            <button
              className="w-10 h-10 rounded-full border border-[#EED5DF] bg-[#FBF5F6] flex items-center justify-center text-[#B2456E] hover:bg-[#F7E3EA] transition-colors cursor-pointer shrink-0"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label="فتح القائمة"
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            {/* Center: Viola Logo */}
            <Link
              to="/"
              className="no-underline flex items-center justify-center"
              onClick={() => setMenuOpen(false)}
              title={storeName}
            >
              <ViolaLogo variant="header" className="!h-12" />
            </Link>

            {/* Left (RTL): Search + Cart */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setMobileSearchOpen(prev => !prev)}
                className="w-10 h-10 rounded-full border border-[#EED5DF] bg-[#FBF5F6] flex items-center justify-center text-[#B2456E] hover:bg-[#F7E3EA] transition-colors cursor-pointer"
                aria-label="بحث"
              >
                <Search className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className="relative w-10 h-10 rounded-full bg-[#B2456E] text-white flex items-center justify-center shadow-[0_4px_12px_rgba(178,69,110,0.28)] cursor-pointer"
                aria-label={`سلة التسوق (${cartCount})`}
              >
                <ShoppingCart className="w-4 h-4" />
                <span className="absolute -top-1 -right-1 bg-[#DF7396] text-white text-[10px] font-bold min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center font-latin border border-white">
                  {cartCount}
                </span>
              </button>
            </div>
          </div>

          {/* Mobile inline search bar */}
          {mobileSearchOpen && (
            <div className="container pb-3 animate-fade-in">
              <form onSubmit={handleSearch} className="flex items-center gap-2 bg-[#FBF5F6] border border-[#EED5DF] rounded-full px-4 h-[42px] focus-within:border-[#DF7396] focus-within:bg-white">
                <Search className="w-4 h-4 text-[#B2456E]" />
                <input
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="ابحث عن منتج..."
                  autoFocus
                  className="border-0 outline-none text-xs bg-transparent flex-1 text-[#4F1B30] placeholder-[#855A6B]"
                  aria-label="بحث في المتجر"
                />
                {searchQuery && (
                  <button type="button" onClick={() => setSearchQuery('')} aria-label="مسح البحث">
                    <X className="w-4 h-4 text-[#855A6B]" />
                  </button>
                )}
              </form>
            </div>
          )}
        </div>
      </header>

        {/* Redesigned Customer Storefront Slide-Over Sidebar */}
        {menuOpen && (
          <div
            className="lg:hidden fixed inset-0 z-50 bg-[#4F1B30]/40 backdrop-blur-sm animate-fade-in"
            onClick={() => setMenuOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-label="القائمة الجانبية للمتجر"
          >
            <aside
              className="fixed top-0 right-0 bottom-0 w-[86%] max-w-[340px] bg-[#FBF5F6] border-l border-[#EED5DF] rounded-l-[28px] shadow-2xl flex flex-col overflow-hidden"
              style={{ animation: 'slideInRight 0.3s cubic-bezier(.22,.61,.36,1) both' }}
              onClick={e => e.stopPropagation()}
            >
              {/* Sidebar Brand Header */}
              <div className="relative px-5 pt-5 pb-4 bg-gradient-to-l from-[#F7E3EA] via-[#FBF5F6] to-[#F3E2D5] border-b border-[#EED5DF] flex items-center justify-between gap-3 shrink-0">
                <Link
                  to="/"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 no-underline"
                >
                  <ViolaLogo variant="header" className="!h-12" />
                </Link>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  className="w-9 h-9 rounded-full bg-white border border-[#EED5DF] text-[#B2456E] hover:bg-[#F7E3EA] flex items-center justify-center transition-colors cursor-pointer shrink-0 shadow-2xs"
                  aria-label="إغلاق القائمة"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable Sidebar Body */}
              <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
                {/* Search Pill */}
                <form
                  onSubmit={handleSearch}
                  className="flex items-center gap-2 bg-white border border-[#EED5DF] rounded-full px-3.5 h-[44px] focus-within:border-[#B2456E] focus-within:shadow-[0_0_0_3px_rgba(178,69,110,0.12)] transition-all"
                >
                  <Search className="w-4 h-4 text-[#B2456E] shrink-0" />
                  <input
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder="ابحثي عن منتج..."
                    className="border-0 outline-none text-xs bg-transparent flex-1 text-[#4F1B30] placeholder-[#855A6B]"
                    aria-label="بحث في المتجر"
                  />
                  {searchQuery && (
                    <button type="button" onClick={() => setSearchQuery('')} aria-label="مسح البحث" className="text-[#855A6B] hover:text-[#B2456E]">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </form>

                {/* Card-Based Navigation Tiles */}
                <div className="space-y-2">
                  {[
                    { to: '/', label: 'الرئيسية', icon: Home },
                    { to: '/products', label: 'المنتجات', icon: Package },
                    { to: '/categories', label: 'الأقسام', icon: LayoutGrid },
                    { to: '/#story', label: 'من نحن', icon: Sparkles },
                    { to: '/#contact', label: 'تواصل معنا', icon: MessageCircle },
                    { to: '/track', label: 'تتبع طلبك', icon: Truck },
                  ].map(({ to, label, icon: Icon }) => {
                    const active = isActive(to)
                    return (
                      <Link
                        key={to}
                        to={to}
                        onClick={() => setMenuOpen(false)}
                        className={`flex items-center justify-between gap-3 rounded-2xl px-3.5 py-3 border no-underline transition-all ${
                          active
                            ? 'bg-[#B2456E] text-white border-[#B2456E] shadow-[0_6px_16px_rgba(178,69,110,0.22)]'
                            : 'bg-white text-[#4F1B30] border-[#EED5DF] hover:border-[#DF7396] hover:bg-[#F7E3EA]/40'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                            active ? 'bg-white/20 text-white' : 'bg-[#F7E3EA] text-[#B2456E]'
                          }`}>
                            <Icon className="w-4 h-4" />
                          </span>
                          <span className="text-xs font-bold">{label}</span>
                        </div>
                        <ArrowLeft className={`w-3.5 h-3.5 ${active ? 'text-white/80' : 'text-[#855A6B]'}`} />
                      </Link>
                    )
                  })}
                </div>

                {/* Quick Action Tiles: Favorites & Cart */}
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => { setMenuOpen(false); setFavoritesOpen(true) }}
                    className="flex items-center gap-2 rounded-2xl bg-white border border-[#EED5DF] hover:border-[#DF7396] p-3 text-right cursor-pointer transition-colors"
                  >
                    <span className="w-8 h-8 rounded-xl bg-[#F7E3EA] text-[#B2456E] flex items-center justify-center shrink-0">
                      <Heart className={`w-4 h-4 ${favoriteCount > 0 ? 'fill-[#DF7396] text-[#DF7396]' : ''}`} />
                    </span>
                    <div className="min-w-0">
                      <span className="block text-[11px] font-bold text-[#4F1B30]">المفضلة</span>
                      <span className="block text-[10px] text-[#855A6B] font-latin">{favoriteCount} منتج</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => { setMenuOpen(false); setCartOpen(true) }}
                    className="flex items-center gap-2 rounded-2xl bg-white border border-[#EED5DF] hover:border-[#DF7396] p-3 text-right cursor-pointer transition-colors"
                  >
                    <span className="w-8 h-8 rounded-xl bg-[#F7E3EA] text-[#B2456E] flex items-center justify-center shrink-0">
                      <ShoppingBag className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <span className="block text-[11px] font-bold text-[#4F1B30]">السلة</span>
                      <span className="block text-[10px] text-[#855A6B] font-latin">{cartCount} قطعة</span>
                    </div>
                  </button>
                </div>
              </div>

              {/* Sidebar Footer CTA */}
              <div className="p-4 border-t border-[#EED5DF] bg-white space-y-2.5 shrink-0">
                <Link
                  to="/products"
                  onClick={() => setMenuOpen(false)}
                  className="btn-primary w-full text-xs"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>تسوقي الآن</span>
                </Link>
                <p className="text-center text-[10px] text-[#855A6B] font-semibold m-0">
                  {BRAND.fullName} · {BRAND.tagline}
                </p>
              </div>
            </aside>
          </div>
        )}

      {/* Mobile Bottom Tab Bar */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#EED5DF] rounded-t-[20px] shadow-[0_-8px_24px_rgba(178,69,110,0.10)] pb-[env(safe-area-inset-bottom,0px)]"
        aria-label="شريط التنقل السريع"
      >
        <div className={`${mobileBottomTabs.length === 5 ? 'grid-cols-5' : 'grid-cols-4'} grid h-14 px-2`}>
          {mobileBottomTabs.map(tab => {
            const Icon = tab.icon
            if ('href' in tab) {
              return (
                <a
                  key={tab.label}
                  href={tab.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="التواصل مع فيولا عبر واتساب"
                  className="flex flex-col items-center justify-center gap-1 no-underline text-[11px] font-bold text-[#855A6B] hover:text-[#25D366] transition-colors"
                >
                  <Icon className="w-5 h-5 stroke-[1.75]" />
                  <span>{tab.label}</span>
                </a>
              )
            }
            const active = isActive(tab.to)
            return (
              <Link
                key={tab.to}
                to={tab.to}
                className={`flex flex-col items-center justify-center gap-1 no-underline text-[11px] font-bold transition-colors ${
                  active ? 'text-[#B2456E]' : 'text-[#855A6B] hover:text-[#B2456E]'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.2]' : 'stroke-[1.75]'}`} />
                <span>{tab.label}</span>
              </Link>
            )
          })}
        </div>
      </nav>

      {hasWhatsApp && (
        <a
          href={whatsappLink(whatsappNumber)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="التواصل مع فيولا عبر واتساب"
          title="تواصل معنا عبر واتساب"
          className="hidden md:inline-flex fixed right-7 bottom-7 z-40 h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_8px_24px_rgba(37,211,102,0.35)] transition-transform hover:scale-105 hover:bg-[#1DA851] focus:outline-none focus:ring-4 focus:ring-[#25D366]/30"
        >
          <MessageCircle className="h-7 w-7 fill-white/15" strokeWidth={2.2} />
          <span className="sr-only">تواصل معنا عبر واتساب</span>
        </a>
      )}

      {/* Favorites drawer */}
      {favoritesOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#4F1B30]/45 backdrop-blur-sm animate-fade-in"
          onClick={() => setFavoritesOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="قائمة المفضلة"
        >
          <aside
            className="fixed left-0 top-0 bottom-0 w-full max-w-md bg-[#FBF5F6] border-r border-[#EED5DF] flex flex-col cart-drawer-enter shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="px-5 sm:px-6 py-4 border-b border-[#EED5DF] flex items-center justify-between bg-[#FBF5F6]">
              <div>
                <h3 className="text-xl font-bold text-[#4F1B30] m-0 flex items-center gap-2">
                  <Heart className="w-5 h-5 text-[#DF7396] fill-[#DF7396]" />
                  المفضلة
                  {favoriteCount > 0 && (
                    <span className="text-xs text-white font-bold bg-[#DF7396] px-2 py-0.5 rounded-full font-latin">
                      {favoriteCount}
                    </span>
                  )}
                </h3>
                <p className="text-[11px] text-[#855A6B] m-0 mt-0.5">
                  منتجاتك المحفوظة للعودة إليها لاحقاً
                </p>
              </div>
              <button
                onClick={() => setFavoritesOpen(false)}
                className="w-9 h-9 rounded-full border border-[#EED5DF] bg-white hover:border-[#DF7396] text-[#855A6B] hover:text-[#B2456E] flex items-center justify-center transition-colors cursor-pointer"
                aria-label="إغلاق المفضلة"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4">
              {favoriteItems.length === 0 ? (
                <div className="text-center py-20">
                  <div className="w-20 h-20 rounded-full bg-[#F7E3EA] border border-[#EED5DF] flex items-center justify-center mx-auto mb-5 text-[#B2456E]">
                    <Heart className="w-10 h-10 stroke-[1.75]" />
                  </div>
                  <h4 className="text-xl font-bold text-[#4F1B30] mb-2">
                    قائمة المفضلة فارغة
                  </h4>
                  <p className="text-xs text-[#855A6B] max-w-xs mx-auto mb-6 leading-relaxed">
                    اضغطي على أيقونة القلب بجانب أي منتج لحفظه هنا والرجوع إليه وقتما تشائين.
                  </p>
                  <button
                    onClick={() => { setFavoritesOpen(false); navigate('/products') }}
                    className="btn-primary"
                  >
                    <span>استكشفي المنتجات</span>
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <ul className="divide-y divide-[#EED5DF] list-none p-0 m-0">
                  {favoriteItems.map(item => {
                    const onSale = isProductOnSale(item)
                    const effectivePrice = getEffectiveProductPrice(item)
                    const hasVariants = Boolean(item.hasVariants && item.variants && item.variants.length > 0)
                    const totalStock = hasVariants
                      ? item.variants!.reduce((acc, v) => acc + (typeof v.stockQuantity === 'number' ? v.stockQuantity : 0), 0)
                      : (typeof item.stockQuantity === 'number' ? item.stockQuantity : (item.isAvailable ? 10 : 0))
                    const inStock = Boolean(item.isAvailable && totalStock > 0)

                    return (
                      <li key={item.id} className="py-4 flex gap-3.5 items-center">
                        <button
                          type="button"
                          onClick={() => {
                            setFavoritesOpen(false)
                            setQuickViewProduct(item)
                          }}
                          className="shrink-0 cursor-pointer"
                          aria-label={`عرض تفاصيل ${item.name}`}
                        >
                          <img
                            src={item.images[0]?.url || PRODUCT_PLACEHOLDER}
                            alt={item.name}
                            className="w-16 h-16 rounded-2xl object-cover bg-[#F7E3EA] border border-[#EED5DF]"
                            loading="lazy"
                          />
                        </button>

                        <div className="flex-1 min-w-0">
                          {item.categoryName && (
                            <span className="text-[10px] uppercase tracking-wider text-[#DF7396] font-bold block mb-0.5 truncate">
                              {item.categoryName}
                            </span>
                          )}
                          <h5 className="text-sm font-bold text-[#4F1B30] truncate m-0 mb-1">
                            {item.name}
                          </h5>
                          <div className="flex items-center justify-between gap-2 mt-1.5">
                            <div className="flex items-baseline gap-1.5" dir="ltr">
                              <span className="text-sm font-bold text-[#B2456E] font-latin">
                                {formatPrice(effectivePrice)}
                              </span>
                              {onSale && (
                                <span className="text-[11px] text-[#855A6B] line-through font-latin">
                                  {formatPrice(item.price)}
                                </span>
                              )}
                            </div>

                            {onAddToCart && (
                              <button
                                type="button"
                                disabled={!inStock}
                                onClick={() => {
                                  if (!inStock) return
                                  if (hasVariants) {
                                    setFavoritesOpen(false)
                                    setQuickViewProduct(item)
                                    return
                                  }
                                  onAddToCart(item)
                                }}
                                className="inline-flex items-center gap-1 rounded-full bg-[#B2456E] hover:bg-[#943459] text-white px-3 py-1.5 text-[11px] font-bold transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer shadow-xs"
                              >
                                <ShoppingBag className="w-3 h-3" />
                                <span>{!inStock ? 'غير متوفر' : hasVariants ? 'اختر النوع' : 'أضف للسلة'}</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {onRemoveFavorite && (
                          <button
                            type="button"
                            onClick={() => onRemoveFavorite(item.id)}
                            className="w-8 h-8 rounded-full flex items-center justify-center text-[#855A6B] hover:text-[#B2456E] hover:bg-[#F7E3EA] transition-colors shrink-0 cursor-pointer"
                            aria-label={`إزالة ${item.name} من المفضلة`}
                            title="إزالة من المفضلة"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>

            {favoriteItems.length > 0 && (
              <div className="px-5 sm:px-6 py-4 border-t border-[#EED5DF] bg-[#FBF5F6] flex items-center justify-between gap-3">
                {onClearFavorites && (
                  <button
                    type="button"
                    onClick={onClearFavorites}
                    className="text-xs font-bold text-[#855A6B] hover:text-[#B2456E] transition-colors cursor-pointer"
                  >
                    إفراغ المفضلة
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setFavoritesOpen(false)}
                  className="btn-primary py-2.5 px-5 text-xs mr-auto"
                >
                  متابعة التسوق
                </button>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Cart drawer */}
      {cartOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#4F1B30]/45 backdrop-blur-sm animate-fade-in"
          onClick={() => setCartOpen(false)}
          role="presentation"
        >
          <aside
            className="absolute bottom-0 right-0 h-[min(88vh,700px)] max-h-[90vh] w-full max-w-none rounded-t-3xl border-t border-[#EED5DF] bg-[#FBF5F6] shadow-2xl flex flex-col cart-sheet-enter sm:top-0 sm:bottom-auto sm:h-full sm:max-h-none sm:max-w-md sm:rounded-none sm:rounded-l-3xl sm:border-t-0 sm:border-r-0 sm:border-l"
            onClick={e => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="سلة التسوق"
          >
            <div className="flex items-center justify-between px-5 sm:px-6 py-5 border-b border-[#EED5DF] bg-[#FBF5F6]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#F7E3EA] border border-[#EED5DF] text-[#B2456E] flex items-center justify-center">
                  <ShoppingBag className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-[#4F1B30] m-0">
                    سلة التسوق
                  </h3>
                  <p className="text-[11px] text-[#855A6B] m-0 font-medium">
                    {cartCount > 0 ? `${cartCount} قطعة مضافة` : 'السلة فارغة'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setCartOpen(false)}
                className="w-9 h-9 rounded-full border border-[#EED5DF] bg-white hover:bg-[#F7E3EA] hover:border-[#DF7396] flex items-center justify-center text-[#855A6B] hover:text-[#B2456E] transition-colors cursor-pointer"
                aria-label="إغلاق السلة"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {cartItems.length > 0 && freeShippingEnabled && (
              <div className="px-5 sm:px-6 py-3.5 bg-[#F7E3EA]/70 border-b border-[#EED5DF]">
                <div className="flex items-center justify-between text-xs mb-2 gap-2">
                  <span className="flex items-center gap-1.5 text-[#4F1B30] font-semibold">
                    <Truck className="w-3.5 h-3.5 text-[#B2456E]" />
                    {remainingForFreeShipping === 0 ? (
                      <span className="text-[#B2456E] font-bold">مؤهل للشحن المجاني ✨</span>
                    ) : (
                      <span>أضيفي بقيمة <strong className="text-[#B2456E] font-latin" dir="ltr">{formatPrice(remainingForFreeShipping)}</strong> لشحن مجاني</span>
                    )}
                  </span>
                  <span className="text-[11px] font-bold text-[#B2456E] font-latin">{freeShippingProgress}%</span>
                </div>
                <div className="w-full bg-[#EED5DF] h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-[#B2456E] via-[#DF7396] to-[#C99E82] h-full rounded-full transition-all duration-500"
                    style={{ width: `${freeShippingProgress}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4">
              {cartItems.length === 0 ? (
                <div className="text-center py-20">
                  <div className="w-20 h-20 rounded-full bg-[#F7E3EA] border border-[#EED5DF] flex items-center justify-center mx-auto mb-5 text-[#B2456E]">
                    <Leaf className="w-10 h-10 stroke-[1.75]" />
                  </div>
                  <h4 className="text-xl font-bold text-[#4F1B30] mb-2">
                    سلتك فارغة حالياً
                  </h4>
                  <p className="text-xs text-[#855A6B] max-w-xs mx-auto mb-6 leading-relaxed">
                    استكشفي منتجات العناية بالبشرة والشعر والجسم والعطور الطبيعية وأضيفي لمستك.
                  </p>
                  <button
                    onClick={() => { setCartOpen(false); navigate('/products') }}
                    className="btn-primary"
                  >
                    <span>تسوقي الآن</span>
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <ul className="divide-y divide-[#EED5DF] list-none p-0 m-0">
                  {cartItems.map(item => (
                    <li key={item.id} className="py-4 flex gap-3.5 items-center">
                      <Link to="/products" onClick={() => setCartOpen(false)} className="shrink-0">
                        <img
                          src={item.images[0]?.url || PRODUCT_PLACEHOLDER}
                          alt={item.name}
                          className="w-[72px] h-[72px] rounded-2xl object-cover bg-[#F7E3EA] border border-[#EED5DF]"
                          loading="lazy"
                        />
                      </Link>
                      <div className="flex-1 min-w-0">
                        <span className="text-[10px] uppercase tracking-wider text-[#DF7396] font-bold block mb-0.5">
                          {item.categoryName}
                        </span>
                        <h5 className="text-sm font-bold text-[#4F1B30] truncate m-0 mb-1">
                          {item.name}
                        </h5>
                        {item.selectedVariant?.title && (
                          <span className="text-[10px] text-[#855A6B] block mb-1">الخيار: {item.selectedVariant.title}</span>
                        )}
                        <div className="flex items-center justify-between mt-2 gap-2">
                          {(() => {
                            const onSale = item.selectedVariant
                              ? Number(item.selectedVariant.salePrice) > 0 && Number(item.selectedVariant.salePrice) < Number(item.selectedVariant.price)
                              : isProductOnSale(item)
                            const effectivePrice = getEffectiveCartItemPrice(item)
                            return (
                              <div className="flex items-baseline gap-1.5" dir="ltr">
                                <span className="text-sm font-bold text-[#B2456E] font-latin">
                                  {formatPrice(effectivePrice * item.quantity)}
                                </span>
                                <span className="text-[10px] text-[#855A6B] font-latin">
                                  ({formatPrice(effectivePrice)} / قطعة)
                                </span>
                                {onSale && (
                                  <span className="text-[11px] text-[#855A6B] line-through font-latin">
                                    {formatPrice((item.selectedVariant?.price ?? item.price) * item.quantity)}
                                  </span>
                                )}
                              </div>
                            )
                          })()}

                          <div className="flex items-center gap-2 bg-white border border-[#EED5DF] rounded-full px-2 py-1">
                            <button
                              onClick={() => onUpdateQty && onUpdateQty(item.id, Math.max(1, item.quantity - 1))}
                              className="w-6 h-6 rounded-full flex items-center justify-center text-[#B2456E] hover:bg-[#F7E3EA] transition-colors cursor-pointer"
                              aria-label="إنقاص الكمية"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="text-xs font-bold w-4 text-center text-[#4F1B30] font-latin">
                              {item.quantity}
                            </span>
                            <button
                              onClick={() => onUpdateQty && onUpdateQty(item.id, item.quantity + 1)}
                              className="w-6 h-6 rounded-full flex items-center justify-center text-[#B2456E] hover:bg-[#F7E3EA] transition-colors cursor-pointer"
                              aria-label="زيادة الكمية"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>

                      <button
                        onClick={() => onRemoveItem(item.id)}
                        className="w-8 h-8 rounded-full flex items-center justify-center text-[#B2456E] hover:bg-[#F7E3EA] transition-colors shrink-0 cursor-pointer"
                        aria-label={`إزالة ${item.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {cartItems.length > 0 && (
              <div className="px-5 sm:px-6 py-5 border-t border-[#EED5DF] bg-[#FBF5F6]">
                {!ordersEnabled && (
                  <div className="mb-4 p-3 rounded-xl bg-[#F7E3EA] border border-[#EED5DF] text-[#B2456E] text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-[#B2456E] shrink-0" />
                    <span>استقبال الطلبات متوقف مؤقتاً حالياً. يمكنك تصفح المنتجات وحفظها.</span>
                  </div>
                )}

                <div className="space-y-2 mb-4">
                  <div className="flex justify-between items-center text-xs text-[#855A6B]">
                    <span>المجموع الجزئي</span>
                    <span dir="ltr" className="font-bold font-latin">{formatPrice(cartTotal)}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs text-[#855A6B]">
                    <span>التوصيل</span>
                    <span className={isFreeShipping ? 'text-[#B2456E] font-bold' : ''}>
                      {isFreeShipping ? 'مجاني' : 'يُحسب عند إتمام الطلب'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-base pt-2 border-t border-[#EED5DF]">
                    <span className="font-bold text-[#4F1B30]">المجموع الكلي</span>
                    <strong className="font-bold text-xl text-[#B2456E] font-latin" dir="ltr">{formatPrice(cartTotal)}</strong>
                  </div>
                </div>

                <button
                  disabled={!ordersEnabled}
                  className="w-full btn-primary text-sm group"
                  onClick={() => {
                    if (!ordersEnabled) return
                    setCartOpen(false)
                    onCheckout()
                  }}
                >
                  <span>{ordersEnabled ? 'إتمام الطلب' : 'استقبال الطلبات متوقف مؤقتاً'}</span>
                  {ordersEnabled && <Lock className="w-4 h-4" />}
                </button>

                <button
                  onClick={() => setCartOpen(false)}
                  className="w-full text-center text-xs text-[#855A6B] hover:text-[#B2456E] mt-3 font-semibold transition-colors cursor-pointer"
                >
                  متابعة التسوق
                </button>
              </div>
            )}
          </aside>
        </div>
      )}

      {quickViewProduct && onAddToCart && (
        <ProductModal
          product={quickViewProduct}
          cartItems={cartItems}
          onAddToCart={onAddToCart}
          onClose={() => setQuickViewProduct(null)}
          isFavorite={favoriteItems.some(f => f.id === quickViewProduct.id)}
          onToggleFavorite={onRemoveFavorite ? (p) => onRemoveFavorite(p.id) : undefined}
        />
      )}
    </>
  )
}

function HeaderNavLink({ to, active, children }: { to: string; active?: boolean; children: React.ReactNode }) {
  return (
    <Link
      to={to}
      className={`group text-xs xl:text-sm no-underline transition-all relative py-2 font-bold ${
        active ? 'text-[#B2456E]' : 'text-[#4F1B30] hover:text-[#B2456E]'
      }`}
    >
      {children}
      <span
        className={`absolute -bottom-0.5 right-0 h-0.5 bg-[#B2456E] transition-all duration-300 rounded-full ${
          active ? 'w-full' : 'w-0 group-hover:w-full'
        }`}
      />
    </Link>
  )
}

function MobileNavLink({ to, onClick, children }: { to: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className="text-sm font-bold text-[#4F1B30] py-3.5 border-b border-[#EED5DF] hover:text-[#B2456E] transition-colors flex items-center justify-between"
    >
      <span>{children}</span>
      <ArrowLeft className="w-4 h-4 text-[#B2456E]" />
    </Link>
  )
}
