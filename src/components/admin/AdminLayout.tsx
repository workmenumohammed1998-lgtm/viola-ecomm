import { useState, useEffect, useMemo } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { formatStoreDateTime } from '../../utils/dateTime'
import {
  LayoutDashboard,
  BarChart3,
  Package,
  Layers,
  ShoppingBag,
  ReceiptText,
  Users,
  Settings,
  LogOut,
  ExternalLink,
  Menu,
  X,
  Calendar,
  Sliders,
  Truck,
  CreditCard,
  MessageCircle,
  Coins,
  ShieldCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Ticket,
  Sparkles,
  UserCheck,
  History,
  Gift,
  Boxes,
  PenLine,
  Wallet,
  Star,
  WifiOff,
  RefreshCw,
  CloudUpload,
  Database,
} from 'lucide-react'
import type { AdminUser, StaffPermission } from '../../types'
import { hasPermission, hasAnyPermission } from '../../utils/staffRoles'
import { flushOfflineQueue, useOfflineStatus } from '../../utils/offlineSync'
import Modal from '../ui/Modal'
import AdminNotificationButton from './AdminNotificationButton'

interface Props {
  user: AdminUser
  onLogout: () => void
  children: React.ReactNode
  unseenOrdersCount?: number
  onClearUnseenOrders?: () => void
}

export interface SubNavItem {
  id: string
  label: string
  to: string
  icon: React.ComponentType<{ className?: string }>
  permission?: StaffPermission
}

export interface NavItem {
  id: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  to: string
  permission?: StaffPermission
  anyPermissions?: StaffPermission[]
  subItems?: SubNavItem[]
  _dividerBefore?: string   // optional section label shown above this item
}

export const SETTINGS_SUB_ITEMS: SubNavItem[] = [
  { id: 'general', label: 'عامة والمتجر', to: '/admin/settings/general', icon: Sliders, permission: 'manage_settings' },
  { id: 'communication', label: 'التواصل والطلبات', to: '/admin/settings/communication', icon: MessageCircle, permission: 'manage_communication' },
  { id: 'payment', label: 'طرق الدفع والتحصيل', to: '/admin/settings/payment', icon: CreditCard, permission: 'manage_payment_settings' },
  { id: 'shipping', label: 'الشحن والتوصيل', to: '/admin/settings/shipping', icon: Truck, permission: 'manage_shipping' },
  { id: 'currencies', label: 'العملات والأسعار', to: '/admin/settings/currencies', icon: Coins, permission: 'manage_currencies' },
  { id: 'signature', label: 'التوقيع والاعتماد', to: '/admin/settings/signature', icon: PenLine, permission: 'manage_signature' },
  { id: 'storage', label: 'مساحة البيانات والملفات', to: '/admin/settings/storage', icon: Database, permission: 'manage_storage' },
  { id: 'backup', label: 'النسخ الاحتياطي', to: '/admin/settings/backup', icon: ShieldCheck, permission: 'manage_backup' },
]

