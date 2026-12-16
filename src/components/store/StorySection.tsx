import { Link } from 'react-router-dom'
import { ArrowLeft, Leaf, Heart, Sparkles, Truck, Check } from 'lucide-react'
import ViolaLogo from '../ui/ViolaLogo'
import { BRAND } from '../../utils/brand'

const REASONS = [
  'مستخلصات طبيعية 100% لطيفة وآمنة على البشرة والشعر',
  'تركيبات فاخرة تمنحكِ نضارة وإشراقة تدوم طويلاً',
  'تغليف أنيق بلمسة أنثوية راقية يليق بجمالك',
  'شحن سريع وآمن لباب المنزل مع خدمة عملاء متميزة',
]

export default function StorySection() {
  return (
    <section className="relative py-8 md:py-14 lg:py-20 overflow-hidden" id="story">
      <div className="container relative">
        {/* Compact Mobile View */}
        <div className="md:hidden overflow-hidden rounded-[28px] border border-[#EED5DF] bg-white shadow-[0_14px_34px_rgba(178,69,110,0.12)]">
          <div className="relative overflow-hidden bg-gradient-to-br from-[#4F1B30] via-[#943459] to-[#DF7396] px-5 pb-6 pt-5 text-white">
            <div className="absolute -left-8 -top-10 h-32 w-32 rounded-full border-[18px] border-white/10" />
            <div className="relative flex items-start justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#F7C6D5]"><Sparkles className="h-3 w-3 text-[#C99E82]" /><span>قصتنا وهدفنا</span></span>
                <h2 className="mt-1 text-xl font-black leading-tight text-white m-0">لماذا تختارين <span className="text-[#F7C6D5]">فيولا</span>؟</h2>
              </div>
              <div className="rounded-2xl border border-white/20 bg-white/10 p-2.5"><ViolaLogo variant="icon" className="h-10 w-10" /></div>
            </div>
            <p className="relative m-0 mt-4 text-[11px] font-medium leading-6 text-white/85">في فيولا نؤمن أن الجمال الحقيقي يبدأ من عناية لطيفة وطبيعية، لذلك نختار لكِ تجربة تجمع النقاء والرفاهية اليومية.</p>
          </div>
          <div className="p-5">
            <div className="mb-3 flex items-center justify-between"><span className="text-xs font-black text-[#4F1B30]">اختياراتنا لكِ</span><span className="text-[10px] font-bold text-[#B2456E]">جمال طبيعي بثقة</span></div>

          <ul className="space-y-2 list-none p-0 m-0 mb-4">
            {REASONS.map(reason => (
              <li key={reason} className="flex items-start gap-2.5 text-xs text-[#4F1B30] font-bold leading-snug">
                <div className="w-5 h-5 rounded-full bg-[#F7E3EA] border border-[#EED5DF] text-[#B2456E] flex items-center justify-center shrink-0 mt-0.5">
                  <Check className="w-3 h-3 stroke-[3]" />
                </div>
                <span>{reason}</span>
              </li>
            ))}
          </ul>

          <Link to="/products" className="btn-primary w-full justify-center rounded-full text-xs">
            <Leaf className="w-3.5 h-3.5" />
            <span>تسوقي منتجات فيولا</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </Link></div>
        </div>

        {/* Desktop View */}
        <div className="hidden md:grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-14 items-center">

          {/* Visual Showcase */}
          <div className="relative order-2 lg:order-1">
            <div className="relative rounded-[28px] overflow-hidden border border-[#EED5DF] bg-gradient-to-br from-[#FBF5F6] via-white to-[#F7E3EA] p-8 sm:p-10 min-h-[360px] flex items-center justify-center shadow-[0_10px_30px_rgba(178,69,110,0.10)]">
              <div className="relative z-10 text-center">
                <ViolaLogo variant="full" />
              </div>

              {/* Floating badges */}
              <div className="absolute top-5 right-5 rounded-[20px] border border-[#EED5DF] bg-white/95 px-3.5 py-2 animate-float-soft shadow-[0_4px_14px_rgba(214,65,122,0.12)]">
                <div className="flex items-center gap-2">
                  <Heart className="w-4 h-4 text-[#DF7396] fill-[#DF7396]/20" />
                  <span className="text-[11px] font-bold text-[#4F1B30]">عناية أنثوية راقية</span>
                </div>
              </div>

              <div className="absolute bottom-5 left-5 rounded-[20px] border border-[#EED5DF] bg-white/95 px-3.5 py-2 animate-float-soft shadow-[0_4px_14px_rgba(214,65,122,0.12)]" style={{ animationDelay: '1.4s' }}>
                <div className="flex items-center gap-2">
                  <Truck className="w-4 h-4 text-[#B2456E]" />
                  <span className="text-[11px] font-bold text-[#4F1B30]">توصيل سريع وآمن</span>
                </div>
              </div>
            </div>
          </div>

          {/* Copy */}
          <div className="order-1 lg:order-2">
            <div className="eyebrow">
              <Sparkles className="w-3.5 h-3.5 text-[#C99E82]" />
              <span>قصتنا وهدفنا</span>
            </div>

            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[#4F1B30] mt-2 mb-4 tracking-tight">
              لماذا تختارين <span className="text-[#DF7396]">فيولا</span> لجمالك؟
            </h2>

            <p className="text-xs sm:text-sm text-[#855A6B] leading-7 mb-6 font-medium">
              في {BRAND.fullName}، نؤمن أن الجمال الحقيقي ينبع من الطبيعة. نبتكر منتجات عناية بالبشرة والجسم والشعر والعطور تجمع بين النقاء الطبيعي والرفاهية اليومية لتمنحكِ تجربة متكاملة تنبض بالأنوثة والثقة.
            </p>

            <ul className="space-y-3 list-none p-0 m-0 mb-8">
              {REASONS.map(reason => (
                <li key={reason} className="flex items-center gap-3 text-xs sm:text-sm text-[#4F1B30] font-bold">
                  <div className="w-6 h-6 rounded-full bg-[#F7E3EA] border border-[#EED5DF] text-[#B2456E] flex items-center justify-center shrink-0">
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </div>
                  <span>{reason}</span>
                </li>
              ))}
            </ul>

            <Link to="/products" className="btn-primary inline-flex items-center gap-2 text-sm">
              <span>اكتشفي منتجات فيولا</span>
              <ArrowLeft className="w-4 h-4" />
            </Link>
          </div>

        </div>
      </div>
    </section>
  )
}
