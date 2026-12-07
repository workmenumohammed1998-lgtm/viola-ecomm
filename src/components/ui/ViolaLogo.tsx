export type ViolaLogoVariant = 'full' | 'header' | 'icon' | 'white'

interface ViolaLogoProps {
  variant?: ViolaLogoVariant
  className?: string
  showSubtitle?: boolean
}

/**
 * Official Viola (فيولا) Logo component using transparent enhanced /viola-logo.png.
 */
export default function ViolaLogo({
  variant = 'header',
  className = '',
}: ViolaLogoProps) {
  if (variant === 'icon') {
    return (
      <img
        src="/viola-logo.png"
        alt="شعار فيولا"
        className={`rounded-[24%] object-contain bg-white border border-[#EED5DF] p-1 shadow-[0_4px_14px_rgba(178,69,110,0.12)] ${className}`}
      />
    )
  }

  if (variant === 'white') {
    return (
      <div className={`inline-flex items-center gap-3 select-none ${className}`}>
        <div className="bg-white rounded-2xl p-2 shadow-md border border-white/40 shrink-0">
          <img
            src="/viola-logo.png"
            alt="شعار شركة فيولا للمنتجات الطبيعية"
            className="w-24 h-20 sm:w-28 sm:h-22 object-contain"
          />
        </div>
      </div>
    )
  }

  if (variant === 'header') {
    return (
      <img
        src="/viola-logo.png"
        alt="شعار شركة فيولا للمنتجات الطبيعية"
        className={`h-14 sm:h-[68px] w-auto object-contain select-none ${className}`}
      />
    )
  }

  // Full Lockup (Hero / Story Showcase)
  return (
    <img
      src="/viola-logo.png"
      alt="شعار شركة فيولا للمنتجات الطبيعية"
      className={`w-56 sm:w-64 h-auto object-contain select-none ${className}`}
    />
  )
}
