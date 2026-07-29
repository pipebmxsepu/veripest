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
  Wrench,
  TrendingUp,
  Star,
} from "lucide-react"

interface TechnicianDashboardProps {
  technician: any
  todayServices: any[]
  upcomingServices: any[]
  metrics: any
  weekServices?: any[]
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
}: TechnicianDashboardProps) {
  const pendingServices = useMemo(() => todayServices.filter(
    (s) => s.status === "scheduled" || s.status === "confirmed",
  ), [todayServices])
  const inProgressServices = useMemo(() => todayServices.filter((s) => s.status === "in_progress"), [todayServices])
  const completedServices = useMemo(() => todayServices.filter((s) => s.status === "completed"), [todayServices])

  const firstName = technician?.full_name?.split(" ")[0] || "Técnico"

  // Today string
  const todayStr = useMemo(() => {
    const t = new Date()
    return dateKey(t.getFullYear(), t.getMonth(), t.getDate())
  }, [])

  // Selected day (defaults to today)
  const [selectedDate, setSelectedDate] = useState<string>(todayStr)

  // Calendar month navigation
  const today = new Date()
  const [calMonth, setCalMonth] = useState(today.getMonth())
  const [calYear, setCalYear] = useState(today.getFullYear())

  // Generate calendar grid days
  const calendarDays = useMemo(() => {
    const firstDay = new Date(calYear, calMonth, 1)
    const lastDay = new Date(calYear, calMonth + 1, 0)
    const daysInMonth = lastDay.getDate()

    // Monday-based offset (0=Mon, 6=Sun)
    let startOffset = firstDay.getDay() - 1
    if (startOffset < 0) startOffset = 6

    const days: { date: Date; key: string; day: number; isCurrentMonth: boolean }[] = []

    // Padding days from previous month
    for (let i = startOffset - 1; i >= 0; i--) {
      const d = new Date(calYear, calMonth, -i)
      days.push({ date: d, key: dateKey(d.getFullYear(), d.getMonth(), d.getDate()), day: d.getDate(), isCurrentMonth: false })
    }

    // Current month days
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(calYear, calMonth, d)
      days.push({ date, key: dateKey(calYear, calMonth, d), day: d, isCurrentMonth: true })
    }

    // Padding days from next month to complete the grid (always show 6 rows = 42 cells)
    const remaining = 42 - days.length
    for (let d = 1; d <= remaining; d++) {
      const date = new Date(calYear, calMonth + 1, d)
      days.push({ date, key: dateKey(date.getFullYear(), date.getMonth(), d), day: d, isCurrentMonth: false })
    }

    return days
  }, [calMonth, calYear])

  // Scroll to today on mount
  const todayCellRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (todayCellRef.current) {
      todayCellRef.current.scrollIntoView({ block: "nearest", behavior: "smooth" })
    }
  }, [])

  // All services (combine all sources)
  const { allServices, countByDate, totalThisWeek, completedThisWeek } = useMemo(() => {
    const all = [...weekServices, ...todayServices, ...upcomingServices]
    const counts: Record<string, number> = {}
    for (const s of all) {
      const d = s.scheduled_date?.slice(0, 10)
      if (d) counts[d] = (counts[d] || 0) + 1
    }
    return {
      allServices: all,
      countByDate: counts,
      totalThisWeek: Object.values(counts).reduce((a, b) => a + b, 0),
      completedThisWeek: all.filter((s) => s.status === "completed").length,
    }
  }, [weekServices, todayServices, upcomingServices])

  // Services for the selected day
  const selectedDayServices = useMemo(() => {
    return allServices.filter((s) => s.scheduled_date?.slice(0, 10) === selectedDate)
  }, [allServices, selectedDate])

  // Formatted label for selected day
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
    <div className="min-h-screen bg-[#f5f5f0] pb-24">
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="bg-[#1b263b] px-5 pt-8 pb-6">
        <div className="max-w-lg mx-auto">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-white/50 text-xs uppercase tracking-widest mb-1">VeriPest Técnico</p>
              <h1 className="text-white text-2xl font-bold leading-tight">Hola, {firstName}</h1>
              <p className="text-white/50 text-sm mt-0.5 capitalize">
                {new Date().toLocaleDateString("es-CL", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
              </p>
            </div>
            <div className="bg-white/10 rounded-full p-3 mt-1">
              <Wrench className="h-5 w-5 text-white" />
            </div>
          </div>

          {/* Stat pills */}
          <div className="flex gap-2 mt-5">
            <StatPill label="Pendientes" value={pendingServices.length} color="text-white" />
            <StatPill label="En curso" value={inProgressServices.length} color="text-amber-400" accent />
            <StatPill label="Listos" value={completedServices.length} color="text-[#52b788]" />
          </div>

          {/* Month calendar */}
          <div className="mt-5 bg-white/8 rounded-2xl p-3">
            {/* Month nav */}
            <div className="flex items-center justify-between mb-2.5">
              <button type="button" onClick={() => navigateMonth(-1)} className="p-1 rounded-lg hover:bg-white/10 transition-colors">
                <ChevronLeft className="h-4 w-4 text-white/60" />
              </button>
              <p className="text-white/60 text-xs font-semibold tracking-wide uppercase">
                {MONTH_NAMES[calMonth]} {calYear}
              </p>
              <button type="button" onClick={() => navigateMonth(1)} className="p-1 rounded-lg hover:bg-white/10 transition-colors">
                <ChevronRight className="h-4 w-4 text-white/60" />
              </button>
            </div>

            {/* Day labels */}
            <div className="grid grid-cols-7 gap-0.5 mb-1">
              {DAY_LABELS.map((label) => (
                <div key={label} className="text-center text-[9px] text-white/30 font-medium py-0.5">
                  {label}
                </div>
              ))}
            </div>

            {/* Calendar grid */}
            <div className="grid grid-cols-7 gap-0.5">
              {calendarDays.map((cell, i) => {
                const count = countByDate[cell.key] || 0
                const isToday = cell.key === todayStr
                const isSelected = cell.key === selectedDate && !isToday
                return (
                  <button
                    key={i}
                    ref={isToday ? todayCellRef : undefined}
                    type="button"
                    onClick={() => setSelectedDate(cell.key)}
                    className="flex flex-col items-center py-1 focus:outline-none"
                  >
                    <div
                      className={`relative w-7 h-7 rounded-lg flex items-center justify-center text-xs font-semibold transition-all
                        ${isToday ? "bg-[#52b788] text-white" : isSelected ? "bg-white/20 text-white ring-1 ring-white/40" : cell.isCurrentMonth ? (count > 0 ? "bg-white/15 text-white" : "bg-white/5 text-white/25") : "text-white/10"}`}
                    >
                      {cell.day}
                      {count > 0 && cell.isCurrentMonth && (
                        <span className="absolute -top-1 -right-1 min-w-[14px] h-[14px] rounded-full bg-amber-500 text-white text-[8px] font-bold flex items-center justify-center px-0.5 leading-none">
                          {count}
                        </span>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 pt-5 space-y-4">
        {/* ── In-progress banner — always first ───────────────────────── */}
        {inProgressServices.map((service) => (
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

        {/* ── Servicios del día seleccionado ──────────────────────────── */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[#1b263b] font-semibold text-base capitalize">
              {selectedDate === todayStr ? "Servicios de hoy" : `Servicios del ${selectedDayLabel}`}
            </h2>
            <span className="text-xs text-[#1b263b]/40">
              {selectedDayServices.filter((s) => s.status !== "in_progress").length} servicio(s)
            </span>
          </div>

          {selectedDayServices.filter((s) => s.status !== "in_progress").length === 0 &&
          (selectedDate === todayStr ? inProgressServices.length === 0 : true) ? (
            <EmptyServiceCard isToday={selectedDate === todayStr} />
          ) : (
            <div className="space-y-2">
              {selectedDayServices
                .filter((s) => s.status !== "in_progress")
                .map((service) => (
                  <ServiceCard key={service.id} service={service} />
                ))}
            </div>
          )}
        </section>

        {/* ── Quick actions ────────────────────────────────────────────── */}
        <section>
          <h2 className="text-[#1b263b] font-semibold text-base mb-3">Acciones rápidas</h2>
          <div className="grid grid-cols-1 gap-3">
            <ActionTile
              href="/tecnico/stock"
              icon={<Package className="h-7 w-7" />}
              label="Mi Bodega"
              sublabel="Stock disponible"
              color="bg-[#1b263b]"
            />
          </div>
        </section>

        {/* ── Performance ──────────────────────────────────────────────── */}
        <section>
          <h2 className="text-[#1b263b] font-semibold text-base mb-3">Mi desempeño</h2>
          <div className="grid grid-cols-2 gap-3">
            <MetricTile
              icon={<CalendarDays className="h-4 w-4 text-[#1b263b]/30" />}
              value={totalThisWeek}
              label="Esta semana"
              sub={`${completedThisWeek} completados`}
            />
            <MetricTile
              icon={<TrendingUp className="h-4 w-4 text-[#1b263b]/30" />}
              value={metrics?.total_services_completed ?? 0}
              label="Total histórico"
              sub="completados"
            />
            {onTimeRate !== null && (
              <MetricTile
                icon={<CheckCircle2 className="h-4 w-4 text-[#52b788]/60" />}
                value={`${onTimeRate}%`}
                label="A tiempo"
                sub="puntualidad"
              />
            )}
            {metrics?.client_satisfaction_score > 0 && (
              <MetricTile
                icon={<Star className="h-4 w-4 text-amber-400/60" />}
                value={metrics.client_satisfaction_score.toFixed(1)}
                label="Calificación"
                sub="satisfacción"
              />
            )}
          </div>
        </section>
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
    completed:  { label: "Completado",  dot: "bg-[#52b788]" },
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

function EmptyServiceCard({ isToday = true }: { isToday?: boolean }) {
  return (
    <div className="bg-white rounded-2xl px-4 py-8 text-center shadow-sm">
      <CheckCircle2 className="h-10 w-10 text-[#52b788]/50 mx-auto mb-2" />
      <p className="text-sm font-medium text-[#1b263b]/50">
        {isToday ? "Sin servicios programados para hoy" : "Sin servicios para este día"}
      </p>
    </div>
  )
}

function ActionTile({
  href,
  icon,
  label,
  sublabel,
  color,
}: {
  href: string
  icon: React.ReactNode
  label: string
  sublabel: string
  color: string
}) {
  return (
    <Link href={href}>
      <div
        className={`${color} rounded-2xl px-4 py-5 flex items-center gap-4 shadow-md active:scale-[0.97] transition-transform`}
      >
        <div className="text-white/70">{icon}</div>
        <div>
          <p className="text-white font-semibold text-base leading-tight">{label}</p>
          <p className="text-white/50 text-xs mt-0.5">{sublabel}</p>
        </div>
      </div>
    </Link>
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
