/* Keeps Larder opening offline. Pages come from the network first, so a new
   version shows up on the next load; hashed assets and fonts never change. */
const CACHE = 'larder-v1'
const SCOPE = new URL(self.registration.scope)

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  )
})

const save = async (request, response) => {
  if (response.ok) await (await caches.open(CACHE)).put(request, response.clone())
  return response
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET') return
  const own = url.origin === SCOPE.origin && url.pathname.startsWith(SCOPE.pathname)
  const font = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com'

  if (own && request.mode === 'navigate') {
    // Stored under one key, so an invite link never ends up in the cache.
    event.respondWith(fetch(request).then((r) => save(SCOPE.href, r)).catch(async () => (await caches.match(SCOPE.href)) ?? Response.error()))
  } else if (own || font) {
    const immutable = url.pathname.includes('/assets/') || url.hostname === 'fonts.gstatic.com'
    const network = () => fetch(request).then((r) => save(request, r))
    event.respondWith(caches.match(request).then((hit) => (hit && immutable ? hit : network().catch(() => hit ?? Response.error()))))
  }
})
