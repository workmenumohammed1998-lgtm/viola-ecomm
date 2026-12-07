import { Link } from 'react-router-dom'
import {
  Phone,
  Mail,
  MapPin,
  MessageCircle,
  Sparkles,
  Camera,
  ThumbsUp,
  Music2,
  Leaf,
  ShieldCheck,
  Truck,
  Code2,
} from 'lucide-react'
import type { SiteSettings } from '../../types'
import { BRAND, resolveStoreName } from '../../utils/brand'
import ViolaLogo from '../ui/ViolaLogo'

export default function Footer({ settings }: { settings: SiteSettings }) {
  const whatsappNumber = settings.whatsappNumber || settings.phone || ''
  const whatsappDigits = whatsappNumber.replace(/[^0-9]/g, '')
  const email = settings.email || BRAND.email
  const address = settings.address || BRAND.address
  const storeName = resolveStoreName(settings.storeName)

  const socialLinks = [
    { name: 'إنستغرام', href: settings.socialLinks?.instagram, icon: Camera },
    { name: 'فيسبوك', href: settings.socialLinks?.facebook, icon: ThumbsUp },
    { name: 'تيك توك', href: settings.socialLinks?.tiktok, icon: Music2 },
  ].filter((link): link is typeof link & { href: string } => Boolean(link.href))

  return (
    <footer id="contact" className="relative bg-[#B2456E] text-white border-t border-[#943459] overflow-hidden">
      {/* Subtle botanical pattern on burgundy footer */}
      <div className="absolute inset-0 viola-pattern-dark opacity-45 pointer-events-none" />
      <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-[#C99E82] to-transparent" />

      <div className="container relative pt-12 pb-6 sm:pt-14 sm:pb-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">

          {/* Brand (White monochrome logo on burgundy) */}
          <div>
            <Link to="/" className="inline-block no-underline mb-4 group">
              <ViolaLogo variant="white" />
            </Link>

            <p className="text-[#F7C6D5] text-xs leading-relaxed mb-4 font-medium">
              {BRAND.description}
            </p>

            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-white/10 border border-white/20 rounded-full px-3 py-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#C99E82]" />
              <span>{BRAND.tagline}</span>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-xs font-bold text-[#C99E82] tracking-wider uppercase mb-4">
              روابط سريعة
            </h4>
            <ul className="space-y-2.5 list-none p-0 m-0">
              {[
                { label: 'الصفحة الرئيسية', to: '/' },
                { label: 'جميع المنتجات', to: '/products' },
                { label: 'الأقسام الرئيسية', to: '/categories' },
                { label: 'من نحن', to: '/#story' },
                { label: 'تتبع طلبك', to: '/track' },
              ].map(({ label, to }) => (
                <li key={to}>
                  <Link
                    to={to}
                    className="text-white/85 hover:text-[#F7C6D5] text-xs sm:text-sm no-underline transition-colors flex items-center gap-2 group font-semibold"
                  >
                    <span className="text-[#C99E82] group-hover:-translate-x-1 transition-transform">←</span>
                    <span>{label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="text-xs font-bold text-[#C99E82] tracking-wider uppercase mb-4">
              تواصل معنا
            </h4>
            <div className="flex flex-col gap-3 text-xs sm:text-sm text-white/90 font-medium">
              {whatsappNumber && (
                <p className="m-0">
                  <a
                    href={`https://wa.me/${whatsappDigits}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 text-white hover:text-[#F7C6D5] no-underline transition-colors font-bold"
                  >
                    <MessageCircle className="w-4 h-4 text-[#C99E82] shrink-0" />
                    <span dir="ltr" className="font-latin">واتساب: {whatsappNumber}</span>
                  </a>
                </p>
              )}

              {settings.phone && (
                <p className="flex items-center gap-2 text-white m-0">
                  <Phone className="w-4 h-4 text-[#C99E82] shrink-0" />
                  <span dir="ltr" className="font-latin">{settings.phone}</span>
                </p>
              )}

              <p className="m-0">
                <a
                  href={`mailto:${email}`}
                  className="flex items-center gap-2 text-white/85 hover:text-[#F7C6D5] no-underline transition-colors"
                >
                  <Mail className="w-4 h-4 text-[#C99E82] shrink-0" />
                  <span dir="ltr" className="font-latin">{email}</span>
                </a>
              </p>

              <p className="flex items-center gap-2 text-white/85 m-0">
                <MapPin className="w-4 h-4 text-[#C99E82] shrink-0" />
                <span>{address}</span>
              </p>
            </div>
          </div>

          {/* Guarantees */}
          <div>
            <h4 className="text-xs font-bold text-[#C99E82] tracking-wider uppercase mb-4">
              وعد فيولا لجمالك
            </h4>
            <div className="bg-white/10 border border-white/20 rounded-[20px] p-4 space-y-2.5 backdrop-blur-sm">
              <div className="flex items-start gap-2">
                <Leaf className="w-4 h-4 text-[#C99E82] shrink-0 mt-0.5" />
                <p className="text-xs text-white/95 m-0 leading-relaxed font-semibold">
                  مكونات طبيعية نقية وآمنة لبشرتك وشعرك.
                </p>
              </div>
              <div className="flex items-start gap-2 pt-2 border-t border-white/15">
                <Truck className="w-4 h-4 text-[#F7C6D5] shrink-0 mt-0.5" />
                <p className="text-xs text-white/95 m-0 leading-relaxed font-semibold">
                  شحن سريع وتغليف أنيق يحفظ جودة المنتجات.
                </p>
              </div>
              <div className="flex items-start gap-2 pt-2 border-t border-white/15">
                <ShieldCheck className="w-4 h-4 text-[#C99E82] shrink-0 mt-0.5" />
                <p className="text-xs text-white/95 m-0 leading-relaxed font-semibold">
                  دفع آمن ودعم متميز لخدمتك في كل وقت.
                </p>
              </div>
            </div>

            {socialLinks.length > 0 && (
              <div className="mt-4">
                <h5 className="text-[11px] font-bold text-[#F7C6D5] mb-2">تابعينا على</h5>
                <div className="flex items-center gap-2">
                  {socialLinks.map(({ name, href, icon: Icon }) => (
                    <a
                      key={name}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`زيارة ${name}`}
                      title={name}
                      className="w-9 h-9 rounded-full bg-white/12 border border-white/25 text-white hover:bg-white hover:text-[#B2456E] flex items-center justify-center transition-colors"
                    >
                      <Icon className="w-4 h-4" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sub-footer */}
        <div className="mt-8 pt-5 border-t border-white/15 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#F7C6D5] font-medium">
          <p className="m-0 text-center sm:text-right">
            © {new Date().getFullYear()} {storeName}. جميع الحقوق محفوظة. · <span className="font-latin">Viola Natural Products Company</span>
          </p>
          <a
            href="https://wa.me/972592133357"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-white hover:bg-white hover:text-[#B2456E] no-underline transition-all"
            dir="ltr"
          >
            <Code2 className="w-3.5 h-3.5 text-[#C99E82]" />
            <span className="text-[11px] font-bold font-latin">Eng. Mohammed El Joujo</span>
          </a>
        </div>
      </div>
    </footer>
  )
}
