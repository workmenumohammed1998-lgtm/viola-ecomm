import { useState, useEffect, type FormEvent } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  Lock,
  User,
  Eye,
  EyeOff,
  ShieldCheck,
  ArrowLeft,
  AlertCircle,
  Check,
  Loader2,
  Package,
  BarChart3,
  Sparkles,
} from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { persistSupabaseSession } from '../../supabase'
import type { AdminUser } from '../../types'

const SAVED_CREDENTIALS_KEY = 'borno_saved_admin_credentials'
const PERSISTENT_SESSION_KEY = 'mock-admin-session'
const REMEMBER_ME_TTL_MS = 7 * 24 * 60 * 60 * 1000 // 7 days

interface Props {
  onSuccess: (user: AdminUser) => void
}

const ADMIN_HIGHLIGHTS = [
  {
    icon: Package,
    title: 'إدارة الطلبات والمنتجات',
    desc: 'متابعة فورية للطلبات، المخزون، والأقسام.',
  },
  {
    icon: BarChart3,
    title: 'الفواتير والتقارير',
    desc: 'إصدار الفواتير ومراقبة المبيعات والزيارات.',
  },
  {
    icon: ShieldCheck,
    title: 'صلاحيات فريق العمل',
    desc: 'تحكم آمن ومخصص لكل موظف حسب دوره.',
  },
]

