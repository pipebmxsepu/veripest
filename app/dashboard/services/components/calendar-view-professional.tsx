"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Calendar } from "@/components/ui/calendar"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"
import {
  format,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  addWeeks,
  subWeeks,
  addDays,
  subDays,
  addMonths,
  subMonths,
  addYears,
  subYears,
  startOfMonth,
  endOfMonth,
  startOfYear,
  endOfYear,
  eachMonthOfInterval,
  isSameDay,
  isSameMonth,
  isSameYear,
  parseISO,
  isToday,
  getHours,
  getMinutes,
  isAfter,
  isBefore,
  startOfDay,
  compareAsc,
} from "date-fns"
import { es } from "date-fns/locale"
import {
  ChevronLeft,
  ChevronRight,
  Menu,
  Clock,
  User,
  MapPin,
  Loader2,
  ChevronDown,
} from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  DndContext,
  type DragEndEvent,
  DragOverlay,
  type DragStartEvent,
  useDraggable,
  useDroppable,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core"
import { ServiceDetailDialog } from "./service-detail-dialog"
import { getScheduledServices, updateServiceSchedule } from "@/actions/services"
import { getTechnicians } from "@/actions/users"
import { useToast } from "@/hooks/use-toast"

// ─── Constants ──────────────────────────────────────────────────────────────

const HOUR_HEIGHT = 60 // px per hour — matches Google Calendar density
const START_HOUR = 0
const END_HOUR = 24

const TECH_COLORS = [
  "#3b82f6", // blue
  "#f97316", // orange
  "#8b5cf6", // violet
  "#ec4899", // pink
  "#14b8a6", // teal
  "#eab308", // yellow
  "#ef4444", // red
  "#22c55e", // green
]

const STATUS_CONFIG: Record<string, { label: string; bg: string; text: string; dot: string }> = {
  scheduled:          { label: "Planificado",   bg: "bg-blue-100",   text: "text-blue-800",   dot: "#3b82f6" },
  in_progress:        { label: "En Progreso",   bg: "bg-orange-100", text: "text-orange-800", dot: "#f97316" },
  pending_validation: { label: "Por Validar",   bg: "bg-violet-100", text: "text-violet-800", dot: "#8b5cf6" },
  completed:          { label: "Finalizado",    bg: "bg-green-100",  text: "text-green-800",  dot: "#16a34a" },
  cancelled:          { label: "Cancelado",     bg: "bg-gray-100",   text: "text-gray-600",   dot: "#6b7280" },
}

const VIEW_LABELS: Record<ViewMode, string> = {
  day: "Día",
  week: "Semana",
  month: "Mes",
  year: "Año",
  agenda: "Agenda",
}

type ViewMode = "day" | "week" | "month" | "year" | "agenda"

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getClientName(service: any) {
  return (
    service.clients?.fantasy_name ||
    service.clients?.business_name ||
    service.clients?.client_name ||
    service.client_name ||
    "Sin cliente"
  )
}

function getStatusDot(status: string) {
  return STATUS_CONFIG[status]?.dot ?? "#6b7280"
}

function getStatusLabel(status: string) {
  return STATUS_CONFIG[status]?.label ?? status
}

