// Offline shell: the last index.html (network first) and its fingerprinted assets (cache first); the API is never cached.
const CACHE = 'voicenotes-shell'
const INDEX = '/'
const SHELL = ['/favicon.svg', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png']

/** The /assets/ files an index.html references: the only assets worth keeping. */
function assetsOf(html) {
  return new Set([...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((match) => match[1]))
}

/** Stores a fresh index.html, fetches its assets and drops those of earlier releases. */
async function keepIndex(cache, response) {
  const assets = assetsOf(await response.clone().text())
  await cache.put(INDEX, response)
  const cached = await cache.keys()
  await Promise.all(cached
    .filter((request) => new URL(request.url).pathname.startsWith('/assets/'))
    .filter((request) => !assets.has(new URL(request.url).pathname))
    .map((request) => cache.delete(request)))
  await cache.addAll([...assets].filter((asset) => !cached.some((r) => new URL(r.url).pathname === asset)))
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    await keepIndex(cache, await fetch(INDEX, { cache: 'no-cache' }))
    await cache.addAll(SHELL)
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    await Promise.all((await caches.keys()).filter((name) => name !== CACHE).map((name) => caches.delete(name)))
    await self.clients.claim()
  })())
})

async function networkFirstIndex(request) {
  const cache = await caches.open(CACHE)
  try {
    const response = await fetch(request)
    if (response.ok) await keepIndex(cache, response.clone()).catch(() => undefined)
    return response
  } catch {
    return (await cache.match(INDEX)) ?? Response.error()
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE)
  const cached = await cache.match(request)
  if (cached) return cached
  const response = await fetch(request)
  if (response.ok) await cache.put(request, response.clone())
  return response
}

async function networkFirst(request) {
  try {
    return await fetch(request)
  } catch {
    return (await caches.match(request)) ?? Response.error()
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  // Notes, recordings and health checks always come from the server.
  if (/^\/(api|actuator|healthz|readyz|v3)(\/|$)/.test(url.pathname)) return
  if (request.mode === 'navigate') event.respondWith(networkFirstIndex(request))
  else if (url.pathname.startsWith('/assets/')) event.respondWith(cacheFirst(request))
  else if (SHELL.includes(url.pathname)) event.respondWith(networkFirst(request))
})