export default function AdminLogin({ onSuccess }: Props) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(false)
  const [showPw, setShowPw] = useState(false)
  const { login, loading, error } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    try {
      const saved = localStorage.getItem(SAVED_CREDENTIALS_KEY)
      if (saved) {
        const parsed = JSON.parse(saved)
        const savedUser = parsed.username || parsed.email || ''
        if (savedUser) setUsername(savedUser)
        // Strip legacy plaintext password if it existed
        if (parsed.password) {
          localStorage.setItem(SAVED_CREDENTIALS_KEY, JSON.stringify({ username: savedUser }))
        }
        setRememberMe(true)
      }
    } catch { }
  }, [])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    try {
      const user = await login(username, password)

      if (rememberMe) {
        try {
          localStorage.setItem(SAVED_CREDENTIALS_KEY, JSON.stringify({ username }))
          localStorage.setItem(
            PERSISTENT_SESSION_KEY,
            JSON.stringify({ ...user, expiresAt: Date.now() + REMEMBER_ME_TTL_MS })
          )
          persistSupabaseSession(true)
        } catch { }
      } else {
        try {
          localStorage.removeItem(SAVED_CREDENTIALS_KEY)
          localStorage.removeItem(PERSISTENT_SESSION_KEY)
          persistSupabaseSession(false)
        } catch { }
      }

      onSuccess(user)
      navigate('/admin')
    } catch {
      /* error shown by useAuth */
    }
  }

  function handleClearSaved() {
    setUsername('')
    setPassword('')
    setRememberMe(false)
    try {
      localStorage.removeItem(SAVED_CREDENTIALS_KEY)
      localStorage.removeItem(PERSISTENT_SESSION_KEY)
      persistSupabaseSession(false)
    } catch { }
  }

  return (
    <div className="min-h-[100dvh] bg-[#FBF5F6] lg:flex lg:items-center lg:justify-center lg:p-10 relative overflow-hidden font-sans">
      {/* Ambient background — desktop only */}
      <div className="hidden lg:block absolute inset-0 dot-bg opacity-35 pointer-events-none" />
      <div className="hidden lg:block glow-orb w-[520px] h-[520px] bg-[#B2456E]/10 -top-40 -right-32" />
      <div className="hidden lg:block glow-orb w-[440px] h-[440px] bg-[#C99E82]/15 -bottom-32 -left-24" />

      {/* ════════════════════════════════════
          MOBILE LAYOUT  (< lg)
          Full-screen crimson hero + card form
          ════════════════════════════════════ */}
      <div className="lg:hidden flex flex-col min-h-[100dvh]">

        {/* ── Mobile Hero Header ── */}
        <div className="relative flex-shrink-0 bg-gradient-to-br from-[#1A0A0D] via-[#7E1225] to-[#B2456E] px-6 pt-14 pb-10 overflow-hidden">
          {/* Decorative glows */}
          <div className="absolute -top-16 -left-16 w-56 h-56 rounded-full bg-[#C99E82]/25 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-20 -right-12 w-56 h-56 rounded-full bg-[#DF7396]/30 blur-3xl pointer-events-none" />

          {/* Badge */}
          <div className="relative z-10 flex justify-center mb-6">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/12 border border-white/22 backdrop-blur-md px-3.5 py-1.5 text-[11px] font-bold text-amber-200">
              <Sparkles className="w-3.5 h-3.5 text-[#C99E82]" />
              <span>بوابة الإدارة </span>
            </div>
          </div>

          {/* Logo + Store name — centred */}
          <div className="relative z-10 flex flex-col items-center text-center gap-4">
            <div className="w-20 h-20 rounded-3xl overflow-hidden border-2 border-[#C99E82]/80 bg-white p-2 shadow-[0_8px_32px_-8px_rgba(0,0,0,0.5)]">
              <img
                src="/viola-icon.svg"
                alt="شركة فيولا للمنتجات الطبيعية"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <h1 className="text-3xl font-black text-white m-0 tracking-tight">فيولا</h1>
              <p className="text-sm text-rose-100/85 font-semibold m-0 mt-1">للهدايا والتغليف الفاخر</p>
            </div>
          </div>

          {/* Secure badge row */}
          <div className="relative z-10 flex items-center justify-center gap-4 mt-6">
            {ADMIN_HIGHLIGHTS.slice(0, 3).map(({ icon: Icon, title }) => (
              <div key={title} className="flex items-center gap-1 text-[10px] font-semibold text-rose-100/75">
                <Icon className="w-3 h-3 text-amber-200/80 shrink-0" />
                <span className="hidden xs:inline">{title.split('و')[0]}</span>
              </div>
            ))}
          </div>
        </div>

        {/* ── Mobile Form Card (overlaps hero with rounded top) ── */}
        <div className="relative -mt-5 flex-1 bg-[#FBF5F6] rounded-t-[2rem] px-5 pt-7 pb-8">
          {/* Drag pill */}
          <div className="w-10 h-1 rounded-full bg-[#E8C5CC] mx-auto mb-6" />

          {/* Header */}
          <div className="mb-5">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#B2456E] bg-[#F7E3EA] border border-[#EED5DF] rounded-full px-3 py-1 mb-3">
              <ShieldCheck className="w-3.5 h-3.5" />
              تسجيل دخول آمن
            </div>
            <h2 className="text-2xl font-black text-[#4F1B30] m-0 tracking-tight">أهلاً بعودتك 👋</h2>
            <p className="text-xs text-[#855A6B] font-medium m-0 mt-1.5 leading-relaxed">
              أدخل بياناتك للوصول إلى لوحة إدارة المتجر.
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Username */}
            <div>
              <label className="block text-xs font-bold text-[#4F1B30] mb-1.5">
                اسم المستخدم
                <span className="block text-[10px] font-medium text-[#855A6B] mt-0.5">لا حاجة لكتابة البريد أو @gmail.com</span>
              </label>
              <div className="flex items-center gap-3 bg-white border border-[#E8C5CC] rounded-2xl px-4 py-3.5 focus-within:border-[#B2456E] focus-within:ring-3 focus-within:ring-[#B2456E]/12 transition-all shadow-sm">
                <User className="w-4 h-4 text-[#B2456E] shrink-0" />
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                  placeholder="admin"
                  dir="ltr"
                  className="border-0 outline-none text-sm text-[#4F1B30] bg-transparent flex-1 text-left placeholder-[#855A6B]"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="block text-xs font-bold text-[#4F1B30] mb-1.5">كلمة المرور</label>
              <div className="flex items-center gap-3 bg-white border border-[#E8C5CC] rounded-2xl px-4 py-3.5 focus-within:border-[#B2456E] focus-within:ring-3 focus-within:ring-[#B2456E]/12 transition-all shadow-sm">
                <Lock className="w-4 h-4 text-[#B2456E] shrink-0" />
                <input
                  type={showPw ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  dir="ltr"
                  className="border-0 outline-none text-sm text-[#4F1B30] bg-transparent flex-1 text-left placeholder-[#855A6B]"
                />
                <button
                  type="button"
                  onClick={() => setShowPw(!showPw)}
                  className="text-[#855A6B] hover:text-[#B2456E] p-1 rounded-lg hover:bg-[#F7E3EA] transition-colors cursor-pointer"
                  aria-label={showPw ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Remember me */}
            <div className="flex items-center justify-between pt-0.5">
              <label className="inline-flex items-center gap-2.5 cursor-pointer select-none group">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={e => setRememberMe(e.target.checked)}
                  className="peer sr-only"
                />
                <span className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all peer-focus-visible:ring-2 peer-focus-visible:ring-[#B2456E]/40 peer-focus-visible:ring-offset-2 ${rememberMe
                  ? 'bg-[#B2456E] border-[#B2456E] text-white shadow-sm'
                  : 'bg-white border-[#B2456E]/50 group-hover:border-[#B2456E] group-hover:bg-[#F7E3EA]'
                  }`}>
                  {rememberMe && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </span>
                <span className="text-xs font-bold text-[#5C343A]">تذكر بيانات الدخول</span>
              </label>
              {rememberMe && (username || password) && (
                <button
                  type="button"
                  onClick={handleClearSaved}
                  className="text-xs font-semibold text-[#855A6B] hover:text-[#B2456E] hover:underline underline-offset-4 transition-colors cursor-pointer"
                >
                  مسح المحفوظ
                </button>
              )}
            </div>

            {/* Error */}
            {error && (
              <div className="flex items-start gap-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-2xl p-3.5 animate-fade-in font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 rounded-2xl bg-gradient-to-l from-[#B2456E] to-[#943459] hover:from-[#DF7396] hover:to-[#B2456E] text-white font-black text-sm shadow-[0_14px_32px_-10px_rgba(178,69,110,0.6)] transition-all flex items-center justify-center gap-2 disabled:opacity-60 mt-1 cursor-pointer active:scale-[0.98]"
            >
              {loading ? (
                <><Loader2 className="w-4 h-4 animate-spin" /><span>جارٍ التحقق...</span></>
              ) : (
                <><ShieldCheck className="w-4 h-4" /><span>دخول آمن للوحة التحكم</span></>
              )}
            </button>
          </form>

          {/* Back to store */}
          <div className="mt-6 pt-5 border-t border-[#EED5DF] flex items-center justify-center">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-xs font-bold text-[#855A6B] hover:text-[#B2456E] no-underline transition-colors group"
            >
              <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
              <span>العودة لمتجر فيولا</span>
            </Link>
          </div>
        </div>
      </div>

      {/* ════════════════════════════════════
          DESKTOP LAYOUT  (≥ lg)
          Split card: brand panel + form
          ════════════════════════════════════ */}
      <div className="hidden lg:block relative w-full max-w-5xl animate-scale-in">
        <div className="bg-white rounded-[2rem] border border-[#EED5DF] shadow-[0_24px_70px_-24px_rgba(178,69,110,0.22)] overflow-hidden grid grid-cols-12">

          {/* ── Brand Showcase Panel ── */}
          <aside className="col-span-5 relative flex flex-col justify-between p-10 text-white bg-gradient-to-br from-[#4F1B30] via-[#7E1225] to-[#B2456E] overflow-hidden">
            <div className="absolute -top-20 -left-20 w-64 h-64 rounded-full bg-[#C99E82]/20 blur-3xl pointer-events-none" />
            <div className="absolute -bottom-24 -right-16 w-72 h-72 rounded-full bg-[#DF7396]/25 blur-3xl pointer-events-none" />

            <div className="relative z-10">
              <div className="mb-8">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-white/12 border border-white/20 backdrop-blur-md px-3 py-1 text-[11px] font-bold text-amber-200">
                  <Sparkles className="w-3.5 h-3.5 text-[#C99E82]" />
                  <span>بوابة الإدارة </span>
                </div>
              </div>

              <div className="flex items-center gap-4 mb-6">
                <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-[#C99E82]/70 bg-white p-1.5 shadow-lg shrink-0">
                  <img src="/viola-icon.svg" alt="شركة فيولا للمنتجات الطبيعية" className="w-full h-full object-contain" />
                </div>
                <div>
                  <h1 className="text-2xl font-black text-white m-0 tracking-tight">فيولا</h1>
                  <p className="text-xs text-rose-100/90 font-semibold m-0 mt-1">للهدايا والتغليف الفاخر</p>
                </div>
              </div>

              <p className="text-xs text-rose-100/80 leading-relaxed m-0 mb-8">
                مرحباً بك في لوحة التحكم الخاصة بمتجر فيولا. أدر المنتجات، الأقسام، الطلبات، والفواتير بكل سلاسة وأمان.
              </p>

              <div className="space-y-4">
                {ADMIN_HIGHLIGHTS.map(({ icon: Icon, title, desc }) => (
                  <div key={title} className="flex items-start gap-3 rounded-2xl bg-white/8 border border-white/12 p-3.5 backdrop-blur-xs">
                    <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0 text-amber-200">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-white m-0">{title}</h3>
                      <p className="text-[11px] text-rose-100/75 m-0 mt-0.5 leading-relaxed">{desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative z-10 pt-6 mt-8 border-t border-white/15 flex items-center justify-between text-[11px] text-rose-100/70 font-medium">
              <span>نظام إدارة متكامل</span>
              <span>محمي بصلاحيات الدخول</span>
            </div>
          </aside>

          {/* ── Login Form Panel ── */}
          <div className="col-span-7 p-12 flex flex-col justify-center bg-white">
            <div className="mb-8">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#B2456E] bg-[#F7E3EA] border border-[#EED5DF] rounded-full px-3 py-1 mb-3">
                <ShieldCheck className="w-3.5 h-3.5" />
                تسجيل دخول آمن
              </span>
              <h2 className="text-3xl font-black text-[#4F1B30] m-0 tracking-tight">أهلاً بعودتك</h2>
              <p className="text-sm text-[#855A6B] font-medium m-0 mt-1">
                أدخل اسم المستخدم وكلمة المرور للوصول إلى لوحة إدارة المتجر.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Username */}
              <div>
                <label className="block text-xs font-bold text-[#4F1B30] mb-1.5">
                  اسم المستخدم
                  <span className="block text-[10px] font-medium text-[#855A6B] mt-0.5">يمكن الدخول باسم المستخدم فقط، دون كتابة البريد الكامل</span>
                </label>
                <div className="flex items-center gap-3 bg-[#FBF5F6] border border-[#E8C5CC] rounded-2xl px-4 py-3.5 focus-within:border-[#B2456E] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#B2456E]/10 transition-all">
                  <User className="w-4 h-4 text-[#B2456E] shrink-0" />
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={username}
                    onChange={e => setUsername(e.target.value)}
                    placeholder="مثال: admin أو mohammed"
                    dir="ltr"
                    className="border-0 outline-none text-sm text-[#4F1B30] bg-transparent flex-1 text-left placeholder-[#855A6B]"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label className="block text-xs font-bold text-[#4F1B30] mb-1.5">كلمة المرور</label>
                <div className="flex items-center gap-3 bg-[#FBF5F6] border border-[#E8C5CC] rounded-2xl px-4 py-3.5 focus-within:border-[#B2456E] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#B2456E]/10 transition-all">
                  <Lock className="w-4 h-4 text-[#B2456E] shrink-0" />
                  <input
                    type={showPw ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="••••••••"
                    dir="ltr"
                    className="border-0 outline-none text-sm text-[#4F1B30] bg-transparent flex-1 text-left placeholder-[#855A6B]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw(!showPw)}
                    className="text-[#855A6B] hover:text-[#B2456E] p-1 rounded-lg hover:bg-[#F7E3EA] transition-colors cursor-pointer"
                    aria-label={showPw ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  >
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Remember me */}
              <div className="flex items-center justify-between pt-1">
                <label className="inline-flex items-center gap-2.5 cursor-pointer select-none group">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={e => setRememberMe(e.target.checked)}
                    className="peer sr-only"
                  />
                  <span className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all peer-focus-visible:ring-2 peer-focus-visible:ring-[#B2456E]/40 peer-focus-visible:ring-offset-2 ${rememberMe
                    ? 'bg-[#B2456E] border-[#B2456E] text-white shadow-xs'
                    : 'bg-white border-[#B2456E]/45 group-hover:border-[#B2456E] group-hover:bg-[#F7E3EA]'
                    }`}>
                    {rememberMe && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </span>
                  <span className="text-xs font-bold text-[#5C343A] group-hover:text-[#4F1B30] transition-colors">تذكر بيانات الدخول</span>
                </label>
                {rememberMe && (username || password) && (
                  <button
                    type="button"
                    onClick={handleClearSaved}
                    className="text-xs font-semibold text-[#855A6B] hover:text-[#B2456E] underline-offset-4 hover:underline transition-colors cursor-pointer"
                  >
                    مسح المحفوظ
                  </button>
                )}
              </div>

              {/* Error */}
              {error && (
                <div className="flex items-start gap-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-2xl p-3.5 animate-fade-in font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {/* Submit */}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-4 rounded-2xl bg-gradient-to-l from-[#B2456E] to-[#943459] hover:from-[#DF7396] hover:to-[#B2456E] text-white font-black text-sm shadow-[0_12px_28px_-10px_rgba(178,69,110,0.55)] transition-all flex items-center justify-center gap-2 disabled:opacity-60 mt-2 cursor-pointer active:scale-[0.99]"
              >
                {loading ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /><span>جارٍ التحقق والدخول...</span></>
                ) : (
                  <><ShieldCheck className="w-4 h-4" /><span>دخول آمن للوحة التحكم</span></>
                )}
              </button>
            </form>

            {/* Back to store */}
            <div className="mt-7 pt-5 border-t border-[#EED5DF] flex items-center justify-center">
              <Link
                to="/"
                className="inline-flex items-center gap-2 text-xs font-bold text-[#855A6B] hover:text-[#B2456E] no-underline transition-colors group"
              >
                <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
                <span>العودة لمتجر فيولا</span>
              </Link>
            </div>
          </div>

        </div>
      </div>
    </div>
  )
}
