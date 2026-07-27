"use client"

const DB_NAME = "veripest-offline"
const DB_VERSION = 2

let dbInstance: IDBDatabase | null = null

export function openOfflineDB(): Promise<IDBDatabase> {
  if (dbInstance) return Promise.resolve(dbInstance)

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result

      // Pending sync queue (existing)
      if (!db.objectStoreNames.contains("pending-sync")) {
        const store = db.createObjectStore("pending-sync", { keyPath: "id", autoIncrement: true })
        store.createIndex("type", "type", { unique: false })
        store.createIndex("status", "status", { unique: false })
        store.createIndex("createdAt", "createdAt", { unique: false })
      }

      // Cached form field definitions
      if (!db.objectStoreNames.contains("form-fields")) {
        db.createObjectStore("form-fields", { keyPath: "key" })
      }

      // Cached service data (devices, products)
      if (!db.objectStoreNames.contains("service-cache")) {
        db.createObjectStore("service-cache", { keyPath: "key" })
      }

      // Draft device inspections (local before sync)
      if (!db.objectStoreNames.contains("draft-inspections")) {
        const draftStore = db.createObjectStore("draft-inspections", { keyPath: "key" })
        draftStore.createIndex("executionId", "executionId", { unique: false })
      }

      // Draft product usage records
      if (!db.objectStoreNames.contains("draft-product-usage")) {
        const usageStore = db.createObjectStore("draft-product-usage", { keyPath: "key" })
        usageStore.createIndex("executionId", "executionId", { unique: false })
      }

      // Draft execution completions
      if (!db.objectStoreNames.contains("draft-completions")) {
        db.createObjectStore("draft-completions", { keyPath: "executionId" })
      }
    }

    request.onsuccess = (event) => {
      dbInstance = (event.target as IDBOpenDBRequest).result
      resolve(dbInstance)
    }

    request.onerror = () => reject(request.error)
  })
}

// ─── Pending Sync Queue ──────────────────────────────────────────────────────

export interface PendingOperation {
  id?: number
  type: string
  url: string
  body: unknown
  status: "pending" | "syncing" | "failed" | "completed"
  createdAt: string
  retries: number
}

export async function queueOperation(type: string, url: string, body: unknown): Promise<number> {
  const db = await openOfflineDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction("pending-sync", "readwrite")
    const store = tx.objectStore("pending-sync")
    const op: Omit<PendingOperation, "id"> = {
      type,
      url,
      body,
      status: "pending",
      createdAt: new Date().toISOString(),
      retries: 0,
    }
    const req = store.add(op)
    req.onsuccess = () => resolve(req.result as number)
    req.onerror = () => reject(req.error)
  })
}

export async function getPendingOperations(): Promise<PendingOperation[]> {
  const db = await openOfflineDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction("pending-sync", "readonly")
    const store = tx.objectStore("pending-sync")
    const req = store.getAll()
    req.onsuccess = () => {
      const ops = (req.result as PendingOperation[]).filter((o) => o.status === "pending")
      resolve(ops)
    }
    req.onerror = () => reject(req.error)
  })
}

export async function removeOperation(id: number): Promise<void> {
  const db = await openOfflineDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction("pending-sync", "readwrite")
    const store = tx.objectStore("pending-sync")
    const req = store.delete(id)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
  })
}

export async function markOperationFailed(id: number): Promise<void> {
  const db = await openOfflineDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction("pending-sync", "readwrite")
    const store = tx.objectStore("pending-sync")
    const getReq = store.get(id)
    getReq.onsuccess = () => {
      const op = getReq.result as PendingOperation
      if (!op) { resolve(); return }
      op.retries += 1
      op.status = op.retries >= 5 ? "failed" : "pending"
      store.put(op)
    }
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

// ─── Form Fields Cache ───────────────────────────────────────────────────────

export async function cacheFormFields(key: string, fields: unknown[]): Promise<void> {
  const db = await openOfflineDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction("form-fields", "readwrite")
    const store = tx.objectStore("form-fields")
    store.put({ key, fields, cachedAt: new Date().toISOString() })
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export async function getCachedFormFields(key: string): Promise<unknown[] | null> {
  const db = await openOfflineDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction("form-fields", "readonly")
    const store = tx.objectStore("form-fields")
    const req = store.get(key)
    req.onsuccess = () => resolve(req.result?.fields ?? null)
    req.onerror = () => reject(req.error)
  })
}

