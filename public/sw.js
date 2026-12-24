// Shows reminder notifications. It does no offline caching.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('push', (event) => {
    const { title = 'Octane', body = '', url = '/', tag } = event.data?.json() ?? {}
    event.waitUntil(
        self.registration.showNotification(title, { body, tag, icon: '/icon-192.png', data: { url } })
    )
})

self.addEventListener('notificationclick', (event) => {
    event.notification.close()
    const url = new URL(event.notification.data?.url ?? '/', self.location.origin).href
    event.waitUntil(openPage(url))
})

/** Reuses an open Octane window if there is one. */
async function openPage(url) {
    const [open] = await self.clients.matchAll({ type: 'window' })
    if (!open) return self.clients.openWindow(url)
    await open.focus()
    return open.navigate(url).catch(() => self.clients.openWindow(url))
}
