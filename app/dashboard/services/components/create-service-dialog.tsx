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
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Checkbox } from "@/components/ui/checkbox"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { CalendarIcon, Loader2, AlertTriangle, CheckCircle2, Sparkles, ChevronsUpDown, Check } from "lucide-react"
import { format, isBefore, startOfDay, isToday } from "date-fns"
import { es } from "date-fns/locale"
import { cn } from "@/lib/utils"
import { createService } from "@/actions/services"
import { getClients } from "@/actions/clients"
import { getClientLocations, getLocationServices, updateLocationServices } from "@/actions/client-locations"
import { getTechnicians } from "@/actions/users"
import { getSuggestedTechnicians } from "@/actions/intelligent-assignment"
import { getServiceFrequencies } from "@/actions/system-config"
import { getServiceTypes } from "@/actions/service-types"
import { getRoutes } from "@/actions/routes"
import { checkTechnicianAvailability } from "@/actions/check-availability"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"

interface CreateServiceDialogProps {
  children: React.ReactNode
  onCreated?: () => void
}

const SERVICE_CATEGORIES = [
  { id: "desratizacion", label: "Desratización", description: "Control de roedores con dispositivos físicos" },
  { id: "desinsectacion", label: "Desinsectación", description: "Control de insectos" },
  { id: "higienizado", label: "Higienizado", description: "Higienización de áreas" },
  { id: "sanitizacion", label: "Sanitización", description: "Sanitización de áreas" },
]

