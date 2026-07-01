"use client"

import { Badge } from "@/components/ui/badge"
import { User } from "lucide-react" // Import the User component

import { DialogTitle } from "@/components/ui/dialog"
import { DialogHeader } from "@/components/ui/dialog"
import { DialogContent } from "@/components/ui/dialog"
import { Dialog } from "@/components/ui/dialog"
import { useState, useEffect } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ChevronLeft, ChevronRight, Filter, CalendarIcon, Bell } from "lucide-react"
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
  getHours,
  getMinutes,
} from "date-fns"
import { es } from "date-fns/locale"
import { CalendarFilters } from "./calendar-filters"
import { ServiceDetailDialog } from "./service-detail-dialog"
import { getScheduledServices, updateServiceSchedule } from "@/actions/services"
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
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"
import { useToast } from "@/hooks/use-toast"
import { Clock, MapPin, CheckCircle2, AlertCircle, Loader2 } from "lucide-react"

type ViewMode = "day" | "week" | "month"

const HOUR_SLOT_HEIGHT = 35 // Reduced to 35px to fit 24 hours without scroll
const START_HOUR = 0 // Show all hours from 00:00
const END_HOUR = 24 // to 23:00
const HOURS_TO_SHOW = END_HOUR - START_HOUR // 24 hours total