export const ALL_NAV_ITEMS: NavItem[] = [
  // ── 1. الرئيسية والتقارير ──────────────────────
  { id: 'overview', label: 'لوحة التحكم', icon: LayoutDashboard, to: '/admin', _dividerBefore: 'الرئيسية والتقارير' },
  { id: 'analytics', label: 'تحليل الزيارات', icon: BarChart3, to: '/admin/analytics', permission: 'view_analytics' },

  // ── 2. المبيعات والمالية ──────────────────────
  { id: 'orders', label: 'الطلبات والمبيعات', icon: ShoppingBag, to: '/admin/orders', permission: 'manage_orders', _dividerBefore: 'المبيعات والمالية' },
  { id: 'invoices', label: 'فواتير طلبات المتجر', icon: ReceiptText, to: '/admin/invoices', permission: 'manage_invoices' },
  { id: 'wallets', label: 'المحافظ والتحصيل', icon: Wallet, to: '/admin/wallets', permission: 'manage_wallets' },

  // ── 3. الكتالوج والمخزن ───────────────────────
  { id: 'products', label: 'المنتجات', icon: Gift, to: '/admin/products', permission: 'manage_products', _dividerBefore: 'الكتالوج والمخزن' },
  { id: 'categories', label: 'الأقسام', icon: Layers, to: '/admin/categories', permission: 'manage_categories' },
  { id: 'inventory', label: 'المخزن وتتبع الدفعات', icon: Boxes, to: '/admin/inventory', permission: 'manage_inventory' },

  // ── 4. العملاء والتقييمات ─────────────────────
  { id: 'customers', label: 'الزبائن والعملاء', icon: Users, to: '/admin/customers', permission: 'manage_customers', _dividerBefore: 'العملاء والتقييمات' },
  { id: 'reviews', label: 'آراء الزبائن', icon: Star, to: '/admin/reviews', permission: 'manage_reviews' },

  // ── 5. التسويق والعروض ────────────────────────
  { id: 'promotions', label: 'العروض الترويجية', icon: Sparkles, to: '/admin/promotions', permission: 'manage_promotions', _dividerBefore: 'التسويق والعروض' },
  { id: 'coupons', label: 'كوبونات الخصم', icon: Ticket, to: '/admin/coupons', permission: 'manage_coupons' },

  // ── 6. الفريق والنظام ─────────────────────────
  { id: 'staff', label: 'فريق العمل والصلاحيات', icon: UserCheck, to: '/admin/staff', permission: 'manage_staff', _dividerBefore: 'الفريق والنظام' },
  { id: 'logs', label: 'سجل العمليات والنشاط', icon: History, to: '/admin/logs', permission: 'view_logs' },

  // ── 7. الإعدادات والأمان (مع قائمة فرعية) ────
  {
    id: 'settings',
    label: 'إعدادات المتجر',
    icon: Settings,
    to: '/admin/settings',
    anyPermissions: ['manage_settings', 'manage_communication', 'manage_shipping', 'manage_storage', 'manage_payment_settings', 'manage_currencies', 'manage_signature', 'manage_backup'],
    subItems: SETTINGS_SUB_ITEMS,
    _dividerBefore: 'الإعدادات والأمان',
  },
]

