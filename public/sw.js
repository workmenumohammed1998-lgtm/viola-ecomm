// Bump this whenever the manifest or install assets change so deployed clients
// do not keep an old installability definition indefinitely.
const CACHE_NAME = 'viola-pwa-v2'

// Critical assets to pre-cache on install for instant offline loading
const PRECACHE_ASSETS = [
  '/',
  '/manifest.webmanifest',
  '/manifest-admin.webmanifest',
  '/viola-icon.svg',
  '/viola-logo.svg',
  '/viola-icon.svg',
  '/icon-192.png',
  '/icon-512.png',
  '/favicon.png',
  '/apple-touch-icon.png',
]

// ── Install: Pre-cache core shell assets & activate immediately ───────────────
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        return Promise.allSettled(
          PRECACHE_ASSETS.map(url =>
            cache.add(url).catch(err => console.warn('[PWA SW] Precache failed for:', url, err))
          )
        )
      })
      .then(() => self.skipWaiting())
  )
})

// ── Activate: Clean up old cache versions & claim all clients ────────────────
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(k => k !== CACHE_NAME).map(k => {
          console.log('[PWA SW] Removing old cache:', k)
          return caches.delete(k)
        })
      )
    ).then(() => self.clients.claim())
  )
})

// ── Message: Allow client to trigger skipWaiting on update ───────────────────
self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }
})

// ── Notification Click: Focus open admin tab or open /admin/orders ───────────
self.addEventListener('notificationclick', event => {
  event.notification.close()
  const targetUrl = (event.notification.data && event.notification.data.url) || '/admin/orders'

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clientList => {
      for (const client of clientList) {
        if (client.url.includes('/admin') && 'focus' in client) {
          return client.focus().then(() => {
            if ('navigate' in client && !client.url.includes(targetUrl)) {
              return client.navigate(targetUrl)
            }
          })
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl)
      }
    })
  )
})

// ── Fetch: Smart routing for navigation, assets, and Google Fonts ────────────
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return

  const url = new URL(event.request.url)

  // Skip chrome-extensions, unsupported schemes, and Vite dev server internals
  if (!url.protocol.startsWith('http')) return
  if (url.pathname.startsWith('/@') || url.pathname.includes('/node_modules/')) return
  // Never cache Vite source modules or HMR endpoints during localhost PWA tests.
  if (url.pathname.startsWith('/src/') || url.pathname.startsWith('/__vite') || url.pathname.endsWith('.tsx') || url.pathname.endsWith('.ts')) return

  // ── 1. Google Web Fonts: Stale-While-Revalidate / Cache First ──────────────
  if (url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com') {
    event.respondWith(
      caches.open(CACHE_NAME).then(cache =>
        cache.match(event.request).then(cached => {
          const fetchPromise = fetch(event.request)
            .then(networkResponse => {
              if (networkResponse && networkResponse.status === 200) {
                cache.put(event.request, networkResponse.clone()).catch(() => {})
              }
              return networkResponse
            })
            .catch(() => cached)

          return cached || fetchPromise
        })
      )
    )
    return
  }

  // Skip other cross-origin third-party requests (e.g. Firebase, external CDN)
  if (url.origin !== location.origin) return

  // ── 2. Navigation (HTML Pages): Network First with Offline Fallback ────────
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then(response => {
          if (response && response.status === 200) {
            // Each cache.put consumes its Response body. Prepare independent
            // clones before starting either asynchronous write.
            const rootResponse = response.clone()
            const adminResponse = response.clone()
            caches.open(CACHE_NAME).then(cache => {
              // Cache both root shell and specific navigation path
              cache.put('/', rootResponse).catch(() => {})
              if (url.pathname.startsWith('/admin')) {
                cache.put('/admin', adminResponse).catch(() => {})
              }
            })
          }
          return response
        })
        .catch(async () => {
          // If network is offline, retrieve cached shell
          const cache = await caches.open(CACHE_NAME)
          const fallback = url.pathname.startsWith('/admin')
            ? (await cache.match('/admin')) || (await cache.match('/'))
            : await cache.match('/')

          if (fallback) return fallback

          // Minimal graceful offline HTML fallback if cache is totally empty
          return new Response(
            `<!DOCTYPE html>
            <html lang="ar" dir="rtl">
            <head>
              <meta charset="utf-8" />
              <meta name="viewport" content="width=device-width, initial-scale=1.0" />
              <title>شركة فيولا للمنتجات الطبيعية — وضع عدم الاتصال</title>
              <style>
                body { font-family: 'Cairo', system-ui, -apple-system, sans-serif; background: linear-gradient(180deg, #FBF5F6, #FADCE8); color: #4F1B30; text-align: center; padding: 3rem 1.5rem; }
                .card { max-width: 420px; margin: 0 auto; background: #FBF5F6; padding: 2rem; border-radius: 28px; border: 1px solid #EED5DF; box-shadow: 0 10px 30px rgba(178,69,110,0.10); }
                .mark { width: 64px; height: 64px; margin: 0 auto 1rem; border-radius: 28%; display: grid; place-items: center; font-weight: 800; font-size: 1.25rem; color: #FFFFFF; background: linear-gradient(135deg, #B2456E, #DF7396); }
                h1 { color: #B2456E; font-size: 1.35rem; margin: 0 0 0.5rem; }
                p { color: #855A6B; font-size: 0.9rem; line-height: 1.7; margin: 0; }
                button { background: #B2456E; color: white; border: none; padding: 0.8rem 1.75rem; border-radius: 999px; font-weight: bold; cursor: pointer; margin-top: 1.25rem; font-family: inherit; box-shadow: 0 6px 16px rgba(178,69,110,0.28); }
              </style>
            </head>
            <body>
              <div class="card">
                <div class="mark">فيولا</div>
                <h1>أنت غير متصل بالإنترنت</h1>
                <p>تحقق من اتصالك بالإنترنت ثم أعد المحاولة لعرض أحدث منتجات فيولا الطبيعية.</p>
                <button onclick="window.location.reload()">إعادة المحاولة</button>
              </div>
            </body>
            </html>`,
            { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
          )
        })
    )
    return
  }

  // ── 3. Static Assets: Network First with cache fallback ────────────────────
  // Hashed Vite chunks must always be checked on the network first. Returning
  // an old chunk from Cache First can leave an old index.html referencing files
  // that no longer exist after a deployment.
  event.respondWith(
    fetch(event.request)
        .then(networkResponse => {
          if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
            return networkResponse
          }

          const responseToCache = networkResponse.clone()
          caches.open(CACHE_NAME).then(cache => {
            cache.put(event.request, responseToCache).catch(() => {})
          })

          return networkResponse
        })
        .catch(async () => {
          const cachedResponse = await caches.match(event.request)
          if (cachedResponse) return cachedResponse

          // Never return undefined from respondWith — return a 404 or empty response
          if (event.request.destination === 'image') {
            return new Response('', { status: 404, statusText: 'Image unavailable offline' })
          }
          return new Response('', { status: 503, statusText: 'Service Unavailable' })
        })
  )
})
