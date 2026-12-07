import { Gift, Tag, Leaf, Star } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useCurrency } from '../../context/CurrencyContext'
import { getFreeShippingThreshold } from '../../utils/commerce'

interface Props {
  freeShippingThreshold?: number
  freeShippingEnabled?: boolean
}

export default function TrustFeatures({ freeShippingThreshold = 350, freeShippingEnabled = true }: Props) {
  const threshold = getFreeShippingThreshold(freeShippingThreshold)
  const { formatPrice } = useCurrency()

  const cards = [
    {
      icon: Gift,
      title: 'عروض مميزة',
      sub: freeShippingEnabled && threshold > 0 ? `شحن مجاني فوق ${formatPrice(threshold)}` : 'باقات وتخفيضات حصرية',
      to: '/products?sale=true',
    },
    {
      icon: Tag,
      title: 'خصومات رائعة',
      sub: 'أسعار مناسبة وعروض موسمية',
      to: '/products?sale=true',
    },
    {
      icon: Leaf,
      title: 'مكونات طبيعية',
      sub: 'تركيبات نقية ولطيفة 100%',
      to: '/categories',
    },
    {
      icon: Star,
      title: 'منتجات مختارة',
      sub: 'جودة عالية وتوصيل سريع',
      to: '/products',
    },
  ]

  return (
    <section className="relative py-8 lg:py-10">
      <div className="container">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6">
          {cards.map((card, idx) => {
            const Icon = card.icon
            return (
              <Link
                key={card.title}
                to={card.to}
                data-reveal
                data-delay={String(idx + 1)}
                className="group flex flex-col items-center justify-center gap-2.5 rounded-[24px] bg-white/90 hover:bg-white border border-[#EED5DF] px-5 py-6 no-underline shadow-[0_8px_24px_rgba(178,69,110,0.06)] hover:shadow-[0_14px_32px_rgba(178,69,110,0.12)] hover:-translate-y-1 transition-all duration-300 text-center"
              >
                <div className="w-12 h-12 rounded-full bg-[#F7E3EA] text-[#B2456E] border border-[#EED5DF] flex items-center justify-center group-hover:bg-[#B2456E] group-hover:text-white group-hover:border-[#B2456E] transition-colors">
                  <Icon className="w-5 h-5 stroke-[1.75]" />
                </div>
                <div>
                  <span className="block text-sm font-bold text-[#4F1B30] group-hover:text-[#B2456E] transition-colors">
                    {card.title}
                  </span>
                  <span className="block text-[11px] text-[#855A6B] mt-1 font-medium">
                    {card.sub}
                  </span>
                </div>
              </Link>
            )
          })}
        </div>
      </div>
    </section>
  )
}
