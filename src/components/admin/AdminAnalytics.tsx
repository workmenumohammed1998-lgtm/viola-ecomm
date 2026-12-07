import { useState, useMemo, useEffect } from 'react'
import {
  TrendingUp,
  Users,
  Eye,
  Clock,
  Smartphone,
  Monitor,
  Tablet,
  Share2,
  Calendar,
  Sparkles,
  ArrowUpRight,
  Flame,
  Radio,
  FileDown,
  RefreshCw,
  MapPin,
  Compass,
  AlertCircle,
  Copy,
  Check,
  Database,
  CheckCircle2,
} from 'lucide-react'
import {
  loadRealVisitsFromDatabase,
  calculateRealAnalytics,
  type AnalyticsTimeRange,
  type AnalyticsSummary,
  type VisitEvent,
} from '../../utils/analyticsService'

interface Props {
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void
}

const SQL_TABLE_SETUP = `-- كود إنشاء جدول الزيارات الفعلي
create table if not exists public.visits (
  id text primary key default gen_random_uuid()::text,
  path text not null default '/',
  device text not null default 'mobile',
  os text,
  browser text,
  source text default 'direct',
  city text,
  created_at timestamptz not null default now()
);

alter table public.visits enable row level security;
create policy "public create visits" on public.visits for insert with check (true);
create policy "public read visits" on public.visits for select using (true);`

