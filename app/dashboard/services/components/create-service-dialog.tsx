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
import { CalendarIcon, Loader2, AlertTriangle, CheckCircle2, Sparkles } from "lucide-react"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import { cn } from "@/lib/utils"
import { createService } from "@/actions/services"
import { getClients } from "@/actions/clients"
import { getClientLocations, getLocationServices } from "@/actions/client-locations"
import { getTechnicians } from "@/actions/users"
import { getSuggestedTechnicians } from "@/actions/intelligent-assignment"
import { Badge } from "@/components/ui/badge"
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

const FREQUENCY_OPTIONS = [
  { id: "once", label: "Una sola vez", description: "Servicio único sin repetición" },
  { id: "monthly", label: "Mensual", description: "Una vez al mes" },
  { id: "bimonthly", label: "Bimensual", description: "Cada 2 meses" },
  { id: "quarterly", label: "Trimestral", description: "Cada 3 meses" },
  { id: "biannual", label: "Semestral", description: "Cada 6 meses" },
  { id: "annual", label: "Anual", description: "Una vez al año" },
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
  const [frequency, setFrequency] = useState("once")
  const [schedulingType, setSchedulingType] = useState<"weekday" | "monthday">("weekday")
  const [selectedDayOfWeek, setSelectedDayOfWeek] = useState<number>(1)
  const [selectedWeekOfMonth, setSelectedWeekOfMonth] = useState<number>(1)
  const [selectedDayOfMonth, setSelectedDayOfMonth] = useState<number>(1)
  const [time, setTime] = useState("")
  const [internalNote, setInternalNote] = useState("")

  // Client/Location data
  const [clientData, setClientData] = useState<any>(null)
  const [locationData, setLocationData] = useState<any>(null)
  const [locationServices, setLocationServices] = useState<string[]>([])
  const [showAdditionalServices, setShowAdditionalServices] = useState(false)
  const [requiresNotice, setRequiresNotice] = useState(false)
  const [noticeHours, setNoticeHours] = useState(0)
  const [requiresReminder, setRequiresReminder] = useState(false)
  const [reminderDaysBefore, setReminderDaysBefore] = useState("3")

  // Intelligent suggestions
  const [suggestedTechnicians, setSuggestedTechnicians] = useState<any[]>([])
  const [loadingSuggestions, setLoadingSuggestions] = useState(false)
  const [showSuggestions, setShowSuggestions] = useState(false)

  useEffect(() => {
    if (open) {
      loadClients()
      loadTechnicians()
    }
  }, [open])

  useEffect(() => {
    if (selectedClient) {
      loadLocations(selectedClient)
      const client = clients.find((c) => c.id === selectedClient)
      if (client?.requires_reminder) {
        setRequiresReminder(true)
        setReminderDaysBefore(client.reminder_days_before?.toString() || "3")
      }
    } else {
      setLocations([])
    }
  }, [selectedClient, clients])

  useEffect(() => {
    if (selectedLocation) {
      loadLocationData(selectedLocation)
      loadLocationServices(selectedLocation)
    }
  }, [selectedLocation])

  useEffect(() => {
    if (selectedLocation && date && selectedServices.length > 0) {
      loadIntelligentSuggestions()
    } else {
      setSuggestedTechnicians([])
      setShowSuggestions(false)
    }
  }, [selectedLocation, date, selectedServices])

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

  async function loadIntelligentSuggestions() {
    if (!selectedLocation || !date || selectedServices.length === 0) return

    setLoadingSuggestions(true)
    try {
      const result = await getSuggestedTechnicians({
        location_id: selectedLocation,
        service_date: format(date, "yyyy-MM-dd"),
        service_category: selectedServices[0],
        top_n: 3,
      })

      if (result.success && result.data) {
        setSuggestedTechnicians(result.data)
        setShowSuggestions(true)
      }
    } catch (error) {
      console.error("Error loading suggestions:", error)
    } finally {
      setLoadingSuggestions(false)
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

  function applyTopSuggestion() {
    if (suggestedTechnicians.length > 0) {
      setSelectedTechnicians([suggestedTechnicians[0].technician_id])
      toast.success(`Técnico sugerido: ${suggestedTechnicians[0].technician_name}`)
    }
  }

  function resetForm() {
    setSelectedClient("")
    setSelectedLocation("")
    setSelectedServices([])
    setSelectedTechnicians([])
    setFrequency("once")
    setSchedulingType("weekday")
    setDate(undefined)
    setTime("")
    setInternalNote("")
    setRequiresReminder(false)
    setReminderDaysBefore("3")
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!selectedClient || !selectedLocation || selectedServices.length === 0 || selectedTechnicians.length === 0) {
      toast.error("Por favor complete todos los campos obligatorios")
      return
    }

    if (!date || !time) {
      toast.error("Por favor seleccione fecha y hora")
      return
    }

    setLoading(true)

    try {
      const serviceData = {
        client_id: selectedClient,
        location_id: selectedLocation,
        service_categories: selectedServices,
        technician_ids: selectedTechnicians,
        service_date: format(date, "yyyy-MM-dd"),
        service_time: time,
        frequency: frequency,
        scheduling_type: frequency !== "once" ? schedulingType : null,
        day_of_week: frequency !== "once" && schedulingType === "weekday" ? selectedDayOfWeek : null,
        week_of_month: frequency !== "once" && schedulingType === "weekday" ? selectedWeekOfMonth : null,
        day_of_month: frequency !== "once" && schedulingType === "monthday" ? selectedDayOfMonth : null,
        internal_note: internalNote,
        requires_reminder: requiresReminder,
        reminder_days_before: requiresReminder ? Number.parseInt(reminderDaysBefore) : null,
      }

      const result = await createService(serviceData)

      if (result.success) {
        const serviceCount = result.data?.length || 1
        toast.success(`${serviceCount === 1 ? "Servicio creado" : `${serviceCount} servicios creados`} exitosamente`, {
          description: `Para ${clients.find((c) => c.id === selectedClient)?.client_name || "el cliente"}`,
          duration: 4000,
        })
        resetForm()
        setOpen(false)
        router.refresh()
      } else {
        toast.error(result.error || "Error al crear servicio")
      }
    } catch (error) {
      console.error("Error creating service:", error)
      toast.error("Error inesperado al crear servicio")
    } finally {
      setLoading(false)
    }
  }

  const getNextOccurrences = () => {
    if (!date || frequency === "once") return []

    const occurrences: Date[] = []
    const currentDate = new Date(date)

    const monthsPerFrequency: Record<string, number> = {
      monthly: 1,
      bimonthly: 2,
      quarterly: 3,
      biannual: 6,
      annual: 12,
    }

    const monthStep = monthsPerFrequency[frequency] || 1

    if (schedulingType === "weekday") {
      for (let i = 0; i < 3; i++) {
        const nextDate = new Date(currentDate)
        nextDate.setMonth(nextDate.getMonth() + i * monthStep)

        const firstDay = new Date(nextDate.getFullYear(), nextDate.getMonth(), 1)
        const firstDayOfWeek = firstDay.getDay()
        const daysUntilTarget = (selectedDayOfWeek - firstDayOfWeek + 7) % 7
        const weekOffset = (selectedWeekOfMonth - 1) * 7
        const targetDate = 1 + daysUntilTarget + weekOffset

        nextDate.setDate(targetDate)
        occurrences.push(new Date(nextDate))
      }
    } else {
      for (let i = 0; i < 3; i++) {
        const nextDate = new Date(currentDate)
        nextDate.setMonth(nextDate.getMonth() + i * monthStep)
        nextDate.setDate(
          Math.min(selectedDayOfMonth, new Date(nextDate.getFullYear(), nextDate.getMonth() + 1, 0).getDate()),
        )
        occurrences.push(new Date(nextDate))
      }
    }

    return occurrences
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen)
        if (!isOpen) resetForm()
      }}
    >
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

          {selectedLocation && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Servicios a Realizar *</Label>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                  <span className="text-sm text-muted-foreground">Servicios configurados en esta sede</span>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Técnicos Asignados *</Label>
              {loadingSuggestions && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Calculando sugerencias...</span>
                </div>
              )}
              {showSuggestions && suggestedTechnicians.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={applyTopSuggestion}
                  className="gap-2 bg-transparent"
                >
                  <Sparkles className="h-4 w-4" />
                  Auto-asignar mejor técnico
                </Button>
              )}
            </div>

            {showSuggestions && suggestedTechnicians.length > 0 && (
              <div className="bg-primary/5 border border-primary/20 rounded-lg p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <Sparkles className="h-4 w-4 text-primary" />
                  <span>Sugerencias Inteligentes</span>
                </div>
                <div className="grid gap-3">
                  {suggestedTechnicians.slice(0, 3).map((suggestion, index) => (
                    <div
                      key={suggestion.technician_id}
                      className={cn(
                        "flex items-center justify-between p-3 rounded-md border cursor-pointer transition-colors",
                        selectedTechnicians.includes(suggestion.technician_id)
                          ? "bg-primary/10 border-primary"
                          : "bg-background hover:bg-accent",
                        index === 0 && "border-primary/50",
                      )}
                      onClick={() => toggleTechnician(suggestion.technician_id)}
                    >
                      <div className="flex items-center gap-3">
                        <Checkbox
                          checked={selectedTechnicians.includes(suggestion.technician_id)}
                          onCheckedChange={() => toggleTechnician(suggestion.technician_id)}
                        />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{suggestion.technician_name}</span>
                            {index === 0 && (
                              <Badge variant="default" className="text-xs">
                                Mejor opción
                              </Badge>
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground mt-1 flex flex-wrap gap-2">
                            {suggestion.distance_km && <span>{suggestion.distance_km.toFixed(1)} km</span>}
                            <span>•</span>
                            <span className="text-green-600">Score: {suggestion.score}/100</span>
                          </div>
                          <div className="text-xs text-muted-foreground mt-1">
                            {suggestion.reasons.slice(0, 2).join(" • ")}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <div className="text-sm text-muted-foreground">O selecciona manualmente:</div>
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
                      className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                    >
                      {technician.full_name}
                    </label>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Frecuencia del Servicio *</Label>
            <Select value={frequency} onValueChange={setFrequency}>
              <SelectTrigger>
                <SelectValue placeholder="Seleccionar frecuencia" />
              </SelectTrigger>
              <SelectContent>
                {FREQUENCY_OPTIONS.map((option) => (
                  <SelectItem key={option.id} value={option.id}>
                    <div className="flex flex-col">
                      <span>{option.label}</span>
                      <span className="text-xs text-muted-foreground">{option.description}</span>
                    </div>
                  </SelectItem>
                ))}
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
                    <p className="text-sm text-muted-foreground">Ejemplo: Todos los jueves de la primera semana</p>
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
                    <p className="text-sm text-muted-foreground">Ejemplo: Todos los días 15 de cada mes</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Weekday scheduling options */}
          {frequency !== "once" && schedulingType === "weekday" && (
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Día de la Semana</Label>
                <Select
                  value={selectedDayOfWeek.toString()}
                  onValueChange={(v) => setSelectedDayOfWeek(Number.parseInt(v))}
                >
                  <SelectTrigger>
                    <SelectValue />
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
                <Label>Semana del Mes</Label>
                <Select
                  value={selectedWeekOfMonth.toString()}
                  onValueChange={(v) => setSelectedWeekOfMonth(Number.parseInt(v))}
                >
                  <SelectTrigger>
                    <SelectValue />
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

          {/* Day of month scheduling options */}
          {frequency !== "once" && schedulingType === "monthday" && (
            <div className="space-y-2">
              <Label>Día del Mes</Label>
              <Select
                value={selectedDayOfMonth.toString()}
                onValueChange={(v) => setSelectedDayOfMonth(Number.parseInt(v))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 28 }, (_, i) => (
                    <SelectItem key={i + 1} value={(i + 1).toString()}>
                      Día {i + 1}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Preview next occurrences */}
          {frequency !== "once" && date && (
            <div className="bg-muted/50 rounded-lg p-4 space-y-2">
              <Label className="text-sm font-medium">Próximas visitas programadas:</Label>
              <div className="flex flex-wrap gap-2">
                {getNextOccurrences().map((occurrence, index) => (
                  <Badge key={index} variant="outline" className="text-xs">
                    {format(occurrence, "dd MMM yyyy", { locale: es })}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Date and Time */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>{frequency === "once" ? "Fecha del Servicio *" : "Fecha Primera Visita *"}</Label>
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
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={date} onSelect={setDate} locale={es} initialFocus />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2">
              <Label htmlFor="time">Hora del Servicio *</Label>
              <Input id="time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
          </div>

          {/* Reminder */}
          <div className="space-y-3">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="reminder"
                checked={requiresReminder}
                onCheckedChange={(checked) => setRequiresReminder(checked as boolean)}
              />
              <Label htmlFor="reminder" className="cursor-pointer">
                Requiere recordatorio al cliente
              </Label>
            </div>
            {requiresReminder && (
              <div className="ml-6">
                <Label htmlFor="reminderDays" className="text-sm">
                  Días antes del servicio
                </Label>
                <Select value={reminderDaysBefore} onValueChange={setReminderDaysBefore}>
                  <SelectTrigger className="w-32 mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">1 día</SelectItem>
                    <SelectItem value="2">2 días</SelectItem>
                    <SelectItem value="3">3 días</SelectItem>
                    <SelectItem value="5">5 días</SelectItem>
                    <SelectItem value="7">7 días</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          {/* Internal Note */}
          <div className="space-y-2">
            <Label htmlFor="internalNote">Nota Interna (opcional)</Label>
            <Textarea
              id="internalNote"
              placeholder="Agregar notas internas sobre el servicio..."
              value={internalNote}
              onChange={(e) => setInternalNote(e.target.value)}
              rows={2}
            />
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-4 border-t">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={loading}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creando...
                </>
              ) : (
                "Crear Servicio"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
