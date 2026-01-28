// Service Worker para VeriPest Técnico PWA
const CACHE_NAME = "veripest-v1"
const OFFLINE_URL = "/offline"

const STATIC_CACHE_URLS = ["/", "/offline", "/manifest.json"]

// Instalación del Service Worker
self.addEventListener("install", (event) => {
  console.log("[SW] Installing service worker...")

  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log("[SW] Caching static assets")
      return cache.addAll(STATIC_CACHE_URLS)
    }),
  )

  // Activar el SW inmediatamente
  self.skipWaiting()
})

// Activación del Service Worker
self.addEventListener("activate", (event) => {
  console.log("[SW] Activating service worker...")

  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log("[SW] Deleting old cache:", cacheName)
            return caches.delete(cacheName)
          }
        }),
      )
    }),
  )

  // Tomar control de todas las páginas inmediatamente
  self.clients.claim()
})

// Estrategia de caché: Network First con fallback a cache
self.addEventListener("fetch", (event) => {
  // Solo interceptar solicitudes GET
  if (event.request.method !== "GET") {
    return
  }

  // No cachear API calls de Supabase (requieren autenticación en tiempo real)
  if (event.request.url.includes("supabase.co")) {
    return
  }

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        // Clonar la respuesta
        const responseToCache = response.clone()

        // Guardar en caché solo respuestas exitosas
        if (response.status === 200) {
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache)
          })
        }

        return response
      })
      .catch(() => {
        // Si la red falla, intentar servir desde caché
        return caches.match(event.request).then((cachedResponse) => {
          if (cachedResponse) {
            return cachedResponse
          }

          // Si es navegación y no hay caché, mostrar página offline
          if (event.request.mode === "navigate") {
            return caches.match(OFFLINE_URL)
          }
        })
      }),
  )
})

// Sincronización en segundo plano (para datos pendientes)
self.addEventListener("sync", (event) => {
  console.log("[SW] Background sync:", event.tag)

  if (event.tag === "sync-pending-data") {
    event.waitUntil(syncPendingData())
  }
})

async function syncPendingData() {
  console.log("[SW] Syncing pending data...")
  // Aquí se sincronizarían inspecciones pendientes cuando haya conexión
  // Por ahora solo registramos el evento
}