export default function AdminLayout({
  user,
  onLogout,
  children,
  unseenOrdersCount = 0,
  onClearUnseenOrders,
}: Props) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [desktopCollapsed, setDesktopCollapsed] = useState(false)
  const [logoutConfirm, setLogoutConfirm] = useState(false)
  const offlineState = useOfflineStatus()
  const [settingsExpanded, setSettingsExpanded] = useState(true)
  const location = useLocation()
  const currentPath = location.pathname

  useEffect(() => {
    if (currentPath === '/admin/orders' && unseenOrdersCount > 0) {
      onClearUnseenOrders?.()
    }
  }, [currentPath, unseenOrdersCount, onClearUnseenOrders])

  const accessibleNavItems = useMemo(() => {
    return ALL_NAV_ITEMS
      .filter(item => {
        if (item.anyPermissions?.length) return hasAnyPermission(user, item.anyPermissions)
        if (!item.permission) return true
        return hasPermission(user, item.permission)
      })
      .map(item => {
        if (!item.subItems) return item
        const filteredSubs = item.subItems.filter(sub =>
          !sub.permission || hasPermission(user, sub.permission)
        )
        const fallbackTo = filteredSubs[0]?.to || item.to
        return { ...item, to: item.id === 'settings' && !hasPermission(user, 'manage_settings') ? fallbackTo : item.to, subItems: filteredSubs }
      })
  }, [user])

  useEffect(() => {
    if (currentPath.startsWith('/admin/settings')) {
      setSettingsExpanded(true)
    }
  }, [currentPath])

  const [currentTime, setCurrentTime] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setCurrentTime(new Date()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  const now = currentTime
  const currentDate = formatStoreDateTime(now)

  function isActive(to: string) {
    return to === '/admin' ? currentPath === '/admin' : currentPath.startsWith(to)
  }

  return (
    <div className="min-h-screen bg-[#FBF5F6] text-[#4F1B30] flex antialiased overflow-x-hidden font-sans">

      {/* ── Mobile Backdrop ── */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 backdrop-blur-xs z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ══════════════════════════════
          SIDEBAR — Viola Luxury Card Drawer (Collapsible on Desktop)
         ══════════════════════════════ */}
      <aside
        className={`fixed top-0 right-0 h-full bg-[#FBF5F6] border-l border-[#EED5DF] rounded-l-[28px] shadow-[0_14px_40px_rgba(178,69,110,0.12)] flex flex-col z-40 transition-all duration-300 ease-in-out overflow-hidden ${
          desktopCollapsed ? 'w-72 lg:w-[86px]' : 'w-72'
        } ${sidebarOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand Header */}
        <div
          className={`border-b border-[#EED5DF] flex items-center shrink-0 bg-gradient-to-l from-[#F7E3EA] via-[#FBF5F6] to-[#F3E2D5] ${
            desktopCollapsed ? 'lg:flex-col lg:justify-center lg:py-4 lg:px-2 lg:gap-3 justify-between p-4' : 'justify-between p-4'
          }`}
        >
          <Link
            to="/admin"
            className="flex items-center gap-2.5 no-underline group min-w-0"
            onClick={() => {
              setSidebarOpen(false)
              if (desktopCollapsed) setDesktopCollapsed(false)
            }}
            title="فيولا — لوحة الإدارة"
          >
            <div className={`rounded-2xl overflow-hidden shadow-xs border border-[#EED5DF] group-hover:border-[#B2456E] transition-all shrink-0 bg-white flex items-center justify-center ${
              desktopCollapsed ? 'lg:w-12 lg:h-12 w-12 h-11 p-1' : 'w-12 h-11 p-1'
            }`}>
              <img src="/viola-logo.png" alt="فيولا" className="w-full h-full object-contain group-hover:scale-105 transition-transform" />
            </div>
            <div className={`flex flex-col min-w-0 ${desktopCollapsed ? 'lg:hidden' : ''}`}>
              <span className="text-lg font-extrabold text-[#B2456E] leading-none truncate">
                فيولا
              </span>
              <span className="text-[10px] tracking-wider text-[#855A6B] font-bold mt-1 truncate">
                لوحة الإدارة
              </span>
            </div>
          </Link>

          {/* Desktop Collapse / Expand Toggle */}
          <button
            type="button"
            onClick={() => setDesktopCollapsed(prev => !prev)}
            className="hidden lg:flex w-8 h-8 rounded-full bg-white border border-[#EED5DF] text-[#B2456E] hover:bg-[#F7E3EA] items-center justify-center transition-colors cursor-pointer shrink-0 shadow-2xs"
            title={desktopCollapsed ? 'فتح القائمة الجانبية' : 'إغلاق القائمة الجانبية'}
            aria-label={desktopCollapsed ? 'فتح القائمة الجانبية' : 'إغلاق القائمة الجانبية'}
          >
            {desktopCollapsed ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>

          {/* Mobile Close Button */}
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden w-9 h-9 rounded-full bg-white border border-[#EED5DF] text-[#B2456E] hover:bg-[#F7E3EA] flex items-center justify-center transition-colors cursor-pointer shrink-0 shadow-2xs"
            aria-label="إغلاق القائمة"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Items (Full cards when expanded, crisp icon rail when collapsed) */}
        <nav
          className={`flex-1 overflow-y-auto no-scrollbar ${desktopCollapsed ? 'lg:p-2.5 lg:space-y-2 p-3.5 space-y-1.5' : 'p-3.5 space-y-1.5'}`}
          aria-label="قائمة لوحة التحكم"
        >
          {accessibleNavItems.map(item => {
            const Icon = item.icon
            const active = isActive(item.to)
            const hasSub = Boolean(item.subItems && item.subItems.length > 0)

            return (
              <div key={item.id}>
                {/* Section divider label */}
                {item._dividerBefore && (
                  <div className={`flex items-center gap-2 px-1 pt-3 pb-1.5 ${desktopCollapsed ? 'lg:hidden' : ''}`}>
                    <span className="text-[10px] font-extrabold tracking-wide text-[#855A6B]">
                      {item._dividerBefore}
                    </span>
                    <div className="flex-1 h-px bg-[#EED5DF]" />
                  </div>
                )}

                {hasSub ? (
                  <div className="space-y-1.5">
                    <div
                      title={item.label}
                      className={`flex items-center rounded-2xl border text-xs font-bold transition-all ${
                        desktopCollapsed ? 'lg:justify-center lg:p-1.5 justify-between px-3 py-2.5' : 'justify-between px-3 py-2.5'
                      } ${
                        active
                          ? 'bg-[#B2456E] text-white border-[#B2456E] shadow-[0_6px_16px_rgba(178,69,110,0.22)] lg:bg-[#F7E3EA] lg:text-[#B2456E] lg:border-[#DF7396]/40'
                          : 'bg-white text-[#4F1B30] border-[#EED5DF] hover:border-[#DF7396] hover:bg-[#F7E3EA]/30'
                      }`}
                    >
                      <Link
                        to={item.to}
                        onClick={() => {
                          setSettingsExpanded(true)
                        }}
                        title={item.label}
                        className={`flex items-center gap-2.5 no-underline text-inherit ${desktopCollapsed ? 'lg:justify-center' : 'flex-1'}`}
                      >
                        <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                          active ? 'bg-white text-[#B2456E]' : 'bg-[#F7E3EA] text-[#B2456E]'
                        }`}>
                          <Icon className="w-4 h-4" />
                        </span>
                        <span className={`flex-1 ${desktopCollapsed ? 'lg:hidden' : ''}`}>{item.label}</span>
                      </Link>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault()
                          e.stopPropagation()
                          setSettingsExpanded(prev => !prev)
                        }}
                        className={`p-1 rounded-full text-[#B2456E] hover:bg-white/70 transition-colors cursor-pointer ${desktopCollapsed ? 'lg:hidden' : ''}`}
                        title={settingsExpanded ? 'طي الإعدادات' : 'توسيع الإعدادات'}
                        aria-label={settingsExpanded ? 'طي الأقسام الفرعية' : 'توسيع الأقسام الفرعية'}
                      >
                        <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${settingsExpanded ? 'rotate-180' : ''}`} />
                      </button>
                    </div>

                    {/* Sub-items list (hidden when collapsed on desktop) */}
                    {settingsExpanded && (
                      <div className={`mr-3 pr-2.5 border-r-2 border-[#EED5DF] space-y-1 py-1 ${desktopCollapsed ? 'lg:hidden' : ''}`}>
                        {item.subItems!.map(sub => {
                          const SubIcon = sub.icon
                          const isSubActive = currentPath === sub.to || (sub.id === 'general' && currentPath === '/admin/settings')
                          return (
                            <Link
                              key={sub.id}
                              to={sub.to}
                              onClick={() => setSidebarOpen(false)}
                              className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold transition-all no-underline ${
                                isSubActive
                                  ? 'bg-[#B2456E] text-white shadow-[0_4px_12px_rgba(178,69,110,0.22)]'
                                  : 'text-[#855A6B] hover:bg-white hover:text-[#4F1B30]'
                              }`}
                            >
                              <SubIcon className={`w-3.5 h-3.5 shrink-0 ${isSubActive ? 'text-white' : 'text-[#B2456E]'}`} />
                              <span className={`truncate ${isSubActive ? 'text-white' : ''}`}>{sub.label}</span>
                            </Link>
                          )
                        })}
                      </div>
                    )}
                  </div>
                ) : (
                  <Link
                    to={item.to}
                    onClick={() => setSidebarOpen(false)}
                    title={item.label}
                    className={`relative flex items-center rounded-2xl border text-xs font-bold transition-all no-underline ${
                      desktopCollapsed ? 'lg:justify-center lg:p-1.5 justify-between gap-2.5 px-3 py-2.5' : 'justify-between gap-2.5 px-3 py-2.5'
                    } ${
                      active
                        ? 'bg-[#B2456E] text-white border-[#B2456E] shadow-[0_6px_16px_rgba(178,69,110,0.22)]'
                        : 'bg-white text-[#4F1B30] border-[#EED5DF] hover:border-[#DF7396] hover:bg-[#F7E3EA]/30'
                    }`}
                  >
                    <div className={`flex items-center min-w-0 ${desktopCollapsed ? 'lg:justify-center' : 'gap-2.5'}`}>
                      <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        active ? 'bg-white/20 text-white' : 'bg-[#F7E3EA] text-[#B2456E]'
                      }`}>
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className={`truncate ${active ? 'text-white' : ''} ${desktopCollapsed ? 'lg:hidden' : ''}`}>{item.label}</span>
                    </div>
                    {item.id === 'orders' && unseenOrdersCount > 0 && (
                      <span className={`text-[10px] font-black min-w-[20px] h-5 px-1.5 rounded-full flex items-center justify-center animate-pulse shadow-xs shrink-0 ${
                        desktopCollapsed ? 'lg:absolute lg:-top-1 lg:-left-1 lg:min-w-[16px] lg:h-4 lg:text-[9px] lg:px-1' : ''
                      } ${
                        active ? 'bg-white text-[#B2456E]' : 'bg-[#B2456E] text-white'
                      }`}>
                        {unseenOrdersCount > 99 ? '99+' : unseenOrdersCount}
                      </span>
                    )}
                  </Link>
                )}
              </div>
            )
          })}
        </nav>

        {/* Footer: User Info + Actions */}
        <div className={`border-t border-[#EED5DF] bg-white shrink-0 space-y-2.5 ${desktopCollapsed ? 'lg:p-2.5 p-3.5' : 'p-3.5'}`}>
          <div className={`bg-[#FBF5F6] border border-[#EED5DF] rounded-2xl px-3 py-2 ${desktopCollapsed ? 'lg:hidden' : ''}`}>
            <div className="flex items-center justify-between gap-1 mb-0.5">
              <span className="text-[10px] text-[#855A6B] font-medium block">المستخدم:</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-[#F7E3EA] text-[#B2456E] border border-[#EED5DF] truncate">
                {user.roleTitle || (user.isSuperAdmin ? 'المدير العام' : 'موظف')}
              </span>
            </div>
            <p className="text-xs font-bold text-[#4F1B30] truncate m-0">{user.name || user.email}</p>
          </div>

          <div className={`flex items-center gap-2 ${desktopCollapsed ? 'lg:flex-col' : ''}`}>
            <Link
              to="/"
              target="_blank"
              title="معاينة المتجر"
              className={`rounded-full bg-[#FBF5F6] border border-[#EED5DF] hover:border-[#B2456E] text-[#4F1B30] text-xs font-bold flex items-center justify-center gap-1.5 no-underline transition-colors ${
                desktopCollapsed ? 'lg:w-10 lg:h-10 lg:p-0 flex-1 py-2.5 px-3' : 'flex-1 py-2.5 px-3'
              }`}
            >
              <span className={desktopCollapsed ? 'lg:hidden' : ''}>معاينة المتجر</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#B2456E] shrink-0" />
            </Link>
            <button
              onClick={() => setLogoutConfirm(true)}
              className={`rounded-full border border-[#EED5DF] bg-[#FBF5F6] hover:border-red-400 hover:bg-rose-50 text-rose-600 text-xs font-bold transition-colors cursor-pointer flex items-center justify-center ${
                desktopCollapsed ? 'lg:w-10 lg:h-10 lg:p-0 p-2.5' : 'p-2.5'
              }`}
              title="تسجيل الخروج"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* ══════════════════════════════
          MAIN CONTENT AREA
         ══════════════════════════════ */}
      <main className={`flex-1 min-w-0 min-h-screen flex flex-col transition-all duration-300 ${desktopCollapsed ? 'lg:mr-[86px]' : 'lg:mr-72'}`}>

        {/* Top Header Bar */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-[#EED5DF] px-4 sm:px-6 py-3 flex items-center justify-between shadow-xs shrink-0">
          <div className="flex items-center gap-3">
            {/* Hamburger — mobile only */}
            <button
              className="lg:hidden p-2 rounded-xl border border-[#EED5DF] text-[#4F1B30] hover:bg-[#FBF5F6] transition-colors"
              onClick={() => setSidebarOpen(true)}
              aria-label="فتح القائمة الجانبية"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Current date */}
            <div className="hidden sm:flex items-center gap-2 text-xs text-[#855A6B] font-semibold">
              <Calendar className="w-4 h-4 text-[#B2456E]" />
              <span>{currentDate}</span>
            </div>
          </div>

          {/* Notifications and live connection/sync status */}
          <div className="flex items-center gap-2.5">
            <AdminNotificationButton />

            {offlineState.isSyncing ? (
              <div className="inline-flex items-center gap-1.5 bg-blue-50 border border-blue-200 text-blue-800 text-[11px] font-bold px-3 py-1 rounded-full shadow-xs">
                <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>جاري المزامنة ({offlineState.pendingCount})...</span>
              </div>
            ) : !offlineState.isOnline ? (
              <div
                className="inline-flex items-center gap-1.5 bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-bold px-3 py-1 rounded-full shadow-xs"
                title="تعمل الآن في وضع الأوفلاين — التعديلات محفوظة محلياً وستُرفع عند عودة الاتصال"
              >
                <WifiOff className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>وضع الأوفلاين</span>
                {offlineState.pendingCount > 0 && (
                  <span className="bg-amber-600 text-white text-[10px] font-black px-1.5 py-0.2 rounded-full">
                    {offlineState.pendingCount}
                  </span>
                )}
              </div>
            ) : offlineState.pendingCount > 0 ? (
              <button
                type="button"
                onClick={() => { void flushOfflineQueue() }}
                className="inline-flex items-center gap-1.5 bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-bold px-3 py-1 rounded-full shadow-xs transition-colors cursor-pointer"
                title="انقر لمزامنة العمليات المعلقة الآن"
              >
                <CloudUpload className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>مزامنة ({offlineState.pendingCount})</span>
              </button>
            ) : (
              <div className="inline-flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold px-3 py-1 rounded-full shadow-xs">
                <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse shrink-0" />
                <span className="hidden xs:inline">متصل بقاعدة البيانات</span>
                <span className="xs:hidden">متصل</span>
              </div>
            )}
          </div>
        </header>

        {/* Offline / Pending Sync Banner inside Admin */}
        {(!offlineState.isOnline || offlineState.pendingCount > 0) && (
          <div className={`px-4 sm:px-6 py-2.5 border-b text-xs font-bold flex flex-wrap items-center justify-between gap-2 ${!offlineState.isOnline
            ? 'bg-amber-50 border-amber-200 text-amber-950'
            : 'bg-blue-50 border-blue-200 text-blue-950'
            }`}>
            <div className="flex items-center gap-2">
              {!offlineState.isOnline ? (
                <WifiOff className="w-4 h-4 text-amber-600 shrink-0" />
              ) : (
                <CloudUpload className="w-4 h-4 text-blue-600 shrink-0" />
              )}
              <span>
                {!offlineState.isOnline
                  ? `أنت تعمل في وضع الأوفلاين — تعديلاتك محفوظة محلياً${offlineState.pendingCount > 0 ? ` (${offlineState.pendingCount} عمليات معلقة)` : ''} وستُرفع وتُحدّث تلقائياً فور عودة الإنترنت.`
                  : offlineState.isSyncing
                    ? `جاري مزامنة ${offlineState.pendingCount} عمليات معلقة مع قاعدة البيانات...`
                    : `توجد ${offlineState.pendingCount} عمليات محفوظة محلياً بانتظار المزامنة.`}
              </span>
            </div>
            {offlineState.isOnline && !offlineState.isSyncing && offlineState.pendingCount > 0 && (
              <button
                type="button"
                onClick={() => { void flushOfflineQueue() }}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>مزامنة الآن</span>
              </button>
            )}
          </div>
        )}

        {/* Page Content */}
        <div className="p-4 sm:p-6 lg:p-8 flex-1 min-w-0">
          {children}
        </div>
      </main>

      {/* ══════════════════════════════
          LOGOUT CONFIRMATION DIALOG
         ══════════════════════════════ */}
      {logoutConfirm && (
        <Modal onClose={() => setLogoutConfirm(false)} size="sm" className="p-0 overflow-hidden border border-[#EED5DF]">
          <div className="bg-white p-6 sm:p-8 text-center" dir="rtl">
            <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center mx-auto mb-4">
              <LogOut className="w-6 h-6 stroke-[2]" />
            </div>
            <h3 className="text-xl sm:text-2xl font-black text-[#4F1B30] m-0 mb-2">
              تسجيل الخروج
            </h3>
            <p className="text-xs text-[#855A6B] mb-6 leading-relaxed font-medium">
              هل أنت متأكد من رغبتك في تسجيل الخروج من لوحة إدارة فيولا؟
            </p>
            <div className="flex flex-col-reverse sm:flex-row items-stretch gap-3">
              <button
                onClick={() => setLogoutConfirm(false)}
                className="flex-1 py-3 rounded-2xl border border-[#EED5DF] text-xs font-bold text-[#855A6B] hover:bg-[#FBF5F6] transition-colors"
              >
                إلغاء
              </button>
              <button
                onClick={onLogout}
                className="flex-1 py-3 rounded-2xl bg-[#B2456E] hover:bg-[#943459] text-white text-xs font-bold shadow-sm transition-colors"
              >
                نعم، تسجيل الخروج
              </button>
            </div>
          </div>
        </Modal>
      )}

    </div>
  )
}
