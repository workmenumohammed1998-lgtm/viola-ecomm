import type { StaffMember, AuditLog, AuditActionType, AdminUser } from '../types'
import { ADMIN_EMAIL, MOCK_ADMIN_PASSWORD } from '../dataService'
import { supabaseRequest, supabaseFetch, supabaseRpc, supabaseFunction, supabaseSignIn, refreshSupabaseSession } from '../supabase'

async function resolveAdminAccessToken(): Promise<string> {
  try {
    const direct =
      sessionStorage.getItem('supabase-access-token') ||
      localStorage.getItem('supabase-access-token') ||
      ''
    if (direct) return direct
  } catch {}
  const refreshed = await refreshSupabaseSession().catch(() => null)
  return refreshed || ''
}

const STAFF_STORAGE_KEY = 'mz_staff_members_v1'
const LOGS_STORAGE_KEY = 'mz_audit_logs_v1'
const INTERNAL_AUTH_DOMAIN = 'auth.viola.local'
const internalAuthEmail = (username: string) => `${username.trim().toLowerCase()}@${INTERNAL_AUTH_DOMAIN}`

/** Default master super admin entry */
export const DEFAULT_SUPER_ADMIN: StaffMember = {
  id: 'staff-master-admin',
  name: 'المدير العام',
  username: 'admin',
  email: ADMIN_EMAIL,
  role: 'super_admin',
  roleTitle: 'المدير العام',
  permissions: [
    'manage_products',
    'manage_inventory',
    'manage_categories',
    'manage_orders',
    'manage_customers',
    'manage_coupons',
    'view_analytics',
    'manage_settings',
    'manage_communication',
    'manage_shipping',
    'manage_storage',
    'delete_orders',
    'manage_invoices',
    'delete_invoices',
    'manage_wallets',
    'export_data',
    'manage_reviews',
    'delete_products',
    'manage_promotions',
    'manage_staff',
    'view_logs',
    'manage_payment_settings',
    'manage_currencies',
    'manage_signature',
    'manage_backup',
  ],
  status: 'active',
  createdAt: new Date().toISOString(),
}

/** Get cached current user for logging */
export function getCurrentSessionUser(): AdminUser | null {
  try {
    const sess = sessionStorage.getItem('mock-admin-session')
    if (sess) return JSON.parse(sess)
    const persistent = localStorage.getItem('mock-admin-session')
    if (persistent) {
      const parsed = JSON.parse(persistent) as AdminUser & { expiresAt?: number }
      if (parsed.expiresAt && Date.now() > parsed.expiresAt) {
        localStorage.removeItem('mock-admin-session')
        return null
      }
      return parsed
    }
    return null
  } catch {
    return null
  }
}

/** Record an audit log event */
export async function recordAuditLog(params: {
  action: AuditActionType
  actionLabel: string
  entity: 'product' | 'order' | 'invoice' | 'category' | 'coupon' | 'promotion' | 'settings' | 'staff' | 'auth'
  entityId?: string
  entityName?: string
  details: string
  user?: AdminUser | null
}) {
  const current = params.user || getCurrentSessionUser()
  const userEmail = current?.username || current?.email || 'system'
  const userName = current?.name || (userEmail === 'admin' || userEmail === ADMIN_EMAIL ? 'المدير العام' : userEmail)

  const logEntry: AuditLog = {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    userId: current?.idToken || undefined,
    userEmail,
    userName,
    action: params.action,
    actionLabel: params.actionLabel,
    entity: params.entity,
    entityId: params.entityId,
    entityName: params.entityName,
    details: params.details,
    createdAt: new Date().toISOString(),
  }

  try {
    await supabaseRequest('audit_logs', {
      method: 'POST',
      body: JSON.stringify({
        user_id: logEntry.userId || null,
        user_email: logEntry.userEmail,
        user_name: logEntry.userName,
        action: logEntry.action,
        action_label: logEntry.actionLabel,
        entity: logEntry.entity,
        entity_id: logEntry.entityId || null,
        entity_name: logEntry.entityName || null,
        details: logEntry.details,
        created_at: logEntry.createdAt,
      }),
    })
  } catch {
    // Non-blocking fallback
  }

  try {
    const raw = localStorage.getItem(LOGS_STORAGE_KEY)
    const logs: AuditLog[] = raw ? JSON.parse(raw) : []
    logs.unshift(logEntry)
    localStorage.setItem(LOGS_STORAGE_KEY, JSON.stringify(logs.slice(0, 1000)))
  } catch {}
}

