import { useState, useEffect, useMemo } from 'react'
import Pagination from '../ui/Pagination'
import CustomDateRangeFilter, { type DateRangeValue, isDateWithinFilter } from '../ui/CustomDateRangeFilter'
import SelectMenu from '../ui/SelectMenu'
import {
  History,
  Search,
  Filter,
  RefreshCw,
  FileDown,
  User,
  Clock,
  Sparkles,
  Package,
  ShoppingBag,
  ReceiptText,
  Layers,
  Ticket,
  Sliders,
  ShieldCheck,
  LogIn,
  AlertCircle,
  Database,
  Calendar,
  X,
  Trash2,
} from 'lucide-react'
import type { AuditLog, AuditActionType, AdminUser } from '../../types'
import { fetchAuditLogs } from '../../utils/staffService'

interface Props {
  currentUser: AdminUser
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void
}

export default function AdminLogs({ currentUser, notify }: Props) {
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [loading, setLoading] = useState(true)
  const [isFromDb, setIsFromDb] = useState(false)
  const [search, setSearch] = useState('')
  const [userFilter, setUserFilter] = useState('all')
  const [entityFilter, setEntityFilter] = useState('all')
  const [dateRange, setDateRange] = useState<DateRangeValue>({ preset: 'all' })
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  useEffect(() => {
    loadLogs()
  }, [])

  async function loadLogs() {
    setLoading(true)
    try {
      const res = await fetchAuditLogs()
      setLogs(res.logs)
      setIsFromDb(res.isFromDatabase)
    } finally {
      setLoading(false)
    }
  }

  function handleRefresh() {
    loadLogs()
    notify('تم تحديث سجل العمليات', 'info')
  }

  function handleExportCSV() {
    if (filteredLogs.length === 0) {
      notify('لا توجد سجلات لتصديرها', 'info')
      return
    }
    try {
      const headers = ['المعرف', 'المستخدم', 'البريد', 'الإجراء', 'القسم', 'التفاصيل', 'التاريخ']
      const rows = filteredLogs.map(l => [
        l.id,
        l.userName,
        l.userEmail,
        l.actionLabel,
        l.entity,
        `"${(l.details || '').replace(/"/g, '""')}"`,
        new Date(l.createdAt).toLocaleString('ar-EG'),
      ])
      const csv =
        'data:text/csv;charset=utf-8,\uFEFF' +
        [headers.join(','), ...rows.map(r => r.join(','))].join('\n')

      const link = document.createElement('a')
      link.href = encodeURI(csv)
      link.download = `borno_audit_logs_${Date.now()}.csv`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      notify('تم تنزيل سجل النشاطات بصيغة CSV', 'success')
    } catch {
      notify('فشل تنزيل ملف السجلات', 'error')
    }
  }

  // Unique users list for dropdown
  const uniqueUsers = useMemo(() => {
    const map = new Map<string, string>()
    logs.forEach(l => {
      if (l.userEmail) map.set(l.userEmail, l.userName || l.userEmail)
    })
    return Array.from(map.entries()).map(([email, name]) => ({ email, name }))
  }, [logs])

  // Filtered logs
  const filteredLogs = useMemo(() => {
    const now = new Date()
    return logs.filter(l => {
      // 1. Search text
      const term = search.toLowerCase()
      const matchSearch =
        !search.trim() ||
        l.userName.toLowerCase().includes(term) ||
        l.userEmail.toLowerCase().includes(term) ||
        l.details.toLowerCase().includes(term) ||
        (l.entityName && l.entityName.toLowerCase().includes(term)) ||
        l.actionLabel.toLowerCase().includes(term)

      // 2. User filter
      const matchUser = userFilter === 'all' || l.userEmail.toLowerCase() === userFilter.toLowerCase()

      // 3. Entity filter
      const matchEntity = entityFilter === 'all' || l.entity === entityFilter

      // 4. Date filter
      const matchDate = isDateWithinFilter(l.createdAt, dateRange)

      return matchSearch && matchUser && matchEntity && matchDate
    })
  }, [logs, search, userFilter, entityFilter, dateRange])

  // Helper for action badges and icons
  function getActionBadge(action: AuditActionType, entity: string) {
    if (action.includes('delete')) {
      return {
        bg: 'bg-red-500/10 text-red-400 border-red-500/25',
        icon: Trash2,
      }
    }
    if (action.includes('create')) {
      return {
        bg: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25',
        icon: Sparkles,
      }
    }
    if (action.includes('login') || action.includes('auth')) {
      return {
        bg: 'bg-amber-500/10 text-amber-400 border-amber-500/25',
        icon: LogIn,
      }
    }
    return {
      bg: 'bg-sky-500/10 text-sky-400 border-sky-500/25',
      icon: Sliders,
    }
  }

  function getEntityIcon(entity: string) {
    switch (entity) {
      case 'product': return Package
      case 'order': return ShoppingBag
      case 'invoice': return ReceiptText
      case 'category': return Layers
      case 'coupon': return Ticket
      case 'promotion': return Sparkles
      case 'settings': return Sliders
      case 'staff': return User
      case 'auth': return LogIn
      default: return History
    }
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in pb-12">

      {/* ── Page Header ── */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#EED5DF] p-5 sm:p-8 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div>
            <div className="eyebrow mb-1">
              <Sparkles className="w-3.5 h-3.5 text-[#B2456E]" />
              <span>التدقيق والمتابعة</span>
              {isFromDb ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 mr-2">
                  <Database className="w-3 h-3" />
                  مزامنة سحابية
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20 mr-2">
                  <ShieldCheck className="w-3 h-3" />
                  سجل محلي آمن
                </span>
              )}
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-normal text-[#4F1B30] m-0" style={{ fontFamily: 'Cairo, sans-serif' }}>
              سجل العمليات والنشاطات (Audit Logs)
            </h1>
            <p className="text-xs sm:text-sm text-[#855A6B] m-0 mt-1 max-w-2xl leading-relaxed">
              توثيق شامل ومفصل لكل عملية أو تعديل تم في النظام ومن أي موظف مع التاريخ والساعة الدقيقة.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={loading}
              className="rounded-xl border border-[#EED5DF] hover:border-[#B2456E] bg-[#FBF5F6] text-[#855A6B] hover:text-[#4F1B30] px-3.5 py-2.5 text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#B2456E] ${loading ? 'animate-spin' : ''}`} />
              <span>تحديث</span>
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              disabled={filteredLogs.length === 0}
              className="rounded-xl border border-[#EED5DF] hover:border-[#B2456E] bg-[#FBF5F6] text-[#855A6B] hover:text-[#4F1B30] px-3.5 py-2.5 text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer disabled:opacity-40"
            >
              <FileDown className="w-3.5 h-3.5 text-emerald-400" />
              <span>تصدير CSV</span>
            </button>
          </div>
        </div>

        {/* ── Quick KPI Counters ── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-5 border-t border-[#F7E3EA]">
          <div className="bg-[#FBF5F6] rounded-xl p-3 border border-[#EED5DF]">
            <span className="text-[10px] text-[#855A6B] block">إجمالي السجلات</span>
            <span className="font-mono text-xl font-bold text-[#4F1B30]">{logs.length}</span>
          </div>
          <div className="bg-[#FBF5F6] rounded-xl p-3 border border-[#EED5DF]">
            <span className="text-[10px] text-[#855A6B] block">عمليات اليوم</span>
            <span className="font-mono text-xl font-bold text-emerald-400">
              {logs.filter(l => new Date(l.createdAt).toDateString() === new Date().toDateString()).length}
            </span>
          </div>
          <div className="bg-[#FBF5F6] rounded-xl p-3 border border-[#EED5DF]">
            <span className="text-[10px] text-[#855A6B] block">المستخدمون النشطون</span>
            <span className="font-mono text-xl font-bold text-[#B2456E]">{uniqueUsers.length}</span>
          </div>
          <div className="bg-[#FBF5F6] rounded-xl p-3 border border-[#EED5DF]">
            <span className="text-[10px] text-[#855A6B] block">تعديلات المنتجات والطلبات</span>
            <span className="font-mono text-xl font-bold text-amber-400">
              {logs.filter(l => l.entity === 'product' || l.entity === 'order').length}
            </span>
          </div>
        </div>
      </div>

      {/* ── Search & Filter Controls ── */}
      <div className="bg-white rounded-2xl border border-[#EED5DF] p-4 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row items-center gap-3">

          {/* Search bar */}
          <div className="bg-[#FBF5F6] rounded-xl border border-[#EED5DF] px-3.5 py-2 flex items-center gap-2.5 flex-1 w-full">
            <Search className="w-4 h-4 text-[#B2456E] shrink-0" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="ابحث في التفاصيل، اسم الموظف، أو رقم العنصر..."
              className="border-0 outline-none text-xs text-[#4F1B30] placeholder-[#64748B] flex-1 bg-transparent"
            />
            {search && (
              <button onClick={() => setSearch('')} className="text-[#855A6B] hover:text-[#4F1B30]">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* User Dropdown */}
          <div className="w-full md:w-56 shrink-0">
            <SelectMenu
              value={userFilter}
              onChange={setUserFilter}
              options={[{ value: 'all', label: 'كافة الموظفين' }, ...uniqueUsers.map(u => ({ value: u.email, label: `${u.name} (${u.email})` }))]}
              variant="admin"
              className="w-full"
              ariaLabel="تصفية حسب الموظف"
            />
          </div>

          {/* Entity Dropdown */}
          <div className="w-full md:w-48 shrink-0">
            <SelectMenu
              value={entityFilter}
              onChange={setEntityFilter}
              options={[
                { value: 'all', label: 'كافة الأقسام' },
                { value: 'product', label: 'المنتجات' },
                { value: 'order', label: 'الطلبات' },
                { value: 'invoice', label: 'الفواتير' },
                { value: 'category', label: 'الأقسام' },
                { value: 'coupon', label: 'الكوبونات' },
                { value: 'settings', label: 'الإعدادات' },
                { value: 'staff', label: 'فريق العمل' },
                { value: 'auth', label: 'تسجيل الدخول' },
              ]}
              variant="admin"
              className="w-full"
              ariaLabel="تصفية حسب القسم"
            />
          </div>

          {/* Date Range Filter */}
          <CustomDateRangeFilter
            value={dateRange}
            onChange={val => {
              setDateRange(val)
              setCurrentPage(1)
            }}
          />

        </div>
      </div>

      {/* ── Logs List / Table ── */}
      {filteredLogs.length === 0 ? (
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#EED5DF] p-12 text-center shadow-xs">
          <div className="w-14 h-14 rounded-2xl bg-[#FBF5F6] text-[#B2456E] flex items-center justify-center mx-auto mb-3">
            <History className="w-6 h-6 stroke-[1.5]" />
          </div>
          <h4 className="font-serif text-lg text-[#4F1B30] m-0 mb-1">لا توجد عمليات مسجلة</h4>
          <p className="text-xs text-[#855A6B] m-0">
            {search ? 'لم تتطابق أي عمليات مع معايير التصفية.' : 'أي إجراء يتم في لوحة التحكم سيُسجل هنا تلقائياً.'}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#EED5DF] overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-[#FBF5F6] text-[#855A6B] font-bold border-b border-[#EED5DF]">
                <tr>
                  <th className="p-4 w-40">الوقت والتاريخ</th>
                  <th className="p-4 w-48">الموظف / المستخدم</th>
                  <th className="p-4 w-40">نوع العملية</th>
                  <th className="p-4">التفاصيل</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F7E3EA]">
                {filteredLogs
                  .slice((currentPage - 1) * pageSize, currentPage * pageSize)
                  .map(log => {
                  const badge = getActionBadge(log.action, log.entity)
                  const EntityIcon = getEntityIcon(log.entity)
                  const ActionIcon = badge.icon
                  const logDate = new Date(log.createdAt)
                  const formattedTime = logDate.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
                  const formattedDate = logDate.toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' })

                  return (
                    <tr key={log.id} className="hover:bg-[#F7E3EA]/40 transition-colors">
                      {/* Date & Time */}
                      <td className="p-4 whitespace-nowrap">
                        <span className="font-mono text-[#4F1B30] font-bold block">{formattedTime}</span>
                        <span className="text-[10px] text-[#855A6B] block mt-0.5">{formattedDate}</span>
                      </td>

                      {/* User */}
                      <td className="p-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-xl bg-[#FBF5F6] border border-[#EED5DF] flex items-center justify-center text-[#B2456E] font-bold text-xs shrink-0">
                            {log.userName.slice(0, 1).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <span className="font-bold text-[#4F1B30] block text-xs truncate">{log.userName}</span>
                            <span className="text-[10px] text-[#855A6B] font-mono block truncate">{log.userEmail}</span>
                          </div>
                        </div>
                      </td>

                      {/* Action & Entity */}
                      <td className="p-4 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold border ${badge.bg}`}>
                          <ActionIcon className="w-3 h-3" />
                          <span>{log.actionLabel}</span>
                        </span>
                      </td>

                      {/* Details */}
                      <td className="p-4">
                        <div className="flex items-start gap-2">
                          <EntityIcon className="w-3.5 h-3.5 text-[#B2456E] shrink-0 mt-0.5" />
                          <span className="text-[#4F1B30] text-xs leading-relaxed">{log.details}</span>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <Pagination
            currentPage={currentPage}
            totalItems={filteredLogs.length}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
          />
        </div>
      )}

    </div>
  )
}

