import {
  ArrowLeft,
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
    <section className="relative overflow-hidden bg-gradient-to-b from-white via-[#FFF8FA] to-[#F7E3EA]/45 py-8 md:py-16 lg:py-20" id="packaging-services">
      <div className="container relative">

        {/* Compact Mobile Services View */}
        <div className="md:hidden mb-6">
          <div className="mb-3 flex items-end justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wide text-[#DF7396]">
                <Sparkles className="w-3 h-3 text-[#C99E82]" />
                <span>اختاري روتينك اليومي</span>
              </span>
              <h2 className="mt-1 text-lg font-black leading-tight text-[#4F1B30] m-0">
                عالم <span className="text-[#B2456E]">فيولا</span> للعناية والجمال
              </h2>
            </div>
            <span className="rounded-full border border-[#EED5DF] bg-white px-2 py-1 text-[9px] font-bold text-[#855A6B]">04 اختيارات</span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {SERVICES.map((srv, idx) => {
              const Icon = srv.icon
              return (
                <div
                  key={srv.title}
                  className="relative overflow-hidden rounded-[20px] border border-[#EED5DF] bg-white p-3.5 shadow-[0_6px_18px_rgba(178,69,110,0.07)]"
                >
                  <span className="absolute left-3 top-2.5 text-[10px] font-black text-[#C99E82]">0{idx + 1}</span>
                  <div className="relative mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-[#F7E3EA] text-[#B2456E]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="relative m-0 mb-1.5 text-xs font-black leading-snug text-[#4F1B30]">
                    {srv.title}
                  </h3>
                  <p className="m-0 line-clamp-3 text-[10px] font-medium leading-5 text-[#855A6B]">
                    {srv.desc}
                  </p>
                </div>
              )
            })}
          </div>
        </div>

        {/* Section Heading & Service Cards (Desktop only) */}
        <div className="hidden md:block">
          <div className="mb-10 flex items-end justify-between gap-5 lg:mb-12">
            <div className="max-w-2xl">
              <div className="eyebrow"><Sparkles className="h-3.5 w-3.5 text-[#C99E82]" /><span>اختاري روتينك اليومي</span></div>
              <h2 className="section-title mt-2 m-0 text-3xl tracking-tight">عالم فيولا للعناية والجمال</h2>
              <p className="mt-3 m-0 text-sm font-medium leading-relaxed text-[#855A6B]">منتجات عناية صحية وطبيعية 100% لبشرة وشعر وجسم أكثر إشراقاً وحيوية.</p>
            </div>
            <span className="hidden rounded-full border border-[#EED5DF] bg-white px-4 py-2 text-xs font-bold text-[#855A6B] lg:inline-flex">اختاري عنايتك اليومية</span>
          </div>

          {/* Services Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5 mb-10">
            {SERVICES.map((srv, idx) => {
              const Icon = srv.icon
              return (
                <div
                  key={srv.title}
                  data-reveal
                  data-delay={String(idx + 1)}
                  className="group relative rounded-[28px] border border-[#EED5DF] bg-white p-6 hover:border-[#B2456E]/40 hover:-translate-y-1 hover:shadow-[0_18px_38px_rgba(178,69,110,0.14)] transition-all duration-300 flex flex-col"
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
        <div className="relative overflow-hidden rounded-[28px] border border-[#943459] bg-gradient-to-l from-[#4F1B30] to-[#943459] p-6 text-center text-white shadow-[0_16px_38px_rgba(79,27,48,0.22)] sm:p-8 sm:text-right">
          <Sparkles className="absolute -left-2 -top-3 h-20 w-20 text-white/10" />
          <div>
            <h4 className="m-0 mb-1 text-base font-black text-white sm:text-lg">
              تبحثين عن روتين عناية يناسب بشرتك أو مجموعة هدايا؟
            </h4>
            <p className="m-0 text-xs font-medium text-[#F7E3EA] sm:text-sm">
              تواصلي معنا مباشرة عبر واتساب لتساعدك خبيرات فيولا في اختيار أنسب المنتجات لجمالك.
            </p>
          </div>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex shrink-0 items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-black text-[#943459] no-underline shadow-md sm:mt-0 sm:text-sm"
          >
            <MessageCircle className="w-4 h-4" />
            <span>استشارة وتواصل عبر واتساب</span>
          </a>
        </div>

      </div>
    </section>
  )
}
