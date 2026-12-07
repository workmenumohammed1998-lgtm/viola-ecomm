import { useState, useEffect, useMemo, type FormEvent } from 'react'
import {
  Users,
  UserPlus,
  ShieldCheck,
  Search,
  Edit3,
  Trash2,
  CheckCircle2,
  XCircle,
  Key,
  Lock,
  Mail,
  Phone,
  User,
  Sparkles,
  AlertCircle,
  Check,
  X,
  Database,
  Copy,
} from 'lucide-react'
import type { StaffMember, StaffRole, StaffPermission, AdminUser } from '../../types'
import { STAFF_PERMISSIONS_LIST, STAFF_PERMISSION_GROUPS } from '../../types'
import {
  fetchStaffMembers,
  createStaffMember,
  updateStaffMember,
  deleteStaffMember,
} from '../../utils/staffService'
import { ROLE_PRESETS } from '../../utils/staffRoles'
import { ADMIN_EMAIL } from '../../dataService'
import Modal from '../ui/Modal'

interface Props {
  currentUser: AdminUser
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void
}

const EMPTY_FORM: {
  name: string
  username: string
  email: string
  phone: string
  password: string
  role: StaffRole
  roleTitle: string
  permissions: StaffPermission[]
  status: 'active' | 'inactive'
  notes: string
} = {
  name: '',
  username: '',
  email: '',
  phone: '',
  password: '',
  role: 'sales',
  roleTitle: ROLE_PRESETS.sales.title,
  permissions: [...ROLE_PRESETS.sales.permissions],
  status: 'active',
  notes: '',
}

