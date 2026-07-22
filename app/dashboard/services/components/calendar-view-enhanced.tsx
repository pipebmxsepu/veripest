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
  isSameDay,
  parseISO,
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
import { cn } from "@/lib/utils"
import { useToast } from "@/hooks/use-toast"

type ViewMode = "day" | "5days" | "week"

export function CalendarViewEnhanced() {
  const [viewMode, setViewMode] = useState<ViewMode>("day")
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

  // Time slots (5 AM to 10 PM)
  const timeSlots = Array.from({ length: 17 }, (_, i) => i + 5)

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
      case "5days":
        return eachDayOfInterval({
          start: currentDate,
          end: addDays(currentDate, 4),
        })
      case "week":
        return eachDayOfInterval({
          start: startOfWeek(currentDate, { weekStartsOn: 1 }),
          end: endOfWeek(currentDate, { weekStartsOn: 1 }),
        })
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
      case "5days":
        setCurrentDate(direction === "next" ? addDays(currentDate, 5) : subDays(currentDate, 5))
        break
      case "week":
        setCurrentDate(direction === "next" ? addWeeks(currentDate, 1) : subWeeks(currentDate, 1))
        break
    }
  }

  const filteredServices = services.filter((service) => {
    if (selectedTechnician !== "all" && service.technician_id !== selectedTechnician) return false
    if (selectedServiceType !== "all" && !(service.service_category_categories?.includes(selectedServiceType) || service.service_type_category === selectedServiceType)) return false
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

    if (dropData.hour !== undefined) {
      updates.scheduled_time = `${String(dropData.hour).padStart(2, "0")}:00:00`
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

  const getServicesForTechnicianDateAndTime = (technicianId: string, date: Date, hour: number) => {
    return filteredServices.filter((service) => {
      if (service.technician_id !== technicianId) return false
      if (!isSameDay(parseISO(service.scheduled_date), date)) return false

      if (service.scheduled_time) {
        const [serviceHour] = service.scheduled_time.split(":").map(Number)
        const serviceDuration = service.estimated_duration_minutes || 120
        const serviceEndHour = serviceHour + Math.ceil(serviceDuration / 60)

        return hour >= serviceHour && hour < serviceEndHour
      }

      return false
    })
  }

  const activeService = activeId ? [...services, ...unassignedServices].find((s) => s.id === activeId) : null

  return (
    <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
      <div className="flex gap-4 h-[calc(100vh-12rem)]">
        {/* Sidebar with Unassigned Services */}
        <Card
          className={cn(
            "flex-shrink-0 transition-all duration-300 overflow-hidden",
            "hidden md:block",
            sidebarCollapsed ? "md:w-0" : "md:w-80",
          )}
        >
          <div className="p-4 border-b bg-muted/30">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-semibold">Trabajos Pendientes</h3>
              <Badge variant="secondary">{unassignedServices.length}</Badge>
            </div>
            <p className="text-xs text-muted-foreground">Arrastra para asignar técnico y fecha</p>
          </div>

          <div className="p-2 space-y-2 overflow-y-auto max-h-[calc(100vh-18rem)]">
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
                  className="hidden md:flex"
                >
                  {sidebarCollapsed ? "Mostrar" : "Ocultar"} Pendientes
                </Button>

                <div className="md:hidden">
                  <Badge variant="secondary" className="text-xs">
                    {unassignedServices.length} pendientes
                  </Badge>
                </div>

                <Separator orientation="vertical" className="h-6 hidden md:block" />

                <div className="flex items-center gap-1 md:gap-2">
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 md:h-9 md:w-9 bg-transparent"
                    onClick={() => navigate("prev")}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" size="sm" className="h-8 md:h-9 px-2 md:px-3 bg-transparent">
                        <CalendarIcon className="h-4 w-4 md:mr-2" />
                        <span className="hidden md:inline">Elegir fecha</span>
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
                    className="h-8 md:h-9 px-2 md:px-3 bg-transparent"
                    onClick={() => setCurrentDate(new Date())}
                  >
                    Hoy
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 md:h-9 md:w-9 bg-transparent"
                    onClick={() => navigate("next")}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>

                <h2 className="text-sm md:text-lg font-semibold hidden lg:block">
                  {format(currentDate, "EEEE, d 'de' MMMM", { locale: es })}
                </h2>
              </div>

              <div className="flex items-center gap-1 md:gap-2">
                <div className="flex items-center gap-0.5 md:gap-1 border rounded-md">
                  <Button
                    variant={viewMode === "day" ? "default" : "ghost"}
                    size="sm"
                    className="h-7 px-2 md:h-9 md:px-3 text-xs md:text-sm"
                    onClick={() => setViewMode("day")}
                  >
                    Día
                  </Button>
                  <Button
                    variant={viewMode === "5days" ? "default" : "ghost"}
                    size="sm"
                    className="h-7 px-2 md:h-9 md:px-3 text-xs md:text-sm hidden sm:flex"
                    onClick={() => setViewMode("5days")}
                  >
                    5 días
                  </Button>
                  <Button
                    variant={viewMode === "week" ? "default" : "ghost"}
                    size="sm"
                    className="h-7 px-2 md:h-9 md:px-3 text-xs md:text-sm"
                    onClick={() => setViewMode("week")}
                  >
                    Semana
                  </Button>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 md:h-9 px-2 md:px-3 bg-transparent"
                  onClick={() => setShowFilters(!showFilters)}
                >
                  <Filter className="h-3 w-3 md:h-4 md:w-4 md:mr-2" />
                  <span className="hidden md:inline">Filtros</span>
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

          {/* Calendar Grid */}
          <Card className="flex-1 p-2 md:p-4 overflow-auto">
            <div className="min-w-[600px] md:min-w-full">
              {/* Technicians Header */}
              <div
                className="grid gap-1 md:gap-2 mb-2 md:mb-3 sticky top-0 bg-background z-20 pb-2"
                style={{ gridTemplateColumns: `60px repeat(${technicians.length}, 1fr)` }}
              >
                <div className="font-bold text-[10px] md:text-xs text-muted-foreground flex items-center justify-center">
                  HORA
                </div>
                {technicians.map((technician) => (
                  <div
                    key={technician.id}
                    className="text-center p-1 md:p-2 bg-gradient-to-b from-muted to-muted/50 rounded-md md:rounded-lg border shadow-sm"
                  >
                    <div className="flex items-center justify-center gap-1 md:gap-2">
                      <div
                        className="w-2 h-2 md:w-3 md:h-3 rounded-full border border-white shadow"
                        style={{ backgroundColor: getTechnicianColor(technician.id) }}
                      />
                      <span className="text-[10px] md:text-sm font-semibold truncate">{technician.full_name}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Time Grid */}
              <div className="border rounded-lg overflow-hidden">
                {timeSlots.map((hour, index) => (
                  <div
                    key={hour}
                    className={cn("grid gap-1 md:gap-2", index !== 0 && "border-t")}
                    style={{ gridTemplateColumns: `60px repeat(${technicians.length}, 1fr)`, minHeight: "60px" }}
                  >
                    {/* Hour Label */}
                    <div className="bg-muted/30 p-1 md:p-2 text-[10px] md:text-sm font-semibold text-center flex items-start justify-center border-r">
                      {hour}:00
                    </div>

                    {/* Technician Columns */}
                    {technicians.map((technician, techIndex) => (
                      <DroppableTimeSlot
                        key={`${technician.id}-${hour}`}
                        technicianId={technician.id}
                        date={currentDate}
                        hour={hour}
                        isWorkingHours={hour >= 9 && hour < 18}
                        isLastColumn={techIndex === technicians.length - 1}
                      >
                        {getServicesForTechnicianDateAndTime(technician.id, currentDate, hour).map((service) => {
                          const isFirstHour =
                            service.scheduled_time && Number.parseInt(service.scheduled_time.split(":")[0]) === hour

                          if (!isFirstHour) return null

                          return (
                            <DraggableServiceCard
                              key={service.id}
                              service={service}
                              technicianColor={getTechnicianColor(technician.id)}
                              inCalendar
                              onClick={() => setSelectedService(service)}
                            />
                          )
                        })}
                      </DroppableTimeSlot>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Drag Overlay */}
      <DragOverlay>
        {activeService ? (
          <Card className="p-3 opacity-90 shadow-2xl border-2 border-primary">
            <div className="flex items-center gap-2">
              <Grip className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="font-semibold text-sm">{activeService.clients?.client_name}</p>
                <p className="text-xs text-muted-foreground">{activeService.client_locations?.location_name}</p>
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

// Draggable Service Card Component
function DraggableServiceCard({
  service,
  technicianColor,
  inCalendar = false,
  onClick,
}: {
  service: any
  technicianColor?: string
  inCalendar?: boolean
  onClick?: () => void
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: service.id,
  })

  const duration = service.estimated_duration_minutes || 120
  const height = inCalendar ? (duration / 60) * 80 : "auto"

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={cn(
        "rounded-lg p-2 cursor-move border-2 transition-all",
        isDragging && "opacity-50",
        inCalendar ? "absolute inset-x-1" : "w-full",
      )}
      style={{
        backgroundColor: technicianColor || "#94a3b8",
        height: inCalendar ? `${height}px` : "auto",
        minHeight: inCalendar ? "40px" : "auto",
      }}
      onClick={(e) => {
        e.stopPropagation()
        onClick?.()
      }}
    >
      <div className="flex items-start gap-2 text-white">
        <Grip className="h-3 w-3 flex-shrink-0 mt-0.5 opacity-70" />
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-xs truncate">{service.clients?.client_name || service.client_name}</p>
          <p className="text-[10px] opacity-90 truncate">
            {service.client_locations?.location_name || service.location_name}
          </p>
          {service.scheduled_time && (
            <div className="flex items-center gap-1 mt-1">
              <Clock className="h-2.5 w-2.5" />
              <span className="text-[10px]">{service.scheduled_time.slice(0, 5)}</span>
            </div>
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
  hour,
  isWorkingHours,
  isLastColumn,
  children,
}: {
  technicianId: string
  date: Date
  hour: number
  isWorkingHours: boolean
  isLastColumn: boolean
  children: React.ReactNode
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `${technicianId}-${format(date, "yyyy-MM-dd")}-${hour}`,
    data: {
      technicianId,
      date,
      hour,
    },
  })

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "relative p-1 transition-colors",
        isWorkingHours ? "bg-amber-50/30 dark:bg-amber-950/10" : "bg-muted/10",
        !isLastColumn && "border-r",
        isOver && "bg-primary/10 ring-2 ring-primary/50 ring-inset",
      )}
    >
      {children}
    </div>
  )
}

// Helper function
function getTechnicianColor(technicianId: string): string {
  const colors = [
    "#c026d3", // fuchsia-600
    "#84cc16", // lime-500
    "#ec4899", // pink-500
    "#22c55e", // green-500
    "#3b82f6", // blue-500
    "#f59e0b", // amber-500
    "#ef4444", // red-500
    "#8b5cf6", // violet-500
  ]

  const hash = technicianId.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0)
  return colors[hash % colors.length]
}
