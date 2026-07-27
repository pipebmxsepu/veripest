"use client"

import React, { useMemo } from "react"
import Link from "next/link"
import {
  Clock,
  MapPin,
  ChevronRight,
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

  // Current date string for highlighting today in week grid
  const todayStr = useMemo(() => {
    const t = new Date()
    return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`
  }, [])

  // Week grid: Monday–Sunday of current week
  const weekDays = useMemo(() => {
    const today = new Date()
    const dayOfWeek = today.getDay()
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today)
      d.setDate(today.getDate() + mondayOffset + i)
      return d
    })
  }, [])
  const DAY_LABELS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]

  // All services this week (combine today + upcoming + weekServices prop)
  const { allWeekServices, countByDate, totalThisWeek, completedThisWeek } = useMemo(() => {
    const all = [...weekServices, ...todayServices, ...upcomingServices]
    const counts: Record<string, number> = {}
    for (const s of all) {
      const d = s.scheduled_date?.slice(0, 10)
      if (d) counts[d] = (counts[d] || 0) + 1
    }
    return {
      allWeekServices: all,
      countByDate: counts,
      totalThisWeek: Object.values(counts).reduce((a, b) => a + b, 0),
      completedThisWeek: all.filter((s) => s.status === "completed").length,
    }
  }, [weekServices, todayServices, upcomingServices])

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

          {/* Week mini-grid */}
          <div className="mt-5 bg-white/8 rounded-2xl p-3">
            <p className="text-white/40 text-[10px] uppercase tracking-widest mb-2.5">Semana actual</p>
            <div className="grid grid-cols-7 gap-1">
              {weekDays.map((d, i) => {
                const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
                const count = countByDate[key] || 0
                const isToday = key === todayStr
                return (
                  <div key={i} className="flex flex-col items-center gap-1">
                    <span className={`text-[10px] ${isToday ? "text-[#52b788] font-bold" : "text-white/40"}`}>
                      {DAY_LABELS[i]}
                    </span>
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-semibold
                        ${isToday ? "bg-[#52b788] text-white" : count > 0 ? "bg-white/15 text-white" : "bg-white/5 text-white/20"}`}
                    >
                      {count > 0 ? count : d.getDate()}
                    </div>
                    {count > 0 && !isToday && (
                      <span className="h-1 w-1 rounded-full bg-white/30" />
                    )}
                  </div>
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

        {/* ── Servicios de hoy ─────────────────────────────────────────── */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[#1b263b] font-semibold text-base">Servicios de hoy</h2>
            <span className="text-xs text-[#1b263b]/40">
              {todayServices.filter((s) => s.status !== "in_progress").length} servicio(s)
            </span>
          </div>

          {todayServices.filter((s) => s.status !== "in_progress").length === 0 &&
          inProgressServices.length === 0 ? (
            <EmptyServiceCard />
          ) : (
            <div className="space-y-2">
              {todayServices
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
          <div className="grid grid-cols-2 gap-3">
            <ActionTile
              href="/tecnico/stock"
              icon={<Package className="h-7 w-7" />}
              label="Mi Bodega"
              sublabel="Stock disponible"
              color="bg-[#1b263b]"
            />
            <ActionTile
              href="#proximos"
              icon={<CalendarDays className="h-7 w-7" />}
              label="Próximos"
              sublabel={`${upcomingServices.length} esta semana`}
              color="bg-[#2d6a4f]"
              scroll
            />
          </div>
        </section>

        {/* ── Upcoming services ────────────────────────────────────────── */}
        {upcomingServices.length > 0 && (
          <section id="proximos">
            <h2 className="text-[#1b263b] font-semibold text-base mb-3">Esta semana</h2>
            <div className="space-y-2">
              {upcomingServices.slice(0, 5).map((service) => (
                <div
                  key={service.id}
                  className="bg-white rounded-2xl px-4 py-3 flex items-center gap-3 shadow-sm"
                >
                  <div className="flex-shrink-0 bg-[#1b263b]/5 rounded-lg p-2">
                    <CalendarDays className="h-4 w-4 text-[#1b263b]/50" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[#1b263b] truncate">
                      {service.client?.client_name}
                    </p>
                    <p className="text-xs text-[#1b263b]/50 truncate">{service.location?.location_name}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-sm font-semibold text-[#1b263b]">
                      {new Date(service.scheduled_date + "T12:00:00").toLocaleDateString("es-CL", {
                        day: "numeric",
                        month: "short",
                      })}
                    </p>
                    {service.scheduled_time && (
                      <p className="text-xs text-[#1b263b]/40">{service.scheduled_time}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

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
        {/* Status dot */}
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

function EmptyServiceCard() {
  return (
    <div className="bg-white rounded-2xl px-4 py-8 text-center shadow-sm">
      <CheckCircle2 className="h-10 w-10 text-[#52b788]/50 mx-auto mb-2" />
      <p className="text-sm font-medium text-[#1b263b]/50">Sin servicios programados para hoy</p>
    </div>
  )
}

function ActionTile({
  href,
  icon,
  label,
  sublabel,
  color,
  scroll,
}: {
  href: string
  icon: React.ReactNode
  label: string
  sublabel: string
  color: string
  scroll?: boolean
}) {
  const inner = (
    <div
      className={`${color} rounded-2xl px-4 py-5 flex flex-col gap-3 shadow-md active:scale-[0.97] transition-transform min-h-[110px]`}
    >
      <div className="text-white/70">{icon}</div>
      <div>
        <p className="text-white font-semibold text-base leading-tight">{label}</p>
        <p className="text-white/50 text-xs mt-0.5">{sublabel}</p>
      </div>
    </div>
  )

  if (scroll) {
    return (
      <button
        type="button"
        className="text-left"
        onClick={() => document.getElementById("proximos")?.scrollIntoView({ behavior: "smooth" })}
      >
        {inner}
      </button>
    )
  }

  return <Link href={href}>{inner}</Link>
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
