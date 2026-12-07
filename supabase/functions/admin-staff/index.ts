import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function response(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return response({ error: 'Method not allowed' }, 405)

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || ''
  const secretKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || Deno.env.get('SUPABASE_SECRET_KEY') || ''
  if (!supabaseUrl || !secretKey) return response({ error: 'Function secrets are not configured.' }, 500)

  const authorization = request.headers.get('Authorization') || ''
  const accessToken = authorization.replace(/^Bearer\s+/i, '').trim()
  if (!accessToken) return response({ error: 'تسجيل الدخول مطلوب.' }, 401)

  const publicClient = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY') || '', { auth: { persistSession: false } })
  const { data: callerData, error: callerError } = await publicClient.auth.getUser(accessToken)
  if (callerError || !callerData.user) return response({ error: 'جلسة الدخول غير صالحة.' }, 401)

  const admin = createClient(supabaseUrl, secretKey, { auth: { autoRefreshToken: false, persistSession: false } })
  let { data: callerStaff, error: staffError } = await admin
    .from('staff')
    .select('id,name,email,auth_user_id,role,permissions,status')
    .eq('auth_user_id', callerData.user.id)
    .maybeSingle()
  if (!callerStaff && !staffError && callerData.user.email) {
    const fallback = await admin
      .from('staff')
      .select('id,name,email,auth_user_id,role,permissions,status')
      .ilike('email', callerData.user.email)
      .maybeSingle()
    callerStaff = fallback.data
    staffError = fallback.error
    if (callerStaff && callerStaff.auth_user_id !== callerData.user.id) {
      await admin.from('staff').update({ auth_user_id: callerData.user.id }).eq('id', callerStaff.id)
    }
  }
  if (staffError || !callerStaff || callerStaff.status !== 'active') return response({ error: 'لا تملك صلاحية إدارة الموظفين.' }, 403)
  const permissions = Array.isArray(callerStaff.permissions) ? callerStaff.permissions : []
  if (callerStaff.role !== 'super_admin' && !permissions.includes('manage_staff')) return response({ error: 'لا تملك صلاحية إدارة الموظفين.' }, 403)

  const body = await request.json().catch(() => ({}))
  if (body.action === 'create') {
    const input = body.staff || {}
    const email = String(input.email || '').trim().toLowerCase()
    const password = String(input.password || '')
    if (!email || !password || password.length < 6) return response({ error: 'البريد الإلكتروني وكلمة المرور (6 أحرف على الأقل) مطلوبان.' }, 400)

    const { data: createdAuth, error: createAuthError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { name: String(input.name || '') },
    })
    if (createAuthError || !createdAuth.user) return response({ error: createAuthError?.message || 'تعذر إنشاء حساب Auth.' }, 400)

    const staffRow = {
      id: `staff-${crypto.randomUUID()}`,
      auth_user_id: createdAuth.user.id,
      name: String(input.name || ''),
      username: String(input.username || email.split('@')[0]).trim().toLowerCase(),
      email,
      phone: input.phone || null,
      password_hash: '',
      role: input.role || 'custom',
      role_title: input.roleTitle || 'موظف',
      permissions: Array.isArray(input.permissions) ? input.permissions : [],
      status: input.status === 'inactive' ? 'inactive' : 'active',
      notes: input.notes || null,
    }
    const { data: inserted, error: insertError } = await admin.from('staff').insert(staffRow).select('*').single()
    if (insertError) {
      await admin.auth.admin.deleteUser(createdAuth.user.id)
      return response({ error: insertError.message }, 400)
    }
    return response({ success: true, staff: inserted })
  }

  if (body.action === 'delete') {
    const staffId = String(body.staffId || '')
    if (!staffId) return response({ error: 'معرف الموظف مطلوب.' }, 400)
    const { data: target, error: targetError } = await admin.from('staff').select('id,name,email,auth_user_id').eq('id', staffId).maybeSingle()
    if (targetError || !target) return response({ error: 'الموظف غير موجود.' }, 404)
    if (target.email?.toLowerCase() === callerData.user.email?.toLowerCase()) return response({ error: 'لا يمكنك حذف حسابك الحالي.' }, 400)

    let authUserId = target.auth_user_id
    if (!authUserId && target.email) {
      const { data: users } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 })
      authUserId = users.users.find(user => user.email?.toLowerCase() === target.email.toLowerCase())?.id
    }
    if (authUserId) {
      const { error: deleteAuthError } = await admin.auth.admin.deleteUser(authUserId)
      if (deleteAuthError) return response({ error: deleteAuthError.message }, 400)
    }
    const { error: deleteStaffError } = await admin.from('staff').delete().eq('id', staffId)
    if (deleteStaffError) return response({ error: deleteStaffError.message }, 400)
    return response({ success: true, auth_deleted: Boolean(authUserId), staff_id: staffId })
  }

  if (body.action === 'update') {
    const staffId = String(body.staffId || '')
    const input = body.updates || {}
    if (!staffId) return response({ error: 'معرف الموظف مطلوب.' }, 400)
    const { data: target, error: targetError } = await admin
      .from('staff').select('id,email,auth_user_id').eq('id', staffId).maybeSingle()
    if (targetError || !target) return response({ error: 'الموظف غير موجود.' }, 404)
    if (input.email !== undefined && String(input.email || '').trim().toLowerCase() !== String(target.email || '').trim().toLowerCase()) {
      return response({ error: 'تغيير البريد الإلكتروني يحتاج إجراء تحقق منفصلاً، لذلك لم يتم تعديل البريد.' }, 400)
    }

    let authUserId = target.auth_user_id as string | null
    if (!authUserId && target.email) {
      const { data: users } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 })
      authUserId = users.users.find(user => user.email?.toLowerCase() === target.email.toLowerCase())?.id || null
    }
    if (input.password && authUserId) {
      if (String(input.password).length < 6) return response({ error: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.' }, 400)
      const { error } = await admin.auth.admin.updateUserById(authUserId, { password: String(input.password) })
      if (error) return response({ error: error.message }, 400)
    }

    const patch: Record<string, unknown> = {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.username !== undefined ? { username: String(input.username).trim().toLowerCase() } : {}),
      ...(input.phone !== undefined ? { phone: input.phone } : {}),
      ...(input.role !== undefined ? { role: input.role } : {}),
      ...(input.roleTitle !== undefined ? { role_title: input.roleTitle } : {}),
      ...(input.permissions !== undefined ? { permissions: Array.isArray(input.permissions) ? input.permissions : [] } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
      ...(input.lastLoginAt !== undefined ? { last_login_at: input.lastLoginAt } : {}),
      ...(authUserId ? { auth_user_id: authUserId } : {}),
      updated_at: new Date().toISOString(),
    }
    // Email changes are intentionally blocked here: changing Auth identity requires a separate verified flow.
    const { data: updated, error: updateError } = await admin.from('staff').update(patch).eq('id', staffId).select('*').single()
    if (updateError) return response({ error: updateError.message }, 400)
    return response({ success: true, staff: updated })
  }

  return response({ error: 'عملية غير مدعومة.' }, 400)
})
