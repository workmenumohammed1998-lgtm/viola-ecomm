const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY
// لا تضع Service Role/Secret Key في تطبيق المتصفح إطلاقاً. إدارة Auth تتم عبر Edge Functions.
const serviceRoleKey = ''
const ACCESS_TOKEN_KEY = 'supabase-access-token'
const REFRESH_TOKEN_KEY = 'supabase-refresh-token'
const EXPIRES_AT_KEY = 'supabase-token-expires-at'

function readSessionValue(key: string): string | null {
  try {
    return sessionStorage.getItem(key) || localStorage.getItem(key)
  } catch {
    return null
  }
}

function saveTokens(accessToken: string, refreshToken?: string, expiresAtMs?: number, persistToLocal?: boolean) {
  try {
    sessionStorage.setItem(ACCESS_TOKEN_KEY, accessToken)
    if (refreshToken) sessionStorage.setItem(REFRESH_TOKEN_KEY, refreshToken)
    if (expiresAtMs) sessionStorage.setItem(EXPIRES_AT_KEY, String(expiresAtMs))

    const shouldPersist = persistToLocal ?? Boolean(localStorage.getItem(REFRESH_TOKEN_KEY) || localStorage.getItem('mock-admin-session'))
    if (shouldPersist) {
      localStorage.setItem(ACCESS_TOKEN_KEY, accessToken)
      if (refreshToken) localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken)
      if (expiresAtMs) localStorage.setItem(EXPIRES_AT_KEY, String(expiresAtMs))
    }
  } catch {}
}

export function persistSupabaseSession(persistent: boolean) {
  try {
    if (!persistent) {
      localStorage.removeItem(ACCESS_TOKEN_KEY)
      localStorage.removeItem(REFRESH_TOKEN_KEY)
      localStorage.removeItem(EXPIRES_AT_KEY)
      return
    }
    const access = sessionStorage.getItem(ACCESS_TOKEN_KEY)
    const refresh = sessionStorage.getItem(REFRESH_TOKEN_KEY)
    const expiresAt = sessionStorage.getItem(EXPIRES_AT_KEY)
    if (access) localStorage.setItem(ACCESS_TOKEN_KEY, access)
    if (refresh) localStorage.setItem(REFRESH_TOKEN_KEY, refresh)
    if (expiresAt) localStorage.setItem(EXPIRES_AT_KEY, expiresAt)
  } catch {}
}

function getAccessToken() {
  return readSessionValue(ACCESS_TOKEN_KEY) || anonKey
}

export function clearSupabaseSession() {
  try {
    sessionStorage.removeItem(ACCESS_TOKEN_KEY)
    sessionStorage.removeItem(REFRESH_TOKEN_KEY)
    sessionStorage.removeItem(EXPIRES_AT_KEY)
    localStorage.removeItem(ACCESS_TOKEN_KEY)
    localStorage.removeItem(REFRESH_TOKEN_KEY)
    localStorage.removeItem(EXPIRES_AT_KEY)
  } catch {}
}

export function isAuthError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const status = (err as { status?: number }).status
  if (status === 401 || status === 403) return true
  const msg = err instanceof Error ? err.message.toLowerCase() : ''
  return (
    msg.includes('(401)') ||
    msg.includes('(403)') ||
    msg.includes('jwt expired') ||
    msg.includes('invalid jwt')
  )
}

let refreshPromise: Promise<string | null> | null = null

