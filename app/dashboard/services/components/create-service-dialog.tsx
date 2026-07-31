"use client"

import type React from "react"
import { useState, useEffect, useMemo, useRef } from "react"
import { useRouter } from "next/navigation"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Card } from "@/components/ui/card"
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
import {
  CalendarIcon, Loader2, AlertTriangle, CheckCircle2, Sparkles, ChevronsUpDown, Check,
  Building2, Users, Clock, ArrowRight, ArrowLeft, MapPin, FileText, AlertCircle, Bell, CreditCard,
} from "lucide-react"
import { format, isBefore, startOfDay } from "date-fns"
import { es } from "date-fns/locale"
import { cn } from "@/lib/utils"
import { createService, getCreateServiceData, updateServiceAdmin, updateServiceCategories } from "@/actions/services"
import { getClientLocationsForSelect, getLocationServices, updateLocationServices } from "@/actions/client-locations"
import { getSuggestedTechnicians } from "@/actions/intelligent-assignment"
import { checkTechnicianAvailability } from "@/actions/check-availability"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"

interface CreateServiceDialogProps {
  children: React.ReactNode
  onCreated?: () => void
  editService?: {
    id: string
    client_id: string
    location_id: string
    technician_id?: string
    service_categories?: string[]
    service_type_ids?: string[]
    frequency_id?: string
    scheduled_date?: string
    scheduled_time?: string
    special_instructions?: string
    service_price?: number | string
    requires_reminder?: boolean
    reminder_days_before?: number | string
  } | null
  editOpen?: boolean
  onEditOpenChange?: (open: boolean) => void
  onUpdated?: () => void
}

const SERVICE_CATEGORIES = [
  { id: "desratizacion", label: "Desratización", description: "Control de roedores con dispositivos físicos" },
  { id: "desinsectacion", label: "Desinsectación", description: "Control de insectos" },
  { id: "higienizado", label: "Higienizado", description: "Higienización de áreas" },
  { id: "sanitizacion", label: "Sanitización", description: "Sanitización de áreas" },
]

const STEPS = [
  { label: "Cliente", icon: Building2 },
  { label: "Técnicos", icon: Users },
  { label: "Fecha", icon: Clock },
]

type StepErrors = Record<string, string>

