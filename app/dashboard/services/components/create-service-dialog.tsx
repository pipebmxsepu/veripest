"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Checkbox } from "@/components/ui/checkbox"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { CalendarIcon, Loader2, AlertTriangle, CheckCircle2, Plus } from "lucide-react"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import { cn } from "@/lib/utils"
import { createService } from "@/actions/services"
import { getClients } from "@/actions/clients"
import { getClientLocations, getLocationServices } from "@/actions/client-locations"
import { getTechnicians } from "@/actions/users"
import { toast } from "sonner"

interface CreateServiceDialogProps {
  children: React.ReactNode
}

const ALL_SERVICE_CATEGORIES = [
  { id: "desratizacion", label: "Desratización", description: "Control y eliminación de roedores" },
  { id: "desinsectacion", label: "Desinsectación", description: "Control de insectos y plagas" },
  { id: "higienizado", label: "Higienizado", description: "Limpieza y desinfección" },
  { id: "sanitizado", label: "Sanitizado", description: "Sanitización profunda" },
]

export function CreateServiceDialog({ children }: CreateServiceDialogProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [date, setDate] = useState<Date>()

  // Data lists
  const [clients, setClients] = useState<any[]>([])
  const [locations, setLocations] = useState<any[]>([])
  const [technicians, setTechnicians] = useState<any[]>([])

  // Form fields
  const [selectedClient, setSelectedClient] = useState("")
  const [selectedLocation, setSelectedLocation] = useState("")
  const [selectedServices, setSelectedServices] = useState<string[]>([])
  const [selectedTechnicians, setSelectedTechnicians] = useState<string[]>([])
  const [frequency, setFrequency] = useState("")
  const [schedulingType, setSchedulingType] = useState<"weekday" | "monthday">("weekday")
  const [selectedDayOfWeek, setSelectedDayOfWeek] = useState<number>(1) // 1 = Monday
  const [selectedWeekOfMonth, setSelectedWeekOfMonth] = useState<number>(1) // First week
  const [selectedDayOfMonth, setSelectedDayOfMonth] = useState<number>(1) // First day
  const [time, setTime] = useState("")
  const [internalNote, setInternalNote] = useState("")

  // Client/Location data
  const [clientData, setClientData] = useState<any>(null)
  const [locationData, setLocationData] = useState<any>(null)
  const [locationServices, setLocationServices] = useState<string[]>([])
  const [showAdditionalServices, setShowAdditionalServices] = useState(false)
  const [requiresNotice, setRequiresNotice] = useState(false)
  const [noticeHours, setNoticeHours] = useState(0)

  useEffect(() => {
    if (open) {
      loadClients()
      loadTechnicians()
    }
  }, [open])

  useEffect(() => {
    if (selectedClient) {
      loadLocations(selectedClient)
      loadClientData(selectedClient)
    }
  }, [selectedClient])

  useEffect(() => {
    if (selectedLocation) {
      loadLocationData(selectedLocation)
      loadLocationServices(selectedLocation)
    }
  }, [selectedLocation])

  async function loadClients() {
    const result = await getClients()
    if (result.success && result.data) {
      setClients(result.data)
    }
  }

  async function loadLocations(clientId: string) {
    const result = await getClientLocations(clientId)
    if (result.success && result.data) {
      setLocations(result.data)
    }
  }

  async function loadTechnicians() {
    const result = await getTechnicians()
    if (result.success && result.data) {
      setTechnicians(result.data)
    }
  }

  async function loadClientData(clientId: string) {
    const client = clients.find((c) => c.id === clientId)
    if (client) {
      setClientData(client)
      setRequiresNotice(client.requires_notice || false)
      setNoticeHours(client.notice_hours || 0)
    }
  }

  async function loadLocationData(locationId: string) {
    const location = locations.find((l) => l.id === locationId)
    if (location) {
      setLocationData(location)
    }
  }

  async function loadLocationServices(locationId: string) {
    const result = await getLocationServices(locationId)
    if (result.success && result.data) {
      const services = result.data.map((s: any) => s.service_category)
      setLocationServices(services)
      setSelectedServices(services)
    } else {
      setLocationServices([])
      setSelectedServices([])
    }
  }

  function toggleService(serviceId: string) {
    setSelectedServices((prev) =>
      prev.includes(serviceId) ? prev.filter((id) => id !== serviceId) : [...prev, serviceId],
    )
  }

  function toggleTechnician(technicianId: string) {
    setSelectedTechnicians((prev) =>
      prev.includes(technicianId) ? prev.filter((id) => id !== technicianId) : [...prev, technicianId],
    )
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    console.log("[v0] Form submission started")

    if (!date || !selectedClient || !selectedLocation || selectedServices.length === 0) {
      toast.error("Por favor completa todos los campos requeridos")
      return
    }

    if (selectedTechnicians.length === 0) {
      toast.error("Debes asignar al menos un técnico")
      return
    }

    if (!frequency) {
      toast.error("Debes seleccionar una frecuencia")
      return
    }

    if (!time) {
      toast.error("Debes especificar la hora de inicio")
      return
    }

    setLoading(true)

    const serviceData = {
      client_id: selectedClient,
      location_id: selectedLocation,
      service_ids: selectedServices,
      technician_ids: selectedTechnicians,
      scheduled_date: format(date, "yyyy-MM-dd"),
      scheduled_time: time,
      internal_note: internalNote || null,
      frequency,
      scheduling_type: schedulingType,
      ...(schedulingType === "weekday" &&
        frequency !== "once" && {
          recurrence_day_of_week: selectedDayOfWeek,
          recurrence_week_of_month: selectedWeekOfMonth,
        }),
      ...(schedulingType === "monthday" &&
        frequency !== "once" && {
          recurrence_day_of_month: selectedDayOfMonth,
        }),
      status: "scheduled",
    }

    console.log("[v0] Calling createService with:", serviceData)

    const result = await createService(serviceData)

    console.log("[v0] createService result:", result)

    if (result.success) {
      toast.success("Servicio creado exitosamente")
      setOpen(false)
      resetForm()
      router.refresh()
    } else {
      toast.error(result.error || "Error al crear el servicio")
    }

    setLoading(false)
  }

  function resetForm() {
    setDate(undefined)
    setSelectedClient("")
    setSelectedLocation("")
    setSelectedServices([])
    setSelectedTechnicians([])
    setFrequency("")
    setSchedulingType("weekday")
    setSelectedDayOfWeek(1)
    setSelectedWeekOfMonth(1)
    setSelectedDayOfMonth(1)
    setTime("")
    setInternalNote("")
    setClientData(null)
    setLocationData(null)
    setLocationServices([])
    setShowAdditionalServices(false)
    setRequiresNotice(false)
    setNoticeHours(0)
  }

  const availableServices =
    locationServices.length > 0 ? ALL_SERVICE_CATEGORIES.filter((s) => locationServices.includes(s.id)) : []

  const additionalServices =
    locationServices.length > 0 ? ALL_SERVICE_CATEGORIES.filter((s) => !locationServices.includes(s.id)) : []

  const getNextOccurrences = () => {
    if (!date || frequency === "once") return []

    const occurrences: Date[] = []
    const currentDate = new Date(date)

    if (schedulingType === "weekday") {
      // Find next occurrences based on weekday and week of month
      for (let i = 0; i < 3; i++) {
        const nextDate = new Date(currentDate)
        nextDate.setMonth(nextDate.getMonth() + i)

        // Find the first day of the month
        const firstDay = new Date(nextDate.getFullYear(), nextDate.getMonth(), 1)

        // Calculate which day of week is the first day
        const firstDayOfWeek = firstDay.getDay()

        // Calculate the target date
        const daysUntilTarget = (selectedDayOfWeek - firstDayOfWeek + 7) % 7
        const weekOffset = (selectedWeekOfMonth - 1) * 7
        const targetDate = 1 + daysUntilTarget + weekOffset

        nextDate.setDate(targetDate)
        occurrences.push(new Date(nextDate))
      }
    } else {
      // Find next occurrences based on day of month
      for (let i = 0; i < 3; i++) {
        const nextDate = new Date(currentDate)
        nextDate.setMonth(nextDate.getMonth() + i)
        nextDate.setDate(
          Math.min(selectedDayOfMonth, new Date(nextDate.getFullYear(), nextDate.getMonth() + 1, 0).getDate()),
        )
        occurrences.push(new Date(nextDate))
      }
    }

    return occurrences
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-w-[95vw] sm:max-w-3xl max-h-[90vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle className="text-lg sm:text-xl">Crear Nuevo Servicio</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-6">
          {requiresNotice && (
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                Este cliente requiere aviso previo de <strong>{noticeHours} horas</strong> antes del servicio.
              </AlertDescription>
            </Alert>
          )}

          {/* Cliente */}
          <div className="space-y-2">
            <Label htmlFor="client">Cliente *</Label>
            <Select value={selectedClient} onValueChange={setSelectedClient}>
              <SelectTrigger>
                <SelectValue placeholder="Seleccionar cliente" />
              </SelectTrigger>
              <SelectContent>
                {clients.map((client) => (
                  <SelectItem key={client.id} value={client.id}>
                    {client.client_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Sede */}
          <div className="space-y-2">
            <Label htmlFor="location">Sede *</Label>
            <Select value={selectedLocation} onValueChange={setSelectedLocation} disabled={!selectedClient}>
              <SelectTrigger>
                <SelectValue placeholder="Seleccionar sede" />
              </SelectTrigger>
              <SelectContent>
                {locations.map((location) => (
                  <SelectItem key={location.id} value={location.id}>
                    {location.location_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedLocation && availableServices.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Servicios a Realizar *</Label>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                  <span className="text-sm text-muted-foreground">Servicios configurados en esta sede</span>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {availableServices.map((service) => (
                  <div
                    key={service.id}
                    className="flex items-start space-x-3 rounded-lg border p-4 hover:bg-accent transition-colors"
                  >
                    <Checkbox
                      id={service.id}
                      checked={selectedServices.includes(service.id)}
                      onCheckedChange={() => toggleService(service.id)}
                    />
                    <div className="flex-1">
                      <Label htmlFor={service.id} className="font-medium cursor-pointer">
                        {service.label}
                      </Label>
                      <p className="text-sm text-muted-foreground">{service.description}</p>
                    </div>
                  </div>
                ))}
              </div>

              {additionalServices.length > 0 && (
                <div className="space-y-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowAdditionalServices(!showAdditionalServices)}
                    className="w-full"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    {showAdditionalServices ? "Ocultar servicios adicionales" : "Agregar servicio adicional"}
                  </Button>

                  {showAdditionalServices && (
                    <div className="space-y-3 p-4 border rounded-lg bg-muted/30">
                      <p className="text-sm text-muted-foreground">
                        Estos servicios no están configurados en la sede, pero puedes agregarlos si es necesario
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {additionalServices.map((service) => (
                          <div
                            key={service.id}
                            className="flex items-start space-x-3 rounded-lg border p-4 bg-background hover:bg-accent transition-colors"
                          >
                            <Checkbox
                              id={`additional-${service.id}`}
                              checked={selectedServices.includes(service.id)}
                              onCheckedChange={() => toggleService(service.id)}
                            />
                            <div className="flex-1">
                              <Label htmlFor={`additional-${service.id}`} className="font-medium cursor-pointer">
                                {service.label}
                              </Label>
                              <p className="text-sm text-muted-foreground">{service.description}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {selectedLocation && availableServices.length === 0 && (
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                Esta sede no tiene servicios configurados. Selecciona los servicios que deseas realizar:
              </AlertDescription>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                {ALL_SERVICE_CATEGORIES.map((service) => (
                  <div
                    key={service.id}
                    className="flex items-start space-x-3 rounded-lg border p-4 hover:bg-accent transition-colors"
                  >
                    <Checkbox
                      id={service.id}
                      checked={selectedServices.includes(service.id)}
                      onCheckedChange={() => toggleService(service.id)}
                    />
                    <div className="flex-1">
                      <Label htmlFor={service.id} className="font-medium cursor-pointer">
                        {service.label}
                      </Label>
                      <p className="text-sm text-muted-foreground">{service.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Alert>
          )}

          <div className="space-y-2">
            <Label>Técnicos Asignados *</Label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-40 overflow-y-auto p-2 border rounded-md">
              {technicians.map((technician) => (
                <div key={technician.id} className="flex items-center space-x-2">
                  <Checkbox
                    id={technician.id}
                    checked={selectedTechnicians.includes(technician.id)}
                    onCheckedChange={() => toggleTechnician(technician.id)}
                  />
                  <label
                    htmlFor={technician.id}
                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                  >
                    {technician.full_name}
                  </label>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="frequency">Frecuencia del Servicio *</Label>
            <Select value={frequency} onValueChange={setFrequency}>
              <SelectTrigger>
                <SelectValue placeholder="Seleccionar frecuencia" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="weekly">Semanal</SelectItem>
                <SelectItem value="biweekly">Quincenal</SelectItem>
                <SelectItem value="monthly">Mensual</SelectItem>
                <SelectItem value="bimonthly">Bimensual</SelectItem>
                <SelectItem value="quarterly">Trimestral</SelectItem>
                <SelectItem value="semiannual">Semestral</SelectItem>
                <SelectItem value="annual">Anual</SelectItem>
                <SelectItem value="once">Una vez (sin recurrencia)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {frequency !== "once" && (
            <div className="space-y-2">
              <Label>Tipo de Programación *</Label>
              <div className="space-y-3">
                <div className="flex items-start space-x-2">
                  <Checkbox
                    id="weekday"
                    checked={schedulingType === "weekday"}
                    onCheckedChange={() => setSchedulingType("weekday")}
                  />
                  <div className="grid gap-1.5 leading-none">
                    <label
                      htmlFor="weekday"
                      className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                    >
                      Por día de la semana
                    </label>
                    <p className="text-sm text-muted-foreground">
                      Ejemplo: Todos los jueves de la primera semana de cada mes
                    </p>
                  </div>
                </div>
                <div className="flex items-start space-x-2">
                  <Checkbox
                    id="monthday"
                    checked={schedulingType === "monthday"}
                    onCheckedChange={() => setSchedulingType("monthday")}
                  />
                  <div className="grid gap-1.5 leading-none">
                    <label
                      htmlFor="monthday"
                      className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                    >
                      Por día del mes
                    </label>
                    <p className="text-sm text-muted-foreground">
                      Ejemplo: El 7 de cada mes (ajusta automáticamente si cae en fin de semana)
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {frequency !== "once" && schedulingType === "weekday" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="day-of-week">Día de la Semana *</Label>
                <Select
                  value={selectedDayOfWeek.toString()}
                  onValueChange={(value) => setSelectedDayOfWeek(Number.parseInt(value))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccionar día" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">Lunes</SelectItem>
                    <SelectItem value="2">Martes</SelectItem>
                    <SelectItem value="3">Miércoles</SelectItem>
                    <SelectItem value="4">Jueves</SelectItem>
                    <SelectItem value="5">Viernes</SelectItem>
                    <SelectItem value="6">Sábado</SelectItem>
                    <SelectItem value="0">Domingo</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="week-of-month">Semana del Mes</Label>
                <Select
                  value={selectedWeekOfMonth.toString()}
                  onValueChange={(value) => setSelectedWeekOfMonth(Number.parseInt(value))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccionar semana" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">Primera semana</SelectItem>
                    <SelectItem value="2">Segunda semana</SelectItem>
                    <SelectItem value="3">Tercera semana</SelectItem>
                    <SelectItem value="4">Cuarta semana</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {frequency !== "once" && schedulingType === "monthday" && (
            <div className="space-y-2">
              <Label htmlFor="day-of-month">Día del Mes *</Label>
              <Select
                value={selectedDayOfMonth.toString()}
                onValueChange={(value) => setSelectedDayOfMonth(Number.parseInt(value))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar día" />
                </SelectTrigger>
                <SelectContent className="max-h-[300px]">
                  {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => (
                    <SelectItem key={day} value={day.toString()}>
                      Día {day}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Fecha de Inicio */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>{frequency === "once" ? "Fecha del Servicio" : "Fecha de Inicio"} *</Label>
              {frequency !== "once" && (
                <span className="text-xs text-muted-foreground">Desde cuándo comienza la programación</span>
              )}
            </div>

            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn("w-full justify-start text-left font-normal", !date && "text-muted-foreground")}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {date ? format(date, "PPP", { locale: es }) : "Seleccionar fecha"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0">
                <Calendar mode="single" selected={date} onSelect={setDate} initialFocus locale={es} />
              </PopoverContent>
            </Popover>

            {frequency !== "once" && date && (
              <div className="rounded-md bg-muted p-3 space-y-1">
                <p className="text-sm font-medium">Vista previa de ejecuciones:</p>
                <ul className="text-xs text-muted-foreground space-y-0.5">
                  {getNextOccurrences().map((occurrence, idx) => (
                    <li key={idx}>• {format(occurrence, "EEEE, d 'de' MMMM 'de' yyyy", { locale: es })}</li>
                  ))}
                </ul>
              </div>
            )}

            {frequency !== "once" && (
              <p className="text-xs text-muted-foreground">
                {schedulingType === "weekday"
                  ? "El servicio se ejecutará cada " +
                    ["primera", "segunda", "tercera", "cuarta"][selectedWeekOfMonth - 1] +
                    " semana del mes, los " +
                    ["domingos", "lunes", "martes", "miércoles", "jueves", "viernes", "sábados"][selectedDayOfWeek]
                  : "El servicio se ejecutará el día " + selectedDayOfMonth + " de cada mes"}
              </p>
            )}
          </div>

          {/* Hora */}
          <div className="space-y-2">
            <Label htmlFor="time">Hora de Inicio *</Label>
            <Input id="time" type="time" value={time} onChange={(e) => setTime(e.target.value)} required />
          </div>

          <div className="space-y-2">
            <Label htmlFor="internalNote">Nota Interna para el Técnico</Label>
            <Textarea
              id="internalNote"
              value={internalNote}
              onChange={(e) => setInternalNote(e.target.value)}
              placeholder="Instrucciones o notas especiales para el técnico..."
              rows={3}
            />
          </div>

          {/* Actions */}
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 sm:gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={loading}
              className="w-full sm:w-auto"
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={loading} className="w-full sm:w-auto">
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Crear Servicio
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