/** Fetch audit logs from Supabase with local fallback */
export async function fetchAuditLogs(): Promise<{ logs: AuditLog[]; isFromDatabase: boolean }> {
  try {
    const rows: any[] = []
    let offset = 0
    const pageSize = 1000
    while (true) {
      const page = await supabaseFetch<any>('audit_logs', `?order=created_at.desc&limit=${pageSize}&offset=${offset}`)
      rows.push(...page)
      if (page.length < pageSize) break
      offset += pageSize
    }
    if (Array.isArray(rows) && rows.length >= 0) {
      const logs: AuditLog[] = rows.map(r => ({
        id: String(r.id),
        userId: r.user_id,
        userEmail: r.user_email || '—',
        userName: r.user_name || r.user_email || 'مستخدم',
        action: r.action,
        actionLabel: r.action_label || r.action,
        entity: r.entity,
        entityId: r.entity_id,
        entityName: r.entity_name,
        details: r.details || '',
        createdAt: r.created_at,
      }))
      return { logs, isFromDatabase: true }
    }
  } catch {}

  try {
    const raw = localStorage.getItem(LOGS_STORAGE_KEY)
    const cached: AuditLog[] = raw ? JSON.parse(raw) : []
    return { logs: cached, isFromDatabase: false }
  } catch {
    return { logs: [], isFromDatabase: false }
  }
}

/** Fetch staff members from Supabase with local fallback */
export async function fetchStaffMembers(): Promise<{ staff: StaffMember[]; isFromDatabase: boolean }> {
  try {
    const rows = await supabaseFetch<any>('staff', '?order=created_at.asc')
    if (Array.isArray(rows)) {
      const staff: StaffMember[] = rows.map(r => ({
        id: String(r.id),
        authUserId: r.auth_user_id || undefined,
        name: r.name,
        username: r.username || (r.email ? String(r.email).split('@')[0] : ''),
        email: r.email || '',
        phone: r.phone || '',
        role: r.role || 'custom',
        roleTitle: r.role_title || 'موظف',
        permissions: Array.isArray(r.permissions) ? r.permissions : [],
        status: r.status === 'inactive' ? 'inactive' : 'active',
        notes: r.notes,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        lastLoginAt: r.last_login_at,
      }))
      return { staff, isFromDatabase: true }
    }
  } catch {}

  try {
    const raw = localStorage.getItem(STAFF_STORAGE_KEY)
    let staff: StaffMember[] = raw ? JSON.parse(raw) : []
    if (!staff.some(s => (s.username || '').toLowerCase() === 'admin' || (s.email || '').toLowerCase() === ADMIN_EMAIL.toLowerCase())) {
      staff.unshift(DEFAULT_SUPER_ADMIN)
      localStorage.setItem(STAFF_STORAGE_KEY, JSON.stringify(staff))
    }
    return { staff, isFromDatabase: false }
  } catch {
    return { staff: [DEFAULT_SUPER_ADMIN], isFromDatabase: false }
  }
}

