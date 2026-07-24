"use client"

import { useEffect, useState } from "react"
import { triggerSync } from "@/lib/offline-sync"
import { getPendingSyncCount, getOfflineDraftCount } from "@/lib/offline-db"
import { WifiOffIcon, RefreshCwIcon, CloudOffIcon, FileText, CheckCircle2 } from "lucide-react"

export function OfflineBanner() {
  const [online, setOnline] = useState(true)
  const [pendingCount, setPendingCount] = useState(0)
  const [draftCount, setDraftCount] = useState({ inspections: 0, productUsage: 0, completions: 0 })
  const [syncing, setSyncing] = useState(false)
  const [syncResult, setSyncResult] = useState<{ synced: number; failed: number } | null>(null)

  useEffect(() => {
    setOnline(navigator.onLine)
    updateCounts()

    const handleOnline = () => {
      setOnline(true)
      handleSync()
    }
    const handleOffline = () => setOnline(false)

    window.addEventListener("online", handleOnline)
    window.addEventListener("offline", handleOffline)

    const interval = setInterval(updateCounts, 10000)
    return () => {
      window.removeEventListener("online", handleOnline)
      window.removeEventListener("offline", handleOffline)
      clearInterval(interval)
    }
  }, [])

  async function updateCounts() {
    try {
      const [pending, drafts] = await Promise.all([getPendingSyncCount(), getOfflineDraftCount()])
      setPendingCount(pending)
      setDraftCount(drafts)
    } catch {
      // DB might not be ready yet
    }
  }

  async function handleSync() {
    setSyncing(true)
    setSyncResult(null)
    try {
      // Use the SW trigger for actual sync
      await triggerSync()
      // Wait a moment for SW to process, then check counts
      await new Promise((r) => setTimeout(r, 2000))
      const newCount = await getPendingSyncCount()
      const synced = pendingCount - newCount
      setSyncResult({ synced: Math.max(0, synced), failed: 0 })
    } catch {
      setSyncResult({ synced: 0, failed: pendingCount })
    }
    setSyncing(false)
    await updateCounts()
  }

  const totalDrafts = draftCount.inspections + draftCount.productUsage + draftCount.completions
  const showBanner = !online || pendingCount > 0 || totalDrafts > 0

  if (!showBanner) return null

  return (
    <div className={`px-4 py-2 text-sm flex items-center justify-between gap-2 ${
      online ? "bg-amber-50 text-amber-800 border-b border-amber-200" : "bg-red-50 text-red-800 border-b border-red-200"
    }`}>
      <div className="flex items-center gap-2 flex-wrap">
        {online ? <CloudOffIcon className="h-4 w-4 shrink-0" /> : <WifiOffIcon className="h-4 w-4 shrink-0" />}
        <span>
          {online
            ? `${pendingCount} operación(es) pendiente(s)`
            : "Sin conexión — datos guardados localmente"}
        </span>
        {totalDrafts > 0 && (
          <span className="text-xs opacity-75">
            ({draftCount.inspections} inspecciones, {draftCount.completions} servicios)
          </span>
        )}
        {syncResult && syncResult.synced > 0 && (
          <span className="text-xs text-green-700 flex items-center gap-1">
            <CheckCircle2 className="h-3 w-3" />
            {syncResult.synced} sincronizado(s)
          </span>
        )}
      </div>
      {online && pendingCount > 0 && (
        <button
          onClick={handleSync}
          disabled={syncing}
          className="flex items-center gap-1 text-xs font-medium text-amber-700 hover:text-amber-900 disabled:opacity-50 shrink-0"
        >
          <RefreshCwIcon className={`h-3 w-3 ${syncing ? "animate-spin" : ""}`} />
          {syncing ? "Sincronizando..." : "Sincronizar"}
        </button>
      )}
    </div>
  )
}