function getTechColor(technicians: any[], techId: string) {
  const idx = technicians.findIndex((t) => t.id === techId)
  return TECH_COLORS[idx >= 0 ? idx % TECH_COLORS.length : 0]
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function CalendarViewProfessional() {
  // Start with null until after mount to avoid SSR/client hydration mismatch
  const [isMobile, setIsMobile] = useState<boolean | null>(null)
  const [viewMode, setViewMode] = useState<ViewMode>("week")
  const [currentDate, setCurrentDate] = useState(new Date())
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [services, setServices] = useState<any[]>([])
  const [technicians, setTechnicians] = useState<any[]>([])
  const [selectedService, setSelectedService] = useState<any>(null)
  const [selectedTechnician, setSelectedTechnician] = useState<string>("all")
  const [loading, setLoading] = useState(true)
  const [activeId, setActiveId] = useState<string | null>(null)
  const { toast } = useToast()

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  )

  useEffect(() => {
    // Initialize after mount to avoid SSR mismatch
    const mobile = window.innerWidth < 768
    setIsMobile(mobile)
    setSidebarOpen(!mobile)
    if (mobile) setViewMode("agenda")

    loadData()

    function handleResize() {
      const m = window.innerWidth < 768
      setIsMobile(m)
      if (m) setSidebarOpen(false)
    }
    window.addEventListener("resize", handleResize)
    return () => window.removeEventListener("resize", handleResize)
  }, [])

  async function loadData() {
    setLoading(true)
    const [svcRes, techRes] = await Promise.all([getScheduledServices(), getTechnicians()])
    if (svcRes.success && svcRes.data) setServices(svcRes.data)
    if (techRes.success && techRes.data) setTechnicians(techRes.data)
    setLoading(false)
  }

  const filteredServices = services.filter((s) =>
    selectedTechnician === "all" ? true : s.technician_id === selectedTechnician
  )

  // ── Navigation ─────────────────────────────────────────────────────────────

  function navigate(dir: "prev" | "next") {
    const d = dir === "next" ? 1 : -1
    switch (viewMode) {
      case "day":    setCurrentDate(addDays(currentDate, d)); break
      case "week":   setCurrentDate(dir === "next" ? addWeeks(currentDate, 1) : subWeeks(currentDate, 1)); break
      case "month":  setCurrentDate(dir === "next" ? addMonths(currentDate, 1) : subMonths(currentDate, 1)); break
      case "year":   setCurrentDate(dir === "next" ? addYears(currentDate, 1) : subYears(currentDate, 1)); break
      case "agenda": setCurrentDate(dir === "next" ? addMonths(currentDate, 1) : subMonths(currentDate, 1)); break
    }
  }

  // ── Title ──────────────────────────────────────────────────────────────────

  function getTitle() {
    switch (viewMode) {
      case "day":
        return format(currentDate, "d 'de' MMMM 'de' yyyy", { locale: es })
      case "week": {
        const s = startOfWeek(currentDate, { weekStartsOn: 1 })
        const e = endOfWeek(currentDate, { weekStartsOn: 1 })
        return isSameMonth(s, e)
          ? `${format(s, "d")} – ${format(e, "d 'de' MMMM yyyy", { locale: es })}`
          : `${format(s, "d MMM", { locale: es })} – ${format(e, "d MMM yyyy", { locale: es })}`
      }
      case "month": return format(currentDate, "MMMM yyyy", { locale: es })
      case "year":  return format(currentDate, "yyyy")
      case "agenda": return `${format(currentDate, "MMMM yyyy", { locale: es })} – ${format(addMonths(currentDate, 11), "MMMM yyyy", { locale: es })}`
    }
  }

  // ── DnD ────────────────────────────────────────────────────────────────────

  function handleDragStart(e: DragStartEvent) {
    setActiveId(e.active.id as string)
  }

  async function handleDragEnd(e: DragEndEvent) {
    const { active, over } = e
    setActiveId(null)
    if (!over) return
    const serviceId = active.id as string
    const drop = over.data.current
    if (!drop) return
    const updates: any = {}
    if (drop.date) updates.scheduled_date = format(drop.date, "yyyy-MM-dd")
    if (drop.hour !== undefined) updates.scheduled_time = `${String(Math.round(drop.hour)).padStart(2, "0")}:00:00`
    if (drop.technicianId) updates.technician_id = drop.technicianId
    setServices((prev) => prev.map((s) => (s.id === serviceId ? { ...s, ...updates } : s)))
    const res = await updateServiceSchedule(serviceId, updates)
    if (res.success) {
      toast({ title: "Servicio actualizado", description: "Reprogramado correctamente" })
    } else {
      toast({ title: "Error", description: res.error || "No se pudo actualizar", variant: "destructive" })
      loadData()
    }
  }

  const activeService = activeId ? services.find((s) => s.id === activeId) : null

  // ── Render ─────────────────────────────────────────────────────────────────

  // Don't render until we know whether we're on mobile (avoids SSR flash)
  if (isMobile === null) {
    return (
      <div className="flex h-[calc(100vh-8rem)] items-center justify-center rounded-xl border bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
      <div className="flex h-[calc(100vh-8rem)] overflow-hidden rounded-xl border bg-background">

        {/* ── Mobile overlay backdrop ── */}
        {isMobile && sidebarOpen && (
          <div
            className="fixed inset-0 z-20 bg-black/40"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* ── Sidebar ── */}
        <aside
          className={cn(
            "flex-shrink-0 border-r bg-background transition-all duration-200 overflow-hidden flex flex-col",
            // On mobile: fixed overlay; on desktop: inline push
            isMobile
              ? cn(
                  "fixed top-0 left-0 h-full z-30 shadow-xl",
                  sidebarOpen ? "w-72 translate-x-0" : "w-72 -translate-x-full"
                )
              : sidebarOpen
              ? "w-52"
              : "w-0 border-r-0"
          )}
        >
          {sidebarOpen && (
            <div className="flex flex-col h-full overflow-y-auto">
              {/* Mini calendar */}
              <div className="p-1.5">
                <Calendar
                  mode="single"
                  selected={currentDate}
                  onSelect={(d) => d && setCurrentDate(d)}
                  locale={es}
                  className="rounded-md text-xs [&_button]:h-6 [&_button]:w-6 [&_button]:text-[11px] [&_th]:text-[10px] [&_table]:w-full [&_caption]:text-xs"
                  modifiers={{
                    hasService: filteredServices.map((s) =>
                      s.scheduled_date ? parseISO(s.scheduled_date) : null
                    ).filter(Boolean) as Date[],
                  }}
                  modifiersClassNames={{
                    hasService: "after:absolute after:bottom-0.5 after:left-1/2 after:-translate-x-1/2 after:w-1 after:h-1 after:rounded-full after:bg-primary relative",
                  }}
                />
              </div>

              {/* Technician legend */}
              {technicians.length > 0 && (
                <div className="px-3 pb-3 border-t pt-3">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Técnicos</p>
                  <div className="space-y-1">
                    <button
                      className={cn(
                        "w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-sm transition-colors text-left",
                        selectedTechnician === "all" ? "bg-accent font-medium" : "hover:bg-accent/50"
                      )}
                      onClick={() => setSelectedTechnician("all")}
                    >
                      <span
                        className="w-3 h-3 rounded-sm flex-shrink-0 border"
                        style={{ backgroundColor: "#e5e7eb" }}
                      />
                      Todos
                    </button>
                    {technicians.map((tech, i) => (
                      <button
                        key={tech.id}
                        className={cn(
                          "w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-sm transition-colors text-left",
                          selectedTechnician === tech.id ? "bg-accent font-medium" : "hover:bg-accent/50"
                        )}
                        onClick={() =>
                          setSelectedTechnician(selectedTechnician === tech.id ? "all" : tech.id)
                        }
                      >
                        <span
                          className="w-3 h-3 rounded-sm flex-shrink-0"
                          style={{ backgroundColor: TECH_COLORS[i % TECH_COLORS.length] }}
                        />
                        <span className="truncate">{tech.full_name?.split(" ")[0] || tech.full_name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Status legend */}
              <div className="px-3 pb-4 border-t pt-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Estados</p>
                <div className="space-y-1">
                  {Object.entries(STATUS_CONFIG).map(([key, cfg]) => (
                    <div key={key} className="flex items-center gap-2 text-xs text-muted-foreground px-2 py-0.5">
                      <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: cfg.dot }} />
                      {cfg.label}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </aside>

        {/* ── Main ── */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">

          {/* Header */}
          <div className="flex items-center gap-2 px-3 py-2 border-b flex-shrink-0 bg-background">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0"
              onClick={() => setSidebarOpen(!sidebarOpen)}
            >
              <Menu className="h-4 w-4" />
            </Button>

            <Button
              variant="outline"
              size="sm"
              className="h-8 px-3 text-xs shrink-0"
              onClick={() => setCurrentDate(new Date())}
            >
              Hoy
            </Button>

            <div className="flex items-center gap-0.5">
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => navigate("prev")}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => navigate("next")}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>

            <h2 className="text-sm font-semibold flex-1 min-w-0 capitalize truncate">
              {getTitle()}
            </h2>

            {/* Technician quick-filter (visible in header on mobile) */}
            {technicians.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0 relative">
                    <User className="h-4 w-4" />
                    {selectedTechnician !== "all" && (
                      <span
                        className="absolute top-1 right-1 w-2 h-2 rounded-full border border-background"
                        style={{
                          backgroundColor: TECH_COLORS[
                            technicians.findIndex((t) => t.id === selectedTechnician) % TECH_COLORS.length
                          ] ?? TECH_COLORS[0],
                        }}
                      />
                    )}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    className={cn(selectedTechnician === "all" && "font-semibold bg-accent")}
                    onClick={() => setSelectedTechnician("all")}
                  >
                    <span className="w-3 h-3 rounded-sm mr-2 border" style={{ backgroundColor: "#e5e7eb", display: "inline-block" }} />
                    Todos
                  </DropdownMenuItem>
                  {technicians.map((tech, i) => (
                    <DropdownMenuItem
                      key={tech.id}
                      className={cn(selectedTechnician === tech.id && "font-semibold bg-accent")}
                      onClick={() => setSelectedTechnician(selectedTechnician === tech.id ? "all" : tech.id)}
                    >
                      <span
                        className="w-3 h-3 rounded-sm mr-2 inline-block flex-shrink-0"
                        style={{ backgroundColor: TECH_COLORS[i % TECH_COLORS.length] }}
                      />
                      {tech.full_name?.split(" ")[0] || tech.full_name}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {/* View selector dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="h-8 gap-1 text-xs shrink-0">
                  {VIEW_LABELS[viewMode]}
                  <ChevronDown className="h-3 w-3" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {(Object.keys(VIEW_LABELS) as ViewMode[]).map((v) => (
                  <DropdownMenuItem
                    key={v}
                    className={cn(viewMode === v && "font-semibold bg-accent")}
                    onClick={() => setViewMode(v)}
                  >
                    {VIEW_LABELS[v]}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Content */}
          {loading ? (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <Loader2 className="h-8 w-8 animate-spin mx-auto mb-2 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">Cargando servicios...</p>
              </div>
            </div>
          ) : viewMode === "month" ? (
            <MonthView
              currentDate={currentDate}
              services={filteredServices}
              onServiceClick={setSelectedService}
              onDayClick={(d) => { setCurrentDate(d); setViewMode("day") }}
            />
          ) : viewMode === "year" ? (
            <YearView
              currentDate={currentDate}
              services={filteredServices}
              onMonthClick={(d) => { setCurrentDate(d); setViewMode("month") }}
            />
          ) : viewMode === "agenda" ? (
            <AgendaView
              currentDate={currentDate}
              services={filteredServices}
              technicians={technicians}
              onServiceClick={setSelectedService}
            />
          ) : (
            <TimelineView
              viewMode={viewMode}
              currentDate={currentDate}
              services={filteredServices}
              technicians={technicians}
              onServiceClick={setSelectedService}
              isMobile={isMobile}
            />
          )}
        </div>
      </div>

      <DragOverlay>
        {activeService ? (
          <div
            className="rounded-md px-2 py-1 text-white text-xs font-medium shadow-xl opacity-90"
            style={{ backgroundColor: getStatusDot(activeService.status) }}
          >
            {getClientName(activeService)}
          </div>
        ) : null}
      </DragOverlay>

      {selectedService && (
        <ServiceDetailDialog
          service={selectedService}
          open={!!selectedService}
          onOpenChange={(open) => !open && setSelectedService(null)}
          onUpdate={loadData}
        />
      )}
    </DndContext>
  )
}

// ─── Timeline View (Day + Week) ───────────────────────────────────────────────

function TimelineView({
  viewMode,
  currentDate,
  services,
  technicians,
  onServiceClick,
  isMobile,
}: {
  viewMode: "day" | "week"
  currentDate: Date
  services: any[]
  technicians: any[]
  onServiceClick: (s: any) => void
  isMobile?: boolean
}) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const hours = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => START_HOUR + i)

  // Mobile week = 3 days centered on currentDate; desktop = full 7-day week
  const days =
    viewMode === "day"
      ? [currentDate]
      : isMobile === true
      ? [addDays(currentDate, -1), currentDate, addDays(currentDate, 1)]
      : eachDayOfInterval({
          start: startOfWeek(currentDate, { weekStartsOn: 1 }),
          end: endOfWeek(currentDate, { weekStartsOn: 1 }),
        })

  // Scroll to current hour (or 8am minimum) on mount and when view changes.
  // RAF defers until after paint so scrollRef.current is guaranteed populated.
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      if (scrollRef.current) {
        const now = new Date()
        const scrollHour = Math.max(getHours(now) - 1, 8)
        scrollRef.current.scrollTop = scrollHour * HOUR_HEIGHT - 32
      }
    })
    return () => cancelAnimationFrame(raf)
  }, [viewMode, isMobile])

  function getCurrentTimeTop() {
    const now = new Date()
    return (getHours(now) + getMinutes(now) / 60) * HOUR_HEIGHT
  }

  function getServicesForDay(date: Date) {
    return services.filter(
      (s) => s.scheduled_date && isSameDay(parseISO(s.scheduled_date), date)
    )
  }

  function getBlockStyle(service: any) {
    if (!service.scheduled_time) return null
    const [h, m] = service.scheduled_time.split(":").map(Number)
    const top = (h + m / 60) * HOUR_HEIGHT
    const height = Math.max(((service.estimated_duration_minutes || 60) / 60) * HOUR_HEIGHT - 2, 20)
    return { top, height }
  }

  const showNowLine = days.some((d) => isToday(d))
  const nowTop = getCurrentTimeTop()

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Day headers */}
      <div
        className="flex border-b bg-background flex-shrink-0"
        style={{ paddingLeft: "52px" }}
      >
        {days.map((day) => {
          const tod = isToday(day)
          return (
            <div
              key={day.toISOString()}
              className="flex-1 text-center py-2 border-l first:border-l-0"
            >
              <p className="text-[11px] uppercase text-muted-foreground tracking-wider">
                {format(day, "EEE", { locale: es })}
              </p>
              <div
                className={cn(
                  "text-2xl font-light mx-auto w-10 h-10 flex items-center justify-center rounded-full",
                  tod && "bg-primary text-primary-foreground font-medium"
                )}
              >
                {format(day, "d")}
              </div>
            </div>
          )
        })}
      </div>

      {/* Scrollable grid */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto overflow-x-auto">
        <div className="flex" style={{ minHeight: `${(END_HOUR - START_HOUR) * HOUR_HEIGHT}px` }}>
          {/* Hour labels */}
          <div className="w-13 flex-shrink-0 relative" style={{ width: "52px" }}>
            {hours.map((h) => (
              <div
                key={h}
                className="absolute text-[10px] text-muted-foreground text-right pr-2"
                style={{ top: `${h * HOUR_HEIGHT - 8}px`, right: 0, width: "100%" }}
              >
                {h === 0 ? "" : `${String(h).padStart(2, "0")}:00`}
              </div>
            ))}
          </div>

          {/* Day columns */}
          {days.map((day) => {
            const daySvcs = getServicesForDay(day)
            const tod = isToday(day)
            return (
              <div
                key={day.toISOString()}
                className="flex-1 relative border-l first:border-l-0"
                style={{ minWidth: viewMode === "week" ? "120px" : "0" }}
              >
                {/* Hour lines */}
                {hours.map((h) => (
                  <DroppableTimeSlot
                    key={`${day.toISOString()}-${h}`}
                    date={day}
                    hour={h}
                    technicianId=""
                    height={HOUR_HEIGHT}
                  />
                ))}

                {/* Service blocks */}
                {daySvcs.map((svc) => {
                  const style = getBlockStyle(svc)
                  if (!style) return null
                  const color = getTechColor(technicians, svc.technician_id)
                  return (
                    <DraggableServiceBlock
                      key={svc.id}
                      service={svc}
                      style={style}
                      onClick={() => onServiceClick(svc)}
                      color={color}
                      compact={viewMode === "week"}
                    />
                  )
                })}

                {/* Now line */}
                {tod && showNowLine && (
                  <div
                    className="absolute left-0 right-0 z-20 pointer-events-none"
                    style={{ top: `${nowTop}px` }}
                  >
                    <div className="relative flex items-center">
                      <div className="w-2.5 h-2.5 rounded-full bg-red-500 -ml-1.5 flex-shrink-0" />
                      <div className="flex-1 h-px bg-red-500" />
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

// ─── Month View ───────────────────────────────────────────────────────────────

function MonthView({
  currentDate,
  services,
  onServiceClick,
  onDayClick,
}: {
  currentDate: Date
  services: any[]
  onServiceClick: (s: any) => void
  onDayClick: (d: Date) => void
}) {
  const [overflowDate, setOverflowDate] = useState<Date | null>(null)

  const monthStart = startOfMonth(currentDate)
  const monthEnd = endOfMonth(currentDate)
  const calStart = startOfWeek(monthStart, { weekStartsOn: 1 })
  const calEnd = endOfWeek(monthEnd, { weekStartsOn: 1 })
  const allDays = eachDayOfInterval({ start: calStart, end: calEnd })
  const DAY_NAMES = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]

  function getServicesForDate(date: Date) {
    return services
      .filter((s) => s.scheduled_date && isSameDay(parseISO(s.scheduled_date), date))
      .sort((a, b) => (a.scheduled_time ?? "").localeCompare(b.scheduled_time ?? ""))
  }

  const overflowServices = overflowDate ? getServicesForDate(overflowDate) : []

  return (
    <>
      <div className="flex-1 flex flex-col overflow-hidden p-0">
        {/* Day names header */}
        <div className="grid grid-cols-7 border-b flex-shrink-0">
          {DAY_NAMES.map((d) => (
            <div key={d} className="text-center py-2 text-xs font-medium text-muted-foreground">
              {d}
            </div>
          ))}
        </div>

        {/* Grid */}
        <div className="flex-1 grid grid-cols-7 overflow-auto">
          {allDays.map((date) => {
            const daySvcs = getServicesForDate(date)
            const inMonth = isSameMonth(date, currentDate)
            const tod = isToday(date)
            const MAX_VISIBLE = 3

            return (
              <div
                key={date.toISOString()}
                className={cn(
                  "border-b border-r last:border-r-0 p-1 min-h-[100px] flex flex-col",
                  !inMonth && "bg-muted/30"
                )}
              >
                {/* Date number */}
                <button
                  className="self-start mb-1"
                  onClick={() => onDayClick(date)}
                >
                  <span
                    className={cn(
                      "w-7 h-7 flex items-center justify-center rounded-full text-sm font-medium transition-colors hover:bg-accent",
                      tod && "bg-primary text-primary-foreground hover:bg-primary/90",
                      !inMonth && "text-muted-foreground"
                    )}
                  >
                    {format(date, "d")}
                  </span>
                </button>

                {/* Service chips */}
                <div className="space-y-0.5 flex-1">
                  {daySvcs.slice(0, MAX_VISIBLE).map((svc) => (
                    <button
                      key={svc.id}
                      className="w-full text-left"
                      onClick={(e) => { e.stopPropagation(); onServiceClick(svc) }}
                    >
                      <div
                        className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] leading-tight text-white font-medium overflow-hidden"
                        style={{ backgroundColor: getStatusDot(svc.status) }}
                        title={getClientName(svc)}
                      >
                        <span className="shrink-0 opacity-80">{svc.scheduled_time?.slice(0, 5)}</span>
                        <span className="truncate">{getClientName(svc)}</span>
                      </div>
                    </button>
                  ))}
                  {daySvcs.length > MAX_VISIBLE && (
                    <button
                      className="text-[11px] text-primary font-medium px-1.5 hover:underline"
                      onClick={(e) => { e.stopPropagation(); setOverflowDate(date) }}
                    >
                      +{daySvcs.length - MAX_VISIBLE} más
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Overflow day dialog */}
      <Dialog open={!!overflowDate} onOpenChange={(o) => !o && setOverflowDate(null)}>
        <DialogContent className="max-w-md max-h-[70vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>
              {overflowDate && format(overflowDate, "EEEE d 'de' MMMM", { locale: es })}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-2 mt-2">
            {overflowServices.map((svc) => (
              <button
                key={svc.id}
                className="w-full text-left p-3 rounded-lg border hover:bg-accent transition-colors"
                onClick={() => { setOverflowDate(null); onServiceClick(svc) }}
              >
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className="w-2 h-2 rounded-full flex-shrink-0"
                    style={{ backgroundColor: getStatusDot(svc.status) }}
                  />
                  <span className="text-xs text-muted-foreground">{svc.scheduled_time?.slice(0, 5)}</span>
                  <Badge variant="outline" className="text-xs ml-auto">{getStatusLabel(svc.status)}</Badge>
                </div>
                <p className="font-medium text-sm">{getClientName(svc)}</p>
                <p className="text-xs text-muted-foreground">{svc.client_locations?.location_name || svc.location_name}</p>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

// ─── Year View ────────────────────────────────────────────────────────────────

function YearView({
  currentDate,
  services,
  onMonthClick,
}: {
  currentDate: Date
  services: any[]
  onMonthClick: (d: Date) => void
}) {
  const yearStart = startOfYear(currentDate)
  const yearEnd = endOfYear(currentDate)
  const months = eachMonthOfInterval({ start: yearStart, end: yearEnd })

  function hasSvc(date: Date) {
    return services.some((s) => s.scheduled_date && isSameDay(parseISO(s.scheduled_date), date))
  }

  return (
    <div className="flex-1 overflow-auto p-4">
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
        {months.map((month) => {
          const mStart = startOfMonth(month)
          const mEnd = endOfMonth(month)
          const calS = startOfWeek(mStart, { weekStartsOn: 1 })
          const calE = endOfWeek(mEnd, { weekStartsOn: 1 })
          const days = eachDayOfInterval({ start: calS, end: calE })
          const isCurrentMonth = isSameMonth(month, currentDate)

          return (
            <div key={month.toISOString()} className="space-y-1">
              <button
                className={cn(
                  "text-sm font-semibold hover:text-primary transition-colors text-left capitalize",
                  isCurrentMonth && "text-primary"
                )}
                onClick={() => onMonthClick(month)}
              >
                {format(month, "MMMM", { locale: es })}
              </button>
              <div className="grid grid-cols-7 gap-0">
                {["L","M","X","J","V","S","D"].map((d) => (
                  <div key={d} className="text-[9px] text-center text-muted-foreground pb-0.5 font-medium">
                    {d}
                  </div>
                ))}
                {days.map((day) => {
                  const inMonth = isSameMonth(day, month)
                  const tod = isToday(day)
                  const svc = hasSvc(day)
                  return (
                    <div
                      key={day.toISOString()}
                      className={cn(
                        "relative flex flex-col items-center justify-center w-full aspect-square",
                        !inMonth && "opacity-20"
                      )}
                    >
                      <span
                        className={cn(
                          "text-[10px] w-5 h-5 flex items-center justify-center rounded-full leading-none",
                          tod && "bg-primary text-primary-foreground font-bold"
                        )}
                      >
                        {format(day, "d")}
                      </span>
                      {svc && inMonth && (
                        <span className="absolute bottom-0 w-1 h-1 rounded-full bg-primary" />
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ─── Agenda View ──────────────────────────────────────────────────────────────

function AgendaView({
  currentDate,
  services,
  technicians,
  onServiceClick,
}: {
  currentDate: Date
  services: any[]
  technicians: any[]
  onServiceClick: (s: any) => void
}) {
  // Show services for next 365 days from currentDate
  const windowStart = startOfDay(currentDate)
  const windowEnd = addDays(windowStart, 365)

  const upcoming = services
    .filter((s) => {
      if (!s.scheduled_date) return false
      const d = parseISO(s.scheduled_date)
      return !isBefore(d, windowStart) && !isAfter(d, windowEnd)
    })
    .sort((a, b) => {
      const da = parseISO(a.scheduled_date)
      const db = parseISO(b.scheduled_date)
      const cmp = compareAsc(da, db)
      if (cmp !== 0) return cmp
      return (a.scheduled_time ?? "").localeCompare(b.scheduled_time ?? "")
    })

  // Group by date
  const groups: { date: Date; items: any[] }[] = []
  for (const svc of upcoming) {
    const d = parseISO(svc.scheduled_date)
    const last = groups[groups.length - 1]
    if (last && isSameDay(last.date, d)) {
      last.items.push(svc)
    } else {
      groups.push({ date: d, items: [svc] })
    }
  }

  if (groups.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-muted-foreground">
          <p className="text-sm font-medium">Sin servicios próximos</p>
          <p className="text-xs mt-1">No hay servicios agendados en los próximos 365 días</p>
        </div>
      </div>
    )
  }

  return (
    <ScrollArea className="flex-1">
      <div className="divide-y">
        {groups.map(({ date, items }) => {
          const tod = isToday(date)
          return (
            <div key={date.toISOString()} className="flex min-h-[4rem]">
              {/* Date column */}
              <div
                className={cn(
                  "w-24 flex-shrink-0 p-3 text-right",
                  tod && "text-primary"
                )}
              >
                <p className="text-xs uppercase font-medium text-muted-foreground">
                  {format(date, "EEE", { locale: es })}
                </p>
                <p className={cn("text-2xl font-light leading-none mt-0.5", tod && "text-primary")}>
                  {format(date, "d")}
                </p>
                <p className="text-xs text-muted-foreground capitalize">
                  {format(date, "MMM", { locale: es })}
                </p>
              </div>

              {/* Events column */}
              <div className="flex-1 py-2 pr-4 space-y-1">
                {items.map((svc) => {
                  const color = getTechColor(technicians, svc.technician_id)
                  const duration = svc.estimated_duration_minutes || 60
                  return (
                    <button
                      key={svc.id}
                      className="w-full text-left group"
                      onClick={() => onServiceClick(svc)}
                    >
                      <div className="flex items-stretch gap-2 rounded-lg px-3 py-2 hover:bg-accent transition-colors">
                        {/* Color stripe */}
                        <div
                          className="w-1 rounded-full flex-shrink-0"
                          style={{ backgroundColor: color }}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium text-sm">{getClientName(svc)}</span>
                            <span
                              className="text-[10px] px-1.5 py-0.5 rounded-full text-white font-medium"
                              style={{ backgroundColor: getStatusDot(svc.status) }}
                            >
                              {getStatusLabel(svc.status)}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                            {svc.scheduled_time && (
                              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                                <Clock className="h-3 w-3" />
                                {svc.scheduled_time.slice(0, 5)} · {duration} min
                              </span>
                            )}
                            {(svc.client_locations?.location_name || svc.location_name) && (
                              <span className="flex items-center gap-1 text-xs text-muted-foreground truncate">
                                <MapPin className="h-3 w-3 flex-shrink-0" />
                                {svc.client_locations?.location_name || svc.location_name}
                              </span>
                            )}
                            {(svc.user_profiles?.full_name || svc.technician_name) && (
                              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                                <User className="h-3 w-3 flex-shrink-0" />
                                {svc.user_profiles?.full_name || svc.technician_name}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    </ScrollArea>
  )
}

// ─── DnD primitives ───────────────────────────────────────────────────────────

function DroppableTimeSlot({
  date,
  hour,
  technicianId,
  height,
}: {
  date: Date
  hour: number
  technicianId: string
  height: number
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `${format(date, "yyyy-MM-dd")}-${hour}-${technicianId}`,
    data: { date, hour, technicianId },
  })

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "border-b border-dashed border-border/40 transition-colors",
        isOver && "bg-primary/5"
      )}
      style={{ height: `${height}px` }}
    />
  )
}

function DraggableServiceBlock({
  service,
  style,
  onClick,
  color,
  compact,
}: {
  service: any
  style: { top: number; height: number }
  onClick: () => void
  color: string
  compact?: boolean
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: service.id })
  const statusColor = getStatusDot(service.status)

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      onClick={onClick}
      className={cn(
        "absolute left-0.5 right-0.5 rounded overflow-hidden cursor-pointer select-none transition-shadow",
        isDragging ? "opacity-40 shadow-xl" : "shadow-sm hover:shadow-md"
      )}
      style={{
        top: `${style.top}px`,
        height: `${style.height}px`,
        backgroundColor: color,
        zIndex: 10,
      }}
    >
      {/* Status stripe on the left edge */}
      <div
        className="absolute left-0 top-0 bottom-0 w-1 rounded-l"
        style={{ backgroundColor: statusColor }}
      />
      <div className="pl-2 pr-1 py-1 h-full flex flex-col text-white overflow-hidden">
        {!compact && (
          <p className="text-[11px] font-semibold leading-tight truncate">
            {getClientName(service)}
          </p>
        )}
        {compact ? (
          <p className="text-[10px] leading-tight truncate font-medium">
            {service.scheduled_time?.slice(0, 5)}
          </p>
        ) : (
          <p className="text-[10px] leading-tight opacity-90 mt-0.5">
            {service.scheduled_time?.slice(0, 5)}
            {service.estimated_duration_minutes ? ` · ${service.estimated_duration_minutes}m` : ""}
          </p>
        )}
        {!compact && style.height > 50 && (
          <p className="text-[10px] opacity-80 truncate mt-0.5">
            {service.service_category_names?.join(", ") || service.service_types?.name || service.service_type_name}
          </p>
        )}
      </div>
    </div>
  )
}