export function CreateServiceDialog({ children, onCreated }: CreateServiceDialogProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [date, setDate] = useState<Date>()

  // Data lists
  const [clients, setClients] = useState<any[]>([])
  const [locations, setLocations] = useState<any[]>([])
  const [technicians, setTechnicians] = useState<any[]>([])
  const [frequencies, setFrequencies] = useState<any[]>([])
  const [serviceTypes, setServiceTypes] = useState<any[]>([])
  const [routes, setRoutes] = useState<any[]>([])

  // Form fields
  const [selectedClient, setSelectedClient] = useState("")
  const [selectedLocation, setSelectedLocation] = useState("")
  const [selectedServices, setSelectedServices] = useState<string[]>([])
  const [selectedTechnicians, setSelectedTechnicians] = useState<string[]>([])
  const [frequency, setFrequency] = useState("")
  const [schedulingType, setSchedulingType] = useState<"weekday" | "monthday">("weekday")
  const [selectedDayOfWeek, setSelectedDayOfWeek] = useState<number>(1)
  const [selectedWeekOfMonth, setSelectedWeekOfMonth] = useState<number>(1)
  const [selectedDayOfMonth, setSelectedDayOfMonth] = useState<number>(1)
  const [occurrenceCount, setOccurrenceCount] = useState<number>(3) // Default: 3 occurrences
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

  // Availability check
  const [availabilityCheck, setAvailabilityCheck] = useState<{
    available: boolean
    worksThatDay: boolean
    timeInSchedule: boolean
    inLunchBreak: boolean
    message: string
  } | null>(null)
  const [checkingAvailability, setCheckingAvailability] = useState(false)

  // Client combobox search
  const [clientComboOpen, setClientComboOpen] = useState(false)
  const [clientSearch, setClientSearch] = useState("")

  // Intelligent suggestions
  const [suggestedTechnicians, setSuggestedTechnicians] = useState<any[]>([])
  const [loadingSuggestions, setLoadingSuggestions] = useState(false)
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [selectedRoute, setSelectedRoute] = useState("")

  useEffect(() => {
    if (open) {
      loadClients()
      loadTechnicians()
      loadFrequencies()
      loadServiceTypes()
      loadRoutes()
    }
  }, [open])

  async function loadServiceTypes() {
    const result = await getServiceTypes()
    if (result.success && result.data) {
      setServiceTypes(result.data)
    }
  }

  async function loadRoutes() {
    const result = await getRoutes()
    if (result.success && result.data) {
      setRoutes(result.data)
    }
  }

  async function loadFrequencies() {
    const result = await getServiceFrequencies()
    if (result.success && result.data) {
      setFrequencies(result.data)
      // Set default frequency to "once" if exists
      const onceFreq = result.data.find((f: any) => f.code === "once")
      if (onceFreq) {
        setFrequency(onceFreq.code)
      }
    }
  }

  useEffect(() => {
    if (selectedClient) {
      loadLocations(selectedClient)
      const client = clients.find((c) => c.id === selectedClient)
      if (client) {
        if (client.service_frequency && frequencies.length > 0) {
          // Match by name (case insensitive) since client stores frequency name
          const matchingFreq = frequencies.find(
            (f: any) =>
              f.name.toLowerCase() === client.service_frequency?.toLowerCase() ||
              f.code.toLowerCase() === client.service_frequency?.toLowerCase(),
          )
          if (matchingFreq) {
            setFrequency(matchingFreq.code)
          }
        }

        if (client.requires_reminder) {
          setRequiresReminder(true)
          setReminderDaysBefore(client.reminder_days_before?.toString() || "3")
        }
      }
    } else {
      setLocations([])
      const onceFreq = frequencies.find((f: any) => f.code === "once")
      if (onceFreq) {
        setFrequency(onceFreq.code)
      }
    }
  }, [selectedClient, clients, frequencies])

  useEffect(() => {
    if (selectedLocation) {
      loadLocationData(selectedLocation)
      loadLocationServices(selectedLocation)
    }
  }, [selectedLocation])

  // Convertir categorías seleccionadas a UUIDs del primer service_type de cada categoría
  function getServiceCategoryIds(): string[] {
    return selectedServices.map((cat) => {
      const match = serviceTypes.find((st) => st.category === cat)
      return match?.id
    }).filter(Boolean) as string[]
  }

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
      // Auto-activate reminder if the sede has reminder_enabled configured
      if (location.reminder_enabled) {
        setRequiresReminder(true)
        setReminderDaysBefore(location.reminder_days_before?.toString() || "3")
      }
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

  // Check technician availability when technician, date, or time changes
  useEffect(() => {
    if (selectedTechnicians.length === 0 || !date || !time) {
      setAvailabilityCheck(null)
      return
    }

    let cancelled = false
    async function check() {
      setCheckingAvailability(true)
      try {
        const dateStr = format(date!, "yyyy-MM-dd")
        const result = await checkTechnicianAvailability(selectedTechnicians[0], dateStr, time)
        if (!cancelled) {
          setAvailabilityCheck({
            available: result.available,
            worksThatDay: result.worksThatDay,
            timeInSchedule: result.timeInSchedule,
            inLunchBreak: result.inLunchBreak,
            message: result.message,
          })
        }
      } catch {
        if (!cancelled) setAvailabilityCheck(null)
      } finally {
        if (!cancelled) setCheckingAvailability(false)
      }
    }
    check()
    return () => { cancelled = true }
  }, [selectedTechnicians, date, time])

  function applyTopSuggestion() {
    if (suggestedTechnicians.length > 0) {
      setSelectedTechnicians([suggestedTechnicians[0].technician_id])
      toast.success(`Técnico sugerido: ${suggestedTechnicians[0].technician_name}`)
    }
  }

  function resetForm() {
    setSelectedClient("")
    setClientSearch("")
    setClientComboOpen(false)
    setSelectedLocation("")
    setSelectedServices([])
    setSelectedTechnicians([])
    const onceFreq = frequencies.find((f: any) => f.code === "once")
    setFrequency(onceFreq?.code || "once")
    setSchedulingType("weekday")
    setDate(undefined)
    setTime("")
    setInternalNote("")
    setRequiresReminder(false)
    setReminderDaysBefore("3")
    setSelectedRoute("")
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (
      !selectedClient ||
      !selectedLocation ||
      selectedServices.length === 0 ||
      selectedTechnicians.length === 0 ||
      !date ||
      !time ||
      !frequency
    ) {
      toast.error("Por favor completa todos los campos obligatorios")
      return
    }

    setLoading(true)
    try {
      const selectedFrequency = frequencies.find((f: any) => f.code === frequency)
      const frequencyDays = selectedFrequency?.days_interval || 0
      const isRecurringService = selectedFrequency && selectedFrequency.days_interval > 0

      let scheduledDates: string[] = [format(date, "yyyy-MM-dd")]

      if (isRecurringService) {
        const occurrences = getNextOccurrences()
        scheduledDates = occurrences.map((d) => format(d, "yyyy-MM-dd"))
      }

      const serviceCategoryIds = getServiceCategoryIds()
      const serviceData = {
        client_id: selectedClient,
        location_id: selectedLocation,
        service_categories: serviceCategoryIds,
        technician_ids: selectedTechnicians,
        service_date: format(date, "yyyy-MM-dd"),
        service_time: time,
        frequency_id: frequency,
        frequency_days: frequencyDays,
        scheduling_type: isRecurringService ? schedulingType : null,
        recurrence_day_of_week: isRecurringService && schedulingType === "weekday" ? selectedDayOfWeek : null,
        recurrence_week_of_month: isRecurringService && schedulingType === "weekday" ? selectedWeekOfMonth : null,
        day_of_month: isRecurringService && schedulingType === "monthday" ? selectedDayOfMonth : null,
        internal_note: internalNote,
        requires_reminder: requiresReminder,
        reminder_days_before: requiresReminder ? Number.parseInt(reminderDaysBefore) : null,
        route_id: selectedRoute || null,
        scheduled_dates: scheduledDates,
      }

      const result = await createService(serviceData)

      if (result.success) {
        // Auto-registrar en el perfil del cliente las categorías seleccionadas
        const newCategories = selectedServices.filter((cat) => !locationServices.includes(cat))
        if (newCategories.length > 0) {
          await updateLocationServices(selectedLocation, [...locationServices, ...newCategories])
        }

        const serviceCount = result.count || result.data?.length || 1
        toast.success(`${serviceCount === 1 ? "Servicio creado" : `${serviceCount} servicios creados`} exitosamente`, {
          description: `Para ${clients.find((c) => c.id === selectedClient)?.client_name || "el cliente"}`,
          duration: 4000,
        })
        resetForm()
        setOpen(false)
        onCreated?.()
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
    if (!date || !frequency) return []

    const selectedFrequency = frequencies.find((f: any) => f.code === frequency)
    if (!selectedFrequency || selectedFrequency.days_interval === 0) return []

    const occurrences: Date[] = []
    const firstVisitDate = new Date(date)
    const monthStep = Math.round(selectedFrequency.days_interval / 30) || 1

    // La primera visita es siempre la fecha seleccionada
    occurrences.push(new Date(firstVisitDate))

    if (schedulingType === "weekday") {
      // Para programación por día de la semana (ej: 2do miércoles)
      // Calculamos las siguientes ocurrencias a partir del mes SIGUIENTE a la primera visita
      for (let i = 1; i < occurrenceCount; i++) {
        // Calcular el año y mes objetivo sumando el intervalo de meses
        const baseYear = firstVisitDate.getFullYear()
        const baseMonth = firstVisitDate.getMonth()
        const targetMonthNumber = baseMonth + (i * monthStep)
        
        // Obtener año y mes corregido (puede pasar al siguiente año)
        const targetYear = baseYear + Math.floor(targetMonthNumber / 12)
        const targetMonth = targetMonthNumber % 12

        // Primer día del mes objetivo
        const firstDayOfMonth = new Date(targetYear, targetMonth, 1)
        const firstDayOfWeek = firstDayOfMonth.getDay() // 0=domingo, 1=lunes, etc.

        // Calcular cuántos días hay que avanzar desde el día 1 hasta el día de semana objetivo
        let daysToAdd = selectedDayOfWeek - firstDayOfWeek
        if (daysToAdd < 0) {
          daysToAdd += 7
        }

        // Agregar las semanas adicionales (ej: si es la 2da semana, agregar 7 días más)
        daysToAdd += (selectedWeekOfMonth - 1) * 7

        // Fecha final
        const nextDate = new Date(targetYear, targetMonth, 1 + daysToAdd)
        occurrences.push(nextDate)
      }
    } else {
      // Para programación por día del mes (ej: día 15)
      for (let i = 1; i < occurrenceCount; i++) {
        const nextDate = new Date(date)
        nextDate.setMonth(nextDate.getMonth() + i * monthStep)
        // Ajustar si el día no existe en ese mes (ej: 31 en febrero)
        const lastDayOfMonth = new Date(nextDate.getFullYear(), nextDate.getMonth() + 1, 0).getDate()
        nextDate.setDate(Math.min(selectedDayOfMonth, lastDayOfMonth))
        occurrences.push(new Date(nextDate))
      }
    }

    return occurrences
  }

  const selectedFrequency = frequencies.find((f: any) => f.code === frequency)
  const isRecurring = selectedFrequency?.days_interval > 0

  // Validation: warn if date+time is in the past
  const isDateTimeInPast = (() => {
    if (!date || !time) return false
    const [h, m] = time.split(":").map(Number)
    const dt = new Date(date)
    dt.setHours(h, m, 0, 0)
    return isBefore(dt, new Date())
  })()

  const filteredClients = clients.filter((c) =>
    c.client_name.toLowerCase().includes(clientSearch.toLowerCase())
  )

  const selectedClientName = clients.find((c) => c.id === selectedClient)?.client_name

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

          {/* Cliente — searchable combobox */}
          <div className="space-y-2">
            <Label>Cliente *</Label>
            <Popover open={clientComboOpen} onOpenChange={setClientComboOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-expanded={clientComboOpen}
                  className="w-full justify-between font-normal"
                >
                  <span className={cn(!selectedClientName && "text-muted-foreground")}>
                    {selectedClientName ?? "Buscar cliente..."}
                  </span>
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-full p-0" align="start" style={{ width: "var(--radix-popover-trigger-width)" }}>
                <Command>
                  <CommandInput
                    placeholder="Buscar por nombre..."
                    value={clientSearch}
                    onValueChange={setClientSearch}
                  />
                  <CommandList>
                    <CommandEmpty>No se encontraron clientes.</CommandEmpty>
                    <CommandGroup>
                      {filteredClients.map((client) => (
                        <CommandItem
                          key={client.id}
                          value={client.client_name}
                          onSelect={() => {
                            setSelectedClient(client.id)
                            setClientSearch("")
                            setClientComboOpen(false)
                          }}
                        >
                          <Check
                            className={cn(
                              "mr-2 h-4 w-4",
                              selectedClient === client.id ? "opacity-100" : "opacity-0"
                            )}
                          />
                          {client.client_name}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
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
                {locationServices.length > 0 && (
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-green-500" />
                    <span className="text-sm text-muted-foreground">
                      {locationServices.length} contratado{locationServices.length !== 1 ? "s" : ""} en esta sede
                    </span>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {SERVICE_CATEGORIES.map((cat) => {
                  const isContracted = locationServices.includes(cat.id)
                  return (
                    <div
                      key={cat.id}
                      className={cn(
                        "flex items-start space-x-3 rounded-lg border p-4 hover:bg-accent transition-colors",
                        isContracted && "border-green-200 bg-green-50/50",
                      )}
                    >
                      <Checkbox
                        id={cat.id}
                        checked={selectedServices.includes(cat.id)}
                        onCheckedChange={() => toggleService(cat.id)}
                      />
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <Label htmlFor={cat.id} className="font-medium cursor-pointer">
                            {cat.label}
                          </Label>
                          {isContracted && (
                            <Badge variant="outline" className="text-[10px] h-5 px-1.5 text-green-700 border-green-300">
                              Contratado
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground">{cat.description}</p>
                      </div>
                    </div>
                  )
                })}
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
                {frequencies.map((freq) => (
                  <SelectItem key={freq.id} value={freq.code}>
                    <div className="flex flex-col">
                      <span>{freq.name}</span>
                      {freq.description && <span className="text-xs text-muted-foreground">{freq.description}</span>}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Ruta (opcional)</Label>
            <Select value={selectedRoute} onValueChange={setSelectedRoute}>
              <SelectTrigger>
                <SelectValue placeholder="Sin ruta asignada" />
              </SelectTrigger>
              <SelectContent>
                {routes.map((ruta) => (
                  <SelectItem key={ruta.id} value={ruta.id}>
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: ruta.color }} />
                      <span>{ruta.name}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {isRecurring && (
            <div className="space-y-4 p-4 border rounded-lg bg-muted/30">
              <Label className="text-base font-medium">Configuración de Recurrencia</Label>

              <div className="space-y-2">
                <Label className="text-sm">Tipo de programación</Label>
                <Select value={schedulingType} onValueChange={(v: "weekday" | "monthday") => setSchedulingType(v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="weekday">Por día de la semana (ej: 2do jueves)</SelectItem>
                    <SelectItem value="monthday">Por día del mes (ej: día 15)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-sm">¿Cuántas visitas programar?</Label>
                <Select value={occurrenceCount.toString()} onValueChange={(v) => setOccurrenceCount(Number(v))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="3">3 visitas</SelectItem>
                    <SelectItem value="6">6 visitas (medio año)</SelectItem>
                    <SelectItem value="12">12 visitas (1 año)</SelectItem>
                    <SelectItem value="24">24 visitas (2 años)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {schedulingType === "weekday" ? (
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-sm">Semana del mes</Label>
                    <Select
                      value={selectedWeekOfMonth.toString()}
                      onValueChange={(v) => setSelectedWeekOfMonth(Number(v))}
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
                  <div className="space-y-2">
                    <Label className="text-sm">Día de la semana</Label>
                    <Select value={selectedDayOfWeek.toString()} onValueChange={(v) => setSelectedDayOfWeek(Number(v))}>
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
                </div>
              ) : (
                <div className="space-y-2">
                  <Label className="text-sm">Día del mes</Label>
                  <Select value={selectedDayOfMonth.toString()} onValueChange={(v) => setSelectedDayOfMonth(Number(v))}>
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

              {/* Preview of next occurrences */}
              {getNextOccurrences().length > 0 && (
                <div className="mt-4 p-3 bg-primary/5 rounded-md">
                  <p className="text-sm font-medium mb-2">Próximas visitas programadas:</p>
                  <div className="flex flex-wrap gap-2">
                    {getNextOccurrences().map((date, i) => (
                      <Badge key={i} variant="outline">
                        {format(date, "d MMM yyyy", { locale: es })}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Fecha y hora */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Fecha {isRecurring ? "de primera visita" : ""} *</Label>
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
                  <Calendar
                    mode="single"
                    selected={date}
                    onSelect={setDate}
                    locale={es}
                    initialFocus
                    disabled={(d) => isBefore(d, startOfDay(new Date()))}
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2">
              <Label htmlFor="time">Hora *</Label>
              <Input
                id="time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className={cn(isDateTimeInPast && "border-amber-400 focus-visible:ring-amber-400")}
              />
              {isDateTimeInPast && (
                <p className="text-xs text-amber-600 flex items-center gap-1">
                  <AlertTriangle className="h-3 w-3" />
                  La fecha y hora seleccionadas ya pasaron
                </p>
              )}
              {/* Availability check warning */}
              {checkingAvailability && selectedTechnicians.length > 0 && date && time && (
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Verificando disponibilidad...
                </p>
              )}
              {availabilityCheck && !checkingAvailability && (
                <Alert
                  className={cn(
                    "py-2",
                    availabilityCheck.available && !availabilityCheck.inLunchBreak
                      ? "border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/30"
                      : "border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30"
                  )}
                >
                  {availabilityCheck.available && !availabilityCheck.inLunchBreak ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                  )}
                  <AlertDescription
                    className={cn(
                      "text-xs",
                      availabilityCheck.available && !availabilityCheck.inLunchBreak
                        ? "text-emerald-700 dark:text-emerald-300"
                        : "text-amber-700 dark:text-amber-300"
                    )}
                  >
                    <strong>{availabilityCheck.message}</strong>
                    {!availabilityCheck.available && (
                      <span className="block mt-1 text-[11px] opacity-80">
                        El servicio se agendará como <strong>horas extras estimadas</strong>
                      </span>
                    )}
                    {availabilityCheck.inLunchBreak && (
                      <span className="block mt-1 text-[11px] opacity-80">
                        El técnico tendrá que tomar la colación después del servicio
                      </span>
                    )}
                  </AlertDescription>
                </Alert>
              )}
            </div>
          </div>

          {/* Recordatorio */}
          <div className="flex items-center space-x-2">
            <Checkbox
              id="reminder"
              checked={requiresReminder}
              onCheckedChange={(checked) => setRequiresReminder(checked as boolean)}
            />
            <Label htmlFor="reminder">Enviar recordatorio al cliente</Label>
          </div>

          {requiresReminder && (
            <div className="space-y-2 pl-6">
              <Label htmlFor="reminderDays">Días antes del servicio</Label>
              <Select value={reminderDaysBefore} onValueChange={setReminderDaysBefore}>
                <SelectTrigger className="w-32">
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

          {/* Nota interna */}
          <div className="space-y-2">
            <Label htmlFor="note">Nota Interna (opcional)</Label>
            <Textarea
              id="note"
              value={internalNote}
              onChange={(e) => setInternalNote(e.target.value)}
              placeholder="Observaciones o instrucciones especiales..."
              rows={3}
            />
          </div>

          {/* Submit */}
          <div className="flex justify-end gap-3 pt-4 border-t">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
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
