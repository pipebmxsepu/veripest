"use client"

import React, { useMemo, useState, useRef, useEffect } from "react"
import Link from "next/link"
import {
  Clock,
  MapPin,
  ChevronRight,
  ChevronLeft,
  Package,
  CalendarDays,
  PlayCircle,
  CheckCircle2,
  TrendingUp,
  Star,
  Loader2,
} from "lucide-react"
import { PermissionRequestDialog } from "./permission-request-dialog"

interface TechnicianDashboardProps {
  technician: any
  todayServices: any[]
  upcomingServices: any[]
  metrics: any
  weekServices?: any[]
  stockSummary?: {
    lowStockProducts: number
    outOfStockProducts: number
    totalProducts: number
  } | null
  attendanceEnabled?: boolean
  refreshing?: boolean
}

const DAY_LABELS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]
const MONTH_NAMES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
]

function dateKey(y: number, m: number, d: number) {
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`
}

export function TechnicianDashboard({
  technician,
  todayServices,
  upcomingServices,
  metrics,
  weekServices = [],
  stockSummary,
  attendanceEnabled = false,
  refreshing = false,
}: TechnicianDashboardProps) {
  const firstName = technician?.full_name?.split(" ")[0] || "Técnico"

  const todayStr = useMemo(() => {
    const t = new Date()
    return dateKey(t.getFullYear(), t.getMonth(), t.getDate())
  }, [])

  const [selectedDate, setSelectedDate] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const saved = sessionStorage.getItem("tech_selectedDate")
      if (saved) return saved
    }
    return todayStr
  })

  const handleSelectDate = (d: string) => {
    setSelectedDate(d)
    sessionStorage.setItem("tech_selectedDate", d)
  }

  const todayDate = new Date()
  const [calMonth, setCalMonth] = useState(todayDate.getMonth())
  const [calYear, setCalYear] = useState(todayDate.getFullYear())

  // Dynamic calendar rows: 5 or 6 based on month
  const calendarDays = useMemo(() => {
    const firstDay = new Date(calYear, calMonth, 1)
    const lastDay = new Date(calYear, calMonth + 1, 0)
    const daysInMonth = lastDay.getDate()

    let startOffset = firstDay.getDay() - 1
    if (startOffset < 0) startOffset = 6

    const totalCells = startOffset + daysInMonth
    const rows = totalCells <= 35 ? 5 : 6
    const targetCells = rows * 7

    const days: { date: Date; key: string; day: number; isCurrentMonth: boolean }[] = []

    for (let i = startOffset - 1; i >= 0; i--) {
      const d = new Date(calYear, calMonth, -i)
      days.push({ date: d, key: dateKey(d.getFullYear(), d.getMonth(), d.getDate()), day: d.getDate(), isCurrentMonth: false })
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(calYear, calMonth, d)
      days.push({ date, key: dateKey(calYear, calMonth, d), day: d, isCurrentMonth: true })
    }

    const remaining = targetCells - days.length
    for (let d = 1; d <= remaining; d++) {
      const date = new Date(calYear, calMonth + 1, d)
      days.push({ date, key: dateKey(date.getFullYear(), date.getMonth(), d), day: d, isCurrentMonth: false })
    }

    return days
  }, [calMonth, calYear])

  const todayCellRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (todayCellRef.current) {
      todayCellRef.current.scrollIntoView({ block: "nearest", behavior: "smooth" })
    }
  }, [])

  const { allServices, countByDate, statusByDate, totalThisWeek, completedThisWeek } = useMemo(() => {
    const raw = [...weekServices, ...todayServices, ...upcomingServices]
    const seen = new Set<string>()
    const all: typeof raw = []
    for (const s of raw) {
      if (!seen.has(s.id)) {
        seen.add(s.id)
        all.push(s)
      }
    }
    const counts: Record<string, number> = {}
    const statuses: Record<string, "completed" | "in_progress" | "pending" | "cancelled"> = {}
    // Priority: cancelled > pending/in_progress > completed
    const priority: Record<string, number> = { cancelled: 3, pending: 2, in_progress: 2, completed: 1 }
    for (const s of all) {
      const d = s.scheduled_date?.slice(0, 10)
      if (!d) continue
      counts[d] = (counts[d] || 0) + 1
      const st = s.status || "pending"
      if (!statuses[d] || (priority[st] || 0) > (priority[statuses[d]] || 0)) {
        statuses[d] = st as any
      }
    }
    return {
      allServices: all,
      countByDate: counts,
      statusByDate: statuses,
      totalThisWeek: Object.values(counts).reduce((a, b) => a + b, 0),
      completedThisWeek: all.filter((s) => s.status === "completed").length,
    }
  }, [weekServices, todayServices, upcomingServices])

  // Stats: count by calendar MONTH (matching the visible calendar), not just today
  const monthServices = useMemo(() => {
    const monthPrefix = `${calYear}-${String(calMonth + 1).padStart(2, "0")}`
    return allServices.filter((s) => s.scheduled_date?.slice(0, 7) === monthPrefix)
  }, [allServices, calMonth, calYear])

  const pendingServices = useMemo(() => monthServices.filter((s) => s.status === "scheduled" || s.status === "confirmed" || s.status === "pending_validation"), [monthServices])
  const inProgressServices = useMemo(() => monthServices.filter((s) => s.status === "in_progress"), [monthServices])
  const completedServices = useMemo(() => monthServices.filter((s) => s.status === "completed" || s.status === "validated"), [monthServices])

  const selectedDayServices = useMemo(() => {
    return allServices.filter((s) => s.scheduled_date?.slice(0, 10) === selectedDate)
  }, [allServices, selectedDate])

  const selectedDayLabel = useMemo(() => {
    const [y, m, d] = selectedDate.split("-").map(Number)
    const date = new Date(y, m - 1, d)
    return date.toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long" })
  }, [selectedDate])

  const navigateMonth = (dir: number) => {
    setCalMonth((prev) => {
      const next = prev + dir
      if (next < 0) { setCalYear((y) => y - 1); return 11 }
      if (next > 11) { setCalYear((y) => y + 1); return 0 }
      return next
    })
  }

  const onTimeRate =
    metrics?.total_services_completed > 0
      ? Math.round(((metrics?.services_on_time || 0) / metrics.total_services_completed) * 100)
      : null

  return (
    <div className="min-h-screen bg-[#f5f5f0]">
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="bg-[#1b263b] px-5 pt-8 pb-5">
        <div className="max-w-lg mx-auto">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-white text-2xl font-bold leading-tight">Hola, {firstName}</h1>
              <p className="text-white/50 text-sm mt-0.5 capitalize">
                {new Date().toLocaleDateString("es-CL", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
              </p>
            </div>
          </div>

          {/* Stat pills */}
          <div className="flex gap-2 mt-5">
            <StatPill label="Pendientes" value={pendingServices.length} color="text-white" />
            <StatPill label="En curso" value={inProgressServices.length} color="text-amber-400" accent />
            <StatPill label="Listos" value={completedServices.length} color="text-[#3a3a5c]" />
          </div>
        </div>
      </div>

      {/* ── Calendar ────────────────────────────────────────────────────── */}
      <div className="max-w-lg mx-auto px-4 -mt-1">
        <div className="bg-[#1b263b] rounded-2xl p-3 mt-3">
          {/* Month nav */}
          <div className="flex items-center justify-between mb-2.5">
            <button type="button" onClick={() => navigateMonth(-1)} className="p-1.5 rounded-lg hover:bg-white/10 transition-colors">
              <ChevronLeft className="h-4 w-4 text-white/60" />
            </button>
            <p className="text-white/60 text-xs font-semibold tracking-wide uppercase">
              {MONTH_NAMES[calMonth]} {calYear}
            </p>
            <button type="button" onClick={() => navigateMonth(1)} className="p-1.5 rounded-lg hover:bg-white/10 transition-colors">
              <ChevronRight className="h-4 w-4 text-white/60" />
            </button>
          </div>

          {/* Day labels */}
          <div className="grid grid-cols-7 gap-1 mb-1">
            {DAY_LABELS.map((label) => (
              <div key={label} className="text-center text-[9px] text-white/30 font-medium py-0.5">
                {label}
              </div>
            ))}
          </div>

          {/* Calendar grid */}
          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map((cell, i) => {
              const count = countByDate[cell.key] || 0
              const status = statusByDate[cell.key]
              const isToday = cell.key === todayStr
              const isSelected = cell.key === selectedDate && !isToday
              const dotColor = status === "completed" ? "bg-green-500"
                : status === "cancelled" ? "bg-red-500"
                : "bg-amber-500"
              return (
                <button
                  key={i}
                  ref={isToday ? todayCellRef : undefined}
                  type="button"
                  onClick={() => handleSelectDate(cell.key)}
                  className="flex flex-col items-center py-0.5 focus:outline-none"
                >
                  <div
                    className={`relative w-8 h-8 rounded-lg flex items-center justify-center text-xs font-semibold transition-all
                      ${isToday ? "bg-[#3a3a5c] text-white" : isSelected ? "bg-white/20 text-white ring-1 ring-white/40" : cell.isCurrentMonth ? (count > 0 ? "bg-white/15 text-white" : "bg-white/5 text-white/30") : "text-white/15"}`}
                  >
                    {cell.day}
                  </div>
                  {count > 0 && cell.isCurrentMonth && (
                    <span className={`mt-0.5 min-w-[14px] h-[14px] rounded-full ${dotColor} text-white text-[8px] font-bold flex items-center justify-center px-0.5 leading-none`}>
                      {count}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* ── Content ──────────────────────────────────────────────────────── */}
      <div className="max-w-lg mx-auto px-4 pt-4 space-y-4">
        {/* Refresh indicator */}
        {refreshing && (
          <div className="flex items-center justify-center gap-2 py-1.5 text-xs text-amber-600">
            <Loader2 className="h-3 w-3 animate-spin" />
            Actualizando...
          </div>
        )}
        {/* In-progress banner */}
        <div className="pb-1">
        {inProgressServices
          .filter((s) => s.scheduled_date?.slice(0, 10) === selectedDate)
          .map((service) => (
          <Link key={service.id} href={`/tecnico/service/${service.id}`}>
            <div className="flex items-center gap-3 bg-amber-500 rounded-2xl px-4 py-4 shadow-md active:scale-[0.98] transition-transform">
              <div className="bg-white/20 rounded-full p-2 flex-shrink-0">
                <PlayCircle className="h-5 w-5 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-white text-[10px] font-semibold uppercase tracking-wider mb-0.5">
                  Servicio en curso
                </p>
                <p className="text-white font-semibold text-sm truncate">
                  {service.client?.client_name}
                </p>
                <p className="text-white/80 text-xs truncate">{service.location?.location_name}</p>
              </div>
              <ChevronRight className="h-5 w-5 text-white flex-shrink-0" />
            </div>
          </Link>
        ))}
        </div>

        {/* Permission request button */}
        {attendanceEnabled && (
          <div className="flex justify-end">
            <PermissionRequestDialog />
          </div>
        )}

        {/* Selected day services */}
        {(() => {
          const isViewingOtherDay = selectedDate !== todayStr
          const inProgressToday = inProgressServices.filter(
            (s) => s.scheduled_date?.slice(0, 10) === selectedDate
          )
          const otherServices = selectedDayServices.filter((s) => s.status !== "in_progress")
          const showTitle = isViewingOtherDay || otherServices.length > 0 || selectedDayServices.length === 0

          if (!showTitle) return null

          return (
            <section className="mt-2">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-[#1b263b] font-semibold text-base">
                  {isViewingOtherDay
                    ? `Servicios del ${selectedDayLabel}`
                    : "Otros servicios del día"}
                </h2>
                {otherServices.length > 0 && (
                  <span className="text-xs text-[#1b263b]/40">
                    {otherServices.length} otro{otherServices.length !== 1 ? "s" : ""}
                  </span>
                )}
              </div>

              {selectedDayServices.length === 0 ? (
                <EmptyServiceCard isToday={selectedDate === todayStr} />
              ) : otherServices.length === 0 ? (
                <EmptyServiceCard isToday={selectedDate === todayStr} variant="all-in-progress" />
              ) : (
                <div className="space-y-2">
                  {otherServices.map((service) => (
                    <ServiceCard key={service.id} service={service} />
                  ))}
                </div>
              )}
            </section>
          )
        })()}

        {/* Performance */}
        <section>
          <h2 className="text-[#1b263b] font-semibold text-base mb-3">Mi desempeño</h2>
          <div className="grid grid-cols-2 gap-3">
            <MetricTile
              icon={<CalendarDays className="h-4 w-4 text-[#1b263b]/30" />}
              value={totalThisWeek}
              label="Esta semana"
              sub={`${completedThisWeek} de ${totalThisWeek} completados`}
            />
            <MetricTile
              icon={<TrendingUp className="h-4 w-4 text-[#1b263b]/30" />}
              value={metrics?.total_services_completed ?? 0}
              label="Total histórico"
              sub="servicios completados"
            />
            <MetricTile
              icon={<CheckCircle2 className="h-4 w-4 text-[#3a3a5c]/60" />}
              value={onTimeRate !== null ? `${onTimeRate}%` : "--"}
              label="A tiempo"
              sub="puntualidad del mes"
            />
            <MetricTile
              icon={<Star className="h-4 w-4 text-amber-400/60" />}
              value={metrics?.client_satisfaction_score > 0 ? metrics.client_satisfaction_score.toFixed(1) : "--"}
              label="Calificación"
              sub="satisfacción del cliente"
            />
          </div>
        </section>

        {/* Mi Bodega button */}
        <Link href="/tecnico/stock">
          <div className="bg-[#1b263b] rounded-2xl px-5 py-4 flex items-center gap-4 shadow-md active:scale-[0.98] transition-transform">
            <div className="bg-white/10 rounded-xl p-2.5">
              <Package className="h-6 w-6 text-white" />
            </div>
            <div className="flex-1">
              <p className="text-white font-semibold text-base">Mi Bodega</p>
              <p className="text-white/50 text-xs">
                {stockSummary
                  ? stockSummary.outOfStockProducts > 0
                    ? `${stockSummary.outOfStockProducts} sin stock, ${stockSummary.lowStockProducts} bajo`
                    : stockSummary.lowStockProducts > 0
                      ? `${stockSummary.lowStockProducts} productos con stock bajo`
                      : `${stockSummary.totalProducts} productos disponibles`
                  : "Stock disponible"}
              </p>
            </div>
            {stockSummary && stockSummary.lowStockProducts > 0 && (
              <span className="bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1">
                {stockSummary.lowStockProducts}
              </span>
            )}
            <ChevronRight className="h-5 w-5 text-white/40" />
          </div>
        </Link>
      </div>


    </div>
  )
}

// ── sub-components ────────────────────────────────────────────────────────────

function StatPill({
  label,
  value,
  color,
  accent,
}: {
  label: string
  value: number
  color: string
  accent?: boolean
}) {
  return (
    <div
      className={`flex-1 rounded-xl px-3 py-2.5 text-center ${
        accent ? "bg-amber-500/20" : "bg-white/10"
      }`}
    >
      <p className={`text-2xl font-bold leading-none ${color}`}>{value}</p>
      <p className="text-white/50 text-[10px] mt-1">{label}</p>
    </div>
  )
}

function ServiceCard({ service }: { service: any }) {
  const statusMap: Record<string, { label: string; dot: string }> = {
    scheduled:  { label: "Programado",  dot: "bg-blue-400" },
    confirmed:  { label: "Confirmado",  dot: "bg-blue-500" },
    completed:  { label: "Completado",  dot: "bg-[#3a3a5c]" },
    cancelled:  { label: "Cancelado",   dot: "bg-red-400" },
    in_progress:{ label: "En curso",    dot: "bg-amber-400" },
  }
  const cfg = statusMap[service.status] ?? statusMap.scheduled

  return (
    <Link href={`/tecnico/service/${service.id}`}>
      <div className="bg-white rounded-2xl px-4 py-4 flex items-center gap-3 shadow-sm active:scale-[0.98] transition-transform border border-transparent hover:border-[#1b263b]/10">
        <span className={`flex-shrink-0 h-2.5 w-2.5 rounded-full ${cfg.dot}`} />
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-[#1b263b] text-sm truncate">
            {service.client?.client_name}
          </p>
          <p className="text-xs text-[#1b263b]/50 truncate">{service.location?.location_name}</p>
          <div className="flex items-center gap-3 mt-1.5">
            {service.scheduled_time && (
              <span className="flex items-center gap-1 text-[10px] text-[#1b263b]/40">
                <Clock className="h-3 w-3" />
                {service.scheduled_time}
              </span>
            )}
            {service.location?.address && (
              <span className="flex items-center gap-1 text-[10px] text-[#1b263b]/40 truncate">
                <MapPin className="h-3 w-3 flex-shrink-0" />
                <span className="truncate">{service.location.address}</span>
              </span>
            )}
          </div>
        </div>
        <div className="flex-shrink-0 text-right">
          <span className="inline-block text-[10px] font-medium text-[#1b263b]/50 bg-[#1b263b]/5 rounded-full px-2 py-0.5">
            {cfg.label}
          </span>
          <ChevronRight className="h-4 w-4 text-[#1b263b]/30 mt-1 ml-auto" />
        </div>
      </div>
    </Link>
  )
}

function EmptyServiceCard({ isToday = true, variant }: { isToday?: boolean; variant?: "default" | "all-in-progress" }) {
  if (variant === "all-in-progress") {
    return (
      <div className="bg-white rounded-2xl px-4 py-6 text-center shadow-sm">
        <CheckCircle2 className="h-8 w-8 text-amber-500/40 mx-auto mb-2" />
        <p className="text-sm font-medium text-[#1b263b]/60">
          Todos los servicios están en curso
        </p>
        <p className="text-xs text-[#1b263b]/30 mt-1">
          Completa los servicios activos para ver más detalles
        </p>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-2xl px-4 py-10 text-center shadow-sm">
      <div className="w-14 h-14 rounded-full bg-[#3a3a5c]/5 flex items-center justify-center mx-auto mb-3">
        <CalendarDays className="h-7 w-7 text-[#3a3a5c]/30" />
      </div>
      <p className="text-sm font-medium text-[#1b263b]/60">
        {isToday ? "Sin servicios programados para hoy" : "Sin servicios para este día"}
      </p>
      <p className="text-xs text-[#1b263b]/30 mt-1">
        {isToday ? "Disfruta tu día libre" : "Selecciona otro día en el calendario"}
      </p>
    </div>
  )
}

function MetricTile({
  value,
  label,
  sub,
  icon,
}: {
  value: string | number
  label: string
  sub?: string
  icon?: React.ReactNode
}) {
  return (
    <div className="bg-white rounded-2xl px-4 py-4 shadow-sm">
      {icon && <div className="mb-2">{icon}</div>}
      <p className="text-2xl font-bold text-[#1b263b] leading-none">{value}</p>
      <p className="text-xs font-medium text-[#1b263b]/60 mt-1">{label}</p>
      {sub && <p className="text-[10px] text-[#1b263b]/30 mt-0.5">{sub}</p>}
    </div>
  )
}
