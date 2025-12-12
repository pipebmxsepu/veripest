"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ChevronLeft, ChevronRight, Filter, CalendarIcon, Grip, AlertCircle, Clock } from "lucide-react"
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
  startOfMonth,
  endOfMonth,
  isSameDay,
  isSameMonth,
  parseISO,
  isToday,
} from "date-fns"
import { es } from "date-fns/locale"
import { CalendarFilters } from "./calendar-filters"
import { ServiceDetailDialog } from "./service-detail-dialog"
import { getScheduledServices, getUnassignedServices, updateServiceSchedule } from "@/actions/services"
import { getTechnicians } from "@/actions/users"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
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
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"
import { useToast } from "@/hooks/use-toast"

type ViewMode = "day" | "week" | "month"

export function CalendarViewProfessional() {
  const [viewMode, setViewMode] = useState<ViewMode>("week")
  const [currentDate, setCurrentDate] = useState(new Date())
  const [showFilters, setShowFilters] = useState(false)
  const [services, setServices] = useState<any[]>([])
  const [unassignedServices, setUnassignedServices] = useState<any[]>([])
  const [technicians, setTechnicians] = useState<any[]>([])
  const [selectedService, setSelectedService] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const { toast } = useToast()

  // Filters
  const [selectedTechnician, setSelectedTechnician] = useState<string>("all")
  const [selectedServiceType, setSelectedServiceType] = useState<string>("all")
  const [selectedClient, setSelectedClient] = useState<string>("all")

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
  )

  const timeSlots = Array.from({ length: 48 }, (_, i) => {
    const hour = Math.floor(i / 2)
    const minute = (i % 2) * 30
    return { hour, minute, display: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}` }
  })

  useEffect(() => {
    loadData()
  }, [currentDate, viewMode])

  async function loadData() {
    setLoading(true)
    const [servicesResult, unassignedResult, techniciansResult] = await Promise.all([
      getScheduledServices(),
      getUnassignedServices(),
      getTechnicians(),
    ])

    if (servicesResult.success && servicesResult.data) {
      setServices(servicesResult.data)
    }

    if (unassignedResult.success && unassignedResult.data) {
      setUnassignedServices(unassignedResult.data)
    }

    if (techniciansResult.success && techniciansResult.data) {
      setTechnicians(techniciansResult.data)
    }

    setLoading(false)
  }

  const getDaysToShow = () => {
    switch (viewMode) {
      case "day":
        return [currentDate]
      case "week":
        return eachDayOfInterval({
          start: startOfWeek(currentDate, { weekStartsOn: 1 }),
          end: endOfWeek(currentDate, { weekStartsOn: 1 }),
        })
      case "month":
        const start = startOfMonth(currentDate)
        const end = endOfMonth(currentDate)
        return eachDayOfInterval({ start, end })
      default:
        return [currentDate]
    }
  }

  const dateRange = getDaysToShow()

  const navigate = (direction: "prev" | "next") => {
    switch (viewMode) {
      case "day":
        setCurrentDate(direction === "next" ? addDays(currentDate, 1) : subDays(currentDate, 1))
        break
      case "week":
        setCurrentDate(direction === "next" ? addWeeks(currentDate, 1) : subWeeks(currentDate, 1))
        break
      case "month":
        setCurrentDate(direction === "next" ? addMonths(currentDate, 1) : subMonths(currentDate, 1))
        break
    }
  }

  const filteredServices = services.filter((service) => {
    if (selectedTechnician !== "all" && service.technician_id !== selectedTechnician) return false
    if (selectedServiceType !== "all" && service.service_type_id !== selectedServiceType) return false
    if (selectedClient !== "all" && service.client_id !== selectedClient) return false
    return true
  })

  function handleDragStart(event: DragStartEvent) {
    setActiveId(event.active.id as string)
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    setActiveId(null)

    if (!over) return

    const serviceId = active.id as string
    const dropData = over.data.current

    if (!dropData) return

    const updates: any = {}

    if (dropData.technicianId) {
      updates.technician_id = dropData.technicianId
    }

    if (dropData.date) {
      updates.scheduled_date = format(dropData.date, "yyyy-MM-dd")
    }

    if (dropData.timeSlot) {
      const { hour, minute } = dropData.timeSlot
      updates.scheduled_time = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00`
    }

    const result = await updateServiceSchedule(serviceId, updates)

    if (result.success) {
      toast({
        title: "Servicio actualizado",
        description: "El servicio ha sido reprogramado exitosamente",
      })
      loadData()
    } else {
      toast({
        title: "Error",
        description: result.error || "No se pudo actualizar el servicio",
        variant: "destructive",
      })
    }
  }

  const getServicesForTechnicianDateAndTime = (technicianId: string, date: Date, timeSlot: any) => {
    return filteredServices.filter((service) => {
      if (service.technician_id !== technicianId) return false
      if (!isSameDay(parseISO(service.scheduled_date), date)) return false

      if (service.scheduled_time) {
        const [serviceHour, serviceMinute] = service.scheduled_time.split(":").map(Number)
        const serviceDuration = service.estimated_duration_minutes || 120
        const serviceStartInMinutes = serviceHour * 60 + serviceMinute
        const serviceEndInMinutes = serviceStartInMinutes + serviceDuration
        const slotStartInMinutes = timeSlot.hour * 60 + timeSlot.minute

        return slotStartInMinutes >= serviceStartInMinutes && slotStartInMinutes < serviceEndInMinutes
      }

      return false
    })
  }

  const getServicesForDay = (date: Date) => {
    return filteredServices.filter((service) => isSameDay(parseISO(service.scheduled_date), date))
  }

  const activeService = activeId ? [...services, ...unassignedServices].find((s) => s.id === activeId) : null

  const getCurrentTimePosition = () => {
    const now = new Date()
    const hours = now.getHours()
    const minutes = now.getMinutes()
    return (hours * 60 + minutes) / 30 // Index in 30-minute slots
  }

  return (
    <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
      <div className="flex gap-4 h-[calc(100vh-12rem)]">
        {/* Sidebar with Unassigned Services */}
        <Card
          className={cn(
            "flex-shrink-0 transition-all duration-300 overflow-hidden flex flex-col",
            sidebarCollapsed ? "w-0" : "w-80",
          )}
        >
          <div className="p-4 border-b bg-muted/30 flex-shrink-0">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-semibold text-sm">Trabajos Pendientes</h3>
              <Badge variant="secondary">{unassignedServices.length}</Badge>
            </div>
            <p className="text-xs text-muted-foreground">Arrastra para asignar técnico y fecha</p>
          </div>

          <ScrollArea className="flex-1">
            <div className="p-2 space-y-2">
              {unassignedServices.map((service) => (
                <DraggableServiceCard key={service.id} service={service} />
              ))}

              {unassignedServices.length === 0 && (
                <div className="text-center py-8 text-muted-foreground text-sm">
                  <AlertCircle className="mx-auto h-8 w-8 mb-2 opacity-30" />
                  <p>No hay servicios pendientes</p>
                </div>
              )}
            </div>
          </ScrollArea>
        </Card>

        {/* Main Calendar Area */}
        <div className="flex-1 flex flex-col gap-4 overflow-hidden">
          {/* Header Controls */}
          <Card className="p-3 md:p-4 flex-shrink-0">
            <div className="flex items-center justify-between flex-wrap gap-2 md:gap-4">
              <div className="flex items-center gap-2 md:gap-4 flex-wrap">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                  className="h-8 md:h-9"
                >
                  {sidebarCollapsed ? "Mostrar" : "Ocultar"} Pendientes
                </Button>

                <Separator orientation="vertical" className="h-6" />

                <div className="flex items-center gap-1 md:gap-2">
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 bg-transparent"
                    onClick={() => navigate("prev")}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" size="sm" className="h-8 md:h-9 px-2 md:px-3 bg-transparent">
                        <CalendarIcon className="h-4 w-4 mr-2" />
                        Elegir fecha
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar
                        mode="single"
                        selected={currentDate}
                        onSelect={(date) => date && setCurrentDate(date)}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 md:h-9 bg-transparent"
                    onClick={() => setCurrentDate(new Date())}
                  >
                    Hoy
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 bg-transparent"
                    onClick={() => navigate("next")}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>

                <h2 className="text-sm md:text-lg font-semibold hidden lg:block">
                  {viewMode === "month"
                    ? format(currentDate, "MMMM yyyy", { locale: es })
                    : format(currentDate, "EEEE, d 'de' MMMM", { locale: es })}
                </h2>
              </div>

              <div className="flex items-center gap-1 md:gap-2">
                <div className="flex items-center gap-0.5 border rounded-md">
                  <Button
                    variant={viewMode === "day" ? "default" : "ghost"}
                    size="sm"
                    className="h-8 px-3 text-xs"
                    onClick={() => setViewMode("day")}
                  >
                    Día
                  </Button>
                  <Button
                    variant={viewMode === "week" ? "default" : "ghost"}
                    size="sm"
                    className="h-8 px-3 text-xs"
                    onClick={() => setViewMode("week")}
                  >
                    Semana
                  </Button>
                  <Button
                    variant={viewMode === "month" ? "default" : "ghost"}
                    size="sm"
                    className="h-8 px-3 text-xs"
                    onClick={() => setViewMode("month")}
                  >
                    Mes
                  </Button>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 px-3 bg-transparent"
                  onClick={() => setShowFilters(!showFilters)}
                >
                  <Filter className="h-4 w-4 mr-2" />
                  Filtros
                </Button>
              </div>
            </div>

            {showFilters && (
              <div className="mt-4">
                <CalendarFilters
                  selectedTechnician={selectedTechnician}
                  setSelectedTechnician={setSelectedTechnician}
                  selectedServiceType={selectedServiceType}
                  setSelectedServiceType={setSelectedServiceType}
                  selectedClient={selectedClient}
                  setSelectedClient={setSelectedClient}
                  technicians={technicians}
                />
              </div>
            )}
          </Card>

          {/* Calendar Views */}
          {viewMode === "month" ? (
            <MonthView
              dateRange={dateRange}
              currentDate={currentDate}
              services={filteredServices}
              onServiceClick={setSelectedService}
            />
          ) : (
            <TimelineView
              viewMode={viewMode}
              dateRange={dateRange}
              timeSlots={timeSlots}
              technicians={technicians}
              services={filteredServices}
              getServicesForTechnicianDateAndTime={getServicesForTechnicianDateAndTime}
              getCurrentTimePosition={getCurrentTimePosition}
              onServiceClick={setSelectedService}
            />
          )}
        </div>
      </div>

      {/* Drag Overlay */}
      <DragOverlay>
        {activeService ? (
          <Card className="p-3 opacity-90 shadow-2xl border-2 border-primary w-64">
            <div className="flex items-center gap-2">
              <Grip className="h-4 w-4 text-muted-foreground" />
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm truncate">{activeService.clients?.client_name}</p>
                <p className="text-xs text-muted-foreground truncate">
                  {activeService.client_locations?.location_name}
                </p>
              </div>
            </div>
          </Card>
        ) : null}
      </DragOverlay>

      {/* Service Detail Dialog */}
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

function MonthView({
  dateRange,
  currentDate,
  services,
  onServiceClick,
}: {
  dateRange: Date[]
  currentDate: Date
  services: any[]
  onServiceClick: (service: any) => void
}) {
  const weeks: Date[][] = []
  for (let i = 0; i < dateRange.length; i += 7) {
    weeks.push(dateRange.slice(i, i + 7))
  }

  const getServicesForDate = (date: Date) => {
    return services.filter((s) => isSameDay(parseISO(s.scheduled_date), date))
  }

  return (
    <Card className="flex-1 p-4 overflow-auto">
      <div className="grid grid-cols-7 gap-2 mb-2">
        {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((day) => (
          <div key={day} className="text-center font-semibold text-xs text-muted-foreground p-2">
            {day}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-2 flex-1">
        {dateRange.map((date) => {
          const dayServices = getServicesForDate(date)
          const isCurrentMonth = isSameMonth(date, currentDate)
          const isTodayDate = isToday(date)

          return (
            <div
              key={date.toISOString()}
              className={cn(
                "border rounded-lg p-2 min-h-[100px] transition-colors",
                !isCurrentMonth && "bg-muted/20 opacity-50",
                isTodayDate && "ring-2 ring-primary",
              )}
            >
              <div className={cn("text-sm font-semibold mb-1", isTodayDate && "text-primary")}>{format(date, "d")}</div>
              <div className="space-y-1">
                {dayServices.slice(0, 3).map((service) => (
                  <div
                    key={service.id}
                    className="text-xs p-1 rounded bg-primary/10 truncate cursor-pointer hover:bg-primary/20"
                    onClick={() => onServiceClick(service)}
                  >
                    {service.client_name}
                  </div>
                ))}
                {dayServices.length > 3 && (
                  <div className="text-xs text-muted-foreground text-center">+{dayServices.length - 3} más</div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </Card>
  )
}

function TimelineView({
  viewMode,
  dateRange,
  timeSlots,
  technicians,
  services,
  getServicesForTechnicianDateAndTime,
  getCurrentTimePosition,
  onServiceClick,
}: any) {
  const currentTimeIndex = getCurrentTimePosition()
  const isToday = (date: Date) => isSameDay(date, new Date())

  return (
    <Card className="flex-1 overflow-hidden flex flex-col">
      <ScrollArea className="flex-1">
        <div className="p-4">
          {/* Date Headers (for week view) */}
          {viewMode === "week" && (
            <div
              className="grid gap-2 mb-3 sticky top-0 bg-background z-20 pb-2"
              style={{ gridTemplateColumns: `80px repeat(${dateRange.length}, 1fr)` }}
            >
              <div />
              {dateRange.map((date: Date) => (
                <div
                  key={date.toISOString()}
                  className={cn("text-center p-2 rounded-lg border", isToday(date) && "bg-primary/10 border-primary")}
                >
                  <div className="text-xs text-muted-foreground">{format(date, "EEE", { locale: es })}</div>
                  <div className={cn("text-lg font-bold", isToday(date) && "text-primary")}>{format(date, "d")}</div>
                </div>
              ))}
            </div>
          )}

          {/* Technicians Header */}
          <div
            className="grid gap-2 mb-3 sticky top-16 bg-background z-20 pb-2"
            style={{
              gridTemplateColumns:
                viewMode === "day"
                  ? `80px repeat(${technicians.length}, 1fr)`
                  : `80px repeat(${dateRange.length * technicians.length}, 1fr)`,
            }}
          >
            <div className="font-bold text-xs text-muted-foreground flex items-center justify-center">HORA</div>

            {viewMode === "day"
              ? technicians.map((tech: any) => <TechnicianHeader key={tech.id} technician={tech} />)
              : dateRange.map((date: Date) =>
                  technicians.map((tech: any) => (
                    <TechnicianHeader key={`${date}-${tech.id}`} technician={tech} compact />
                  )),
                )}
          </div>

          {/* Time Grid */}
          <div className="border rounded-lg overflow-hidden relative">
            {isToday(dateRange[0]) && viewMode === "day" && (
              <div
                className="absolute left-0 right-0 h-0.5 bg-red-500 z-10 pointer-events-none"
                style={{ top: `${currentTimeIndex * 20}px` }}
              >
                <div className="absolute left-0 w-2 h-2 bg-red-500 rounded-full -translate-y-1/2" />
              </div>
            )}

            {timeSlots.map((timeSlot: any, index: number) => (
              <div
                key={timeSlot.display}
                className={cn("grid gap-2", index !== 0 && "border-t")}
                style={{
                  gridTemplateColumns:
                    viewMode === "day"
                      ? `80px repeat(${technicians.length}, 1fr)`
                      : `80px repeat(${dateRange.length * technicians.length}, 1fr)`,
                  height: "20px", // Compact 20px per 30-minute slot
                }}
              >
                {/* Time Label - only show on the hour */}
                <div
                  className={cn(
                    "bg-muted/20 text-[10px] font-medium text-center flex items-center justify-center border-r",
                    timeSlot.minute === 30 && "text-muted-foreground/50",
                  )}
                >
                  {timeSlot.minute === 0 ? timeSlot.display : ""}
                </div>

                {/* Time Slots */}
                {viewMode === "day"
                  ? technicians.map((tech: any) => (
                      <DroppableTimeSlot
                        key={`${tech.id}-${timeSlot.display}`}
                        technicianId={tech.id}
                        date={dateRange[0]}
                        timeSlot={timeSlot}
                        isWorkingHours={timeSlot.hour >= 8 && timeSlot.hour < 18}
                      >
                        {getServicesForTechnicianDateAndTime(tech.id, dateRange[0], timeSlot).map((service: any) => {
                          const isFirstSlot =
                            service.scheduled_time && service.scheduled_time.startsWith(timeSlot.display)

                          if (!isFirstSlot) return null

                          return (
                            <DraggableServiceCard
                              key={service.id}
                              service={service}
                              technicianColor={getTechnicianColor(tech.id)}
                              inCalendar
                              onClick={() => onServiceClick(service)}
                            />
                          )
                        })}
                      </DroppableTimeSlot>
                    ))
                  : dateRange.map((date: Date) =>
                      technicians.map((tech: any) => (
                        <DroppableTimeSlot
                          key={`${date}-${tech.id}-${timeSlot.display}`}
                          technicianId={tech.id}
                          date={date}
                          timeSlot={timeSlot}
                          isWorkingHours={timeSlot.hour >= 8 && timeSlot.hour < 18}
                          compact
                        >
                          {getServicesForTechnicianDateAndTime(tech.id, date, timeSlot).map((service: any) => {
                            const isFirstSlot =
                              service.scheduled_time && service.scheduled_time.startsWith(timeSlot.display)

                            if (!isFirstSlot) return null

                            return (
                              <DraggableServiceCard
                                key={service.id}
                                service={service}
                                technicianColor={getTechnicianColor(tech.id)}
                                inCalendar
                                compact
                                onClick={() => onServiceClick(service)}
                              />
                            )
                          })}
                        </DroppableTimeSlot>
                      )),
                    )}
              </div>
            ))}
          </div>
        </div>
      </ScrollArea>
    </Card>
  )
}

function TechnicianHeader({ technician, compact = false }: { technician: any; compact?: boolean }) {
  return (
    <div
      className={cn(
        "text-center p-2 bg-gradient-to-b from-muted to-muted/50 rounded-md border shadow-sm",
        compact && "p-1",
      )}
    >
      <div className="flex items-center justify-center gap-2">
        <div
          className={cn("rounded-full border border-white shadow", compact ? "w-2 h-2" : "w-3 h-3")}
          style={{ backgroundColor: getTechnicianColor(technician.id) }}
        />
        {!compact && <span className="text-sm font-semibold truncate">{technician.full_name}</span>}
      </div>
    </div>
  )
}

// Draggable Service Card Component
function DraggableServiceCard({
  service,
  technicianColor,
  inCalendar = false,
  compact = false,
  onClick,
}: {
  service: any
  technicianColor?: string
  inCalendar?: boolean
  compact?: boolean
  onClick?: () => void
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: service.id,
  })

  const duration = service.estimated_duration_minutes || 120
  const slotsNeeded = Math.ceil(duration / 30)
  const height = inCalendar ? slotsNeeded * 20 : "auto" // 20px per 30-minute slot

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={cn(
        "rounded cursor-move border transition-all overflow-hidden",
        isDragging && "opacity-50",
        inCalendar ? "absolute inset-x-0.5" : "w-full p-2",
        compact && inCalendar && "px-0.5",
      )}
      style={{
        backgroundColor: technicianColor || "#94a3b8",
        height: inCalendar ? `${height}px` : "auto",
        minHeight: inCalendar ? "20px" : "auto",
      }}
      onClick={(e) => {
        e.stopPropagation()
        onClick?.()
      }}
    >
      <div className={cn("flex items-start gap-1 text-white h-full", inCalendar && "px-1 py-0.5")}>
        {!compact && <Grip className="h-3 w-3 flex-shrink-0 mt-0.5 opacity-70" />}
        <div className="flex-1 min-w-0">
          <p className={cn("font-semibold truncate", compact ? "text-[9px]" : "text-xs")}>
            {service.clients?.client_name || service.client_name}
          </p>
          {!compact && (
            <>
              <p className="text-[10px] opacity-90 truncate">
                {service.client_locations?.location_name || service.location_name}
              </p>
              {service.scheduled_time && height > 40 && (
                <div className="flex items-center gap-1 mt-1">
                  <Clock className="h-2.5 w-2.5" />
                  <span className="text-[10px]">{service.scheduled_time.slice(0, 5)}</span>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

// Droppable Time Slot Component
function DroppableTimeSlot({
  technicianId,
  date,
  timeSlot,
  isWorkingHours,
  compact = false,
  children,
}: {
  technicianId: string
  date: Date
  timeSlot: any
  isWorkingHours: boolean
  compact?: boolean
  children: React.ReactNode
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `${technicianId}-${format(date, "yyyy-MM-dd")}-${timeSlot.display}`,
    data: {
      technicianId,
      date,
      timeSlot,
    },
  })

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "relative transition-colors",
        isWorkingHours ? "bg-green-50/30 dark:bg-green-950/10" : "bg-muted/10",
        isOver && "bg-primary/10 ring-1 ring-primary/50 ring-inset",
        compact && "border-r last:border-r-0",
      )}
    >
      {children}
    </div>
  )
}

// Helper function to get consistent colors per technician
function getTechnicianColor(technicianId: string): string {
  const colors = [
    "#ec4899", // pink
    "#22c55e", // green
    "#3b82f6", // blue
    "#f59e0b", // amber
    "#8b5cf6", // purple
    "#ef4444", // red
    "#14b8a6", // teal
    "#f97316", // orange
  ]

  const hash = technicianId.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0)
  return colors[hash % colors.length]
}