// ─── Service Data Cache ──────────────────────────────────────────────────────

export async function cacheServiceData(key: string, data: unknown): Promise<void> {
  const db = await openOfflineDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction("service-cache", "readwrite")
    const store = tx.objectStore("service-cache")
    store.put({ key, data, cachedAt: new Date().toISOString() })
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export async function getCachedServiceData(key: string): Promise<unknown | null> {
  const db = await openOfflineDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction("service-cache", "readonly")
    const store = tx.objectStore("service-cache")
    const req = store.get(key)
    req.onsuccess = () => resolve(req.result?.data ?? null)
    req.onerror = () => reject(req.error)
  })
}

// ─── Draft Inspections ───────────────────────────────────────────────────────

export interface DraftInspection {
  key: string
  executionId: string
  deviceId: string
  deviceTypeName: string
  formData: Record<string, unknown>
  savedAt: string
  synced: boolean
}

export async function saveDraftInspection(
  executionId: string,
  deviceId: string,
  deviceTypeName: string,
  formData: Record<string, unknown>,
): Promise<void> {
  const db = await openOfflineDB()
  const key = `${executionId}:${deviceId}`
  return new Promise((resolve, reject) => {
    const tx = db.transaction("draft-inspections", "readwrite")
    const store = tx.objectStore("draft-inspections")
    const draft: DraftInspection = {
      key,
      executionId,
      deviceId,
      deviceTypeName,
      formData,
      savedAt: new Date().toISOString(),
      synced: false,
    }
    store.put(draft)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export async function getDraftInspections(executionId: string): Promise<DraftInspection[]> {
  const db = await openOfflineDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction("draft-inspections", "readonly")
    const store = tx.objectStore("draft-inspections")
    const index = store.index("executionId")
    const req = index.getAll(executionId)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function markDraftSynced(executionId: string, deviceId: string): Promise<void> {
  const db = await openOfflineDB()
  const key = `${executionId}:${deviceId}`
  return new Promise((resolve, reject) => {
    const tx = db.transaction("draft-inspections", "readwrite")
    const store = tx.objectStore("draft-inspections")
    const getReq = store.get(key)
    getReq.onsuccess = () => {
      const draft = getReq.result as DraftInspection | undefined
      if (draft) {
        draft.synced = true
        store.put(draft)
      }
    }
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export async function removeDraftInspections(executionId: string): Promise<void> {
  const db = await openOfflineDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction("draft-inspections", "readwrite")
    const store = tx.objectStore("draft-inspections")
    const index = store.index("executionId")
    const req = index.openCursor(executionId)
    req.onsuccess = () => {
      const cursor = req.result as IDBCursorWithValue | null
      if (cursor) {
        cursor.delete()
        cursor.continue()
      }
    }
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

// ─── Draft Product Usage ─────────────────────────────────────────────────────

export interface DraftProductUsage {
  key: string
  executionId: string
  productId: string
  quantity: number
  unit: string
  materialType: string
  deviceTypeName: string
  savedAt: string
  synced: boolean
}

export async function saveDraftProductUsage(
  executionId: string,
  index: number,
  data: Omit<DraftProductUsage, "key" | "savedAt" | "synced">,
): Promise<void> {
  const db = await openOfflineDB()
  const key = `${executionId}:product:${index}`
  return new Promise((resolve, reject) => {
    const tx = db.transaction("draft-product-usage", "readwrite")
    const store = tx.objectStore("draft-product-usage")
    store.put({ ...data, key, savedAt: new Date().toISOString(), synced: false })
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export async function getDraftProductUsage(executionId: string): Promise<DraftProductUsage[]> {
  const db = await openOfflineDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction("draft-product-usage", "readonly")
    const store = tx.objectStore("draft-product-usage")
    const index = store.index("executionId")
    const req = index.getAll(executionId)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function removeDraftProductUsage(executionId: string): Promise<void> {
  const db = await openOfflineDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction("draft-product-usage", "readwrite")
    const store = tx.objectStore("draft-product-usage")
    const index = store.index("executionId")
    const req = index.openCursor(executionId)
    req.onsuccess = () => {
      const cursor = req.result as IDBCursorWithValue | null
      if (cursor) {
        cursor.delete()
        cursor.continue()
      }
    }
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

// ─── Draft Completions ───────────────────────────────────────────────────────

export interface DraftCompletion {
  executionId: string
  serviceId: string
  workDescription: string | null
  recommendations: string | null
  observations: string | null
  endLatitude: number | null
  endLongitude: number | null
  clientNameSigned: string | null
  clientRut: string | null
  certificateNumber: string | null
  certificateSentTo: string | null
  clientSignatureUrl: string | null
  savedAt: string
  synced: boolean
}

export async function saveDraftCompletion(data: Omit<DraftCompletion, "savedAt" | "synced">): Promise<void> {
  const db = await openOfflineDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction("draft-completions", "readwrite")
    const store = tx.objectStore("draft-completions")
    store.put({ ...data, savedAt: new Date().toISOString(), synced: false })
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export async function getDraftCompletion(executionId: string): Promise<DraftCompletion | null> {
  const db = await openOfflineDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction("draft-completions", "readonly")
    const store = tx.objectStore("draft-completions")
    const req = store.get(executionId)
    req.onsuccess = () => resolve(req.result ?? null)
    req.onerror = () => reject(req.error)
  })
}

export async function markDraftCompletionSynced(executionId: string): Promise<void> {
  const db = await openOfflineDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction("draft-completions", "readwrite")
    const store = tx.objectStore("draft-completions")
    const getReq = store.get(executionId)
    getReq.onsuccess = () => {
      const draft = getReq.result as DraftCompletion | undefined
      if (draft) {
        draft.synced = true
        store.put(draft)
      }
    }
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

// ─── Sync All Pending ────────────────────────────────────────────────────────

export async function syncAllPending(
  onProgress?: (current: number, total: number, type: string) => void,
): Promise<{ synced: number; failed: number }> {
  const pending = await getPendingOperations()
  let synced = 0
  let failed = 0

  for (let i = 0; i < pending.length; i++) {
    const op = pending[i]
    onProgress?.(i + 1, pending.length, op.type)

    try {
      const response = await fetch(op.url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(op.body),
      })

      if (response.ok) {
        if (op.id) await removeOperation(op.id)
        synced++
      } else {
        const errorBody = await response.text().catch(() => "unknown")
        console.warn(`[sync] Failed ${op.type}: ${response.status} — ${errorBody}`)
        if (op.id) await markOperationFailed(op.id)
        failed++
      }
    } catch (err) {
      console.warn(`[sync] Network error for ${op.type}:`, err)
      if (op.id) await markOperationFailed(op.id)
      failed++
    }
  }

  return { synced, failed }
}

// ─── Pending Count ───────────────────────────────────────────────────────────

export async function getPendingSyncCount(): Promise<number> {
  const ops = await getPendingOperations()
  return ops.length
}

// ─── Draft Counts (for offline banner) ───────────────────────────────────────

export async function getOfflineDraftCount(): Promise<{
  inspections: number
  productUsage: number
  completions: number
}> {
  const db = await openOfflineDB()

  const countStore = (storeName: string): Promise<number> =>
    new Promise((resolve) => {
      const tx = db.transaction(storeName, "readonly")
      const store = tx.objectStore(storeName)
      const req = store.count()
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(0)
    })

  const [inspections, productUsage, completions] = await Promise.all([
    countStore("draft-inspections"),
    countStore("draft-product-usage"),
    countStore("draft-completions"),
  ])

  return { inspections, productUsage, completions }
}
