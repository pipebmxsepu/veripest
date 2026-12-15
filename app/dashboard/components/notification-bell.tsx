"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Bell, Loader2, CheckCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { createClient } from "@/lib/supabase/client"
import {
  getNotifications,
  getUnreadNotificationCount,
  markNotificationRead,
  markAllNotificationsRead,
  type NotificationRecord,
} from "@/actions/notifications"

// Campana global del dashboard -- notificaciones reales (no calculadas al
// vuelo como los widgets de alertas de cada modulo). Se llenan desde eventos
// server-side reales (completeServiceExecution, markIncomeAsPaid,
// createStockRequest -- ver actions/notifications.ts:notifyCompanyAdmins).
// Suscrita a Supabase Realtime para que aparezcan sin recargar, mismo patron
// que ya usa el dashboard de tecnico para scheduled_services.
export function NotificationBell({ userId }: { userId: string }) {
  const [notifications, setNotifications] = useState<NotificationRecord[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [error, setError] = useState("")
  const router = useRouter()

  async function load() {
    setLoading(true)
    setError("")
    const [notifRes, count] = await Promise.all([getNotifications(), getUnreadNotificationCount()])
    if (notifRes.success && notifRes.data) setNotifications(notifRes.data)
    if (notifRes.success) setUnreadCount(count)
    else setError("No pudimos cargar las notificaciones.")
    setLoading(false)
  }

  useEffect(() => {
    load()

    const supabase = createClient()
    const channel = supabase
      .channel(`notifications-${userId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
        () => load(),
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId])

  async function handleClickNotification(n: NotificationRecord) {
    setError("")
    if (!n.readAt) {
      const result = await markNotificationRead(n.id)
      if (!result.success) {
        setError("No pudimos marcar la notificación como leída. Vuelve a intentarlo.")
        return
      }
      setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, readAt: new Date().toISOString() } : x)))
      setUnreadCount((c) => Math.max(0, c - 1))
    }
    setOpen(false)
    if (n.link) router.push(n.link)
  }

  async function handleMarkAllRead() {
    setError("")
    const result = await markAllNotificationsRead()
    if (!result.success) {
      setError("No pudimos marcar las notificaciones como leídas. Vuelve a intentarlo.")
      return
    }
    setNotifications((prev) => prev.map((n) => ({ ...n, readAt: n.readAt || new Date().toISOString() })))
    setUnreadCount(0)
  }

  function timeAgo(dateStr: string) {
    const diffMs = Date.now() - new Date(dateStr).getTime()
    const mins = Math.floor(diffMs / 60000)
    if (mins < 1) return "ahora"
    if (mins < 60) return `hace ${mins} min`
    const hours = Math.floor(mins / 60)
    if (hours < 24) return `hace ${hours} h`
    const days = Math.floor(hours / 24)
    return `hace ${days} d`
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          aria-label={unreadCount > 0 ? `Notificaciones (${unreadCount} sin leer)` : "Notificaciones"}
          className="relative size-11 rounded-xl"
        >
          <Bell className="size-5" aria-hidden="true" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 max-w-[calc(100vw-2rem)] rounded-xl z-[100] p-0">
        <div className="flex items-center justify-between px-3 py-2.5 border-b">
          <p className="text-sm font-semibold">Notificaciones</p>
          {unreadCount > 0 && (
            <button
              onClick={handleMarkAllRead}
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <CheckCheck aria-hidden="true" className="h-3.5 w-3.5" /> Marcar todas como leídas
            </button>
          )}
        </div>

        {error && (
          <div className="px-3 py-2 text-xs text-destructive">
            <p role="alert">{error}</p>
            {notifications.length === 0 && (
              <button type="button" className="mt-1 underline" onClick={load}>Reintentar</button>
            )}
          </div>
        )}
        <div className="max-h-96 overflow-y-auto">
          {loading ? (
            <div role="status" className="flex items-center justify-center py-8">
              <span className="sr-only">Cargando notificaciones</span>
              <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : notifications.length === 0 ? (
            !error && <div className="py-8 text-center text-sm text-muted-foreground">Sin notificaciones</div>
          ) : (
            notifications.map((n) => (
              <button
                key={n.id}
                onClick={() => handleClickNotification(n)}
                className={`flex w-full flex-col items-start gap-0.5 px-3 py-2.5 text-left border-b last:border-b-0 hover:bg-muted/50 transition-colors ${
                  !n.readAt ? "bg-blue-50/60 dark:bg-blue-950/20" : ""
                }`}
              >
                <div className="flex w-full items-center gap-2">
                  {!n.readAt && <span className="h-1.5 w-1.5 rounded-full bg-blue-600 shrink-0" />}
                  {!n.readAt && <span className="sr-only">Sin leer</span>}
                  <p className="text-sm font-medium flex-1 truncate">{n.title}</p>
                  <span className="text-[10px] text-muted-foreground shrink-0">{timeAgo(n.createdAt)}</span>
                </div>
                {n.body && <p className="text-xs text-muted-foreground pl-3.5 truncate w-full">{n.body}</p>}
              </button>
            ))
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
