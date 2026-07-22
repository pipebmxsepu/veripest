"use client"

import { useEffect, useState } from "react"
import { getPendingCount, isOnline, onOnlineChange, triggerSync } from "@/lib/offline-sync"
import { WifiOffIcon, RefreshCwIcon, CloudOffIcon } from "lucide-react"

export function OfflineBanner() {
  const [online, setOnline] = useState(true)
  const [pendingCount, setPendingCount] = useState(0)
  const [syncing, setSyncing] = useState(false)

  useEffect(() => {
    setOnline(isOnline())
    updatePendingCount()

    onOnlineChange((isOnline) => {
      setOnline(isOnline)
      if (isOnline) {
        setSyncing(true)
        triggerSync().finally(() => {
          setSyncing(false)
          updatePendingCount()
        })
      }
    })

    const interval = setInterval(updatePendingCount, 10000)
    return () => clearInterval(interval)
  }, [])

  async function updatePendingCount() {
    try {
      const count = await getPendingCount()
      setPendingCount(count)
    } catch {
      // SW might not be ready yet
    }
  }

  async function handleSync() {
    setSyncing(true)
    await triggerSync()
    setSyncing(false)
    await updatePendingCount()
  }

  if (online && pendingCount === 0) return null

  return (
    <div className={`px-4 py-2 text-sm flex items-center justify-between gap-2 ${
      online ? "bg-amber-50 text-amber-800 border-b border-amber-200" : "bg-red-50 text-red-800 border-b border-red-200"
    }`}>
      <div className="flex items-center gap-2">
        {online ? <CloudOffIcon className="h-4 w-4" /> : <WifiOffIcon className="h-4 w-4" />}
        <span>
          {online
            ? `${pendingCount} operación(es) pendiente(s) de sincronizar`
            : "Sin conexión — los datos se guardarán localmente"}
        </span>
      </div>
      {online && pendingCount > 0 && (
        <button
          onClick={handleSync}
          disabled={syncing}
          className="flex items-center gap-1 text-xs font-medium text-amber-700 hover:text-amber-900 disabled:opacity-50"
        >
          <RefreshCwIcon className={`h-3 w-3 ${syncing ? "animate-spin" : ""}`} />
          {syncing ? "Sincronizando..." : "Sincronizar ahora"}
        </button>
      )}
    </div>
  )
}
