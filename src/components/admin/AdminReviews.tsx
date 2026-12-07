import { useMemo, useState } from 'react'
import { Eye, EyeOff, MessageSquareQuote, Search, Star, Trash2 } from 'lucide-react'
import type { CustomerReview } from '../../types'
import { StarRatingDisplay } from '../store/ReviewModal'
import ConfirmDialog from '../ui/ConfirmDialog'

interface Props {
  reviews: CustomerReview[]
  onToggleVisibility: (id: string, isVisible: boolean) => Promise<void>
  onDelete: (id: string) => Promise<void>
  notify: (msg: string, type?: 'success' | 'error') => void
}

type FilterMode = 'all' | 'visible' | 'hidden'

function formatReviewDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' })
}

export default function AdminReviews({ reviews, onToggleVisibility, onDelete, notify }: Props) {
  const [filter, setFilter] = useState<FilterMode>('all')
  const [search, setSearch] = useState('')
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [deletingReview, setDeletingReview] = useState<CustomerReview | null>(null)

  const stats = useMemo(() => {
    const visibleCount = reviews.filter(r => r.isVisible).length
    const hiddenCount = reviews.length - visibleCount
    const avg = reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
      : '0.0'
    return { total: reviews.length, visibleCount, hiddenCount, avg }
  }, [reviews])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return reviews.filter(r => {
      if (filter === 'visible' && !r.isVisible) return false
      if (filter === 'hidden' && r.isVisible) return false
      if (!q) return true
      return (
        r.customerName.toLowerCase().includes(q) ||
        (r.city || '').toLowerCase().includes(q) ||
        r.comment.toLowerCase().includes(q)
      )
    })
  }, [reviews, filter, search])

  async function handleToggle(review: CustomerReview) {
    setTogglingId(review.id)
    try {
      await onToggleVisibility(review.id, !review.isVisible)
      notify(!review.isVisible ? 'تم تفعيل عرض التقييم في المتجر' : 'تم إخفاء التقييم من المتجر')
    } catch {
      notify('تعذر تحديث حالة التقييم. تحقق من الصلاحيات وحاول مجدداً.', 'error')
    } finally {
      setTogglingId(null)
    }
  }

  async function confirmDelete() {
    if (!deletingReview) return
    try {
      await onDelete(deletingReview.id)
      notify('تم حذف التقييم بنجاح')
      setDeletingReview(null)
    } catch {
      notify('تعذر حذف التقييم.', 'error')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-[#4F1B30] m-0">آراء وتقييمات الزبائن</h1>
          <p className="text-xs text-[#855A6B] m-0 mt-1">
            اختر التقييمات التي تريد عرضها للزوار في المتجر (يظهر فقط ما يتم تفعيله)
          </p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl border border-[#EED5DF] p-4 shadow-xs">
          <span className="text-xs font-bold text-[#855A6B] block mb-1">إجمالي الآراء</span>
          <strong className="text-2xl font-black text-[#4F1B30]">{stats.total}</strong>
        </div>
        <div className="bg-white rounded-2xl border border-[#EED5DF] p-4 shadow-xs">
          <span className="text-xs font-bold text-emerald-700 block mb-1">معروض في المتجر</span>
          <strong className="text-2xl font-black text-emerald-600">{stats.visibleCount}</strong>
        </div>
        <div className="bg-white rounded-2xl border border-[#EED5DF] p-4 shadow-xs">
          <span className="text-xs font-bold text-amber-700 block mb-1">مخفي / بانتظار التفعيل</span>
          <strong className="text-2xl font-black text-amber-600">{stats.hiddenCount}</strong>
        </div>
        <div className="bg-white rounded-2xl border border-[#EED5DF] p-4 shadow-xs">
          <span className="text-xs font-bold text-[#855A6B] block mb-1">متوسط التقييم</span>
          <div className="flex items-center gap-1.5">
            <strong className="text-2xl font-black text-[#B2456E]" dir="ltr">{stats.avg}</strong>
            <Star className="w-5 h-5 text-[#C99E82] fill-[#C99E82]" />
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white rounded-2xl border border-[#EED5DF] p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 bg-[#FBF5F6] p-1 rounded-xl border border-[#EED5DF] self-start">
          {([
            { id: 'all', label: `الكل (${stats.total})` },
            { id: 'visible', label: `معروض (${stats.visibleCount})` },
            { id: 'hidden', label: `مخفي (${stats.hiddenCount})` },
          ] as { id: FilterMode; label: string }[]).map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                filter === tab.id
                  ? 'bg-[#B2456E] text-white shadow-2xs'
                  : 'text-[#855A6B] hover:text-[#4F1B30]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-72">
          <Search className="w-4 h-4 text-[#855A6B] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="بحث باسم الزبون أو الرأي..."
            className="w-full pr-9 pl-3 py-2 rounded-xl border border-[#EED5DF] bg-[#FBF5F6]/60 focus:bg-white focus:border-[#B2456E] focus:outline-none text-xs"
          />
        </div>
      </div>

      {/* Reviews List */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#EED5DF] p-10 text-center space-y-2 shadow-xs">
          <MessageSquareQuote className="w-10 h-10 text-[#B2456E]/40 mx-auto" />
          <p className="text-sm font-bold text-[#4F1B30] m-0">لا توجد تقييمات مطابقة حالياً</p>
          <p className="text-xs text-[#855A6B] m-0">ستظهر هنا جميع تقييمات الزبائن بمجرد إرسالها من المتجر أو صفحة تتبع الطلب.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map(review => (
            <article
              key={review.id}
              className={`bg-white rounded-2xl border p-5 shadow-xs flex flex-col justify-between gap-4 transition-all ${
                review.isVisible ? 'border-emerald-300 bg-emerald-50/15' : 'border-[#EED5DF]'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-black text-[#4F1B30] m-0">{review.customerName}</h3>
                      {review.city && (
                        <span className="text-[11px] font-semibold text-[#855A6B] bg-[#FBF5F6] px-2 py-0.5 rounded-lg border border-[#EED5DF]">
                          {review.city}
                        </span>
                      )}
                      {review.orderId && (
                        <span className="text-[10px] font-mono font-bold text-[#B2456E] bg-[#F7E3EA] px-2 py-0.5 rounded-lg border border-[#EED5DF]" dir="ltr">
                          #{review.orderId}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-[#855A6B] block mt-0.5">
                      {formatReviewDate(review.createdAt)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 bg-[#FBF5F6] px-2.5 py-1 rounded-xl border border-[#EED5DF] shrink-0">
                    <StarRatingDisplay rating={review.rating} sizeClass="w-3.5 h-3.5" />
                    <span className="text-xs font-mono font-black text-[#B2456E]" dir="ltr">{review.rating}</span>
                  </div>
                </div>

                <p className="text-xs sm:text-[13px] text-[#4F1B30] leading-relaxed m-0 bg-[#FBF5F6]/70 border border-[#EED5DF]/60 rounded-xl p-3">
                  “{review.comment}”
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#EED5DF]/70">
                <button
                  type="button"
                  disabled={togglingId === review.id}
                  onClick={() => handleToggle(review)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 ${
                    review.isVisible
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs'
                      : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200'
                  }`}
                >
                  {review.isVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  <span>{review.isVisible ? 'معروض في المتجر (انقر للإخفاء)' : 'مخفي (انقر للتفعيل والعرض)'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDeletingReview(review)}
                  className="p-2 rounded-xl text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                  title="حذف التقييم"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(deletingReview)}
        title="حذف التقييم"
        message={`هل تريد حذف تقييم "${deletingReview?.customerName ?? ''}" نهائياً؟`}
        confirmText="حذف"
        cancelText="إلغاء"
        isDestructive
        onConfirm={confirmDelete}
        onCancel={() => setDeletingReview(null)}
      />
    </div>
  )
}