export function CreateServiceDialog({ children, onCreated, editService, editOpen, onEditOpenChange, onUpdated }: CreateServiceDialogProps) {
  const router = useRouter()
  const isEditMode = !!editService
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [step, setStep] = useState(0)
  const [errors, setErrors] = useState<StepErrors>({})
  const [date, setDate] = useState<Date>()

  // Data lists
  const [clients, setClients] = useState<any[]>([])
  const [locations, setLocations] = useState<any[]>([])
  const [technicians, setTechnicians] = useState<any[]>([])
  const [frequencies, setFrequencies] = useState<any[]>([])
  const [serviceTypes, setServiceTypes] = useState<any[]>([])

  // Cache refs — avoid re-fetching on subsequent dialog opens
  const clientsCache = useRef<any[] | null>(null)
  const techsCache = useRef<any[] | null>(null)
  const freqCache = useRef<any[] | null>(null)
  const typesCache = useRef<any[] | null>(null)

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
  const [occurrenceCount, setOccurrenceCount] = useState<number>(3)
  const [time, setTime] = useState("")
  const [internalNote, setInternalNote] = useState("")
  const [servicePrice, setServicePrice] = useState("")

  // Controlled open state — supports both trigger-based and externally controlled
  const effectiveOpen = editOpen !== undefined ? editOpen : open
  const setOpenSafe = (v: boolean) => {
    if (onEditOpenChange) onEditOpenChange(v)
    else setOpen(v)
  }

  // Client/Location data
  const [clientData, setClientData] = useState<any>(null)
  const [locationData, setLocationData] = useState<any>(null)
  const [locationServices, setLocationServices] = useState<string[]>([])
  const [requiresNotice, setRequiresNotice] = useState(false)
  const [noticeHours, setNoticeHours] = useState(0)
  const [requiresReminder, setRequiresReminder] = useState(false)
  const [reminderDaysBefore, setReminderDaysBefore] = useState("3")
  const [selectedRoute, setSelectedRoute] = useState("")

  // Availability check
  const [availabilityCheck, setAvailabilityCheck] = useState<{
    available: boolean; worksThatDay: boolean; timeInSchedule: boolean; inLunchBreak: boolean; message: string
  } | null>(null)
  const [checkingAvailability, setCheckingAvailability] = useState(false)

  // Client combobox search
  const [clientComboOpen, setClientComboOpen] = useState(false)
  const [clientSearch, setClientSearch] = useState("")

  // Intelligent suggestions
  const [suggestedTechnicians, setSuggestedTechnicians] = useState<any[]>([])
  const [loadingSuggestions, setLoadingSuggestions] = useState(false)
  const [showSuggestions, setShowSuggestions] = useState(false)

  useEffect(() => {
    if (effectiveOpen) {
      loadAllData().then(() => {
        if (isEditMode && editService) {
          initEditMode()
        }
      })
    }
  }, [effectiveOpen])

  function initEditMode() {
    if (!editService) return
    setSelectedClient(editService.client_id || "")
    setSelectedLocation(editService.location_id || "")
    if (editService.technician_id) {
      setSelectedTechnicians([editService.technician_id])
    }
    if (editService.scheduled_date) {
      setDate(new Date(editService.scheduled_date))
    }
    if (editService.scheduled_time) {
      setTime(editService.scheduled_time.slice(0, 5))
    }
    setInternalNote(editService.special_instructions || "")
    setServicePrice(editService.service_price?.toString() || "")
    setRequiresReminder(editService.requires_reminder || false)
    setReminderDaysBefore(editService.reminder_days_before?.toString() || "3")
    if (editService.frequency_id) {
      setFrequency(editService.frequency_id)
    }
    // Map service_type_ids to category strings
    if (editService.service_type_ids && editService.service_type_ids.length > 0 && typesCache.current) {
      const cats = new Set<string>()
      for (const typeId of editService.service_type_ids) {
        const match = typesCache.current.find((st: any) => st.id === typeId)
        if (match) cats.add(match.category)
      }
      setSelectedServices(Array.from(cats))
    } else if (editService.service_categories) {
      setSelectedServices(editService.service_categories)
    }
    // Start at step 1 since client/location are already known
    setStep(1)
  }

  async function loadAllData() {
    if (clientsCache.current) {
      setClients(clientsCache.current)
      setTechnicians(techsCache.current || [])
      setFrequencies(freqCache.current || [])
      setServiceTypes(typesCache.current || [])
      return
    }
    const result = await getCreateServiceData()
    if (result.success && result.data) {
      const { clients: c, technicians: t, frequencies: f, serviceTypes: st } = result.data
      clientsCache.current = c
      techsCache.current = t
      freqCache.current = f
      typesCache.current = st
      setClients(c)
      setTechnicians(t)
      setFrequencies(f)
      setServiceTypes(st)
      const onceFreq = f.find((fr: any) => fr.code === "once")
      if (onceFreq) setFrequency(onceFreq.code)
    } else {
      console.error("[CreateService] loadAllData failed:", result.error)
      toast.error("Error cargando datos: " + (result.error || "unknown"))
    }
  }

  useEffect(() => {
    if (selectedClient) {
      loadLocations(selectedClient)
      const client = clients.find((c) => c.id === selectedClient)
      if (client) {
        if (client.service_frequency && frequencies.length > 0) {
          const matchingFreq = frequencies.find(
            (f: any) =>
              f.name.toLowerCase() === client.service_frequency?.toLowerCase() ||
              f.code.toLowerCase() === client.service_frequency?.toLowerCase(),
          )
          if (matchingFreq) setFrequency(matchingFreq.code)
        }
        if (client.reminder_enabled) {
          setRequiresReminder(true)
          setReminderDaysBefore(client.reminder_days_before?.toString() || "3")
        }
      }
    } else {
      setLocations([])
      const onceFreq = frequencies.find((f: any) => f.code === "once")
      if (onceFreq) setFrequency(onceFreq.code)
    }
  }, [selectedClient, clients, frequencies])

  useEffect(() => {
    if (selectedLocation) {
      loadLocationData(selectedLocation)
      if (!isEditMode) {
        loadLocationServices(selectedLocation)
      }
    }
  }, [selectedLocation])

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

  async function loadLocations(clientId: string) {
    const result = await getClientLocationsForSelect(clientId)
    if (result.success && result.data) setLocations(result.data)
  }

  async function loadLocationData(locationId: string) {
    const location = locations.find((l) => l.id === locationId)
    if (location) {
      setLocationData(location)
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
        const results = await Promise.all(
          selectedTechnicians.map((techId) => checkTechnicianAvailability(techId, dateStr, time))
        )
        if (!cancelled) {
          const allAvailable = results.every((r) => r.available)
          const anyLunchBreak = results.some((r) => r.inLunchBreak)
          const anyNotWorking = results.some((r) => !r.worksThatDay)
          const anyTimeOutside = results.some((r) => !r.timeInSchedule)
          let message = ""
          if (allAvailable && !anyLunchBreak) {
            message = results[0].message
          } else if (anyNotWorking) {
            message = `${results.filter((r) => !r.worksThatDay).length} técnico(s) no trabaja(n) este día`
          } else if (anyTimeOutside) {
            message = "Algún técnico no tiene horario en este horario"
          } else if (anyLunchBreak) {
            message = "Algún técnico tiene hora de colación en este horario"
          } else {
            message = results[0].message
          }
          setAvailabilityCheck({
            available: allAvailable && !anyLunchBreak,
            worksThatDay: !anyNotWorking,
            timeInSchedule: !anyTimeOutside,
            inLunchBreak: anyLunchBreak,
            message,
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
    setServicePrice("")
    setRequiresReminder(false)
    setReminderDaysBefore("3")
    setSelectedRoute("")
    setStep(0)
    setErrors({})
  }

  // Validation per step
  function validateStep(s: number): StepErrors {
    const e: StepErrors = {}
    if (s === 0) {
      if (!selectedClient) e.client = "Seleccioná un cliente"
      if (!selectedLocation) e.location = "Seleccioná una sede"
      if (selectedServices.length === 0) e.services = "Seleccioná al menos un servicio"
    } else if (s === 1) {
      if (selectedTechnicians.length === 0) e.technicians = "Asigná al menos un técnico"
      if (!frequency) e.frequency = "Seleccioná una frecuencia"
    } else if (s === 2) {
      if (!date) e.date = "Seleccioná una fecha"
      if (!time) e.time = "Seleccioná una hora"
    }
    return e
  }

  const currentErrors = useMemo(() => validateStep(step), [step, selectedClient, selectedLocation, selectedServices, selectedTechnicians, frequency, date, time])

  function nextStep() {
    const e = validateStep(step)
    setErrors(e)
    if (Object.keys(e).length === 0 && step < 2) setStep(step + 1)
  }

  function prevStep() {
    if (step > 0) setStep(step - 1)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const allErrors = {
      ...validateStep(0),
      ...validateStep(1),
      ...validateStep(2),
    }
    if (!frequency) allErrors.frequency = "Seleccioná una frecuencia"
    setErrors(allErrors)
    if (Object.keys(allErrors).length > 0) {
      toast.error("Completá todos los campos obligatorios")
      return
    }

    setLoading(true)
    try {
      if (isEditMode && editService) {
        // ── Edit mode: update existing service ──
        const serviceCategoryIds = getServiceCategoryIds()
        const result = await updateServiceAdmin(editService.id, null, {
          technician_id: selectedTechnicians[0] || undefined,
          scheduled_date: format(date!, "yyyy-MM-dd"),
          scheduled_time: time || undefined,
          special_instructions: internalNote || undefined,
          service_price: servicePrice ? Number.parseFloat(servicePrice) : null,
          requires_reminder: requiresReminder,
          reminder_days_before: requiresReminder ? Number.parseInt(reminderDaysBefore) : null,
        })

        if (!result.success) {
          toast.error(result.error || "Error al actualizar servicio")
          return
        }

        // Update categories if changed
        if (serviceCategoryIds.length > 0) {
          const catResult = await updateServiceCategories(editService.id, serviceCategoryIds)
          if (!catResult.success) {
            console.error("Error updating categories:", catResult.error)
          }
        }

        toast.success("Servicio actualizado exitosamente")
        setOpenSafe(false)
        onUpdated?.()
      } else {
        // ── Create mode: create new service ──
        const selectedFrequency = frequencies.find((f: any) => f.code === frequency)
        const frequencyDays = selectedFrequency?.days_interval || 0
        const isRecurringService = selectedFrequency && selectedFrequency.days_interval > 0

        let scheduledDates: string[] = [format(date!, "yyyy-MM-dd")]
        if (isRecurringService) {
          scheduledDates = getNextOccurrences().map((d) => format(d, "yyyy-MM-dd"))
        }

        const serviceCategoryIds = getServiceCategoryIds()
        const serviceData = {
          client_id: selectedClient,
          location_id: selectedLocation,
          service_categories: serviceCategoryIds,
          technician_ids: selectedTechnicians,
          service_date: format(date!, "yyyy-MM-dd"),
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
          route_id: null,
          scheduled_dates: scheduledDates,
        }

        const result = await createService(serviceData)

        if (result.success) {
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
      }
    } catch (error) {
      console.error("Error saving service:", error)
      toast.error("Error inesperado al guardar servicio")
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
    occurrences.push(new Date(firstVisitDate))

    if (schedulingType === "weekday") {
      for (let i = 1; i < occurrenceCount; i++) {
        const baseYear = firstVisitDate.getFullYear()
        const baseMonth = firstVisitDate.getMonth()
        const targetMonthNumber = baseMonth + (i * monthStep)
        const targetYear = baseYear + Math.floor(targetMonthNumber / 12)
        const targetMonth = targetMonthNumber % 12
        const firstDayOfMonth = new Date(targetYear, targetMonth, 1)
        const firstDayOfWeek = firstDayOfMonth.getDay()
        let daysToAdd = selectedDayOfWeek - firstDayOfWeek
        if (daysToAdd < 0) daysToAdd += 7
        daysToAdd += (selectedWeekOfMonth - 1) * 7
        const nextDate = new Date(targetYear, targetMonth, 1 + daysToAdd)
        occurrences.push(nextDate)
      }
    } else {
      for (let i = 1; i < occurrenceCount; i++) {
        const nextDate = new Date(date)
        nextDate.setMonth(nextDate.getMonth() + i * monthStep)
        const lastDayOfMonth = new Date(nextDate.getFullYear(), nextDate.getMonth() + 1, 0).getDate()
        nextDate.setDate(Math.min(selectedDayOfMonth, lastDayOfMonth))
        occurrences.push(new Date(nextDate))
      }
    }
    return occurrences
  }

  const selectedFrequency = frequencies.find((f: any) => f.code === frequency)
  const isRecurring = selectedFrequency?.days_interval > 0

  const isDateTimeInPast = (() => {
    if (!date || !time) return false
    const [h, m] = time.split(":").map(Number)
    const dt = new Date(date)
    dt.setHours(h, m, 0, 0)
    return isBefore(dt, new Date())
  })()

  const filteredClients = useMemo(() => clients.filter((c) =>
    c.client_name.toLowerCase().includes(clientSearch.toLowerCase())
  ), [clients, clientSearch])

  const VISIBLE_CLIENTS_LIMIT = 50
  const visibleClients = filteredClients.slice(0, VISIBLE_CLIENTS_LIMIT)

  const selectedClientName = clients.find((c) => c.id === selectedClient)?.client_name

  return (
    <Dialog
      open={effectiveOpen}
      onOpenChange={(isOpen) => {
        setOpenSafe(isOpen)
        if (!isOpen && !isEditMode) resetForm()
      }}
    >
      {editOpen === undefined && <DialogTrigger asChild>{children}</DialogTrigger>}
      <DialogContent className="max-w-[95vw] sm:max-w-4xl max-h-[95vh] overflow-y-auto p-0">
        <DialogHeader className="p-5 sm:p-6 pb-0">
          <DialogTitle className="text-xl sm:text-2xl font-bold">{isEditMode ? "Editar Servicio" : "Crear Nuevo Servicio"}</DialogTitle>
        </DialogHeader>

        {/* Professional step indicator */}
        <div className="px-5 sm:px-6 pt-4">
          <div className="flex items-center justify-between relative">
            {/* Background line */}
            <div className="absolute top-5 left-0 right-0 h-0.5 bg-muted" />
            {/* Active line */}
            <div
              className="absolute top-5 left-0 h-0.5 bg-[#2d6a4f] transition-all duration-500 ease-out"
              style={{ width: `${(step / (STEPS.length - 1)) * 100}%` }}
            />

            {STEPS.map((s, i) => {
              const Icon = s.icon
              const isActive = i === step
              const isDone = i < step
              return (
                <div key={i} className="flex flex-col items-center relative z-10">
                  <div
                    className={cn(
                      "w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 border-2",
                      isActive && "bg-[#2d6a4f] border-[#2d6a4f] text-white shadow-lg shadow-[#2d6a4f]/25 scale-110",
                      isDone && "bg-[#2d6a4f] border-[#2d6a4f] text-white",
                      !isActive && !isDone && "bg-background border-muted-foreground/30 text-muted-foreground",
                    )}
                  >
                    {isDone ? (
                      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    ) : (
                      <Icon className="h-4.5 w-4.5" />
                    )}
                  </div>
                  <span className={cn(
                    "text-xs font-medium mt-2 transition-colors",
                    isActive ? "text-[#2d6a4f]" : isDone ? "text-[#2d6a4f]" : "text-muted-foreground",
                  )}>
                    {s.label}
                  </span>
                </div>
              )
            })}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
          {/* STEP 0: Client + Location + Services */}
          {step === 0 && (
            <div className="space-y-5">
              {requiresNotice && (
                <Alert className="border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  <AlertDescription className="text-amber-800 dark:text-amber-200 text-sm">
                    Este cliente requiere aviso previo de <strong>{noticeHours} horas</strong> antes del servicio.
                  </AlertDescription>
                </Alert>
              )}

              {/* Cliente + Sede */}
              <Card className="p-5 border-border/50">
                <div className="flex items-center gap-2 mb-4">
                  <div className="p-1.5 rounded-lg bg-[#2d6a4f]/10">
                    <Building2 className="h-4 w-4 text-[#2d6a4f]" />
                  </div>
                  <h3 className="text-sm font-semibold text-foreground">Cliente y Ubicación</h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-foreground flex items-center gap-1">
                      Cliente <span className="text-destructive">*</span>
                    </Label>
                    <Popover open={clientComboOpen} onOpenChange={setClientComboOpen}>
                      <PopoverTrigger asChild>
                        <Button variant="outline" role="combobox" aria-expanded={clientComboOpen}
                          className={cn("w-full justify-between font-normal h-10 border-border/60 focus:ring-[#2d6a4f]/20 focus:border-[#2d6a4f]", errors.client && "border-destructive")}>
                          <span className={cn(!selectedClientName && "text-muted-foreground")}>
                            {selectedClientName ?? "Buscar cliente..."}
                          </span>
                          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-full p-0 z-[110]" align="start" style={{ width: "var(--radix-popover-trigger-width)" }}>
                        <Command>
                          <CommandInput placeholder="Buscar por nombre..." value={clientSearch} onValueChange={setClientSearch} />
                          <CommandList>
                            <CommandEmpty>No se encontraron clientes.</CommandEmpty>
                            <CommandGroup>
                              {visibleClients.map((client) => (
                                <CommandItem key={client.id} value={client.client_name}
                                  onSelect={() => { setSelectedClient(client.id); setClientSearch(""); setClientComboOpen(false) }}>
                                  <Check className={cn("mr-2 h-4 w-4", selectedClient === client.id ? "opacity-100" : "opacity-0")} />
                                  {client.client_name}
                                </CommandItem>
                              ))}
                              {filteredClients.length > VISIBLE_CLIENTS_LIMIT && (
                                <div className="px-2 py-1.5 text-xs text-muted-foreground text-center border-t">
                                  Mostrando {VISIBLE_CLIENTS_LIMIT} de {filteredClients.length} — escribe para filtrar
                                </div>
                              )}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                    {errors.client && (
                      <p className="text-xs text-destructive flex items-center gap-1"><AlertCircle className="h-3 w-3" />{errors.client}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-foreground flex items-center gap-1">
                      Sede <span className="text-destructive">*</span>
                    </Label>
                    <Select value={selectedLocation} onValueChange={setSelectedLocation} disabled={!selectedClient}>
                      <SelectTrigger className={cn("h-10 border-border/60 focus:ring-[#2d6a4f]/20 focus:border-[#2d6a4f]", errors.location && "border-destructive")}>
                        <SelectValue placeholder="Seleccionar sede" />
                      </SelectTrigger>
                      <SelectContent>
                        {locations.map((location) => (
                          <SelectItem key={location.id} value={location.id}>{location.location_name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {errors.location && (
                      <p className="text-xs text-destructive flex items-center gap-1"><AlertCircle className="h-3 w-3" />{errors.location}</p>
                    )}
                  </div>
                </div>
              </Card>

              {/* Service categories */}
              {selectedLocation && (
                <Card className="p-5 border-border/50">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-[#2d6a4f]/10">
                        <FileText className="h-4 w-4 text-[#2d6a4f]" />
                      </div>
                      <h3 className="text-sm font-semibold text-foreground">Servicios a Realizar</h3>
                      <span className="text-destructive">*</span>
                    </div>
                    {locationServices.length > 0 && (
                      <div className="flex items-center gap-1.5 text-xs text-[#2d6a4f]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{locationServices.length} contratado{locationServices.length !== 1 ? "s" : ""}</span>
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {SERVICE_CATEGORIES.map((cat) => {
                      const isContracted = locationServices.includes(cat.id)
                      const isSelected = selectedServices.includes(cat.id)
                      return (
                        <div key={cat.id} onClick={() => toggleService(cat.id)}
                          className={cn(
                            "relative flex items-start space-x-3 rounded-xl border-2 p-4 cursor-pointer transition-all duration-200",
                            isSelected
                              ? "border-[#2d6a4f] bg-[#2d6a4f]/5 shadow-sm"
                              : "border-border/50 hover:border-border hover:bg-accent/50",
                            isContracted && !isSelected && "border-[#2d6a4f]/30 bg-[#2d6a4f]/[0.02]",
                          )}>
                          <Checkbox checked={isSelected} onCheckedChange={() => toggleService(cat.id)}
                            className="data-[state=checked]:bg-[#2d6a4f] data-[state=checked]:border-[#2d6a4f] mt-0.5" />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <Label className="font-medium cursor-pointer text-sm">{cat.label}</Label>
                              {isContracted && (
                                <Badge variant="outline" className="text-[10px] h-5 px-1.5 text-[#2d6a4f] border-[#2d6a4f]/30 bg-[#2d6a4f]/5">Contratado</Badge>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground mt-0.5">{cat.description}</p>
                          </div>
                          {isSelected && (
                            <div className="absolute top-2 right-2">
                              <CheckCircle2 className="h-4 w-4 text-[#2d6a4f]" />
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                  {errors.services && (
                    <p className="text-xs text-destructive flex items-center gap-1 mt-3"><AlertCircle className="h-3 w-3" />{errors.services}</p>
                  )}
                </Card>
              )}
            </div>
          )}

          {/* STEP 1: Technicians + Frequency */}
          {step === 1 && (
            <div className="space-y-5">
              {/* Technicians */}
              <Card className="p-5 border-border/50">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-[#2d6a4f]/10">
                      <Users className="h-4 w-4 text-[#2d6a4f]" />
                    </div>
                    <h3 className="text-sm font-semibold text-foreground">Técnicos Asignados</h3>
                    <span className="text-destructive">*</span>
                  </div>
                  {loadingSuggestions && (
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Sugerencias...</span>
                    </div>
                  )}
                  {showSuggestions && suggestedTechnicians.length > 0 && (
                    <Button type="button" variant="outline" size="sm" onClick={applyTopSuggestion}
                      className="gap-1.5 h-8 text-xs border-[#2d6a4f]/30 text-[#2d6a4f] hover:bg-[#2d6a4f]/5">
                      <Sparkles className="h-3.5 w-3.5" />
                      Auto-asignar
                    </Button>
                  )}
                </div>

                {showSuggestions && suggestedTechnicians.length > 0 && (
                  <div className="bg-[#2d6a4f]/5 border border-[#2d6a4f]/20 rounded-xl p-4 space-y-3 mb-4">
                    <div className="flex items-center gap-2 text-sm font-medium text-[#2d6a4f]">
                      <Sparkles className="h-4 w-4" />
                      <span>Sugerencias Inteligentes</span>
                    </div>
                    <div className="grid gap-2">
                      {suggestedTechnicians.slice(0, 3).map((suggestion, index) => (
                        <div key={suggestion.technician_id}
                          className={cn(
                            "flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-all duration-200",
                            selectedTechnicians.includes(suggestion.technician_id)
                              ? "bg-[#2d6a4f]/10 border-[#2d6a4f]"
                              : "bg-background hover:bg-accent border-border/50",
                            index === 0 && "border-[#2d6a4f]/50",
                          )}
                          onClick={() => toggleTechnician(suggestion.technician_id)}>
                          <div className="flex items-center gap-3">
                            <Checkbox checked={selectedTechnicians.includes(suggestion.technician_id)}
                              onCheckedChange={() => toggleTechnician(suggestion.technician_id)}
                              className="data-[state=checked]:bg-[#2d6a4f] data-[state=checked]:border-[#2d6a4f]" />
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-medium text-sm">{suggestion.technician_name}</span>
                                {index === 0 && <Badge className="bg-[#2d6a4f] text-white text-[10px] h-5">Mejor opción</Badge>}
                              </div>
                              <div className="text-xs text-muted-foreground mt-0.5 flex flex-wrap gap-2">
                                {suggestion.distance_km && <span>{suggestion.distance_km.toFixed(1)} km</span>}
                                <span className="text-[#2d6a4f] font-medium">Score: {suggestion.score}/100</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <p className="text-xs text-muted-foreground mb-2">O selecciona manualmente:</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto p-3 border border-border/50 rounded-xl bg-muted/20">
                  {technicians.map((technician) => (
                    <div key={technician.id} className="flex items-center space-x-2.5 py-1">
                      <Checkbox id={technician.id} checked={selectedTechnicians.includes(technician.id)}
                        onCheckedChange={() => toggleTechnician(technician.id)}
                        className="data-[state=checked]:bg-[#2d6a4f] data-[state=checked]:border-[#2d6a4f]" />
                      <label htmlFor={technician.id}
                        className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer">
                        {technician.full_name}
                      </label>
                    </div>
                  ))}
                </div>
                {errors.technicians && (
                  <p className="text-xs text-destructive flex items-center gap-1 mt-3"><AlertCircle className="h-3 w-3" />{errors.technicians}</p>
                )}
              </Card>

              {/* Frequency */}
              <Card className="p-5 border-border/50">
                <div className="flex items-center gap-2 mb-4">
                  <div className="p-1.5 rounded-lg bg-[#2d6a4f]/10">
                    <Clock className="h-4 w-4 text-[#2d6a4f]" />
                  </div>
                  <h3 className="text-sm font-semibold text-foreground">Frecuencia</h3>
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-foreground flex items-center gap-1">
                    Frecuencia <span className="text-destructive">*</span>
                  </Label>
                  <Select value={frequency} onValueChange={setFrequency}>
                    <SelectTrigger className={cn("h-10 border-border/60 focus:ring-[#2d6a4f]/20 focus:border-[#2d6a4f]", errors.frequency && "border-destructive")}>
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
                  {errors.frequency && (
                    <p className="text-xs text-destructive flex items-center gap-1"><AlertCircle className="h-3 w-3" />{errors.frequency}</p>
                  )}
                </div>
              </Card>

              {/* Recurrence config */}
              {isRecurring && (
                <Card className="p-5 border-border/50">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="p-1.5 rounded-lg bg-[#2d6a4f]/10">
                      <Clock className="h-4 w-4 text-[#2d6a4f]" />
                    </div>
                    <h3 className="text-sm font-semibold text-foreground">Configuración de Recurrencia</h3>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-foreground">Tipo de programación</Label>
                      <Select value={schedulingType} onValueChange={(v: "weekday" | "monthday") => setSchedulingType(v)}>
                        <SelectTrigger className="h-10 border-border/60 focus:ring-[#2d6a4f]/20 focus:border-[#2d6a4f]"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="weekday">Por día de la semana</SelectItem>
                          <SelectItem value="monthday">Por día del mes</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-foreground">¿Cuántas visitas?</Label>
                      <Select value={occurrenceCount.toString()} onValueChange={(v) => setOccurrenceCount(Number(v))}>
                        <SelectTrigger className="h-10 border-border/60 focus:ring-[#2d6a4f]/20 focus:border-[#2d6a4f]"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="3">3 visitas</SelectItem>
                          <SelectItem value="6">6 visitas</SelectItem>
                          <SelectItem value="12">12 visitas</SelectItem>
                          <SelectItem value="24">24 visitas</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {schedulingType === "weekday" ? (
                    <div className="grid grid-cols-2 gap-4 mt-4">
                      <div className="space-y-2">
                        <Label className="text-sm font-medium text-foreground">Semana del mes</Label>
                        <Select value={selectedWeekOfMonth.toString()} onValueChange={(v) => setSelectedWeekOfMonth(Number(v))}>
                          <SelectTrigger className="h-10 border-border/60 focus:ring-[#2d6a4f]/20 focus:border-[#2d6a4f]"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="1">Primera</SelectItem>
                            <SelectItem value="2">Segunda</SelectItem>
                            <SelectItem value="3">Tercera</SelectItem>
                            <SelectItem value="4">Cuarta</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm font-medium text-foreground">Día de la semana</Label>
                        <Select value={selectedDayOfWeek.toString()} onValueChange={(v) => setSelectedDayOfWeek(Number(v))}>
                          <SelectTrigger className="h-10 border-border/60 focus:ring-[#2d6a4f]/20 focus:border-[#2d6a4f]"><SelectValue /></SelectTrigger>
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
                    <div className="space-y-2 mt-4">
                      <Label className="text-sm font-medium text-foreground">Día del mes</Label>
                      <Select value={selectedDayOfMonth.toString()} onValueChange={(v) => setSelectedDayOfMonth(Number(v))}>
                        <SelectTrigger className="h-10 border-border/60 focus:ring-[#2d6a4f]/20 focus:border-[#2d6a4f]"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {Array.from({ length: 28 }, (_, i) => (
                            <SelectItem key={i + 1} value={(i + 1).toString()}>Día {i + 1}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  {getNextOccurrences().length > 0 && (
                    <div className="p-3 bg-[#2d6a4f]/5 rounded-xl mt-4">
                      <p className="text-xs font-medium text-[#2d6a4f] mb-2">Próximas visitas programadas:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {getNextOccurrences().map((d, i) => (
                          <Badge key={i} variant="outline" className="text-xs border-[#2d6a4f]/20 text-[#2d6a4f]">{format(d, "d MMM yyyy", { locale: es })}</Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </Card>
              )}
            </div>
          )}

          {/* STEP 2: Date + Time + Notes */}
          {step === 2 && (
            <div className="space-y-4">
              <Card className="p-5 border-border/50">
                <div className="flex items-center gap-2 mb-4">
                  <div className="p-1.5 rounded-lg bg-[#2d6a4f]/10">
                    <CalendarIcon className="h-4 w-4 text-[#2d6a4f]" />
                  </div>
                  <h3 className="text-sm font-semibold text-foreground">Fecha y Hora</h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-foreground">Fecha {isRecurring ? "de primera visita" : ""} *</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button variant="outline"
                          className={cn("w-full justify-start text-left font-normal h-10 border-border/60 focus:ring-[#2d6a4f]/20 focus:border-[#2d6a4f]", !date && "text-muted-foreground", errors.date && "border-destructive")}>
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {date ? format(date, "PPP", { locale: es }) : "Seleccionar fecha"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0 z-[110]" align="start">
                        <Calendar mode="single" selected={date} onSelect={(d) => setDate(d ?? undefined)} locale={es} initialFocus
                          disabled={(d) => isBefore(d, startOfDay(new Date()))} />
                      </PopoverContent>
                    </Popover>
                    {errors.date && <p className="text-xs text-destructive">{errors.date}</p>}
                  </div>

                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-foreground">Hora *</Label>
                    <Input type="time" value={time} onChange={(e) => setTime(e.target.value)}
                      className={cn("h-10 border-border/60 focus:ring-[#2d6a4f]/20 focus:border-[#2d6a4f]", isDateTimeInPast && "border-amber-400 focus-visible:ring-amber-400", errors.time && "border-destructive")} />
                    {errors.time && <p className="text-xs text-destructive">{errors.time}</p>}
                    {isDateTimeInPast && (
                      <p className="text-xs text-amber-600 flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" /> La fecha y hora ya pasaron
                      </p>
                    )}
                    {checkingAvailability && selectedTechnicians.length > 0 && date && time && (
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <Loader2 className="h-3 w-3 animate-spin" /> Verificando disponibilidad...
                      </p>
                    )}
                    {availabilityCheck && !checkingAvailability && (
                      <Alert className={cn("py-2",
                        availabilityCheck.available && !availabilityCheck.inLunchBreak
                          ? "border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/30"
                          : "border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30"
                      )}>
                        {availabilityCheck.available && !availabilityCheck.inLunchBreak
                          ? <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          : <AlertTriangle className="h-4 w-4 text-amber-600" />}
                        <AlertDescription className={cn("text-xs",
                          availabilityCheck.available && !availabilityCheck.inLunchBreak
                            ? "text-emerald-700 dark:text-emerald-300"
                            : "text-amber-700 dark:text-amber-300"
                        )}>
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
              </Card>

              {isEditMode && (
                <Card className="p-5 border-border/50">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="p-1.5 rounded-lg bg-[#2d6a4f]/10">
                      <CreditCard className="h-4 w-4 text-[#2d6a4f]" />
                    </div>
                    <h3 className="text-sm font-semibold text-foreground">Precio</h3>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-foreground">Precio del servicio (opcional)</Label>
                    <Input type="number" value={servicePrice} onChange={(e) => setServicePrice(e.target.value)}
                      placeholder="0" min="0" step="100"
                      className="h-10 border-border/60 focus:ring-[#2d6a4f]/20 focus:border-[#2d6a4f]" />
                  </div>
                </Card>
              )}

              <Card className="p-5 border-border/50">
                <div className="flex items-center gap-2 mb-4">
                  <div className="p-1.5 rounded-lg bg-[#2d6a4f]/10">
                    <Bell className="h-4 w-4 text-[#2d6a4f]" />
                  </div>
                  <h3 className="text-sm font-semibold text-foreground">Recordatorio y Notas</h3>
                </div>
                <div className="space-y-4">
                  <div className="flex items-center space-x-2">
                    <Checkbox id="reminder" checked={requiresReminder}
                      onCheckedChange={(checked) => setRequiresReminder(checked as boolean)}
                      className="data-[state=checked]:bg-[#2d6a4f] data-[state=checked]:border-[#2d6a4f]" />
                    <Label htmlFor="reminder" className="text-sm font-medium text-foreground">Enviar recordatorio al cliente</Label>
                  </div>
                  {requiresReminder && (
                    <div className="space-y-2 pl-6">
                      <Label className="text-sm font-medium text-foreground">Días antes del servicio</Label>
                      <Select value={reminderDaysBefore} onValueChange={setReminderDaysBefore}>
                        <SelectTrigger className="w-32 h-10 border-border/60 focus:ring-[#2d6a4f]/20 focus:border-[#2d6a4f]"><SelectValue /></SelectTrigger>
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
                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-foreground">Nota Interna (opcional)</Label>
                    <Textarea value={internalNote} onChange={(e) => setInternalNote(e.target.value)}
                      placeholder="Observaciones o instrucciones especiales..." rows={3}
                      className="border-border/60 focus:ring-[#2d6a4f]/20 focus:border-[#2d6a4f]" />
                  </div>
                </div>
              </Card>
            </div>
          )}

          {/* Navigation buttons */}
          <div className="flex justify-between gap-3 pt-4 border-t border-muted/50">
            <div>
              {step > 0 && (
                <Button type="button" variant="outline" onClick={prevStep} className="gap-2 border-muted-foreground/20">
                  <ArrowLeft className="h-4 w-4" />
                  Anterior
                </Button>
              )}
            </div>
            <div className="flex gap-3">
              <Button type="button" variant="ghost" onClick={() => setOpenSafe(false)} className="text-muted-foreground">
                Cancelar
              </Button>
              {step < 2 ? (
                <Button type="button" onClick={nextStep}
                  className="gap-2 bg-[#1a1a2e] dark:bg-[#e2e8f0] dark:text-[#1a1a2e] text-white shadow-md hover:shadow-lg transition-all">
                  Siguiente
                  <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button type="submit" disabled={loading}
                  className="bg-[#1a1a2e] dark:bg-[#e2e8f0] dark:text-[#1a1a2e] text-white shadow-md hover:shadow-lg transition-all">
                  {loading ? (
                    <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> {isEditMode ? "Guardando..." : "Creando..."}</>
                  ) : (
                    isEditMode ? "Guardar Cambios" : "Crear Servicio"
                  )}
                </Button>
              )}
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