/** Create a staff member through the secure Auth function when available. */
export async function createStaffMember(newStaff: Omit<StaffMember, 'id' | 'createdAt'>): Promise<StaffMember> {
  const cleanUsername = newStaff.username.trim().toLowerCase()
  // The email is an internal Auth identity only; the user never enters it.
  const cleanEmail = internalAuthEmail(cleanUsername)

  const staff: StaffMember = {
    ...newStaff,
    username: cleanUsername,
    email: cleanEmail,
    id: `staff-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
  }

  const accessToken = await resolveAdminAccessToken()
  const activeActor = getCurrentSessionUser()
  if (!accessToken && !activeActor) {
    throw new Error('انتهت جلسة المدير. أعد تسجيل الدخول ثم حاول مرة أخرى.')
  }

  if (accessToken && import.meta.env.VITE_DATA_MODE === 'supabase') {
    try {
      const created = await supabaseFunction<any>('admin-staff', { action: 'create', staff: { ...newStaff, email: cleanEmail, username: cleanUsername } })
      const { password: _password, ...safeStaff } = staff
      return {
        ...safeStaff,
        id: String(created.staff?.id || staff.id),
        authUserId: created.staff?.auth_user_id || created.staff?.authUserId,
      }
    } catch (edgeErr) {
      console.error('Secure Auth staff creation failed:', edgeErr)
      const details = edgeErr instanceof Error ? edgeErr.message : String(edgeErr)
      throw new Error(`تعذر إنشاء الحساب الآمن: ${details}`)
    }
  }

  if (import.meta.env.VITE_DATA_MODE === 'supabase') {
    throw new Error('انتهت جلسة المدير. أعد تسجيل الدخول ثم حاول مرة أخرى.')
  }

  // Mock/offline mode only. Production staff accounts are managed by Auth.
  try {
    await supabaseRequest('staff', {
      method: 'POST',
      body: JSON.stringify({
        id: staff.id,
        name: staff.name,
        username: cleanUsername,
        email: cleanEmail || null,
        phone: staff.phone || null,
        role: staff.role,
        role_title: staff.roleTitle,
        permissions: staff.permissions,
        status: staff.status,
        notes: staff.notes || null,
        created_at: staff.createdAt,
      }),
    })
  } catch (err: any) {
    const msg = String(err?.message || '')
    if (msg.includes('23505') || msg.toLowerCase().includes('duplicate') || msg.toLowerCase().includes('unique')) {
      throw new Error('اسم المستخدم أو البريد الإلكتروني مستخدم مسبقاً لموظف آخر.')
    }
    throw new Error('تعذر حفظ حساب الموظف في قاعدة البيانات. تأكد من تشغيل ملف supabase_master_setup.sql.')
  }

  // Cache in localStorage
  try {
    const raw = localStorage.getItem(STAFF_STORAGE_KEY)
    const list: StaffMember[] = raw ? JSON.parse(raw) : [DEFAULT_SUPER_ADMIN]
    const existingIdx = list.findIndex(s => (s.username || '').toLowerCase() === cleanUsername)
    if (existingIdx >= 0) {
      list[existingIdx] = staff
    } else {
      list.push(staff)
    }
    localStorage.setItem(STAFF_STORAGE_KEY, JSON.stringify(list))
  } catch {}

  void recordAuditLog({
    action: 'staff_create',
    actionLabel: 'إنشاء حساب موظف',
    entity: 'staff',
    entityId: staff.id,
    entityName: staff.name,
    details: `تم إنشاء حساب للموظف «${staff.name}» (اسم المستخدم: ${cleanUsername}) بدور «${staff.roleTitle}» مع (${staff.permissions.length}) صلاحيات.`,
  })

  return staff
}

/** Update existing staff member */
export async function updateStaffMember(id: string, updates: Partial<StaffMember>): Promise<void> {
  const now = new Date().toISOString()

  const accessToken = await resolveAdminAccessToken()
  const activeActor = getCurrentSessionUser()
  if (!accessToken && !activeActor) {
    throw new Error('انتهت جلسة المدير. أعد تسجيل الدخول ثم حاول مرة أخرى.')
  }

  let updatedViaEdge = false
  if (accessToken && import.meta.env.VITE_DATA_MODE === 'supabase') {
    try {
      await supabaseFunction('admin-staff', { action: 'update', staffId: id, updates })
      updatedViaEdge = true
    } catch (edgeErr) {
      console.error('Secure Auth staff update failed:', edgeErr)
      const details = edgeErr instanceof Error ? edgeErr.message : String(edgeErr)
      throw new Error(`تعذر تعديل الحساب الآمن: ${details}`)
    }
  }

  if (import.meta.env.VITE_DATA_MODE === 'supabase') {
    throw new Error('انتهت جلسة المدير. أعد تسجيل الدخول ثم حاول مرة أخرى.')
  }

  if (!updatedViaEdge) {
    try {
      await supabaseRequest(
        'staff',
        {
          method: 'PATCH',
          body: JSON.stringify({
            ...(updates.name ? { name: updates.name } : {}),
            ...(updates.username ? { username: updates.username.trim().toLowerCase() } : {}),
            ...(updates.email !== undefined ? { email: updates.email.trim().toLowerCase() || null } : {}),
            ...(updates.phone !== undefined ? { phone: updates.phone } : {}),
            ...(updates.role ? { role: updates.role } : {}),
            ...(updates.roleTitle ? { role_title: updates.roleTitle } : {}),
            ...(updates.permissions ? { permissions: updates.permissions } : {}),
            ...(updates.status ? { status: updates.status } : {}),
            ...(updates.notes !== undefined ? { notes: updates.notes } : {}),
            ...(updates.lastLoginAt ? { last_login_at: updates.lastLoginAt } : {}),
            updated_at: now,
          }),
        },
        `?id=eq.${encodeURIComponent(id)}`
      )
    } catch (err: any) {
      const msg = String(err?.message || '')
      if (msg.includes('23505') || msg.toLowerCase().includes('duplicate')) {
        throw new Error('اسم المستخدم مستخدم مسبقاً لموظف آخر.')
      }
    }
  }

  try {
    const raw = localStorage.getItem(STAFF_STORAGE_KEY)
    const list: StaffMember[] = raw ? JSON.parse(raw) : [DEFAULT_SUPER_ADMIN]
    const updated = list.map(s => (s.id === id ? { ...s, ...updates, updatedAt: now } : s))
    localStorage.setItem(STAFF_STORAGE_KEY, JSON.stringify(updated))
  } catch {}

  if (!updates.lastLoginAt || Object.keys(updates).length > 1) {
    void recordAuditLog({
      action: 'staff_update',
      actionLabel: 'تعديل بيانات موظف',
      entity: 'staff',
      entityId: id,
      entityName: updates.name || id,
      details: `تم تحديث بيانات وصلاحيات الموظف «${updates.name || id}».`,
    })
  }
}

/** Delete a staff member and its linked Auth user through the secure Edge Function. */
export async function deleteStaffMember(id: string, staffName: string): Promise<void> {
  const accessToken = await resolveAdminAccessToken()
  const activeActor = getCurrentSessionUser()
  if (!accessToken && !activeActor) {
    throw new Error('انتهت جلسة المدير. أعد تسجيل الدخول ثم حاول مرة أخرى.')
  }

  let deletedViaEdge = false
  if (accessToken && import.meta.env.VITE_DATA_MODE === 'supabase') {
    try {
      await supabaseFunction('admin-staff', { action: 'delete', staffId: id })
      deletedViaEdge = true
    } catch (edgeErr) {
      console.warn('Edge function admin-staff delete fallback to REST:', edgeErr)
    }
  }
  if (import.meta.env.VITE_DATA_MODE === 'supabase' && !deletedViaEdge) {
    throw new Error('انتهت جلسة المدير. أعد تسجيل الدخول ثم حاول مرة أخرى.')
  }
  if (!deletedViaEdge) {
    await supabaseRequest('staff', { method: 'DELETE' }, `?id=eq.${encodeURIComponent(id)}`)
  }

  try {
    const raw = localStorage.getItem(STAFF_STORAGE_KEY)
    const list: StaffMember[] = raw ? JSON.parse(raw) : [DEFAULT_SUPER_ADMIN]
    const filtered = list.filter(s => s.id !== id)
    localStorage.setItem(STAFF_STORAGE_KEY, JSON.stringify(filtered))
  } catch {}

  void recordAuditLog({
    action: 'staff_delete',
    actionLabel: 'حذف حساب موظف',
    entity: 'staff',
    entityId: id,
    entityName: staffName,
    details: `تم حذف حساب الموظف «${staffName}» نهائياً من النظام.`,
  })
}

/**
 * Authenticate staff through Supabase Auth. The staff table stores profile
 * and permissions only; it is not an authentication/password store.
 */
export async function authenticateStaffOrAdmin(identifier: string, password: string): Promise<AdminUser> {
  const cleanId = identifier.trim().toLowerCase()
  if (!cleanId || !password) {
    throw new Error('يرجى إدخال اسم المستخدم وكلمة المرور.')
  }

  let verifiedMember: StaffMember | null = null

  // Supabase Auth is the only production authentication path.
  if (import.meta.env.VITE_DATA_MODE === 'supabase') {
    try {
      let auth
      try {
        auth = await supabaseSignIn(internalAuthEmail(cleanId), password)
      } catch (firstError) {
        // Keep existing real-email Auth accounts working while the UI remains
        // username-only. Prefer the protected RPC, then support the existing
        // development schema where staff reads are still public.
        let resolvedEmail = ''
        try {
          resolvedEmail = await supabaseRpc<string>('resolve_staff_auth_email', { p_username: cleanId })
        } catch {
          const rows = await supabaseFetch<any>('staff', `?select=email,username,status&username=eq.${encodeURIComponent(cleanId)}&limit=1`)
          resolvedEmail = String(rows[0]?.email || '')
        }
        if (!resolvedEmail) throw firstError
        auth = await supabaseSignIn(resolvedEmail, password)
      }
      let rows = await supabaseFetch<any>('staff', `?auth_user_id=eq.${encodeURIComponent(auth.id)}&limit=1`)
      if (!rows.length) rows = await supabaseFetch<any>('staff', `?email=eq.${encodeURIComponent(auth.email.toLowerCase())}&limit=1`)
      const s = rows[0]
      if (!s) throw new Error('حساب Auth موجود لكنه غير مربوط بسجل موظف.')
      if (s.status === 'inactive') throw new Error('تم تعطيل هذا الحساب مؤقتاً من قبل إدارة المتجر.')
      if (s.auth_user_id !== auth.id) throw new Error('سجل الموظف غير مربوط بمعرف Auth الصحيح.')
      verifiedMember = {
        id: String(s.id), authUserId: auth.id, name: s.name, username: s.username || cleanId,
        email: s.email || auth.email, role: s.role, roleTitle: s.role_title || 'موظف',
        permissions: Array.isArray(s.permissions) ? s.permissions : [], status: 'active',
        createdAt: s.created_at || new Date().toISOString(),
      }
    } catch (authError) {
      throw new Error(authError instanceof Error ? authError.message : 'فشل تسجيل الدخول عبر Supabase Auth.')
    }
  } else {
    // 2. Local / Mock fallback mode
    if ((cleanId === 'admin' || cleanId === ADMIN_EMAIL.toLowerCase()) && password === MOCK_ADMIN_PASSWORD) {
      verifiedMember = DEFAULT_SUPER_ADMIN
    } else {
      const { staff } = await fetchStaffMembers()
      const found = staff.find(
        s =>
          (s.username || '').trim().toLowerCase() === cleanId ||
          (s.email || '').trim().toLowerCase() === cleanId
      )
      if (!found) throw new Error('اسم المستخدم غير مسجل.')
      if (found.status === 'inactive') throw new Error('تم تعطيل هذا الحساب مؤقتاً من قبل إدارة المتجر.')
      if (found.password && found.password !== password) throw new Error('كلمة المرور غير صحيحة.')
      verifiedMember = found
    }
  }

  const isSuper =
    verifiedMember.role === 'super_admin' ||
    verifiedMember.username.toLowerCase() === 'admin' ||
    (verifiedMember.email || '').toLowerCase() === ADMIN_EMAIL.toLowerCase()

  const authUser: AdminUser = {
    email: verifiedMember.email || `${verifiedMember.username}@staff.local`,
    username: verifiedMember.username,
    // Kept under the legacy field name for UI compatibility; it is the Auth
    // user UUID, never an access token. Access tokens stay in the Auth session.
    idToken: verifiedMember.authUserId || `staff-session-${verifiedMember.id}-${Date.now()}`,
    authUserId: verifiedMember.authUserId,
    name: verifiedMember.name,
    role: verifiedMember.role,
    roleTitle: verifiedMember.roleTitle,
    isSuperAdmin: isSuper,
    permissions: isSuper ? DEFAULT_SUPER_ADMIN.permissions : verifiedMember.permissions,
  }

  sessionStorage.setItem('mock-admin-session', JSON.stringify(authUser))

  void recordAuditLog({
    action: 'auth_login',
    actionLabel: isSuper ? 'تسجيل دخول المدير' : 'تسجيل دخول موظف',
    entity: 'auth',
    details: `تسجيل دخول «${verifiedMember.name}» (${verifiedMember.username})`,
    user: authUser,
  })

  return authUser
}
