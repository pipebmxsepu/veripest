"use client"

import { useMemo, useRef } from "react"
import { ChevronLeft, ChevronRight, Phone, CheckCircle2, Clock } from "lucide-react"
import { cn } from "@/lib/utils"
import {
  startOfWeek, endOfWeek, startOfMonth, endOfMonth, startOfYear, endOfYear,
  parseISO, isWithinInterval,
} from "date-fns"

type ViewMode = "day" | "week" | "month" | "year" | "agenda"

interface CoordinationBarProps {
  services: any[]
  currentDate: Date
  viewMode: ViewMode
  selectedClient: string
  onClientSelect: (clientId: string) => void
  onClientDetail: (clientId: string) => void
}

const STATUS_ORDER: Record<string, number> = {
  pending: 0,
  sent: 1,
  confirmed: 2,
  not_needed: 3,
}

const STATUS_CONFIG: Record<string, { label: string; bg: string; text: string; border: string; dot: string }> = {
  pending:    { label: "Pendiente",    bg: "bg-amber-50 dark:bg-amber-950/30", text: "text-amber-800 dark:text-amber-300", border: "border-amber-300 dark:border-amber-700", dot: "#f59e0b" },
  sent:       { label: "Recordatorio", bg: "bg-orange-50 dark:bg-orange-950/30", text: "text-orange-800 dark:text-orange-300", border: "border-orange-300 dark:border-orange-700", dot: "#f97316" },
  confirmed:  { label: "Coordinado",   bg: "bg-green-50 dark:bg-green-950/30", text: "text-green-800 dark:text-green-300", border: "border-green-300 dark:border-green-700", dot: "#22c55e" },
  not_needed: { label: "Ok",           bg: "bg-muted", text: "text-muted-foreground", border: "border-border", dot: "#9ca3af" },
}

function getDateRange(date: Date, viewMode: ViewMode): { start: Date; end: Date } {
  switch (viewMode) {
    case "day":
      return { start: date, end: date }
    case "week":
    case "agenda":
      return { start: startOfWeek(date, { weekStartsOn: 1 }), end: endOfWeek(date, { weekStartsOn: 1 }) }
    case "month":
      return { start: startOfMonth(date), end: endOfMonth(date) }
    case "year":
      return { start: startOfYear(date), end: endOfYear(date) }
  }
}

export function CoordinationBar({ services, currentDate, viewMode, selectedClient, onClientSelect, onClientDetail }: CoordinationBarProps) {
  const scrollRef = useRef<HTMLDivElement>(null)

  const clientGroups = useMemo(() => {
    if (!services || services.length === 0) return []
    const range = getDateRange(currentDate, viewMode)
    const byClient = new Map<string, { id: string; name: string; worst: string; count: number }>()

    for (const svc of services) {
      if (!svc.scheduled_date) continue
      const d = parseISO(svc.scheduled_date)
      if (!isWithinInterval(d, { start: range.start, end: range.end })) continue

      const cid = svc.client_id
      const existing = byClient.get(cid)
      const status = svc.reminder_status || "pending"
      const order = STATUS_ORDER[status] ?? 0

      if (!existing) {
        byClient.set(cid, { id: cid, name: svc.client_name || "—", worst: status, count: 1 })
      } else {
        existing.count++
        if (order < (STATUS_ORDER[existing.worst] ?? 99)) {
          existing.worst = status
        }
      }
    }

    return Array.from(byClient.values()).sort((a, b) => {
      const orderDiff = (STATUS_ORDER[a.worst] ?? 99) - (STATUS_ORDER[b.worst] ?? 99)
      if (orderDiff !== 0) return orderDiff
      return a.name.localeCompare(b.name)
    })
  }, [services, currentDate, viewMode])

  const scroll = (dir: "left" | "right") => {
    const el = scrollRef.current
    if (!el) return
    el.scrollBy({ left: dir === "left" ? -300 : 300, behavior: "smooth" })
  }

  if (clientGroups.length === 0) return null

  const pendingCount = clientGroups.filter((c) => c.worst === "pending").length

  return (
    <div className="flex items-center gap-1 px-3 py-1.5 border-b bg-muted/30">
      {/* Label */}
      <div className="flex items-center gap-1 shrink-0 mr-1">
        {pendingCount > 0 ? (
          <Phone className="h-3.5 w-3.5 text-amber-500" />
        ) : (
          <CheckCircle2 className="h-3.5 w-3.5 text-muted-foreground" />
        )}
        <span className="text-[11px] font-medium text-muted-foreground whitespace-nowrap">
          {pendingCount > 0 ? `${pendingCount} pendiente${pendingCount > 1 ? "s" : ""}` : "Coordinado"}
        </span>
      </div>

      {/* Scroll left */}
      <button
        onClick={() => scroll("left")}
        className="shrink-0 h-6 w-6 flex items-center justify-center rounded text-muted-foreground hover:bg-background transition-colors"
        aria-label="Anterior"
      >
        <ChevronLeft className="h-3.5 w-3.5" />
      </button>

      {/* Client pills */}
      <div
        ref={scrollRef}
        className="flex gap-1.5 overflow-x-auto flex-1"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        {clientGroups.map((client) => {
          const cfg = STATUS_CONFIG[client.worst] || STATUS_CONFIG.pending
          const isActive = selectedClient === client.id

          return (
            <button
              key={client.id}
              onClick={() => onClientDetail(client.id)}
              className={cn(
                "shrink-0 flex items-center gap-1.5 rounded-md px-2 py-1 text-xs transition-colors border cursor-pointer",
                isActive
                  ? cfg.bg + " border-primary shadow-sm"
                  : cfg.bg + " " + cfg.border,
                isActive ? cfg.text : cfg.text,
              )}
              title={`${client.name} — ${cfg.label}`}
            >
              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: cfg.dot }} />
              <span className="font-medium whitespace-nowrap">{client.name}</span>
              {client.count > 1 && (
                <span className="opacity-60">({client.count})</span>
              )}
              {client.worst === "pending" && (
                <Clock className="h-3 w-3 shrink-0 opacity-60" />
              )}
            </button>
          )
        })}
      </div>

      {/* Scroll right */}
      <button
        onClick={() => scroll("right")}
        className="shrink-0 h-6 w-6 flex items-center justify-center rounded text-muted-foreground hover:bg-background transition-colors"
        aria-label="Siguiente"
      >
        <ChevronRight className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}
