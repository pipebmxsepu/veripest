// Service Worker para VeriPest Técnico PWA — con IndexedDB offline sync
const CACHE_NAME = "veripest-v3"
const OFFLINE_URL = "/offline"
const DB_NAME = "veripest-offline"
const DB_VERSION = 2
const STORE_NAME = "pending-sync"

const STATIC_CACHE_URLS = ["/", "/offline", "/manifest.json", "/tecnico"]

// Abrir IndexedDB
function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = (event) => {
      const db = event.target.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id", autoIncrement: true })
        store.createIndex("type", "type", { unique: false })
        store.createIndex("status", "status", { unique: false })
        store.createIndex("createdAt", "createdAt", { unique: false })
      }
      if (!db.objectStoreNames.contains("draft-inspections")) {
        const draftStore = db.createObjectStore("draft-inspections", { keyPath: "key" })
        draftStore.createIndex("executionId", "executionId", { unique: false })
      }
      if (!db.objectStoreNames.contains("draft-product-usage")) {
        const usageStore = db.createObjectStore("draft-product-usage", { keyPath: "key" })
        usageStore.createIndex("executionId", "executionId", { unique: false })
      }
      if (!db.objectStoreNames.contains("draft-completions")) {
        db.createObjectStore("draft-completions", { keyPath: "executionId" })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

// Guardar operación pendiente en IndexedDB
async function savePendingOperation(op) {
  const db = await openDB()
  const tx = db.transaction(STORE_NAME, "readwrite")
  tx.objectStore(STORE_NAME).add({
    type: op.type,
    url: op.url,
    body: op.body,
    status: "pending",
    createdAt: new Date().toISOString(),
    retries: 0,
  })
  await tx.done
}

// Obtener operaciones pendientes
async function getPendingOperations() {
  const db = await openDB()
  const tx = db.transaction(STORE_NAME, "readonly")
  const store = tx.objectStore(STORE_NAME)
  const index = store.index("status")
  const range = IDBKeyRange.only("pending")
  const operations = []
  return new Promise((resolve) => {
    const cursor = index.openCursor(range)
    cursor.onsuccess = (event) => {
      const cursor = event.target.result
      if (cursor) {
        operations.push(cursor.value)
        cursor.continue()
      } else {
        resolve(operations)
      }
    }
    cursor.onerror = () => resolve(operations)
  })
}

// Marcar operación como completada
async function markCompleted(id) {
  const db = await openDB()
  const tx = db.transaction(STORE_NAME, "readwrite")
  const store = tx.objectStore(STORE_NAME)
  store.delete(id)
  await tx.done
}

// Sincronizar datos pendientes con el servidor
async function syncPendingData() {
  console.log("[SW] Syncing pending data...")
  const operations = await getPendingOperations()

  for (const op of operations) {
    try {
      const options = {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: op.body,
      }

      const response = await fetch(op.url, options)
      if (response.ok) {
        await markCompleted(op.id)
        console.log("[SW] Synced operation:", op.type, op.id)
      } else {
        op.retries++
        if (op.retries > 5) {
          op.status = "failed"
          const db = await openDB()
          const tx = db.transaction(STORE_NAME, "readwrite")
          tx.objectStore(STORE_NAME).put(op)
          await tx.done
        }
      }
    } catch (err) {
      console.log("[SW] Sync failed for operation", op.id, "- will retry later")
    }
  }
}

// Instalación
self.addEventListener("install", (event) => {
  console.log("[SW] Installing service worker...")
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log("[SW] Caching static assets")
      return cache.addAll(STATIC_CACHE_URLS)
    }),
  )
  self.skipWaiting()
})

// Activación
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
    }).then(() => self.clients.claim()),
  )
})

// Estrategia: Network First con fallback a cache
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return

  // No cachear Supabase ni API calls
  if (event.request.url.includes("supabase.co")) return
  if (event.request.url.includes("/api/")) return

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const responseToCache = response.clone()
        if (response.status === 200) {
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache)
          })
        }
        return response
      })
      .catch(() => {
        return caches.match(event.request).then((cachedResponse) => {
          if (cachedResponse) return cachedResponse
          if (event.request.mode === "navigate") {
            return caches.match(OFFLINE_URL)
          }
        })
      }),
  )
})

// Background sync
self.addEventListener("sync", (event) => {
  console.log("[SW] Background sync:", event.tag)
  if (event.tag === "sync-pending-data") {
    event.waitUntil(syncPendingData())
  }
})

// Escuchar mensajes desde la página para guardar operaciones offline
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "save-offline") {
    event.waitUntil(savePendingOperation(event.data.operation))
    event.ports[0]?.postMessage({ status: "saved" })
  }

  if (event.data && event.data.type === "trigger-sync") {
    event.waitUntil(syncPendingData())
    event.ports[0]?.postMessage({ status: "synced" })
  }

  if (event.data && event.data.type === "get-pending-count") {
    event.waitUntil(
      getPendingOperations().then((ops) => {
        event.ports[0]?.postMessage({ count: ops.length })
      }),
    )
  }
})
