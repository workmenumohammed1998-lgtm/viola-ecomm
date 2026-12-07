// @ts-nocheck
import { useState } from 'react'
import { CheckCircle2, Sparkles, Send, Loader2, AlertCircle, UserRound, MessageCircle, Gift, Heart } from 'lucide-react'
import { addSubscriber } from '../../dataService'
import { isValidWhatsAppNumber } from '../../utils/whatsapp'

export default function Newsletter() {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [joinedName, setJoinedName] = useState('')
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const trimmedName = name.trim()
    const trimmedPhone = phone.trim()

    if (trimmedName.length < 2) {
      setErrorMsg('الرجاء إدخال اسمك الكريم')
      return
    }

    if (!isValidWhatsAppNumber(trimmedPhone)) {
      setErrorMsg('الرجاء إدخال رقم واتساب صحيح')
      return
    }

    setLoading(true)
    setErrorMsg('')

    try {
      await addSubscriber(trimmedName, trimmedPhone)
      setJoinedName(trimmedName)
      setSubmitted(true)
      setName('')
      setPhone('')
    } catch (err: unknown) {
      console.warn('WhatsApp list subscribe error:', err)
      setErrorMsg('تعذر إتمام الانضمام الآن. يرجى التحقق من الاتصال والمحاولة مجدداً.')
    } finally {
      setLoading(false)
    }
  }

  function handleJoinAnother() {
    setSubmitted(false)
    setJoinedName('')
    setErrorMsg('')
  }

  return (
    <section className="py-14 lg:py-20 bg-gradient-to-br from-[#F7E3EA] via-[#FBF5F6] to-[#FBF5F6] text-[#4F1B30] relative overflow-hidden border-t border-[#EED5DF]">
      <div className="absolute inset-0 dot-bg opacity-30 pointer-events-none" />
      <div className="glow-orb w-96 h-96 bg-[#B2456E]/10 top-0 right-1/4 pointer-events-none" />

      <div className="container relative z-10">
        <div className="max-w-2xl mx-auto text-center">

          <div className="inline-flex items-center gap-2 rounded-full bg-white border border-[#EED5DF] px-4 py-1.5 mb-5 text-[#B2456E] text-xs font-bold shadow-xs">
            <Sparkles className="w-3.5 h-3.5 text-[#C99E82]" />
            <span>نادي أصدقاء فيولا · واتساب</span>
          </div>

          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-[#4F1B30] m-0 mb-3 tracking-tight">
            كن أول من يعرف <span className="text-gradient">جديد الهدايا والعروض</span>
          </h2>

          <p className="text-[#855A6B] text-xs sm:text-sm max-w-lg mx-auto mb-8 leading-relaxed font-medium">
            انضم لقائمتنا الحصرية على واتساب لتصلك خصومات الأعياد والمناسبات، أفكار الهدايا المبتكرة، وباقات التغليف الجديدة أولاً بأول.
          </p>

          {submitted ? (
            <div className="relative bg-white border border-[#EED5DF] rounded-3xl p-7 sm:p-8 max-w-md mx-auto animate-scale-in shadow-xl">
              <div className="relative">
                <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-[#F7E3EA] text-[#B2456E] border border-[#EED5DF] flex items-center justify-center">
                  <Heart className="w-8 h-8 fill-[#B2456E] text-[#B2456E]" />
                </div>

                <p className="text-[#C99E82] text-[10px] tracking-[0.2em] font-black mb-2 uppercase">عائلة فيولا</p>

                <h4 className="text-xl sm:text-2xl font-black text-[#4F1B30] m-0 mb-2">
                  تم انضمامك بنجاح! 🎉
                </h4>

                <p className="text-xs text-[#855A6B] m-0 mb-1 leading-relaxed font-medium">
                  {joinedName ? `أهلاً بك يا ${joinedName}؛` : 'أهلاً بك؛'} يسعدنا انضمامك لمجتمع شركة فيولا للمنتجات الطبيعية.
                </p>
                <p className="text-xs text-[#855A6B] m-0 mb-5 leading-relaxed">
                  ستصلك أحدث العروض وأفكار الهدايا الحصرية مباشرة عبر واتساب.
                </p>

                <button
                  onClick={handleJoinAnother}
                  className="text-xs text-[#B2456E] hover:text-[#943459] hover:underline cursor-pointer font-bold"
                >
                  انضمام رقم آخر
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-3 max-w-lg mx-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
                <div className="flex items-center gap-2 bg-white border border-[#EED5DF] rounded-2xl px-4 py-3 w-full focus-within:border-[#B2456E] focus-within:shadow-[0_0_0_3px_rgba(178,69,110,0.1)] transition-all shadow-xs">
                  <UserRound className="w-4 h-4 text-[#B2456E] shrink-0" />
                  <input
                    type="text"
                    required
                    disabled={loading}
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="اسمك الكريم..."
                    className="bg-transparent border-0 outline-none text-xs text-[#4F1B30] placeholder-[#855A6B] flex-1 disabled:opacity-50"
                  />
                </div>

                <div className="flex items-center gap-2 bg-white border border-[#EED5DF] rounded-2xl px-4 py-3 w-full focus-within:border-[#B2456E] focus-within:shadow-[0_0_0_3px_rgba(178,69,110,0.1)] transition-all shadow-xs">
                  <MessageCircle className="w-4 h-4 text-[#2D9E5F] shrink-0" />
                  <input
                    type="tel"
                    required
                    disabled={loading}
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    placeholder="رقم الواتساب..."
                    dir="ltr"
                    inputMode="tel"
                    autoComplete="tel"
                    className="bg-transparent border-0 outline-none text-xs text-[#4F1B30] placeholder-[#855A6B] flex-1 text-right disabled:opacity-50"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full py-3.5 text-xs sm:text-sm font-bold shadow-md"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جارٍ الانضمام...</span>
                  </>
                ) : (
                  <>
                    <span>انضم لقائمة الهدايا على واتساب</span>
                    <Send className="w-4 h-4" />
                  </>
                )}
              </button>

              {errorMsg && (
                <div className="flex items-center justify-center gap-1.5 text-xs text-rose-700 bg-rose-50 py-2 px-3 rounded-2xl border border-rose-200">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}
            </form>
          )}

          <p className="text-[11px] text-[#855A6B] mt-4 font-medium">
            🔒 نحترم خصوصيتك ولن نرسل سوى عروض المناسبات وتحديثات الهدايا المميزة.
          </p>

        </div>
      </div>
    </section>
  )
}