export default function AdminStaff({ currentUser, notify }: Props) {
  const [staffList, setStaffList] = useState<StaffMember[]>([])
  const [loading, setLoading] = useState(true)
  const [isFromDb, setIsFromDb] = useState(false)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<string>('all')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null)
  const [draft, setDraft] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState<StaffMember | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  // Load staff on mount
  useEffect(() => {
    loadStaff()
  }, [])

  async function loadStaff() {
    setLoading(true)
    try {
      const res = await fetchStaffMembers()
      setStaffList(res.staff)
      setIsFromDb(res.isFromDatabase)
    } finally {
      setLoading(false)
    }
  }

  function handleOpenNew() {
    setEditingStaff(null)
    setDraft({ ...EMPTY_FORM, permissions: [...ROLE_PRESETS.sales.permissions] })
    setModalOpen(true)
  }

  function handleOpenEdit(member: StaffMember) {
    setEditingStaff(member)
    setDraft({
      name: member.name,
      username: member.username || (member.email ? member.email.split('@')[0] : ''),
      email: member.email || '',
      phone: member.phone || '',
      password: '', // Leave blank unless changing
      role: member.role,
      roleTitle: member.roleTitle,
      permissions: [...member.permissions],
      status: member.status,
      notes: member.notes || '',
    })
    setModalOpen(true)
  }

  function handleRoleChange(newRole: StaffRole) {
    const preset = ROLE_PRESETS[newRole]
    setDraft(prev => ({
      ...prev,
      role: newRole,
      roleTitle: preset.title,
      permissions: newRole === 'custom' ? prev.permissions : [...preset.permissions],
    }))
  }

  function togglePermission(permId: StaffPermission) {
    setDraft(prev => {
      const exists = prev.permissions.includes(permId)
      const nextPerms = exists
        ? prev.permissions.filter(p => p !== permId)
        : [...prev.permissions, permId]
      return {
        ...prev,
        permissions: nextPerms,
        role: 'custom',
        roleTitle: 'صلاحيات مخصصة',
      }
    })
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const cleanUsername = draft.username.trim().toLowerCase().replace(/\s+/g, '')
    if (!draft.name.trim() || !cleanUsername) {
      notify('يرجى ملء الاسم واسم المستخدم للدخول', 'error')
      return
    }
    const cleanEmail = draft.email.trim().toLowerCase()
    if (!editingStaff && !cleanEmail) {
      notify('يرجى إدخال البريد الإلكتروني لحساب الموظف في Supabase Auth', 'error')
      return
    }
    if (!editingStaff && !/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      notify('يرجى إدخال بريد إلكتروني صحيح للموظف', 'error')
      return
    }
    if (cleanUsername.length < 3) {
      notify('اسم المستخدم يجب أن لا يقل عن 3 أحرف', 'error')
      return
    }

    if (!editingStaff && (!draft.password.trim() || draft.password.trim().length < 6)) {
      notify('يرجى تعيين كلمة مرور للموظف الجديد لا تقل عن 6 أحرف', 'error')
      return
    }

    if (editingStaff && draft.password.trim() && draft.password.trim().length < 6) {
      notify('كلمة المرور الجديدة يجب أن لا تقل عن 6 أحرف', 'error')
      return
    }

    setSaving(true)
    try {
      if (editingStaff) {
        await updateStaffMember(editingStaff.id, {
          name: draft.name.trim(),
          username: cleanUsername,
          phone: draft.phone.trim() || undefined,
          ...(draft.password.trim() ? { password: draft.password.trim() } : {}),
          role: draft.role,
          roleTitle: draft.roleTitle,
          permissions: draft.permissions,
          status: draft.status,
          notes: draft.notes.trim() || undefined,
        })
        notify('تم تحديث بيانات وصلاحيات الموظف بنجاح', 'success')
      } else {
        await createStaffMember({
          name: draft.name.trim(),
          username: cleanUsername,
          email: cleanEmail,
          phone: draft.phone.trim() || undefined,
          password: draft.password.trim(),
          role: draft.role,
          roleTitle: draft.roleTitle,
          permissions: draft.permissions,
          status: draft.status,
          notes: draft.notes.trim() || undefined,
        })
        notify('تم إنشاء حساب الموظف الجديد وتفعيله — يمكنه الدخول بالبريد أو اسم المستخدم.', 'success')
      }
      setModalOpen(false)
      await loadStaff()
    } catch (err: any) {
      notify(err.message || 'حدث خطأ أثناء الحفظ', 'error')
    } finally {
      setSaving(false)
    }
  }

  async function handleToggleStatus(member: StaffMember) {
    if ((member.username || '').toLowerCase() === 'admin' || (member.email || '').toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
      notify('لا يمكن تعطيل حساب المدير العام الرئيسي', 'error')
      return
    }
    const nextStatus = member.status === 'active' ? 'inactive' : 'active'
    try {
      await updateStaffMember(member.id, { status: nextStatus })
      setStaffList(prev => prev.map(s => (s.id === member.id ? { ...s, status: nextStatus } : s)))
      notify(
        nextStatus === 'active'
          ? `تم تفعيل حساب «${member.name}» بنجاح`
          : `تم تعطيل حساب «${member.name}» مؤقتاً`,
        'info'
      )
    } catch {
      notify('فشل تغيير حالة الحساب', 'error')
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || isDeleting) return
    setIsDeleting(true)
    try {
      await deleteStaffMember(deleteTarget.id, deleteTarget.name)
      setStaffList(prev => prev.filter(s => s.id !== deleteTarget.id))
      notify(`تم حذف حساب الموظف «${deleteTarget.name}» نهائياً`, 'success')
      setDeleteTarget(null)
    } catch {
      notify('فشل حذف حساب الموظف', 'error')
    } finally {
      setIsDeleting(false)
    }
  }

  // Filtered staff list
  const filtered = useMemo(() => {
    return staffList.filter(s => {
      const matchSearch =
        s.name.toLowerCase().includes(search.toLowerCase()) ||
        (s.username && s.username.toLowerCase().includes(search.toLowerCase())) ||
        (s.email && s.email.toLowerCase().includes(search.toLowerCase())) ||
        (s.phone && s.phone.includes(search))
      const matchRole = roleFilter === 'all' || s.role === roleFilter
      return matchSearch && matchRole
    })
  }, [staffList, search, roleFilter])

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in pb-12">

      {/* ── Page Header ── */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#EED5DF] p-5 sm:p-8 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div>
            <div className="eyebrow mb-1">
              <Sparkles className="w-3.5 h-3.5 text-[#B2456E]" />
              <span>فريق العمل والحوكمة</span>
              {isFromDb ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 mr-2">
                  <Database className="w-3 h-3" />
                  قاعدة البيانات سحابياً
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20 mr-2">
                  <ShieldCheck className="w-3 h-3" />
                  نظام الأمان المحلي
                </span>
              )}
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-normal text-[#4F1B30] m-0" style={{ fontFamily: 'Cairo, sans-serif' }}>
              إدارة الموظفين والصلاحيات
            </h1>
            <p className="text-xs sm:text-sm text-[#855A6B] m-0 mt-1 max-w-2xl leading-relaxed">
              إنشاء وتعيين حسابات لفريق العمل، وتحديد صلاحيات دقيقة ومخصصة لكل موظف للتحكم في أقسام المتجر.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap w-full sm:w-auto">
            <button
              type="button"
              onClick={handleOpenNew}
              className="w-full sm:w-auto rounded-full bg-[#B2456E] hover:bg-[#943459] text-white text-sm font-bold px-6 py-3 flex items-center justify-center gap-2 shadow-xs hover:shadow-md transition-all cursor-pointer shrink-0"
            >
              <UserPlus className="w-4 h-4" />
              <span>إضافة موظف جديد</span>
            </button>
          </div>
        </div>
      </div>

      {/* ── Search & Filter Controls ── */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="bg-white rounded-2xl border border-[#EED5DF] px-4 py-3 flex items-center gap-3 flex-1 w-full shadow-xs">
          <Search className="w-4 h-4 text-[#B2456E] shrink-0" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="ابحث بالاسم، البريد، أو رقم الهاتف..."
            className="border-0 outline-none text-sm text-[#4F1B30] placeholder-[#64748B] flex-1 bg-transparent"
          />
          {search && (
            <button onClick={() => setSearch('')} className="text-[#855A6B] hover:text-[#4F1B30] transition-colors cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Role Filter */}
        <div className="flex items-center gap-1.5 bg-white border border-[#EED5DF] p-1.5 rounded-2xl overflow-x-auto w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setRoleFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              roleFilter === 'all' ? 'bg-[#B2456E] text-white' : 'text-[#855A6B] hover:text-[#4F1B30]'
            }`}
          >
            الكل ({staffList.length})
          </button>
          {(['sales', 'inventory', 'accountant', 'support'] as const).map(r => (
            <button
              key={r}
              type="button"
              onClick={() => setRoleFilter(r)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                roleFilter === r ? 'bg-[#B2456E] text-white' : 'text-[#855A6B] hover:text-[#4F1B30]'
              }`}
            >
              {ROLE_PRESETS[r].title.split(' ')[0]}
            </button>
          ))}
        </div>
      </div>

      {/* ── Staff Members Cards Grid ── */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#EED5DF] p-12 text-center shadow-xs">
          <div className="w-14 h-14 rounded-2xl bg-[#FBF5F6] text-[#B2456E] flex items-center justify-center mx-auto mb-3">
            <Users className="w-6 h-6 stroke-[1.5]" />
          </div>
          <h4 className="font-serif text-lg text-[#4F1B30] m-0 mb-1">لا يوجد موظفون مطابقون</h4>
          <p className="text-xs text-[#855A6B] m-0">
            {search ? 'لم يتطابق أي موظف مع كلمة البحث.' : 'أضف أول موظف في فريق العمل.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map(member => {
            const isSuper = (member.username || '').toLowerCase() === 'admin' || (member.email || '').toLowerCase() === ADMIN_EMAIL.toLowerCase() || member.role === 'super_admin'
            const preset = ROLE_PRESETS[member.role] || ROLE_PRESETS.custom
            const isActive = member.status === 'active'

            return (
              <div
                key={member.id}
                className={`bg-white rounded-3xl border transition-all p-5 shadow-xs flex flex-col justify-between ${
                  isActive ? 'border-[#EED5DF] hover:border-[#B2456E]/60' : 'border-[#EED5DF]/50 opacity-70'
                }`}
              >
                <div>
                  {/* Top: Avatar & Status */}
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-[#FBF5F6] border border-[#EED5DF] flex items-center justify-center text-[#B2456E] font-serif font-bold text-lg shrink-0">
                        {member.name.slice(0, 1).toUpperCase()}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-[#4F1B30] m-0 text-sm">{member.name}</h3>
                          {isSuper && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-amber-500/10 text-amber-400 border border-amber-500/25">
                              المدير العام
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-[#B2456E] block font-mono font-bold mt-0.5" dir="ltr">
                          @{member.username || (member.email ? member.email.split('@')[0] : 'user')}
                        </span>
                      </div>
                    </div>

                    {/* Status Badge */}
                    <button
                      type="button"
                      onClick={() => !isSuper && handleToggleStatus(member)}
                      disabled={isSuper}
                      className={`px-2.5 py-1 rounded-xl text-[10px] font-bold border transition-colors flex items-center gap-1 ${
                        isActive
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25'
                          : 'bg-red-500/10 text-red-400 border-red-500/25'
                      } ${!isSuper ? 'cursor-pointer hover:opacity-80' : 'cursor-default'}`}
                      title={isSuper ? 'حساب محمي' : 'انقر لتغيير الحالة'}
                    >
                      {isActive ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                      <span>{isActive ? 'نشط' : 'معطل'}</span>
                    </button>
                  </div>

                  {/* Role Title */}
                  <div className="mb-3">
                    <span className={`inline-block px-3 py-1 rounded-xl text-xs font-bold border ${preset.badgeBg}`}>
                      {member.roleTitle || preset.title}
                    </span>
                  </div>

                  {/* Permissions Summary */}
                  <div className="bg-[#FBF5F6] rounded-2xl p-3 border border-[#EED5DF] mb-4">
                    <div className="flex items-center justify-between text-xs mb-2">
                      <span className="text-[#855A6B] font-medium">الصلاحيات الممنوحة:</span>
                      <span className="font-bold text-[#B2456E] font-mono">
                        {isSuper ? `كافة الصلاحيات (${STAFF_PERMISSIONS_LIST.length}/${STAFF_PERMISSIONS_LIST.length})` : `${member.permissions.length} من ${STAFF_PERMISSIONS_LIST.length}`}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {isSuper ? (
                        <span className="text-[10px] text-[#B2456E] font-bold">صلاحيات كاملة وغير مقيدة</span>
                      ) : member.permissions.length === 0 ? (
                        <span className="text-[10px] text-red-400">لا توجد صلاحيات معينة لهذا الحساب</span>
                      ) : (
                        member.permissions.slice(0, 4).map(p => {
                          const meta = STAFF_PERMISSIONS_LIST.find(item => item.id === p)
                          return (
                            <span
                              key={p}
                              className="px-2 py-0.5 rounded-lg bg-white border border-[#EED5DF] text-[10px] text-[#4F1B30]"
                            >
                              {meta?.label || p}
                            </span>
                          )
                        })
                      )}
                      {!isSuper && member.permissions.length > 4 && (
                        <span className="text-[10px] text-[#855A6B] self-center">
                          +{member.permissions.length - 4} أخرى
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Card Footer Actions */}
                <div className="pt-3 border-t border-[#F7E3EA] flex items-center justify-between text-xs">
                  <span className="text-[11px] text-[#855A6B]">
                    {member.phone ? member.phone : 'بدون هاتف'}
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(member)}
                      className="p-2 rounded-xl border border-[#EED5DF] hover:border-[#B2456E] text-[#855A6B] hover:text-[#B2456E] transition-colors cursor-pointer"
                      title="تعديل الصلاحيات والحساب"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    {!isSuper && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(member)}
                        className="p-2 rounded-xl border border-[#EED5DF] hover:border-red-500/40 text-[#855A6B] hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                        title="حذف الموظف"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* ── Add / Edit Staff Modal ── */}
      {modalOpen && (
        <Modal onClose={() => !saving && setModalOpen(false)} size="lg" structured className="p-0 border border-[#EED5DF]">
          <div className="flex flex-col flex-1 min-h-0">

            {/* Header */}
            <div className="bg-[#FBF5F6] px-5 py-4 sm:p-6 border-b border-[#EED5DF] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#B2456E]/10 text-[#B2456E] border border-[#2563EB]/25 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-serif text-lg sm:text-xl font-bold text-[#4F1B30] m-0" style={{ fontFamily: 'Cairo, sans-serif' }}>
                    {editingStaff ? `تعديل صلاحيات: ${editingStaff.name}` : 'إضافة موظف جديد'}
                  </h3>
                  <p className="text-[11px] text-[#855A6B] m-0 mt-0.5">
                    حدد الدور الوظيفي والصلاحيات المسموح للموظف بالوصول إليها
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                disabled={saving}
                className="w-8 h-8 rounded-xl border border-[#EED5DF] flex items-center justify-center text-[#855A6B] hover:bg-white hover:text-[#4F1B30] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="overflow-y-auto flex-1 p-5 sm:p-6 space-y-5">

              {/* 1. Basic Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#4F1B30] mb-1.5">
                    الاسم الكامل للموظف <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#855A6B] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      required
                      value={draft.name}
                      onChange={e => setDraft(d => ({ ...d, name: e.target.value }))}
                      placeholder="مثال: أحمد خليل"
                      className="w-full bg-[#FBF5F6] border border-[#EED5DF] rounded-xl pr-9 pl-3 py-2.5 text-xs text-[#4F1B30] outline-none focus:border-[#B2456E]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4F1B30] mb-1.5">
                    اسم المستخدم للدخول (Username) <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#855A6B] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      required
                      type="text"
                      dir="ltr"
                      value={draft.username}
                      disabled={!!editingStaff && ((editingStaff.username || '').toLowerCase() === 'admin' || (editingStaff.email || '').toLowerCase() === ADMIN_EMAIL.toLowerCase())}
                      onChange={e => setDraft(d => ({ ...d, username: e.target.value.replace(/\s+/g, '') }))}
                      placeholder="mohammed"
                      className="w-full bg-[#FBF5F6] border border-[#EED5DF] rounded-xl pr-9 pl-3 py-2.5 text-xs text-[#4F1B30] font-mono text-left outline-none focus:border-[#B2456E] disabled:opacity-50"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4F1B30] mb-1.5">
                    البريد الإلكتروني لحساب الدخول { !editingStaff && <span className="text-red-500">*</span> }
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#855A6B] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      required={!editingStaff}
                      type="email"
                      dir="ltr"
                      value={draft.email}
                      disabled={!!editingStaff}
                      onChange={e => setDraft(d => ({ ...d, email: e.target.value.trim().toLowerCase() }))}
                      placeholder="employee@example.com"
                      className="w-full bg-[#FBF5F6] border border-[#EED5DF] rounded-xl pr-9 pl-3 py-2.5 text-xs text-[#4F1B30] font-mono text-left outline-none focus:border-[#B2456E] disabled:opacity-60"
                    />
                  </div>
                  <p className="text-[10px] text-[#855A6B] mt-1">مطلوب لإنشاء حساب Supabase Auth وتسجيل الدخول بأمان.</p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4F1B30] mb-1.5">
                    رقم الهاتف (واتساب)
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-[#855A6B] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      value={draft.phone}
                      onChange={e => setDraft(d => ({ ...d, phone: e.target.value }))}
                      placeholder="0599xxxxxx"
                      className="w-full bg-[#FBF5F6] border border-[#EED5DF] rounded-xl pr-9 pl-3 py-2.5 text-xs text-[#4F1B30] outline-none focus:border-[#B2456E]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4F1B30] mb-1.5">
                    {editingStaff ? 'تغيير كلمة المرور (اتركه فارغاً للإبقاء عليها)' : 'كلمة مرور الحساب *'}
                  </label>
                  <div className="relative">
                    <Key className="w-4 h-4 text-[#855A6B] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      required={!editingStaff}
                      type="text"
                      minLength={6}
                      value={draft.password}
                      onChange={e => setDraft(d => ({ ...d, password: e.target.value }))}
                      placeholder={editingStaff ? 'كلمة مرور جديدة (6 أحرف فأكثر)...' : 'تعيين كلمة مرور قوية (6 أحرف فأكثر)'}
                      className="w-full bg-[#FBF5F6] border border-[#EED5DF] rounded-xl pr-9 pl-3 py-2.5 text-xs text-[#4F1B30] outline-none focus:border-[#B2456E]"
                    />
                  </div>
                  <p className="text-[11px] text-[#855A6B] mt-1.5 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>يتم إنشاء الحساب وتفعيله فوراً في Supabase Auth. يمكن للموظف الدخول بالبريد الإلكتروني أو اسم المستخدم.</span>
                  </p>
                </div>
              </div>

              {/* 2. Role Preset Selection */}
              <div>
                <label className="block text-xs font-semibold text-[#4F1B30] mb-2">
                  اختر الدور الوظيفي الجاهز (يحدد الصلاحيات تلقائياً):
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {(
                    [
                      { id: 'sales', label: 'مدير المبيعات' },
                      { id: 'inventory', label: 'أمين المستودع' },
                      { id: 'accountant', label: 'المحاسب المالي' },
                      { id: 'support', label: 'خدمة العملاء' },
                      { id: 'super_admin', label: 'مدير عام كامل' },
                      { id: 'custom', label: 'تخصيص يدوي' },
                    ] as const
                  ).map(r => {
                    const isSelected = draft.role === r.id
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => handleRoleChange(r.id)}
                        className={`p-3 rounded-2xl border text-right transition-all cursor-pointer flex items-center justify-between ${
                          isSelected
                            ? 'bg-[#B2456E]/15 border-[#B2456E] text-[#4F1B30]'
                            : 'bg-[#FBF5F6] border-[#EED5DF] text-[#855A6B] hover:border-[#B2456E]/50'
                        }`}
                      >
                        <span className="text-xs font-bold">{r.label}</span>
                        {isSelected && <Check className="w-4 h-4 text-[#B2456E]" />}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* 3. Detailed Permissions Matrix */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold text-[#4F1B30] m-0">
                    الصلاحيات المحددة ({draft.permissions.length} محددة):
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDraft(d => ({ ...d, permissions: STAFF_PERMISSIONS_LIST.map(p => p.id), role: 'super_admin' }))}
                      className="text-[11px] text-[#B2456E] hover:underline"
                    >
                      تحديد الكل
                    </button>
                    <span className="text-[#855A6B]">|</span>
                    <button
                      type="button"
                      onClick={() => setDraft(d => ({ ...d, permissions: [], role: 'custom' }))}
                      className="text-[11px] text-[#855A6B] hover:text-[#855A6B]"
                    >
                      إلغاء الكل
                    </button>
                  </div>
                </div>

                <div className="space-y-3 max-h-72 overflow-y-auto p-1 scrollbar-thin">
                  {STAFF_PERMISSION_GROUPS.map(group => {
                    const groupPerms = STAFF_PERMISSIONS_LIST.filter(p => p.category === group.id)
                    const allSelected = groupPerms.every(p => draft.permissions.includes(p.id))
                    return (
                      <div key={group.id} className="rounded-2xl border border-[#EED5DF] bg-[#FBF5F6]/60 p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#EED5DF]/80">
                          <span className="text-[11px] font-black text-[#B2456E]">{group.label}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setDraft(d => {
                                const groupIds = groupPerms.map(p => p.id)
                                const next = allSelected
                                  ? d.permissions.filter(id => !groupIds.includes(id))
                                  : Array.from(new Set([...d.permissions, ...groupIds]))
                                return { ...d, permissions: next, role: 'custom' }
                              })
                            }}
                            className="text-[10px] font-bold text-[#855A6B] hover:text-[#B2456E] cursor-pointer"
                          >
                            {allSelected ? 'إلغاء القسم' : 'تحديد القسم'}
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {groupPerms.map(perm => {
                            const checked = draft.permissions.includes(perm.id)
                            return (
                              <div
                                key={perm.id}
                                onClick={() => togglePermission(perm.id)}
                                className={`p-2.5 rounded-xl border transition-all cursor-pointer flex items-start gap-2.5 ${
                                  checked
                                    ? 'bg-[#B2456E]/10 border-[#B2456E] text-[#B2456E]'
                                    : 'bg-white border-[#EED5DF] text-[#4F1B30] hover:border-[#B2456E]/40'
                                }`}
                              >
                                <div className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 mt-0.5 ${
                                  checked ? 'bg-[#B2456E] border-[#B2456E] text-white' : 'border-[#64748B]'
                                }`}>
                                  {checked && <Check className="w-3 h-3 stroke-[3]" />}
                                </div>
                                <div className="min-w-0">
                                  <p className="text-xs font-bold m-0 leading-tight">{perm.label}</p>
                                  <p className="text-[10px] text-[#855A6B] m-0 mt-0.5 leading-snug">{perm.description}</p>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Status */}
              <div className="pt-2 border-t border-[#F7E3EA] flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-[#4F1B30] block">حالة الحساب</span>
                  <span className="text-[11px] text-[#855A6B]">الحسابات المعطلة تفقد إمكانية الدخول فوراً</span>
                </div>
                <div className="flex items-center gap-2 bg-[#FBF5F6] p-1 rounded-xl border border-[#EED5DF]">
                  <button
                    type="button"
                    onClick={() => setDraft(d => ({ ...d, status: 'active' }))}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      draft.status === 'active' ? 'bg-emerald-500 text-white' : 'text-[#855A6B]'
                    }`}
                  >
                    نشط
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraft(d => ({ ...d, status: 'inactive' }))}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      draft.status === 'inactive' ? 'bg-red-500 text-white' : 'text-[#855A6B]'
                    }`}
                  >
                    معطل
                  </button>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-4 border-t border-[#EED5DF] flex items-center justify-end gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  disabled={saving}
                  className="rounded-xl border border-[#EED5DF] bg-white text-xs font-semibold text-[#855A6B] hover:bg-[#F7E3EA] px-5 py-2.5 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#B2456E] hover:bg-[#943459] disabled:opacity-50 text-white text-xs font-bold px-6 py-2.5 shadow-sm transition-all cursor-pointer flex items-center gap-2"
                >
                  {saving ? 'جارٍ الحفظ...' : editingStaff ? 'حفظ التعديلات' : 'إنشاء الحساب'}
                </button>
              </div>

            </form>
          </div>
        </Modal>
      )}

      {/* ── Delete Confirmation Modal ── */}
      {deleteTarget && (
        <Modal onClose={() => !isDeleting && setDeleteTarget(null)} size="sm">
          <div className="p-6 text-center">
            <div className="w-14 h-14 rounded-2xl bg-red-500/10 text-red-400 flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-6 h-6 stroke-[2]" />
            </div>
            <h3 className="font-serif text-xl font-bold text-[#4F1B30] m-0 mb-2" style={{ fontFamily: 'Cairo, sans-serif' }}>
              حذف حساب الموظف؟
            </h3>
            <p className="text-xs text-[#855A6B] mb-6 leading-relaxed">
              هل أنت متأكد من حذف حساب «{deleteTarget.name}» نهائياً؟ سيتم سحب كافة الصلاحيات وإلغاء تسجيل الدخول.
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
                className="flex-1 py-2.5 rounded-xl border border-[#EED5DF] text-xs font-semibold text-[#855A6B] hover:bg-[#F7E3EA] cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={isDeleting}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                {isDeleting ? 'جارٍ الحذف...' : 'نعم، احذف'}
              </button>
            </div>
          </div>
        </Modal>
      )}

    </div>
  )
}

