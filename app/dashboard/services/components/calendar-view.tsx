"use client"

import { useState, useEffect } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ChevronLeft, ChevronRight, Filter, CalendarIcon } from "lucide-react"
import {
  format,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  addWeeks,
  subWeeks,
  startOfMonth,
  endOfMonth,
  addMonths,
  subMonths,
  addDays,
  subDays,
  isSameDay,
} from "date-fns"
import { es } from "date-fns/locale"
import { CalendarFilters } from "./calendar-filters"
import { ServiceCard } from "./service-card"
import { ServiceDetailDialog } from "./service-detail-dialog"
import { getScheduledServices } from "@/actions/services"
import { getTechnicians } from "@/actions/users"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { useRouter } from "next/navigation"
import { toast } from "@/components/ui/use-toast"
import { updateServiceSchedule } from "@/actions/services"

type ViewMode = "day" | "week" | "month"

export function CalendarView() {
  const [viewMode, setViewMode] = useState<ViewMode>("day")
  const [currentDate, setCurrentDate] = useState(new Date())
  const [showFilters, setShowFilters] = useState(false)
  const [services, setServices] = useState<any[]>([])
  const [technicians, setTechnicians] = useState<any[]>([])
  const [selectedService, setSelectedService] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const router = useRouter()

  // Optimistic update for drag-and-drop
  const [optimisticServices, setOptimisticServices] = useState<any[]>([])

  useEffect(() => {
    setOptimisticServices(services)
  }, [services])

  // Filters
  const [selectedTechnician, setSelectedTechnician] = useState<string>("all")
  const [selectedServiceType, setSelectedServiceType] = useState<string>("all")
  const [selectedClient, setSelectedClient] = useState<string>("all")

  // Time slots (5 AM to 8 PM)
  const timeSlots = Array.from({ length: 16 }, (_, i) => i + 5)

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
        return eachDayOfInterval({ start: startOfMonth(currentDate), end: endOfMonth(currentDate) })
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

  const filteredServices = optimisticServices.filter((service) => {
    if (selectedTechnician !== "all" && service.technician_id !== selectedTechnician) return false
    if (selectedServiceType !== "all" && service.service_type_id !== selectedServiceType) return false
    if (selectedClient !== "all" && service.client_id !== selectedClient) return false
    return true
  })

  const getServicesForTechnicianDateAndTime = (technicianId: string, date: Date, hour: number) => {
    return filteredServices.filter((service) => {
      if (service.technician_id !== technicianId) return false
      if (!isSameDay(new Date(service.scheduled_date), date)) return false

      if (service.scheduled_time) {
        const [serviceHour] = service.scheduled_time.split(":").map(Number)
        const serviceDuration = service.estimated_duration_minutes || 120
        const serviceEndHour = serviceHour + Math.ceil(serviceDuration / 60)

        return hour >= serviceHour && hour < serviceEndHour
      }

      return false
    })
  }

  const getServicePosition = (service: any) => {
    if (!service.scheduled_time) return { top: 0, height: 60 }

    const [hour, minute] = service.scheduled_time.split(":").map(Number)
    const duration = service.estimated_duration_minutes || 120

    const minutesSinceStart = (hour - 5) * 60 + minute
    const top = (minutesSinceStart / 60) * 60 // 60px per hour
    const height = (duration / 60) * 60

    return { top, height: Math.max(height, 40) }
  }

  async function handleServiceMove(serviceId: string, newDate: Date, newTechnicianId?: string) {
    // Optimistically update UI
    setOptimisticServices((prev) =>
      prev.map((s) =>
        s.id === serviceId
          ? { ...s, scheduled_date: format(newDate, "yyyy-MM-dd"), technician_id: newTechnicianId || s.technician_id }
          : s,
      ),
    )

    // Update in database
    const result = await updateServiceSchedule(serviceId, {
      scheduled_date: format(newDate, "yyyy-MM-dd"),
      ...(newTechnicianId && { technician_id: newTechnicianId }),
    })

    if (!result.success) {
      // Revert on error
      setOptimisticServices(services)
      toast({
        title: "Error",
        description: "No se pudo actualizar el servicio",
        variant: "destructive",
      })
    }
  }

  return (
    <div className="space-y-4">
      {/* Header Controls */}
      <Card className="p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Button variant="outline" size="icon" onClick={() => navigate("prev")}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline">
                    <CalendarIcon className="mr-2 h-4 w-4" />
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
              <Button variant="outline" onClick={() => setCurrentDate(new Date())}>
                Hoy
              </Button>
              <Button variant="outline" size="icon" onClick={() => navigate("next")}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
            <h2 className="text-xl font-semibold">
              {format(currentDate, "EEEE, d 'de' MMMM 'de' yyyy", { locale: es })}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 border rounded-md">
              <Button variant={viewMode === "day" ? "default" : "ghost"} size="sm" onClick={() => setViewMode("day")}>
                Día
              </Button>
              <Button variant={viewMode === "week" ? "default" : "ghost"} size="sm" onClick={() => setViewMode("week")}>
                Semana
              </Button>
              <Button
                variant={viewMode === "month" ? "default" : "ghost"}
                size="sm"
                onClick={() => setViewMode("month")}
              >
                Mes
              </Button>
            </div>
            <Button variant="outline" onClick={() => setShowFilters(!showFilters)}>
              <Filter className="mr-2 h-4 w-4" />
              Filtros
            </Button>
          </div>
        </div>

        {showFilters && (
          <CalendarFilters
            selectedTechnician={selectedTechnician}
            setSelectedTechnician={setSelectedTechnician}
            selectedServiceType={selectedServiceType}
            setSelectedServiceType={setSelectedServiceType}
            selectedClient={selectedClient}
            setSelectedClient={setSelectedClient}
            technicians={technicians}
          />
        )}
      </Card>

      {/* Calendar Grid - Day/Week View with Time Slots */}
      {viewMode !== "month" && (
        <Card className="p-2 sm:p-4 overflow-auto shadow-md">
          <div className="w-full">
            <div
              className="grid gap-1 mb-2"
              style={{
                gridTemplateColumns: `60px repeat(${viewMode === "week" ? 7 : technicians.length}, minmax(0, 1fr))`,
              }}
            >
              <div className="font-semibold text-xs text-muted-foreground sticky left-0 bg-background z-10 flex items-center justify-center border-r border-border px-1">
                HORA
              </div>

              {viewMode === "day"
                ? // Day view: Show each technician - MORE COMPACT
                  technicians.map((technician) => (
                    <div key={technician.id} className="text-center py-1 px-1 bg-muted/50 rounded-md border min-w-0">
                      <div className="flex items-center justify-center gap-1">
                        <div
                          className="w-2 h-2 rounded-full border border-white shadow-sm flex-shrink-0"
                          style={{ backgroundColor: getTechnicianColor(technician.id) }}
                        />
                        <span className="text-xs font-semibold truncate">{technician.full_name?.split(" ")[0]}</span>
                      </div>
                    </div>
                  ))
                : // Week view: Show days with date - MORE COMPACT
                  dateRange.map((date) => (
                    <div key={date.toISOString()} className="text-center py-1 px-1 bg-muted/50 rounded-md border">
                      <div className="text-[10px] font-semibold uppercase">{format(date, "EEE", { locale: es })}</div>
                      <div className="text-sm font-bold">{format(date, "d")}</div>
                      <div className="text-[10px] text-muted-foreground">{format(date, "MMM", { locale: es })}</div>
                    </div>
                  ))}
            </div>

            <div className="relative border border-border rounded-lg overflow-hidden">
              {timeSlots.map((hour, index) => (
                <div
                  key={hour}
                  className={`grid gap-1 ${index !== 0 ? "border-t border-border/30" : ""}`}
                  style={{
                    gridTemplateColumns: `60px repeat(${viewMode === "week" ? 7 : technicians.length}, minmax(0, 1fr))`,
                    minHeight: "50px",
                  }}
                >
                  <div className="sticky left-0 bg-background z-10 py-1 px-1 text-xs font-semibold text-muted-foreground flex items-start justify-center border-r border-border">
                    {String(hour).padStart(2, "0")}:00
                  </div>

                  {/* Technician Columns */}
                  {viewMode === "day"
                    ? // Day view: One column per technician
                      technicians.map((technician, techIndex) => (
                        <div
                          key={technician.id}
                          className={`relative p-0.5 ${
                            hour >= 8 && hour < 20 ? "bg-emerald-50/30 dark:bg-emerald-950/10" : "bg-muted/20"
                          } ${techIndex !== technicians.length - 1 ? "border-r border-border/20" : ""}`}
                        >
                          {/* Services for this technician at this time */}
                          {getServicesForTechnicianDateAndTime(technician.id, currentDate, hour).map((service) => {
                            const { top, height } = getServicePosition(service)
                            const isFirstHour =
                              service.scheduled_time && Number.parseInt(service.scheduled_time.split(":")[0]) === hour

                            if (!isFirstHour) return null

                            return (
                              <div
                                key={service.id}
                                className="absolute left-0.5 right-0.5 cursor-pointer z-10"
                                style={{ top: `${top % 50}px`, height: `${height}px` }}
                              >
                                <ServiceCard
                                  service={service}
                                  technicianColor={getTechnicianColor(technician.id)}
                                  onClick={() => setSelectedService(service)}
                                  compact={height < 60}
                                />
                              </div>
                            )
                          })}
                        </div>
                      ))
                    : // Week view: One column per day
                      dateRange.map((date, dayIndex) => (
                        <div
                          key={date.toISOString()}
                          className={`relative p-0.5 ${
                            hour >= 8 && hour < 20 ? "bg-emerald-50/30 dark:bg-emerald-950/10" : "bg-muted/20"
                          } ${dayIndex !== dateRange.length - 1 ? "border-r border-border/20" : ""}`}
                        >
                          {/* Show all services for this day and hour (from all technicians) */}
                          {filteredServices
                            .filter((service) => {
                              if (!isSameDay(new Date(service.scheduled_date), date)) return false
                              if (!service.scheduled_time) return false
                              const [serviceHour] = service.scheduled_time.split(":").map(Number)
                              return serviceHour === hour
                            })
                            .map((service) => {
                              const { height } = getServicePosition(service)
                              return (
                                <div
                                  key={service.id}
                                  className="mb-0.5 cursor-pointer"
                                  style={{ height: `${Math.min(height, 45)}px` }}
                                >
                                  <ServiceCard
                                    service={service}
                                    technicianColor={getTechnicianColor(service.technician_id)}
                                    onClick={() => setSelectedService(service)}
                                    compact={true}
                                  />
                                </div>
                              )
                            })}
                        </div>
                      ))}
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}

      {/* Month View - Grid Layout */}
      {viewMode === "month" && (
        <Card className="p-3 sm:p-6 overflow-x-auto shadow-md">
          <div className="w-full">
            {/* Header Row - Days */}
            <div className="grid grid-cols-[140px_repeat(7,minmax(0,1fr))] gap-1 sm:gap-2 mb-2">
              <div className="font-semibold text-xs sm:text-sm text-muted-foreground">Técnico</div>
              {dateRange.slice(0, 7).map((date) => (
                <div key={date.toISOString()} className="text-center min-w-0">
                  <div className="font-semibold text-xs sm:text-sm truncate">{format(date, "EEE", { locale: es })}</div>
                  <div className="text-[10px] sm:text-xs text-muted-foreground">
                    {format(date, "d MMM", { locale: es })}
                  </div>
                </div>
              ))}
            </div>

            {/* Technician Rows */}
            {technicians.map((technician) => (
              <div key={technician.id} className="grid grid-cols-[140px_repeat(7,minmax(0,1fr))] gap-1 sm:gap-2 mb-2">
                <div className="flex items-center p-1 sm:p-2 bg-muted rounded-md min-w-0">
                  <div className="flex items-center gap-1 sm:gap-2 min-w-0">
                    <div
                      className="w-2 h-2 sm:w-3 sm:h-3 rounded-full flex-shrink-0"
                      style={{ backgroundColor: getTechnicianColor(technician.id) }}
                    />
                    <span className="text-xs sm:text-sm font-medium truncate">{technician.full_name}</span>
                  </div>
                </div>

                {dateRange.slice(0, 7).map((date) => {
                  const dayServices = filteredServices.filter(
                    (service) =>
                      service.technician_id === technician.id && isSameDay(new Date(service.scheduled_date), date),
                  )
                  return (
                    <div
                      key={date.toISOString()}
                      className="min-h-[80px] sm:min-h-[100px] p-1 bg-muted/30 rounded-md space-y-1 min-w-0"
                    >
                      {dayServices.map((service) => (
                        <ServiceCard
                          key={service.id}
                          service={service}
                          technicianColor={getTechnicianColor(technician.id)}
                          onClick={() => setSelectedService(service)}
                        />
                      ))}
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Empty State */}
      {technicians.length === 0 && !loading && (
        <Card className="p-12 shadow-md">
          <div className="text-center text-muted-foreground">
            <CalendarIcon className="mx-auto h-16 w-16 mb-4 opacity-30" />
            <p className="text-xl font-semibold mb-2">No hay técnicos registrados</p>
            <p className="text-sm mb-4">Crea técnicos para poder asignarles servicios en el calendario</p>
            <Button onClick={() => router.push("/dashboard/technicians")}>Ir a Técnicos</Button>
          </div>
        </Card>
      )}

      {/* Service Detail Dialog */}
      {selectedService && (
        <ServiceDetailDialog
          service={selectedService}
          open={!!selectedService}
          onOpenChange={(open) => !open && setSelectedService(null)}
          onUpdate={loadData}
        />
      )}
    </div>
  )
}

// Helper function to generate consistent colors for technicians
function getTechnicianColor(technicianId: string): string {
  const colors = [
    "#c026d3", // fuchsia-600 (similar to purple in image)
    "#84cc16", // lime-500 (similar to lime/yellow in image)
    "#ec4899", // pink-500 (similar to pink in image)
    "#22c55e", // green-500 (similar to green in image)
    "#3b82f6", // blue-500
    "#f59e0b", // amber-500
    "#ef4444", // red-500
    "#8b5cf6", // violet-500
  ]

  const hash = technicianId.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0)
  return colors[hash % colors.length]
}