export function CalendarViewProfessional() {
  const [viewMode, setViewMode] = useState<ViewMode>("week")
  const [currentDate, setCurrentDate] = useState(new Date())
  const [showFilters, setShowFilters] = useState(false)
  const [services, setServices] = useState<any[]>([])
  const [technicians, setTechnicians] = useState<any[]>([])
  const [selectedService, setSelectedService] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [activeId, setActiveId] = useState<string | null>(null)
  const { toast } = useToast()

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

  const timeSlots = Array.from({ length: HOURS_TO_SHOW }, (_, i) => ({
    hour: START_HOUR + i,
    display: `${String(START_HOUR + i).padStart(2, "0")}:00`,
  }))

  useEffect(() => {
    loadData()
  }, [currentDate, viewMode])

  async function loadData() {
    setLoading(true)
    const [servicesResult, techniciansResult] = await Promise.all([getScheduledServices(), getTechnicians()])

    if (servicesResult.success && servicesResult.data) {
      setServices(servicesResult.data)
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
        // Obtener el primer y último día del mes
        const monthStart = startOfMonth(currentDate)
        const monthEnd = endOfMonth(currentDate)
        
        // Obtener el inicio de la semana del primer día (para incluir días del mes anterior si es necesario)
        const calendarStart = startOfWeek(monthStart, { weekStartsOn: 1 }) // 1 = lunes
        
        // Obtener el fin de la semana del último día (para incluir días del mes siguiente si es necesario)
        const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 1 })
        
        return eachDayOfInterval({ start: calendarStart, end: calendarEnd })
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

  const filteredTechnicians =
    selectedTechnician !== "all" ? technicians.filter((t) => t.id === selectedTechnician) : technicians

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

    if (dropData.hour !== undefined) {
      // Round to nearest hour for better snap-to behavior
      const roundedHour = Math.round(dropData.hour)
      updates.scheduled_time = `${String(roundedHour).padStart(2, "0")}:00:00`
    }

    setServices((prevServices) =>
      prevServices.map((service) => (service.id === serviceId ? { ...service, ...updates } : service)),
    )

    const result = await updateServiceSchedule(serviceId, updates)

    if (result.success) {
      toast({
        title: "Servicio actualizado",
        description: "El servicio ha sido reprogramado exitosamente",
      })
    } else {
      toast({
        title: "Error",
        description: result.error || "No se pudo actualizar el servicio",
        variant: "destructive",
      })
      // Revert optimistic update on error
      loadData()
    }
  }

  const getCurrentTimePosition = () => {
    const now = new Date()
    const hours = getHours(now)
    const minutes = getMinutes(now)
    return hours + minutes / 60
  }

  const activeService = activeId ? services.find((s) => s.id === activeId) : null

  return (
    <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
      <div className="flex flex-col gap-4">
        {/* Header Controls */}
        <Card className="p-3 md:p-4">
          <div className="flex items-center justify-between flex-wrap gap-2 md:gap-4">
            <div className="flex items-center gap-2 md:gap-4 flex-wrap">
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
                      <span className="hidden sm:inline">Elegir fecha</span>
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

              <h2 className="text-base md:text-lg font-semibold">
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
                <span className="hidden sm:inline">Filtros</span>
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
        {loading ? (
          <Card className="p-12 text-center">
            <Loader2 className="h-8 w-8 animate-spin mx-auto mb-2" />
            <p className="text-muted-foreground">Cargando servicios...</p>
          </Card>
        ) : viewMode === "month" ? (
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
            technicians={filteredTechnicians}
            services={filteredServices}
            getCurrentTimePosition={getCurrentTimePosition}
            onServiceClick={setSelectedService}
          />
        )}
      </div>

      <DragOverlay>{activeService ? <ServiceBlockOverlay service={activeService} /> : null}</DragOverlay>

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
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const [showDayDialog, setShowDayDialog] = useState(false)

  const getServicesForDate = (date: Date) => {
    return services.filter((s) => isSameDay(parseISO(s.scheduled_date), date))
  }

  const selectedDateServices = selectedDate ? getServicesForDate(selectedDate) : []

  return (
    <>
      <Card className="p-4 overflow-auto">
        <div className="grid grid-cols-7 gap-2 mb-2">
          {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((day) => (
            <div key={day} className="text-center font-semibold text-sm text-muted-foreground p-2">
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-2">
          {dateRange.map((date) => {
            const dayServices = getServicesForDate(date)
            const isCurrentMonth = isSameMonth(date, currentDate)
            const isTodayDate = isToday(date)

            return (
              <div
                key={date.toISOString()}
                className={cn(
                  "border rounded-lg p-2 min-h-[120px] transition-colors",
                  !isCurrentMonth && "bg-muted/20 opacity-50",
                  isTodayDate && "ring-2 ring-primary bg-primary/5",
                )}
              >
                <div className={cn("text-base font-semibold mb-2", isTodayDate && "text-primary")}>
                  {format(date, "d")}
                </div>
                <div className="space-y-1">
                  {dayServices.slice(0, 3).map((service) => (
                    <div
                      key={service.id}
                      className="text-xs p-2 rounded bg-primary/10 hover:bg-primary/20 cursor-pointer truncate border border-primary/20"
                      onClick={() => onServiceClick(service)}
                      title={service.clients?.fantasy_name || service.clients?.business_name || service.clients?.client_name || "Sin cliente"}
                    >
                      <div className="font-medium truncate flex-1" style={{ color: "hsl(var(--chart-1))" }}>
                        {service.clients?.fantasy_name || service.clients?.business_name || service.clients?.client_name || "Sin cliente"}
                      </div>
                      <div className="text-muted-foreground truncate">{service.scheduled_time?.slice(0, 5)}</div>
                    </div>
                  ))}
                  {dayServices.length > 3 && (
                    <button
                      className="w-full text-xs text-center text-primary hover:text-primary/80 font-medium pt-1 transition-colors"
                      onClick={() => {
                        setSelectedDate(date)
                        setShowDayDialog(true)
                      }}
                    >
                      +{dayServices.length - 3} más
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </Card>

      <Dialog open={showDayDialog} onOpenChange={setShowDayDialog}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>
              Servicios del {selectedDate && format(selectedDate, "d 'de' MMMM 'de' yyyy", { locale: es })}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-2 mt-4">
            {selectedDateServices.map((service) => (
              <Card
                key={service.id}
                className="p-4 hover:bg-accent cursor-pointer transition-colors"
                onClick={() => {
                  setShowDayDialog(false)
                  onServiceClick(service)
                }}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 space-y-1">
                    <div className="font-semibold text-base">
                      {service.clients?.fantasy_name || service.clients?.business_name || service.clients?.client_name || "Sin cliente"}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {service.client_locations?.location_name || "Sin sede"}
                    </div>
                    <div className="flex items-center gap-4 text-sm">
                      <span className="flex items-center gap-1">
                        <Clock className="h-4 w-4" />
                        {service.scheduled_time?.slice(0, 5)} - {service.estimated_duration_minutes || 60} min
                      </span>
                      <span className="flex items-center gap-1">
                        <User className="h-4 w-4" />
                        {service.user_profiles?.full_name || "Sin técnico"}
                      </span>
                    </div>
                  </div>
                  <Badge
                    variant={
                      service.status === "completed"
                        ? "default"
                        : service.status === "in_progress"
                          ? "secondary"
                          : "outline"
                    }
                  >
                    {service.status === "completed"
                      ? "Completado"
                      : service.status === "in_progress"
                        ? "En progreso"
                        : "Pendiente"}
                  </Badge>
                </div>
              </Card>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

function TimelineView({
  viewMode,
  dateRange,
  timeSlots,
  technicians,
  services,
  getCurrentTimePosition,
  onServiceClick,
}: any) {
  const currentTimePosition = getCurrentTimePosition()
  const showCurrentTime = dateRange.some((date: Date) => isToday(date))

  const getServiceBlockStyle = (service: any) => {
    if (!service.scheduled_time) return null

    const [hour, minute] = service.scheduled_time.split(":").map(Number)
    const startPosition = hour - START_HOUR + minute / 60
    const durationHours = (service.estimated_duration_minutes || 120) / 60

    return {
      top: `${startPosition * HOUR_SLOT_HEIGHT}px`,
      height: `${durationHours * HOUR_SLOT_HEIGHT - 4}px`,
    }
  }

  const getServicesForTechnicianAndDate = (technicianId: string, date: Date) => {
    return services.filter((s: any) => s.technician_id === technicianId && isSameDay(parseISO(s.scheduled_date), date))
  }

  const technicianColors = [
    "hsl(var(--chart-1))",
    "hsl(var(--chart-2))",
    "hsl(var(--chart-3))",
    "hsl(var(--chart-4))",
    "hsl(var(--chart-5))",
  ]

  return (
    <Card className="overflow-hidden">
      <ScrollArea className="h-[calc(100vh-16rem)]">
        <div className="p-3">
          {/* Date/Technician Headers */}
          <div
            className="grid gap-2 mb-2 sticky top-0 bg-background z-20 pb-2 border-b"
            style={{
              gridTemplateColumns:
                viewMode === "day"
                  ? `50px repeat(${technicians.length}, minmax(200px, 1fr))`
                  : `50px repeat(${dateRange.length}, minmax(150px, 1fr))`,
            }}
          >
            <div className="font-bold text-xs text-muted-foreground flex items-center justify-center">HORA</div>

            {viewMode === "day"
              ? technicians.map((tech: any, index: number) => (
                  <div
                    key={tech.id}
                    className="text-center p-2 rounded-lg border"
                    style={{ borderColor: technicianColors[index % technicianColors.length] }}
                  >
                    <div
                      className="w-3 h-3 rounded-full mx-auto mb-1"
                      style={{ backgroundColor: technicianColors[index % technicianColors.length] }}
                    />
                    <div className="font-semibold text-sm truncate">{tech.full_name.split(" ")[0]}</div>
                  </div>
                ))
              : dateRange.map((date: Date) => {
                  const isTodayDate = isToday(date)
                  return (
                    <div
                      key={date.toISOString()}
                      className={cn("text-center p-3 rounded-lg border", isTodayDate && "bg-primary/5 border-primary")}
                    >
                      <div className="text-xs text-muted-foreground">{format(date, "EEE", { locale: es })}</div>
                      <div className={cn("text-xl font-bold", isTodayDate && "text-primary")}>{format(date, "d")}</div>
                      <div className="text-xs text-muted-foreground">{format(date, "MMM", { locale: es })}</div>
                    </div>
                  )
                })}
          </div>

          {/* Time Grid */}
          <div
            className="grid gap-2 relative"
            style={{
              gridTemplateColumns:
                viewMode === "day"
                  ? `50px repeat(${technicians.length}, minmax(200px, 1fr))`
                  : `50px repeat(${dateRange.length}, minmax(150px, 1fr))`,
            }}
          >
            {/* Time Labels Column */}
            <div className="space-y-0">
              {timeSlots.map((slot: any) => (
                <div
                  key={slot.hour}
                  className="flex items-start justify-end pr-2 text-xs text-muted-foreground font-medium"
                  style={{ height: `${HOUR_SLOT_HEIGHT}px` }}
                >
                  {slot.display}
                </div>
              ))}
            </div>

            {/* Service Columns */}
            {viewMode === "day"
              ? technicians.map((tech: any, techIndex: number) => (
                  <TimeSlotColumn
                    key={tech.id}
                    technicianId={tech.id}
                    date={dateRange[0]}
                    services={getServicesForTechnicianAndDate(tech.id, dateRange[0])}
                    timeSlots={timeSlots}
                    getServiceBlockStyle={getServiceBlockStyle}
                    onServiceClick={onServiceClick}
                    color={technicianColors[techIndex % technicianColors.length]}
                    showCurrentTime={showCurrentTime}
                    currentTimePosition={currentTimePosition}
                  />
                ))
              : dateRange.map((date: Date) => (
                  <div key={date.toISOString()} className="space-y-0 relative">
                    {timeSlots.map((slot: any) => (
                      <DroppableTimeSlot
                        key={`${date}-${slot.hour}`}
                        technicianId={technicians[0]?.id}
                        date={date}
                        hour={slot.hour}
                        height={HOUR_SLOT_HEIGHT}
                      />
                    ))}

                    {/* Services for this date (across all technicians in week view) */}
                    {technicians.map((tech: any, techIndex: number) => {
                      const techServices = getServicesForTechnicianAndDate(tech.id, date)
                      return techServices.map((service: any) => {
                        const style = getServiceBlockStyle(service)
                        if (!style) return null

                        return (
                          <DraggableServiceBlock
                            key={service.id}
                            service={service}
                            style={style}
                            onClick={() => onServiceClick(service)}
                            color={technicianColors[techIndex % technicianColors.length]}
                            compact={viewMode === "week"}
                          />
                        )
                      })
                    })}

                    {showCurrentTime && isToday(date) && (
                      <div
                        className="absolute left-0 right-0 h-0.5 bg-red-500 z-10 pointer-events-none"
                        style={{ top: `${currentTimePosition * HOUR_SLOT_HEIGHT}px` }}
                      >
                        <div className="absolute -left-2 -top-2 w-4 h-4 bg-red-500 rounded-full" />
                      </div>
                    )}
                  </div>
                ))}
          </div>
        </div>
      </ScrollArea>
    </Card>
  )
}

function TimeSlotColumn({
  technicianId,
  date,
  services,
  timeSlots,
  getServiceBlockStyle,
  onServiceClick,
  color,
  showCurrentTime,
  currentTimePosition,
}: any) {
  return (
    <div className="relative space-y-0">
      {timeSlots.map((slot: any) => (
        <DroppableTimeSlot
          key={slot.hour}
          technicianId={technicianId}
          date={date}
          hour={slot.hour}
          height={HOUR_SLOT_HEIGHT}
        />
      ))}

      {/* Render services as absolutely positioned blocks */}
      {services.map((service: any) => {
        const style = getServiceBlockStyle(service)
        if (!style) return null

        return (
          <DraggableServiceBlock
            key={service.id}
            service={service}
            style={style}
            onClick={() => onServiceClick(service)}
            color={color}
          />
        )
      })}

      {showCurrentTime && isToday(date) && (
        <div
          className="absolute left-0 right-0 h-0.5 bg-red-500 z-10 pointer-events-none"
          style={{ top: `${currentTimePosition * HOUR_SLOT_HEIGHT}px` }}
        >
          <div className="absolute -left-2 -top-2 w-4 h-4 bg-red-500 rounded-full" />
        </div>
      )}
    </div>
  )
}

function DroppableTimeSlot({ technicianId, date, hour, height }: any) {
  const { setNodeRef, isOver } = useDroppable({
    id: `slot-${technicianId}-${format(date, "yyyy-MM-dd")}-${hour}`,
    data: {
      technicianId,
      date,
      hour,
    },
  })

  return (
    <div
      ref={setNodeRef}
      className={cn("border-b border-r border-border/30 transition-colors", isOver && "bg-primary/10 border-primary")}
      style={{ height: `${height}px` }}
    />
  )
}

// Returns the display color for a service block based on its status.
// in_progress = orange, completed = green, pending/scheduled = technician color
function getStatusColor(status: string, techColor: string): string {
  switch (status) {
    case "in_progress":        return "#f97316"  // orange-500
    case "completed":          return "#16a34a"  // green-600
    case "pending_validation": return "#8b5cf6"  // violet-500
    case "cancelled":          return "#6b7280"  // gray-500
    default:                   return techColor
  }
}

function DraggableServiceBlock({ service, style, onClick, color, compact = false }: any) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: service.id,
  })

  const statusIcon =
    {
      pending: AlertCircle,
      scheduled: AlertCircle,
      in_progress: Clock,
      completed: CheckCircle2,
      pending_validation: CheckCircle2,
    }[service.status] || Clock

  const StatusIcon = statusIcon
  const blockColor = getStatusColor(service.status, color)

  const clientName = service.clients?.fantasy_name || service.clients?.client_name || service.client_name || "Sin cliente"
  const technicianName = service.user_profiles?.full_name || "Sin técnico"

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      className={cn(
        "absolute left-1 right-1 rounded-lg cursor-pointer transition-all hover:shadow-lg z-10",
        "border-l-4 overflow-hidden",
        isDragging && "opacity-50 scale-95",
        compact ? "p-1.5" : "p-2"
      )}
      style={{
        ...style,
        backgroundColor: `color-mix(in srgb, ${blockColor} 15%, white)`,
        borderLeftColor: blockColor,
      }}
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
    >
      <div className={cn("flex flex-col h-full space-y-0.5", compact ? "text-[10px]" : "text-xs")}>
        <div className="flex items-start justify-between gap-1">
          <div className="font-semibold truncate flex-1" style={{ color: blockColor }}>
            {clientName}
          </div>
          <div className="flex items-center gap-1">
            {service.requires_reminder && service.reminder_status === "pending" && (
              <Bell className={cn("flex-shrink-0 text-orange-500", compact ? "h-2.5 w-2.5" : "h-3 w-3")} />
            )}
            <StatusIcon className={cn("flex-shrink-0", compact ? "h-2.5 w-2.5" : "h-3 w-3")} style={{ color: blockColor }} />
          </div>
        </div>
        <div className="flex items-center gap-1 text-muted-foreground">
          <Clock className={cn("flex-shrink-0", compact ? "h-2 w-2" : "h-2.5 w-2.5")} />
          <span className="truncate">{service.scheduled_time?.slice(0, 5)}</span>
        </div>
        {compact && (
          <div className="flex items-center gap-1 text-muted-foreground truncate" title={technicianName}>
            <User className="h-2 w-2 flex-shrink-0" />
            <span className="truncate font-medium" style={{ color }}>
              {technicianName.split(" ")[0]}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

function ServiceBlockOverlay({ service }: any) {
  const clientName = service.clients?.client_name || service.client_name || "Sin cliente"

  return (
    <Card className="p-3 opacity-90 shadow-2xl border-2 border-primary w-64">
      <div className="font-semibold text-sm truncate">{clientName}</div>
      <div className="text-xs text-muted-foreground truncate mt-1">{service.client_locations?.location_name}</div>
      <div className="text-xs text-muted-foreground mt-1">
        {service.scheduled_time?.slice(0, 5)} - {service.estimated_duration_minutes}min
      </div>
    </Card>
  )
}