export async function refreshSupabaseSession(): Promise<string | null> {
  if (refreshPromise) return refreshPromise
  const refreshToken = readSessionValue(REFRESH_TOKEN_KEY)
  if (!refreshToken) return null
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null

  refreshPromise = (async () => {
    try {
      const response = await fetch(`${url}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: { apikey: anonKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refreshToken }),
      })
      if (!response.ok) {
        if (response.status === 400 || response.status === 401) {
          clearSupabaseSession()
        }
        return null
      }
      const session = await response.json() as {
        access_token?: string
        refresh_token?: string
        expires_in?: number
        expires_at?: number
      }
      if (!session.access_token) return null
      const expiresAtMs = session.expires_at
        ? session.expires_at * 1000
        : Date.now() + (session.expires_in ?? 3600) * 1000
      saveTokens(session.access_token, session.refresh_token || refreshToken, expiresAtMs)
      return session.access_token
    } catch {
      return null
    } finally {
      refreshPromise = null
    }
  })()

  return refreshPromise
}

async function authorizedFetch(requestUrl: string, options: RequestInit = {}): Promise<Response> {
  const hasRefresh = Boolean(readSessionValue(REFRESH_TOKEN_KEY))
  if (hasRefresh && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
    const currentAccess = readSessionValue(ACCESS_TOKEN_KEY)
    const expiresAtRaw = readSessionValue(EXPIRES_AT_KEY)
    const expiresAtMs = expiresAtRaw ? Number(expiresAtRaw) : 0
    if (!currentAccess || (expiresAtMs > 0 && expiresAtMs - Date.now() < 60_000)) {
      await refreshSupabaseSession()
    }
  }

  const buildHeaders = (token: string) => ({
    apikey: anonKey,
    Authorization: `Bearer ${token}`,
    ...(options.headers || {}),
  })

  let response = await fetch(requestUrl, {
    ...options,
    headers: buildHeaders(getAccessToken()),
  })

  if (response.status === 401 && hasRefresh && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
    const nextToken = await refreshSupabaseSession()
    if (nextToken) {
      response = await fetch(requestUrl, {
        ...options,
        headers: buildHeaders(nextToken),
      })
    }
  }

  // A stale access token can remain in browser storage after a project key or
  // session changes. Public storefront requests must still be able to use the
  // configured publishable key instead of failing with a misleading 401.
  if (response.status === 401 && getAccessToken() !== anonKey) {
    clearSupabaseSession()
    response = await fetch(requestUrl, {
      ...options,
      headers: buildHeaders(anonKey),
    })
  }

  return response
}

if (!url || !anonKey) {
  throw new Error('بيانات اتصال db غير موجودة. راجع ملف .env.local.')
}

export async function supabaseFetch<T>(table: string, query = ''): Promise<T[]> {
  const response = await authorizedFetch(`${url}/rest/v1/${table}${query}`)
  if (!response.ok) {
    const error = new Error(`Supabase request failed (${response.status})`)
    Object.assign(error, { status: response.status })
    throw error
  }
  return response.json() as Promise<T[]>
}

export async function supabaseGetCurrentUser(): Promise<{ id: string; email?: string } | null> {
  // Anonymous storefront visitors do not have an Auth session. Avoid sending
  // an /auth/v1/user request with only the publishable key, which produces a
  // noisy 401 in production even though the visitor is allowed to shop.
  if (!readSessionValue(ACCESS_TOKEN_KEY) && !readSessionValue(REFRESH_TOKEN_KEY)) return null
  const response = await authorizedFetch(`${url}/auth/v1/user`)
  if (response.status === 401 || response.status === 403) return null
  if (!response.ok) throw new Error(`Supabase auth user failed (${response.status})`)
  const user = await response.json() as { id?: string; email?: string }
  return user.id ? { id: user.id, email: user.email } : null
}

export async function supabaseSignOut(): Promise<void> {
  try {
    const response = await authorizedFetch(`${url}/auth/v1/logout`, { method: 'POST' })
    if (!response.ok && response.status !== 401 && response.status !== 403) {
      throw new Error(`Supabase sign out failed (${response.status})`)
    }
  } finally {
    clearSupabaseSession()
  }
}

async function optimizeStorageImage(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml' || file.size < 180 * 1024) return file

  try {
    const bitmap = await createImageBitmap(file)
    const maxDimension = 1600
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) return file
    context.drawImage(bitmap, 0, 0, width, height)
    bitmap.close()

    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', 0.82))
    if (!blob || blob.size >= file.size * 0.92) return file
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.webp', { type: 'image/webp', lastModified: file.lastModified })
  } catch {
    return file
  }
}

export async function uploadToSupabaseStorage(file: File, bucket: string, folder: string): Promise<string> {
  const optimizedFile = await optimizeStorageImage(file)
  const safeName = `${Date.now()}-${optimizedFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`
  const path = `${folder}/${safeName}`
  // Admin image buckets require the authenticated user's JWT. For public
  // storefront uploads (payment receipts), getAccessToken() falls back to the
  // anon key and keeps the insert-only public policy working.
  const accessToken = getAccessToken()
  const response = await fetch(`${url}/storage/v1/object/${bucket}/${path}`, {
    method: 'POST',
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': optimizedFile.type || 'application/octet-stream',
      'Cache-Control': 'public, max-age=31536000, immutable',
      // Receipt paths are unique, so do not request upsert. Upsert can make
      // Storage evaluate update/select policies that storefront guests do not
      // need and should not have.
      'x-upsert': 'false',
    },
    body: optimizedFile,
  })
  if (!response.ok) {
    const raw = await response.text()
    let message = raw
    try {
      const payload = JSON.parse(raw) as { message?: string; error?: string; statusCode?: string }
      message = payload.message || payload.error || raw
    } catch {}
    throw new Error(`Supabase Storage upload failed (${response.status}): ${message || 'Unknown storage error'}`)
  }
  return `${url}/storage/v1/object/public/${bucket}/${path}`
}

export type StorageFileEntry = { name: string; size: number; updatedAt?: string }
export type StorageBucketEntry = { id: string; name: string; public?: boolean }

export async function listStorageBuckets(): Promise<StorageBucketEntry[]> {
  const response = await fetch(`${url}/storage/v1/bucket`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${getAccessToken()}` },
  })
  if (!response.ok) throw new Error(`Storage buckets failed (${response.status}): ${await response.text()}`)
  return await response.json() as StorageBucketEntry[]
}

export async function listStorageFiles(bucket: string, prefix = ''): Promise<StorageFileEntry[]> {
  const files: StorageFileEntry[] = []
  const pageSize = 1000
  let offset = 0
  while (true) {
    const response = await fetch(`${url}/storage/v1/object/list/${encodeURIComponent(bucket)}`, {
      method: 'POST',
      headers: { apikey: anonKey, Authorization: `Bearer ${getAccessToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefix, limit: pageSize, offset, sortBy: { column: 'name', order: 'asc' } }),
    })
    if (!response.ok) {
      const raw = await response.text()
      if (response.status === 404 || raw.includes('NoSuchBucket')) return files
      throw new Error(`Storage list failed (${response.status}): ${raw}`)
    }
    const items = await response.json() as Array<{ name?: string; id?: string | null; metadata?: { size?: number | string }; updated_at?: string }>
    for (const item of items || []) {
      if (!item.name) continue
      const path = `${prefix}${item.name}`
      if (item.id) {
        files.push({ name: path, size: Number(item.metadata?.size || 0), updatedAt: item.updated_at })
      } else {
        files.push(...await listStorageFiles(bucket, `${path}/`))
      }
    }
    if (items.length < pageSize) break
    offset += pageSize
  }
  return files
}

export async function deleteStorageFiles(bucket: string, fileNames: string[]): Promise<void> {
  for (let i = 0; i < fileNames.length; i += 100) {
    const chunk = fileNames.slice(i, i + 100)
    const response = await fetch(`${url}/storage/v1/object/remove/${encodeURIComponent(bucket)}`, {
      method: 'POST',
      headers: { apikey: anonKey, Authorization: `Bearer ${getAccessToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(chunk),
    })
    if (!response.ok) {
      const raw = await response.text()
      if (response.status === 404 || raw.includes('NoSuchBucket')) return
      throw new Error(`Storage delete failed (${response.status}): ${raw}`)
    }
  }
}

export async function deleteStorageObject(bucket: string, fileName: string): Promise<void> {
  const encodedPath = fileName.split('/').map(part => encodeURIComponent(part)).join('/')
  const response = await fetch(`${url}/storage/v1/object/${encodeURIComponent(bucket)}/${encodedPath}`, {
    method: 'DELETE',
    headers: { apikey: anonKey, Authorization: `Bearer ${getAccessToken()}` },
  })
  if (!response.ok) {
    const raw = await response.text()
    // Deletion is intentionally idempotent: an already-removed object should
    // not make the database operation look like it failed.
    if (response.status === 404 || raw.includes('NoSuchKey') || raw.includes('NotFound')) return
    throw new Error(`Storage object delete failed (${response.status}): ${raw}`)
  }
}

/** Empty a whole bucket through Supabase Storage (also handles archived versions). */
export async function emptyStorageBucket(bucket: string): Promise<void> {
  const response = await fetch(`${url}/storage/v1/bucket/${encodeURIComponent(bucket)}/empty`, {
    method: 'POST',
    headers: { apikey: anonKey, Authorization: `Bearer ${getAccessToken()}`, 'Content-Type': 'application/json' },
  })
  if (!response.ok) throw new Error(`Storage bucket empty failed (${response.status}): ${await response.text()}`)
}

/** Extract and remove only Supabase-hosted URLs; external image URLs are left untouched. */
export async function deleteStorageUrls(urls: string[]): Promise<number> {
  const grouped = new Map<string, string[]>()
  for (const rawUrl of urls) {
    if (!rawUrl || !rawUrl.includes('/storage/v1/object/')) continue
    try {
      const parsed = new URL(rawUrl, url)
      const marker = '/storage/v1/object/'
      const markerIndex = parsed.pathname.indexOf(marker)
      if (markerIndex < 0) continue
      const objectPath = parsed.pathname.slice(markerIndex + marker.length)
      const segments = objectPath.split('/').filter(Boolean)
      if (segments.length < 2) continue
      const kind = segments[0]
      if (kind !== 'public' && kind !== 'sign' && kind !== 'authenticated') continue
      const bucket = decodeURIComponent(segments[1])
      const filePath = segments.slice(2).map(segment => decodeURIComponent(segment)).join('/')
      if (!filePath) continue
      const list = grouped.get(bucket) || []
      if (!list.includes(filePath)) list.push(filePath)
      grouped.set(bucket, list)
    } catch {}
  }
  let count = 0
  for (const [bucket, paths] of grouped) {
    // Entity-level cleanup uses the direct object endpoint so a failed file
    // cannot be hidden by a partially successful batch response.
    for (const path of paths) await deleteStorageObject(bucket, path)
    count += paths.length
  }
  return count
}

export async function supabaseRequest<T>(table: string, options: RequestInit = {}, query = ''): Promise<T> {
  const response = await authorizedFetch(`${url}/rest/v1/${table}${query}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  })
  if (!response.ok) {
    const error = new Error(`Supabase request failed (${response.status}): ${await response.text()}`)
    Object.assign(error, { status: response.status })
    throw error
  }
  const text = await response.text()
  return (text ? JSON.parse(text) : undefined) as T
}

export async function supabaseRpc<T>(functionName: string, args: Record<string, unknown>): Promise<T> {
  const response = await authorizedFetch(`${url}/rest/v1/rpc/${functionName}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  })
  if (!response.ok) {
    const raw = await response.text()
    let message = ''
    let code = ''
    let details = ''
    try {
      const payload = JSON.parse(raw) as { message?: string; code?: string; details?: string }
      message = payload.message || payload.details || ''
      code = payload.code || ''
      details = payload.details || ''
    } catch {}
    const error = new Error(message || `RPC failed (${response.status})`)
    Object.assign(error, { code, details, status: response.status, raw })
    throw error
  }
  return (await response.json()) as T
}

export async function supabaseFunction<T>(functionName: string, body: Record<string, unknown>): Promise<T> {
  const functionsUrl = import.meta.env.VITE_SUPABASE_FUNCTIONS_URL || `${url}/functions/v1`
  const response = await fetch(`${functionsUrl}/${encodeURIComponent(functionName)}`, {
    method: 'POST',
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${getAccessToken()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })
  const raw = await response.text()
  let payload: any = null
  try { payload = raw ? JSON.parse(raw) : null } catch {}
  if (!response.ok) throw new Error(payload?.error || payload?.message || raw || `Function failed (${response.status})`)
  return payload as T
}

export async function supabaseSignIn(email: string, password: string): Promise<{ id: string; email: string; access_token: string }> {
  const response = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: anonKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  if (!response.ok) {
    const raw = await response.text()
    let msg = ''
    try {
      const err = JSON.parse(raw)
      if (err.error_code === 'email_not_confirmed' || (err.msg || '').includes('not confirmed')) {
        msg = 'الحساب غير مُفعّل. يرجى الضغط على "مزامنة مع Supabase Auth" من لوحة الموظفين.'
      } else {
        msg = err.msg || err.message || err.error_description || err.error || ''
      }
    } catch {}
    throw new Error(msg || `فشل تسجيل الدخول (${response.status})`)
  }
  const session = await response.json() as {
    access_token?: string
    refresh_token?: string
    expires_in?: number
    expires_at?: number
    user?: { id?: string; email?: string }
  }
  if (!session.access_token || !session.user?.id || !session.user?.email) throw new Error('جلسة db غير مكتملة.')
  const expiresAtMs = session.expires_at
    ? session.expires_at * 1000
    : Date.now() + (session.expires_in ?? 3600) * 1000
  saveTokens(session.access_token, session.refresh_token, expiresAtMs, false)
  return { id: session.user.id, email: session.user.email, access_token: session.access_token }
}

// ─────────────────────────────────────────────────────────────────────────────
// Admin API helpers (يحتاجون VITE_SUPABASE_SERVICE_ROLE_KEY)
// ─────────────────────────────────────────────────────────────────────────────

/** جلب قائمة كل المستخدمين من auth.users عبر Admin API */
async function adminListAllUsers(): Promise<Array<{ id: string; email?: string }>> {
  if (!serviceRoleKey) return []
  try {
    const res = await fetch(`${url}/auth/v1/admin/users?per_page=1000&page=1`, {
      headers: { apikey: serviceRoleKey, Authorization: `Bearer ${serviceRoleKey}` },
    })
    if (!res.ok) return []
    const data = await res.json() as { users?: Array<{ id: string; email?: string }> }
    return data?.users || []
  } catch {
    return []
  }
}

/** إنشاء مستخدم جديد عبر Admin API (تفعيل فوري) */
async function adminCreateUser(
  email: string,
  password: string,
  userData: Record<string, unknown>
): Promise<{ id?: string; email?: string } | null> {
  if (!serviceRoleKey) return null
  const res = await fetch(`${url}/auth/v1/admin/users`, {
    method: 'POST',
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email,
      password,
      email_confirm: true,
      user_metadata: userData,
    }),
  })
  if (!res.ok) {
    const raw = await res.text()
    let msg = ''
    try { msg = JSON.parse(raw)?.msg || JSON.parse(raw)?.message || raw } catch { msg = raw }
    throw new Error(msg)
  }
  return (await res.json()) as { id?: string; email?: string }
}

/** حذف مستخدم من auth.users عبر Admin API (لإزالة السجلات المكسورة) */
async function adminDeleteUser(userId: string): Promise<boolean> {
  if (!serviceRoleKey) return false
  try {
    const res = await fetch(`${url}/auth/v1/admin/users/${userId}`, {
      method: 'DELETE',
      headers: { apikey: serviceRoleKey, Authorization: `Bearer ${serviceRoleKey}` },
    })
    return res.ok
  } catch {
    return false
  }
}

/**
 * تسجيل مستخدم جديد في Supabase Auth.
 * المسارات بالترتيب:
 *   1) Admin API → إنشاء مع email_confirm: true (الأفضل)
 *   2) إذا كان موجوداً مسبقاً → تحديثه وتفعيله
 *   3) إذا كان مكسوراً → حذفه وإعادة إنشائه
 *   4) /auth/v1/signup العادي (fallback بدون Service Role Key)
 */
export async function supabaseSignUp(
  email: string,
  password: string,
  userData: Record<string, unknown> = {}
): Promise<{ id?: string; email?: string }> {

  if (serviceRoleKey) {
    try {
      // ✅ المسار 1: إنشاء مباشر مع تفعيل فوري
      const created = await adminCreateUser(email, password, userData)
      if (created) return created
    } catch (createErr: any) {
      const errMsg = String(createErr?.message || '').toLowerCase()

      // 🔄 المسار 2: المستخدم موجود → ابحث عنه وحدّثه
      if (
        errMsg.includes('already') ||
        errMsg.includes('already registered') ||
        errMsg.includes('already exists')
      ) {
        try {
          const confirmed = await supabaseAdminConfirmUser(email, password)
          if (confirmed) return { email }
        } catch {}
        return { email }
      }

      // 🔧 المسار 3: سجل مكسور → احذفه وأعد الإنشاء
      if (errMsg.includes('database error') || errMsg.includes('unique') || errMsg.includes('constraint')) {
        try {
          const allUsers = await adminListAllUsers()
          const broken = allUsers.find(u => u.email?.toLowerCase() === email.toLowerCase())
          if (broken?.id) {
            await adminDeleteUser(broken.id)
            // انتظر لحظة ثم أعد الإنشاء
            await new Promise(r => setTimeout(r, 500))
            const recreated = await adminCreateUser(email, password, userData)
            if (recreated) return recreated
          }
        } catch (fixErr) {
          console.warn('adminFix failed:', fixErr)
        }
      }

      console.warn('Admin API signup failed, falling back:', createErr?.message)
    }
  }

  // 🔄 المسار 4: /auth/v1/signup العادي (بدون Service Role Key)
  const response = await fetch(`${url}/auth/v1/signup`, {
    method: 'POST',
    headers: { apikey: anonKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, data: userData }),
  })
  if (!response.ok) {
    const raw = await response.text()
    let msg = ''
    try {
      const err = JSON.parse(raw)
      msg = err.msg || err.message || err.error_description || ''
    } catch {}
    if (msg.toLowerCase().includes('already registered') || msg.toLowerCase().includes('already exists')) {
      return { email }
    }
    throw new Error(msg || `فشل إنشاء الحساب في Supabase Auth (${response.status})`)
  }
  return (await response.json()) as { id?: string; email?: string }
}

/**
 * تفعيل مستخدم موجود في auth.users عبر Admin API.
 * يبحث في قائمة كل المستخدمين (بدون email filter) ثم يُحدّث الحساب.
 * إذا كان مكسوراً → يحذفه ويُعيد إنشاءه (يحتاج كلمة المرور)
 */
export async function supabaseAdminConfirmUser(email: string, password?: string): Promise<boolean> {
  if (!serviceRoleKey) return false
  try {
    // ابحث في قائمة كل المستخدمين (بدون فلتر email — ليس مدعوماً في كل الإصدارات)
    const allUsers = await adminListAllUsers()
    const user = allUsers.find(u => u.email?.toLowerCase() === email.toLowerCase())

    if (!user?.id) return false

    // حاول تحديث وتفعيل الحساب
    const updateRes = await fetch(`${url}/auth/v1/admin/users/${user.id}`, {
      method: 'PUT',
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email_confirm: true,
        ...(password ? { password } : {}),
      }),
    })

    if (updateRes.ok) return true

    // إذا فشل التحديث (سجل مكسور) → احذف وأعد الإنشاء
    const updateErr = await updateRes.text()
    console.warn('Admin update failed, trying delete+recreate:', updateErr)

    if (password) {
      await adminDeleteUser(user.id)
      await new Promise(r => setTimeout(r, 500))
      try {
        await adminCreateUser(email, password, {})
        return true
      } catch {}
    }

    return false
  } catch (err) {
    console.warn('supabaseAdminConfirmUser error:', err)
    return false
  }
}
