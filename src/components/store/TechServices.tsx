import {
  ArrowLeft,
  Boxes,
  CheckCircle2,
  Gift,
  Heart,
  MessageCircle,
  Package,
  Sparkles,
} from 'lucide-react'
import type { SiteSettings } from '../../types'
import { BRAND } from '../../utils/brand'

interface Props {
  settings?: SiteSettings
}

const SERVICES = [
  {
    icon: Sparkles,
    title: 'العناية بالبشرة',
    desc: 'سيرومات وكريمات غنية بالمستخلصات الطبيعية لترطيب عميق ونضارة تدوم طويلاً.',
    points: ['ترطيب عميق وإشراقة', 'مناسب لجميع أنواع البشرة', 'مكونات نباتية لطيفة'],
  },
  {
    icon: Heart,
    title: 'العناية بالجسم والشعر',
    desc: 'زيوت ومرطبات مغذية تمنح جسمك نعومة حريرية وشعرك لمعاناً وحيوية طبيعية.',
    points: ['نعومة حريرية تدوم', 'تغذية طبيعية للشعر', 'روائح زهرية هادئة'],
  },
  {
    icon: Gift,
    title: 'مجموعات الهدايا الفاخرة',
    desc: 'تشكيلات متكاملة من منتجات فيولا في علب أنيقة بشريطة عنابية جاهزة للإهداء.',
    points: ['تنسيق أنيق ومميز', 'بطاقات شكر وإهداء', 'مناسبة لكل المناسبات'],
  },
  {
    icon: Package,
    title: 'شحن سريع وتغليف آمن',
    desc: 'نوصّل طلبك بتغليف وردي فاخر يحفظ جودة المنتجات حتى باب منزلك بكل عناية.',
    points: ['توصيل سريع للمناطق', 'تغليف يحفظ الجودة', 'دعم متميز لخدمتك'],
  },
]

export default function TechServices({ settings }: Props) {
  const whatsappNumber = settings?.whatsappNumber || settings?.phone || ''
  const whatsappDigits = whatsappNumber.replace(/[^0-9]/g, '')
  const whatsappHref = `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
    'مرحباً متجر فيولا، أود الاستفسار عن منتجات العناية الطبيعية ومجموعات الهدايا.'
  )}`

  return (
    <section className="relative py-6 md:py-14 lg:py-20 overflow-hidden" id="packaging-services">
      <div className="container relative">

        {/* Compact Mobile Services View */}
        <div className="md:hidden mb-4">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#DF7396]">
                <Sparkles className="w-3 h-3 text-[#C99E82]" />
                <span>عناية طبيعية متكاملة</span>
              </span>
              <h2 className="text-lg font-bold text-[#4F1B30] m-0 leading-tight">
                عالم <span className="text-[#B2456E]">فيولا</span> للعناية والجمال
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {SERVICES.map(srv => {
              const Icon = srv.icon
              return (
                <div
                  key={srv.title}
                  className="rounded-[20px] border border-[#EED5DF] bg-[#FBF5F6] p-3.5 shadow-[0_4px_14px_rgba(214,65,122,0.10)] flex flex-col gap-1.5"
                >
                  <div className="w-9 h-9 rounded-full bg-[#F7E3EA] text-[#B2456E] border border-[#EED5DF] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 stroke-[1.75]" />
                  </div>
                  <h3 className="text-xs font-bold text-[#4F1B30] m-0 leading-snug">
                    {srv.title}
                  </h3>
                  <p className="text-[10px] text-[#855A6B] leading-relaxed m-0 line-clamp-2 font-medium">
                    {srv.desc}
                  </p>
                </div>
              )
            })}
          </div>
        </div>

        {/* Section Heading & Service Cards (Desktop only) */}
        <div className="hidden md:block">
          <div className="text-center max-w-2xl mx-auto mb-10 lg:mb-12">
            <h2 className="section-title text-2xl sm:text-3xl m-0 mb-3 tracking-tight">
              عناية متكاملة بلمسة طبيعية
            </h2>
            <p className="text-xs sm:text-sm text-[#855A6B] m-0 font-medium leading-relaxed">
              في فيولا نعتني بأدق التفاصيل لنمنحك منتجات طبيعية وتجربة تسوق راقية تليق بجمالك.
            </p>
          </div>

          {/* Services Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5 mb-10">
            {SERVICES.map((srv, idx) => {
              const Icon = srv.icon
              return (
                <div
                  key={srv.title}
                  data-reveal
                  data-delay={String(idx + 1)}
                  className="group relative rounded-3xl border border-[#EED5DF] bg-[#FBF5F6] p-5 hover:border-[#B2456E]/40 hover:bg-white hover:shadow-lg transition-all duration-300 flex flex-col"
                >
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#B2456E] to-[#943459] text-white flex items-center justify-center mb-4 shadow-sm group-hover:scale-105 transition-transform">
                    <Icon className="w-6 h-6" />
                  </div>

                  <h3 className="text-base font-bold text-[#4F1B30] m-0 mb-2 leading-tight group-hover:text-[#B2456E] transition-colors">
                    {srv.title}
                  </h3>

                  <p className="text-xs text-[#855A6B] leading-relaxed m-0 mb-4 font-medium flex-1">
                    {srv.desc}
                  </p>

                  <ul className="space-y-1.5 list-none p-0 m-0 pt-3 border-t border-[#EED5DF]">
                    {srv.points.map(pt => (
                      <li key={pt} className="flex items-center gap-2 text-[11px] text-[#4F1B30] font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#B2456E] shrink-0" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            })}
          </div>
        </div>

        {/* WhatsApp Callout (Visible on both Mobile & Desktop) */}
        <div className="rounded-[24px] border border-[#EED5DF] bg-[#F7E3EA] p-5 sm:p-7 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-right shadow-[0_10px_30px_rgba(178,69,110,0.08)]">
          <div>
            <h4 className="text-base sm:text-lg font-bold text-[#4F1B30] m-0 mb-1">
              تبحثين عن روتين عناية يناسب بشرتك أو مجموعة هدايا؟
            </h4>
            <p className="text-xs sm:text-sm text-[#855A6B] m-0 font-medium">
              تواصلي معنا مباشرة عبر واتساب لتساعدك خبيرات فيولا في اختيار أنسب المنتجات لجمالك.
            </p>
          </div>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primary text-xs sm:text-sm shrink-0 flex items-center gap-2"
          >
            <MessageCircle className="w-4 h-4" />
            <span>استشارة وتواصل عبر واتساب</span>
          </a>
        </div>

      </div>
    </section>
  )
}