export default function AdminAnalytics({ notify }: Props) {
  const [timeRange, setTimeRange] = useState<AnalyticsTimeRange>('30d')
  const [metricView, setMetricView] = useState<'visits' | 'unique'>('visits')
  const [hoveredPoint, setHoveredPoint] = useState<{ label: string; visits: number; unique: number } | null>(null)
  const [refreshTrigger, setRefreshTrigger] = useState(0)

  const [rawVisits, setRawVisits] = useState<VisitEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [isFromDatabase, setIsFromDatabase] = useState(false)
  const [dbError, setDbError] = useState<string | null>(null)
  const [copiedSql, setCopiedSql] = useState(false)

  // Fetch real visits from Supabase database
  useEffect(() => {
    let active = true
    setLoading(true)

    loadRealVisitsFromDatabase()
      .then(result => {
        if (!active) return
        setRawVisits(result.visits)
        setIsFromDatabase(result.fromDatabase)
        setDbError(result.error)
      })
      .catch(err => {
        if (!active) return
        setDbError(String(err))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [refreshTrigger])

  // Periodic polling every 30 seconds for live visits
  useEffect(() => {
    const timer = setInterval(() => {
      setRefreshTrigger(prev => prev + 1)
    }, 30000)
    return () => clearInterval(timer)
  }, [])

  function handleRefresh() {
    setRefreshTrigger(prev => prev + 1)
    notify('جارٍ تحديث قراءات قاعدة البيانات...', 'info')
  }

  function handleCopySql() {
    navigator.clipboard.writeText(SQL_TABLE_SETUP)
    setCopiedSql(true)
    notify('تم نسخ كود تفعيل سجل الزيارات', 'success')
    setTimeout(() => setCopiedSql(false), 3000)
  }

  // Calculate purely real metrics
  const data: AnalyticsSummary = useMemo(() => {
    return calculateRealAnalytics(rawVisits, timeRange, isFromDatabase, dbError)
  }, [rawVisits, timeRange, isFromDatabase, dbError])

  function handleExportCSV() {
    if (data.totalVisits === 0) {
      notify('لا توجد بيانات زيارات لتصديرها في هذه الفترة', 'info')
      return
    }
    try {
      const headers = ['التاريخ', 'إجمالي الزيارات', 'الزوار الفريدين']
      const rows = data.timeline.map(t => [t.date, t.visits, t.uniqueVisitors])
      const csvContent =
        'data:text/csv;charset=utf-8,\uFEFF' +
        [headers.join(','), ...rows.map(e => e.join(','))].join('\n')

      const encodedUri = encodeURI(csvContent)
      const link = document.createElement('a')
      link.setAttribute('href', encodedUri)
      link.setAttribute('download', `borno_real_analytics_${timeRange}_${Date.now()}.csv`)
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)

      notify('تم تنزيل تقرير الزيارات الفعلي بصيغة CSV', 'success')
    } catch {
      notify('حدث خطأ أثناء تنزيل التقرير', 'error')
    }
  }

  // Calculate SVG timeline points
  const timelinePoints = useMemo(() => {
    if (!data.timeline.length) return { path: '', area: '', points: [], maxVal: 0 }
    const values = data.timeline.map(t => (metricView === 'visits' ? t.visits : t.uniqueVisitors))
    const maxVal = Math.max(...values, 5)
    const minVal = 0

    const width = 800
    const height = 220
    const paddingX = 30
    const paddingTop = 25
    const paddingBottom = 35

    const usableWidth = width - paddingX * 2
    const usableHeight = height - paddingTop - paddingBottom

    const stepX = data.timeline.length > 1 ? usableWidth / (data.timeline.length - 1) : usableWidth

    const coords = values.map((val, idx) => {
      const x = paddingX + idx * stepX
      const normalized = (val - minVal) / (maxVal - minVal || 1)
      const y = height - paddingBottom - normalized * usableHeight
      return {
        x,
        y,
        val,
        item: data.timeline[idx],
      }
    })

    let pathD = `M ${coords[0].x} ${coords[0].y}`
    for (let i = 0; i < coords.length - 1; i++) {
      const p0 = coords[i === 0 ? 0 : i - 1]
      const p1 = coords[i]
      const p2 = coords[i + 1]
      const p3 = coords[i + 2 < coords.length ? i + 2 : i + 1]

      const cp1x = p1.x + (p2.x - p0.x) / 6
      const cp1y = p1.y + (p2.y - p0.y) / 6
      const cp2x = p2.x - (p3.x - p1.x) / 6
      const cp2y = p2.y - (p3.y - p1.y) / 6

      pathD += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`
    }

    const areaD = `${pathD} L ${coords[coords.length - 1].x} ${height - paddingBottom} L ${coords[0].x} ${height - paddingBottom} Z`

    return { path: pathD, area: areaD, points: coords, maxVal }
  }, [data.timeline, metricView])

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in pb-12">

      {/* ── Page Header ── */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#EED5DF] p-5 sm:p-8 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <div className="eyebrow mb-1">
              <Sparkles className="w-3.5 h-3.5 text-[#B2456E]" />
              <span>لوحة القياس والرصد المباشر</span>
              {isFromDatabase ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 mr-2">
                  <Database className="w-3 h-3" />
                  متصل بقاعدة البيانات
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20 mr-2">
                  <AlertCircle className="w-3 h-3" />
                  قراءات حقيقية من تصفح المتجر
                </span>
              )}
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-normal text-[#4F1B30] m-0" style={{ fontFamily: 'Cairo, sans-serif' }}>
              إحصائيات الزيارات الفعلية
            </h1>
            <p className="text-xs sm:text-sm text-[#855A6B] m-0 mt-1 max-w-2xl leading-relaxed">
              جميع القراءات مبنية 100% على حركة الزوار الحقيقية المتصلة بقاعدة البيانات بدون أي بيانات تجريبية (Mock Data).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={loading}
              className="rounded-xl border border-[#EED5DF] hover:border-[#B2456E] bg-[#FBF5F6] text-[#855A6B] hover:text-[#4F1B30] px-3.5 py-2.5 text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
              title="تحديث البيانات من السيرفر"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#B2456E] ${loading ? 'animate-spin' : ''}`} />
              <span>{loading ? 'جارٍ الجلب...' : 'تحديث'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              disabled={data.totalVisits === 0}
              className="rounded-xl border border-[#EED5DF] hover:border-[#B2456E] bg-[#FBF5F6] text-[#855A6B] hover:text-[#4F1B30] px-3.5 py-2.5 text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer disabled:opacity-40"
              title="تصدير ملف CSV"
            >
              <FileDown className="w-3.5 h-3.5 text-emerald-400" />
              <span>تصدير تقرير</span>
            </button>
          </div>
        </div>

        {/* ── Time Range Filter Tabs ── */}
        <div className="mt-6 pt-5 border-t border-[#F7E3EA] flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-1.5 bg-[#FBF5F6] border border-[#EED5DF] p-1 rounded-2xl overflow-x-auto max-w-full">
            {(
              [
                { id: 'today', label: 'اليوم' },
                { id: '7d', label: 'آخر 7 أيام' },
                { id: '30d', label: 'آخر 30 يوماً' },
                { id: 'month', label: 'هذا الشهر' },
                { id: 'all', label: 'كامل الفترة' },
              ] as const
            ).map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTimeRange(tab.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${timeRange === tab.id
                    ? 'bg-[#B2456E] text-white shadow-xs'
                    : 'text-[#855A6B] hover:text-[#4F1B30] hover:bg-white'
                  }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs text-[#855A6B]">
            <Radio className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
            <span>الزيارات النشطة في آخر 15 دقيقة:</span>
            <span className="font-mono font-bold text-emerald-400 text-sm">{data.activeNow} زائر</span>
          </div>
        </div>
      </div>

      {/* ── Notice if Table Not Created in Supabase Yet ── */}
      {!isFromDatabase && (
        <div className="bg-white rounded-2xl border border-amber-500/30 p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20 flex items-center justify-center shrink-0 mt-0.5">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-[#4F1B30] m-0 mb-1">
                تفعيل سجل الزيارات
              </h4>
              <p className="text-xs text-[#855A6B] m-0 leading-relaxed">
                يتم حالياً قراءة وتسجيل الزيارات الفعلية التي تحدث في المتجر محلياً. لتفعيل حفظها مركزياً، استخدم زر تجهيز سجل الزيارات.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopySql}
            className="rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold px-4 py-2.5 flex items-center justify-center gap-2 transition-all cursor-pointer shrink-0"
          >
            {copiedSql ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            <span>{copiedSql ? 'تم النسخ' : 'تجهيز سجل الزيارات'}</span>
          </button>
        </div>
      )}

      {/* ── KPI Key Metrics Grid ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">

        {/* 1. Total Visits */}
        <div className="bg-white rounded-2xl border border-[#EED5DF] p-5 shadow-xs relative overflow-hidden group hover:border-[#B2456E]/60 transition-all">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs text-[#855A6B] font-medium">إجمالي الزيارات الفعلية</span>
            <div className="w-10 h-10 rounded-xl bg-[#06B6D4]/10 text-[#B2456E] border border-[#06B6D4]/20 flex items-center justify-center">
              <Eye className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-serif text-3xl font-bold text-[#4F1B30] tracking-tight">
              {data.totalVisits.toLocaleString('ar-EG')}
            </span>
            {data.totalVisits > 0 && (
              <span className="text-xs font-bold text-emerald-400 flex items-center gap-0.5">
                <ArrowUpRight className="w-3.5 h-3.5" />
                فعلية
              </span>
            )}
          </div>
          <p className="text-[11px] text-[#855A6B] mt-1.5 m-0">مشاهدات حقيقية لصفحات المتجر</p>
          <div className="absolute -bottom-8 -left-8 w-24 h-24 bg-[#06B6D4]/5 rounded-full blur-xl group-hover:bg-[#06B6D4]/10 transition-all" />
        </div>

        {/* 2. Unique Visitors */}
        <div className="bg-white rounded-2xl border border-[#EED5DF] p-5 shadow-xs relative overflow-hidden group hover:border-[#B2456E]/60 transition-all">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs text-[#855A6B] font-medium">الزوار الفريدين</span>
            <div className="w-10 h-10 rounded-xl bg-[#B2456E]/10 text-[#B2456E] border border-[#2563EB]/20 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-serif text-3xl font-bold text-[#4F1B30] tracking-tight">
              {data.uniqueVisitors.toLocaleString('ar-EG')}
            </span>
            {data.uniqueVisitors > 0 && (
              <span className="text-xs font-bold text-emerald-400 flex items-center gap-0.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                زائر
              </span>
            )}
          </div>
          <p className="text-[11px] text-[#855A6B] mt-1.5 m-0">أجهزة ومستخدمين مختلفين فعلياً</p>
          <div className="absolute -bottom-8 -left-8 w-24 h-24 bg-[#B2456E]/5 rounded-full blur-xl group-hover:bg-[#B2456E]/10 transition-all" />
        </div>

        {/* 3. Peak Hour */}
        <div className="bg-white rounded-2xl border border-[#EED5DF] p-5 shadow-xs relative overflow-hidden group hover:border-[#F59E0B]/60 transition-all">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs text-[#855A6B] font-medium">ساعة الذروة الفعلية</span>
            <div className="w-10 h-10 rounded-xl bg-[#F59E0B]/10 text-[#F59E0B] border border-[#F59E0B]/20 flex items-center justify-center">
              <Flame className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-serif text-2xl font-bold text-[#4F1B30]">
              {data.peakHour}
            </span>
          </div>
          <p className="text-[11px] text-[#855A6B] mt-1.5 m-0">أعلى كثافة دخول للشراء والتصفح</p>
          <div className="absolute -bottom-8 -left-8 w-24 h-24 bg-[#F59E0B]/5 rounded-full blur-xl group-hover:bg-[#F59E0B]/10 transition-all" />
        </div>

        {/* 4. Best Day of Week */}
        <div className="bg-white rounded-2xl border border-[#EED5DF] p-5 shadow-xs relative overflow-hidden group hover:border-[#8B5CF6]/60 transition-all">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs text-[#855A6B] font-medium">أفضل يوم نشاطاً</span>
            <div className="w-10 h-10 rounded-xl bg-[#8B5CF6]/10 text-[#A78BFA] border border-[#8B5CF6]/20 flex items-center justify-center">
              <Calendar className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-serif text-2xl font-bold text-[#4F1B30]">
              {data.bestDay === '—' ? 'بانتظار البيانات' : `يوم ${data.bestDay}`}
            </span>
          </div>
          <p className="text-[11px] text-[#855A6B] mt-1.5 m-0">اليوم الأعلى في حركة المرور</p>
          <div className="absolute -bottom-8 -left-8 w-24 h-24 bg-[#8B5CF6]/5 rounded-full blur-xl group-hover:bg-[#8B5CF6]/10 transition-all" />
        </div>

      </div>

      {/* ── Main Interactive Timeline Chart ── */}
      <div className="bg-white rounded-3xl border border-[#EED5DF] p-5 sm:p-7 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#B2456E]" />
              <h2 className="text-base sm:text-lg font-bold text-[#4F1B30] m-0">
                منحنى حركة الزيارات الفعلي
              </h2>
            </div>
            <p className="text-xs text-[#855A6B] m-0 mt-0.5">
              مسار الزيارات المسجلة في الفترة الزمنية المختارة
            </p>
          </div>

          {/* Metric Toggle */}
          <div className="flex items-center gap-1 bg-[#FBF5F6] border border-[#EED5DF] p-1 rounded-xl shrink-0">
            <button
              type="button"
              onClick={() => setMetricView('visits')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${metricView === 'visits' ? 'bg-[#B2456E] text-white' : 'text-[#855A6B] hover:text-[#4F1B30]'
                }`}
            >
              الزيارات الكلية ({data.totalVisits})
            </button>
            <button
              type="button"
              onClick={() => setMetricView('unique')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${metricView === 'unique' ? 'bg-[#B2456E] text-white' : 'text-[#855A6B] hover:text-[#4F1B30]'
                }`}
            >
              الزوار الفريدين ({data.uniqueVisitors})
            </button>
          </div>
        </div>

        {data.totalVisits === 0 ? (
          <div className="py-16 text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#FBF5F6] text-[#855A6B] flex items-center justify-center mx-auto mb-3 border border-[#EED5DF]">
              <Eye className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-bold text-[#4F1B30] m-0 mb-1">لا توجد زيارات مسجلة بعد في هذه الفترة</h4>
            <p className="text-xs text-[#855A6B] m-0 max-w-md mx-auto">
              بمجرد تصفح الزبائن للمتجر سيتم توثيق كل زيارة فورياً وعرض مسارها الزمني هنا في قاعدة البيانات.
            </p>
          </div>
        ) : (
          <div className="relative w-full overflow-hidden">
            <svg
              viewBox="0 0 800 220"
              className="w-full h-48 sm:h-64 overflow-visible"
              preserveAspectRatio="none"
            >
              <defs>
                <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#2563EB" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Grid lines */}
              <line x1="30" y1="25" x2="770" y2="25" stroke="#1E2A3D" strokeDasharray="3 3" />
              <line x1="30" y1="75" x2="770" y2="75" stroke="#1E2A3D" strokeDasharray="3 3" />
              <line x1="30" y1="130" x2="770" y2="130" stroke="#1E2A3D" strokeDasharray="3 3" />
              <line x1="30" y1="185" x2="770" y2="185" stroke="#263449" />

              {/* Area Fill */}
              {timelinePoints.area && (
                <path d={timelinePoints.area} fill="url(#chartGradient)" />
              )}

              {/* Stroke Line */}
              {timelinePoints.path && (
                <path
                  d={timelinePoints.path}
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* Data Points */}
              {timelinePoints.points.map((pt, idx) => (
                <g
                  key={idx}
                  className="cursor-pointer group"
                  onMouseEnter={() => setHoveredPoint({ label: pt.item.label, visits: pt.item.visits, unique: pt.item.uniqueVisitors })}
                  onMouseLeave={() => setHoveredPoint(null)}
                >
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={pt.val > 0 ? "4" : "2"}
                    className={`${pt.val > 0 ? 'fill-[#0B1220] stroke-[#38BDF8] stroke-[2]' : 'fill-[#263449]'} transition-all group-hover:r-6 group-hover:fill-[#38BDF8]`}
                  />
                  <circle cx={pt.x} cy={pt.y} r="14" className="fill-transparent" />
                </g>
              ))}
            </svg>

            {hoveredPoint && (
              <div className="absolute top-2 left-1/2 -translate-x-1/2 bg-[#FBF5F6]/95 border border-[#B2456E]/60 backdrop-blur-md rounded-xl px-4 py-2 shadow-xl flex items-center gap-4 text-xs z-20 pointer-events-none">
                <div>
                  <span className="text-[#855A6B] block text-[10px]">الفترة</span>
                  <span className="font-bold text-[#4F1B30]">{hoveredPoint.label}</span>
                </div>
                <div className="h-6 w-px bg-[#EED5DF]" />
                <div>
                  <span className="text-[#B2456E] block text-[10px]">الزيارات</span>
                  <span className="font-mono font-bold text-white">{hoveredPoint.visits}</span>
                </div>
                <div>
                  <span className="text-emerald-400 block text-[10px]">الزوار</span>
                  <span className="font-mono font-bold text-white">{hoveredPoint.unique}</span>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between text-[10px] text-[#855A6B] font-mono mt-3 px-2 overflow-x-auto">
              {data.timeline.filter((_, i) => i % Math.max(1, Math.floor(data.timeline.length / 8)) === 0).map((t, idx) => (
                <span key={idx}>{t.label}</span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ── Peak Hours & Best Times Section ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* 24-Hour Distribution Histogram */}
        <div className="lg:col-span-2 bg-white rounded-3xl border border-[#EED5DF] p-5 sm:p-7 shadow-xs">
          <div className="flex items-center justify-between mb-5">
            <div>
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-[#F59E0B]" />
                <h2 className="text-base sm:text-lg font-bold text-[#4F1B30] m-0">
                  توزيع الزيارات الفعلية لكل ساعة (أفضل أوقات الدخول)
                </h2>
              </div>
              <p className="text-xs text-[#855A6B] m-0 mt-0.5">
                مخطط إحصائي يحسب عدد الزيارات الفعلي في كل ساعة من اليوم
              </p>
            </div>
          </div>

          <div className="h-44 flex items-end gap-1 sm:gap-2 pt-6 pb-2 border-b border-[#F7E3EA]">
            {data.hourlyDistribution.map(item => {
              const isPeak = item.count > 0 && item.percentage >= 70
              return (
                <div key={item.hour} className="flex-1 flex flex-col items-center h-full justify-end group relative">
                  <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute -top-10 bg-[#FBF5F6] border border-[#EED5DF] rounded-lg px-2 py-1 text-[10px] whitespace-nowrap shadow-md pointer-events-none z-10 text-[#4F1B30]">
                    {item.label}: <span className="font-bold text-[#B2456E]">{item.count} زيارة</span>
                  </div>

                  <div
                    style={{ height: `${item.count > 0 ? Math.max(item.percentage, 10) : 4}%` }}
                    className={`w-full rounded-t-md transition-all duration-300 ${isPeak
                        ? 'bg-gradient-to-t from-[#2563EB] to-[#38BDF8] shadow-sm shadow-[#38BDF8]/40'
                        : item.count > 0
                          ? 'bg-[#38BDF8]/70 hover:bg-[#38BDF8]'
                          : 'bg-[#1E2A3D]/40'
                      }`}
                  />
                </div>
              )
            })}
          </div>

          <div className="flex justify-between text-[10px] text-[#855A6B] font-mono mt-2">
            <span>12:00 ص</span>
            <span>3:00 ص</span>
            <span>6:00 ص</span>
            <span>9:00 ص</span>
            <span>12:00 م</span>
            <span>3:00 م</span>
            <span>6:00 م</span>
            <span>9:00 م</span>
            <span>11:59 م</span>
          </div>
        </div>

        {/* Time Periods Breakdown */}
        <div className="bg-white rounded-3xl border border-[#EED5DF] p-5 sm:p-7 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Clock className="w-4 h-4 text-[#A78BFA]" />
              <h2 className="text-base font-bold text-[#4F1B30] m-0">فترات اليوم الأكثر نشاطاً</h2>
            </div>
            <p className="text-xs text-[#855A6B] m-0 mb-5">
              نسبة الزيارات الفعلية مقسمة على فترات اليوم
            </p>

            <div className="space-y-4">
              {data.peakPeriods.map((p, idx) => (
                <div key={idx} className="bg-[#FBF5F6] rounded-2xl border border-[#EED5DF] p-3.5">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-bold text-[#4F1B30]">{p.period}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#F7E3EA] text-[#B2456E] border border-[#B2456E]/20">
                      {p.tag}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#855A6B] mb-2">
                    <span>{p.count.toLocaleString('ar-EG')} زيارة</span>
                    <span className="font-bold font-mono text-[#4F1B30]">{p.percentage}%</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-white overflow-hidden">
                    <div
                      style={{ width: `${p.percentage}%` }}
                      className="h-full rounded-full bg-gradient-to-r from-[#2563EB] to-[#38BDF8]"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

      </div>

      {/* ── Devices, Referrers, and Platform Breakdown ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* 1. Device Breakdown ("من أي جهاز") */}
        <div className="bg-white rounded-3xl border border-[#EED5DF] p-5 sm:p-7 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-[#B2456E]" />
              <h2 className="text-base font-bold text-[#4F1B30] m-0">الأجهزة المستخدمة فعلياً</h2>
            </div>
            <span className="text-[10px] font-mono text-[#855A6B]">Real Devices</span>
          </div>
          <p className="text-xs text-[#855A6B] m-0 mb-5">
            توزيع الزوار حسب نوع الجهاز الحقيقي الذي دخلوا منه
          </p>

          <div className="space-y-4">
            {data.deviceBreakdown.map(dev => {
              const Icon = dev.device === 'mobile' ? Smartphone : dev.device === 'desktop' ? Monitor : Tablet
              return (
                <div key={dev.device} className="bg-[#FBF5F6] rounded-2xl border border-[#EED5DF] p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2.5">
                      <div
                        style={{ color: dev.color, borderColor: `${dev.color}33`, backgroundColor: `${dev.color}15` }}
                        className="w-8 h-8 rounded-xl border flex items-center justify-center shrink-0"
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="text-xs font-bold text-[#4F1B30]">{dev.label}</span>
                    </div>
                    <span className="font-mono font-bold text-sm text-[#4F1B30]">{dev.percentage}%</span>
                  </div>

                  <div className="w-full h-2 rounded-full bg-white overflow-hidden">
                    <div
                      style={{ width: `${dev.percentage}%`, backgroundColor: dev.color }}
                      className="h-full rounded-full transition-all duration-500"
                    />
                  </div>
                  <div className="text-[10px] text-[#855A6B] mt-1.5 flex justify-between">
                    <span>{dev.count.toLocaleString('ar-EG')} زيارة</span>
                    <span>{dev.count > 0 ? `${dev.percentage}% من الإجمالي` : 'لا توجد زيارات'}</span>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Operating Systems */}
          {data.osBreakdown.length > 0 && (
            <div className="mt-5 pt-4 border-t border-[#F7E3EA]">
              <span className="text-xs font-bold text-[#855A6B] block mb-2">أنظمة التشغيل المسجلة:</span>
              <div className="flex flex-wrap gap-2">
                {data.osBreakdown.map(os => (
                  <span
                    key={os.name}
                    className="px-2.5 py-1 rounded-xl bg-[#FBF5F6] border border-[#EED5DF] text-[11px] text-[#4F1B30] flex items-center gap-1.5"
                  >
                    <span>{os.name}</span>
                    <span className="font-mono text-[#B2456E] font-bold">{os.count}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 2. Traffic Sources */}
        <div className="bg-white rounded-3xl border border-[#EED5DF] p-5 sm:p-7 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Share2 className="w-4 h-4 text-emerald-400" />
              <h2 className="text-base font-bold text-[#4F1B30] m-0">مصادر الزيارات الفعلية</h2>
            </div>
            <span className="text-[10px] font-mono text-[#855A6B]">Referrers</span>
          </div>
          <p className="text-xs text-[#855A6B] m-0 mb-5">
            القنوات والروابط الحقيقية التي جاء منها الزبائن
          </p>

          {data.sourceBreakdown.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#855A6B]">
              لا توجد مصادر زيارات مسجلة بعد في هذه الفترة
            </div>
          ) : (
            <div className="space-y-3.5">
              {data.sourceBreakdown.map(src => (
                <div key={src.source} className="bg-[#FBF5F6] rounded-2xl border border-[#EED5DF] p-3.5">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <div className="flex items-center gap-2">
                      <span
                        style={{ backgroundColor: src.color }}
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                      />
                      <span className="font-bold text-[#4F1B30]">{src.label}</span>
                    </div>
                    <span className="font-mono font-bold text-[#4F1B30]">{src.percentage}%</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-white overflow-hidden mb-1">
                    <div
                      style={{ width: `${src.percentage}%`, backgroundColor: src.color }}
                      className="h-full rounded-full transition-all duration-500"
                    />
                  </div>
                  <div className="text-[10px] text-[#855A6B] flex justify-between">
                    <span>{src.count.toLocaleString('ar-EG')} زيارة</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 3. Top Visited Pages */}
        <div className="bg-white rounded-3xl border border-[#EED5DF] p-5 sm:p-7 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Compass className="w-4 h-4 text-[#B2456E]" />
                <h2 className="text-base font-bold text-[#4F1B30] m-0">أكثر الصفحات زيارة</h2>
              </div>
              <span className="text-[10px] font-mono text-[#855A6B]">Top URLs</span>
            </div>
            <p className="text-xs text-[#855A6B] m-0 mb-4">
              الصفحات التي فتحها الزوار فعلياً في المتجر
            </p>

            {data.topPages.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#855A6B]">
                لا توجد صفحات مسجلة بعد
              </div>
            ) : (
              <div className="space-y-2.5">
                {data.topPages.map((page, idx) => (
                  <div
                    key={idx}
                    className="bg-[#FBF5F6] rounded-xl border border-[#EED5DF] p-2.5 px-3 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-[#4F1B30] m-0 truncate">{page.title}</p>
                      <span className="text-[10px] font-mono text-[#855A6B]">{page.path}</span>
                    </div>
                    <div className="text-left shrink-0">
                      <span className="font-mono font-bold text-[#B2456E] block">{page.count} زيارة</span>
                      <span className="text-[10px] text-[#855A6B]">{page.percentage}%</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

      </div>

    </div>
  )
}
