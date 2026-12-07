/* Web push handlers. In production the Workbox service worker loads this file with importScripts;
   in development the app registers it on its own. */

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { title: 'FinDuo', body: event.data ? event.data.text() : '' }
  }
  const title = data.title || 'FinDuo'
  const url = typeof data.url === 'string' && data.url.startsWith('/') ? data.url : '/'

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      /* app open and visible: it already shows the message in real time */
      if (windows.some((w) => w.visibilityState === 'visible')) return
      return self.registration.showNotification(title, {
        body: data.body || '',
        tag: data.tag,
        renotify: !!data.tag,
        icon: '/icon.svg',
        badge: '/icon.svg',
        data: { url },
      })
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = (event.notification.data && event.notification.data.url) || '/'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const app = windows.find((w) => new URL(w.url).origin === self.location.origin)
      if (app) {
        return app.focus().then((w) => (w && 'navigate' in w ? w.navigate(url) : undefined))
      }
      return self.clients.openWindow(url)
    }),
  )
})

/* standalone mode (development): take over at once */
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
