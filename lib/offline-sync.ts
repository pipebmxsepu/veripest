// Helper de sincronización offline para el portal técnico
// Guarda operaciones en IndexedDB via Service Worker cuando no hay conexión

let swRegistration: ServiceWorkerRegistration | null = null

async function getSW() {
  if (swRegistration) return swRegistration
  if ("serviceWorker" in navigator) {
    swRegistration = await navigator.serviceWorker.ready
    return swRegistration
  }
  return null
}

function sendMessage(message: any): Promise<any> {
  return new Promise(async (resolve, reject) => {
    const sw = await getSW()
    if (!sw?.active) {
      // No SW → intentar fetch directo
      resolve(null)
      return
    }

    const channel = new MessageChannel()
    channel.port1.onmessage = (event) => resolve(event.data)

    sw.active.postMessage(message, [channel.port2])
  })
}

export async function saveOffline(operation: {
  type: string
  url: string
  body: string
}) {
  const result = await sendMessage({
    type: "save-offline",
    operation,
  })
  return result
}

export async function triggerSync() {
  return await sendMessage({ type: "trigger-sync" })
}

export async function getPendingCount(): Promise<number> {
  const result = await sendMessage({ type: "get-pending-count" })
  return result?.count || 0
}

export function isOnline(): boolean {
  return navigator.onLine
}

export function onOnlineChange(callback: (online: boolean) => void) {
  window.addEventListener("online", () => callback(true))
  window.addEventListener("offline", () => callback(false))
}

export async function syncInspection(data: {
  serviceExecutionId: string
  deviceId: string
  customData: Record<string, any>
  status: string
}) {
  if (navigator.onLine) {
    return { status: "online" }
  }

  await saveOffline({
    type: "device-inspection",
    url: `/api/services/record-inspection`,
    body: JSON.stringify(data),
  })

  return { status: "queued-offline" }
}

export async function syncExecutionData(data: {
  serviceExecutionId: string
  status: string
  firmas?: any
  fotos?: string[]
}) {
  if (navigator.onLine) {
    return { status: "online" }
  }

  await saveOffline({
    type: "service-execution",
    url: `/api/services/complete-execution`,
    body: JSON.stringify(data),
  })

  return { status: "queued-offline" }
}
