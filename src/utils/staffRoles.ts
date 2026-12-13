import type { StaffRole, StaffPermission, AdminUser } from '../types'
import { ADMIN_EMAIL } from '../dataService'

export const ROLE_PRESETS: Record<StaffRole, { title: string; permissions: StaffPermission[]; color: string; badgeBg: string }> = {
  super_admin: {
    title: 'المدير العام (Super Admin)',
    permissions: [
      'view_analytics',
      'manage_orders',
      'delete_orders',
      'manage_invoices',
      'delete_invoices',
      'manage_wallets',
      'export_data',
      'manage_customers',
      'manage_reviews',
      'manage_products',
      'delete_products',
      'manage_categories',
      'manage_inventory',
      'manage_promotions',
      'manage_coupons',
      'manage_staff',
      'view_logs',
      'manage_settings',
      'manage_communication',
      'manage_shipping',
      'manage_storage',
      'manage_payment_settings',
      'manage_currencies',
      'manage_signature',
      'manage_backup',
    ],
    color: '#38BDF8',
    badgeBg: 'bg-sky-500/10 text-sky-400 border-sky-500/20',
  },
  sales: {
    title: 'مدير المبيعات والطلبات',
    permissions: [
      'manage_orders',
      'manage_invoices',
      'export_data',
      'manage_customers',
      'manage_reviews',
      'manage_products',
      'manage_promotions',
      'manage_coupons',
    ],
    color: '#34D399',
    badgeBg: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  },
  inventory: {
    title: 'أمين المستودع والمخزون',
    permissions: [
      'manage_products',
      'manage_categories',
      'manage_inventory',
    ],
    color: '#FBBF24',
    badgeBg: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  },
  accountant: {
    title: 'المحاسب المالي',
    permissions: [
      'view_analytics',
      'manage_orders',
      'manage_invoices',
      'delete_invoices',
      'manage_wallets',
      'export_data',
    ],
    color: '#A78BFA',
    badgeBg: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
  },
  support: {
    title: 'خدمة العملاء والدعم',
    permissions: [
      'manage_orders',
      'manage_customers',
      'manage_reviews',
    ],
    color: '#F472B6',
    badgeBg: 'bg-pink-500/10 text-pink-400 border-pink-500/20',
  },
  custom: {
    title: 'صلاحيات مخصصة',
    permissions: [],
    color: '#94A3B8',
    badgeBg: 'bg-slate-500/10 text-slate-400 border-slate-500/20',
  },
}

/** Check if user has permission */
export function hasPermission(user: AdminUser | null | undefined, permission: StaffPermission): boolean {
  if (!user) return false
  // A super admin is always a full-access account. This also protects older
  // database rows whose permissions JSON predates the newer settings scopes.
  const isMasterAccount =
    user.username?.trim().toLowerCase() === 'admin' ||
    user.email?.trim().toLowerCase() === ADMIN_EMAIL.trim().toLowerCase()

  if (isMasterAccount || user.isSuperAdmin || user.role === 'super_admin') {
    return true
  }
  if (Array.isArray(user.permissions)) {
    if (user.permissions.includes(permission)) return true
    // Backward compatibility for staff records created before settings were
    // split into one permission per tab.
    if (['manage_settings', 'manage_communication', 'manage_shipping', 'manage_storage'].includes(permission)) {
      return user.permissions.includes('manage_settings')
    }
    if (permission === 'manage_currencies') return user.permissions.includes('manage_payment_settings')
    return false
  }
  return Boolean(user.isSuperAdmin)
}

/** Check if user has at least one of the listed permissions */
export function hasAnyPermission(user: AdminUser | null | undefined, permissions: StaffPermission[]): boolean {
  return permissions.some(p => hasPermission(user, p))
}

