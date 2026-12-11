import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)

if ('serviceWorker' in navigator) {
  const isLocalPwaTest = import.meta.env.DEV && ['localhost', '127.0.0.1'].includes(window.location.hostname)
  if (import.meta.env.PROD || isLocalPwaTest) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('/sw.js')
        .then(registration => {
          // Ask the browser to check for the latest worker on every app start.
          // This helps production clients leave an older cached asset set after
          // a deployment with new Vite chunk hashes.
          void registration.update()

          // Listen for new service worker updates
          registration.addEventListener('updatefound', () => {
            const installingWorker = registration.installing
            if (installingWorker) {
              installingWorker.addEventListener('statechange', () => {
                if (installingWorker.state === 'installed' && navigator.serviceWorker.controller) {
                  // A new version is available
                  window.dispatchEvent(new CustomEvent('pwa-update-available'))
                }
              })
            }
          })
        })
        .catch(error => {
          console.warn('[PWA] Service Worker registration failed:', error)
        })
    })

    // Reload seamlessly when new service worker takes control
    let refreshing = false
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!refreshing) {
        refreshing = true
        window.location.reload()
      }
    })
  } else {
    // In development mode: clean up registrations and caches to prevent stale bundles
    void navigator.serviceWorker.getRegistrations().then(registrations => {
      registrations.forEach(reg => void reg.unregister())
    })
    // Local development should not retain stale PWA caches from older builds.
    void caches.keys().then(keys => keys.forEach(key => void caches.delete(key)))
  }
}
