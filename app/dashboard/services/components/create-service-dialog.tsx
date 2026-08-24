"use client"

import type React from "react"
import { useState, useEffect, useMemo, useRef } from "react"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SelectGroup, SelectLabel, SelectSeparator } from "@/components/ui/select"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Checkbox } from "@/components/ui/checkbox"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import {
  CalendarIcon, Loader2, AlertTriangle, CheckCircle2, Sparkles, ChevronsUpDown, Check,
  Building2, Users, Clock, ArrowRight, ArrowLeft, FileText, AlertCircle, Bell, CreditCard,
} from "lucide-react"
import { format, isBefore, startOfDay } from "date-fns"
import { es } from "date-fns/locale"
import { cn } from "@/lib/utils"
import { createService, getCreateServiceData, updateServiceAdmin, updateServiceCategories } from "@/actions/services"
import { getClientLocationsForSelect, getLocationServices, updateLocationServices, getLocationServiceSummary, type LocationServiceSummaryItem } from "@/actions/client-locations"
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
    recurrence_type?: string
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

const formSchema = z.object({
  clientId: z.string().min(1, "Seleccioná un cliente"),
  locationId: z.string().min(1, "Seleccioná una sede"),
  services: z.array(z.string()).min(1, "Seleccioná al menos un servicio"),
  technicianIds: z.array(z.string()).min(1, "Asigná al menos un técnico"),
  frequency: z.string().min(1, "Seleccioná una frecuencia"),
  schedulingType: z.enum(["weekday", "monthday"]).default("weekday"),
  dayOfWeek: z.number().default(1),
  weekOfMonth: z.number().default(1),
  dayOfMonth: z.number().default(1),
  occurrenceCount: z.number().default(3),
  date: z.string().optional(),
  time: z.string().optional(),
  servicePrice: z.string().optional(),
  requiresReminder: z.boolean().default(false),
  reminderDaysBefore: z.string().default("3"),
  internalNote: z.string().optional(),
})

type FormData = z.infer<typeof formSchema>

const STEP_FIELDS: (keyof FormData)[][] = [
  ["clientId", "locationId", "services"],
  ["technicianIds", "frequency"],
  ["date", "time"],
]

export function CreateServiceDialog({ children, onCreated, editService, editOpen, onEditOpenChange, onUpdated }: CreateServiceDialogProps) {
  const router = useRouter()
  const isEditMode = !!editService
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [step, setStep] = useState(0)
  const [date, setDate] = useState<Date>()

  // Data lists
  const [clients, setClients] = useState<any[]>([])
  const [locations, setLocations] = useState<any[]>([])
  const [technicians, setTechnicians] = useState<any[]>([])
  const [frequencies, setFrequencies] = useState<any[]>([])
  const [serviceTypes, setServiceTypes] = useState<any[]>([])

  // Cache refs
  const clientsCache = useRef<any[] | null>(null)
  const techsCache = useRef<any[] | null>(null)
  const freqCache = useRef<any[] | null>(null)
  const typesCache = useRef<any[] | null>(null)

  // UI-only state (not form data)
  const [clientComboOpen, setClientComboOpen] = useState(false)
  const [clientSearch, setClientSearch] = useState("")
  const [locationData, setLocationData] = useState<any>(null)
  const [locationServices, setLocationServices] = useState<string[]>([])
  const [serviceSummary, setServiceSummary] = useState<LocationServiceSummaryItem[]>([])
  const [requiresNotice, setRequiresNotice] = useState(false)
  const [noticeHours, setNoticeHours] = useState(0)
  const [availabilityCheck, setAvailabilityCheck] = useState<{
    available: boolean; worksThatDay: boolean; timeInSchedule: boolean; inLunchBreak: boolean; message: string
  } | null>(null)
  const [checkingAvailability, setCheckingAvailability] = useState(false)
  const [suggestedTechnicians, setSuggestedTechnicians] = useState<any[]>([])
  const [loadingSuggestions, setLoadingSuggestions] = useState(false)
  const [showSuggestions, setShowSuggestions] = useState(false)

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      clientId: "",
      locationId: "",
      services: [],
      technicianIds: [],
      frequency: "",
      schedulingType: "weekday",
      dayOfWeek: 1,
      weekOfMonth: 1,
      dayOfMonth: 1,
      occurrenceCount: 3,
      date: undefined,
      time: undefined,
      servicePrice: undefined,
      requiresReminder: false,
      reminderDaysBefore: "3",
      internalNote: undefined,
    },
  })

  const formValues = form.watch()
  const effectiveOpen = editOpen !== undefined ? editOpen : open
  const setOpenSafe = (v: boolean) => {
    if (onEditOpenChange) onEditOpenChange(v)
    else setOpen(v)
  }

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
    const cats = editService.service_type_ids && editService.service_type_ids.length > 0 && typesCache.current
      ? Array.from(new Set(editService.service_type_ids.map((typeId) => typesCache.current!.find((st: any) => st.id === typeId)?.category).filter(Boolean)))
      : editService.service_categories || []

    // Map frequency: try frequency_id (UUID) → code, fallback to recurrence_type
    let frequencyCode = ""
    if (editService.frequency_id) {
      const matchedFreq = freqCache.current?.find((f: any) => f.id === editService.frequency_id)
      frequencyCode = matchedFreq?.code || editService.frequency_id
    }
    if (!frequencyCode && (editService as any).recurrence_type) {
      frequencyCode = (editService as any).recurrence_type
    }
    if (!frequencyCode) {
      const onceFreq = freqCache.current?.find((f: any) => f.code === "once")
      if (onceFreq) frequencyCode = onceFreq.code
    }

    form.reset({
      clientId: editService.client_id || "",
      locationId: editService.location_id || "",
      services: cats as string[],
      technicianIds: (editService as any).technician_ids?.length > 0
        ? (editService as any).technician_ids
        : editService.technician_id ? [editService.technician_id] : [],
      frequency: frequencyCode,
      schedulingType: "weekday",
      dayOfWeek: 1,
      weekOfMonth: 1,
      dayOfMonth: 1,
      occurrenceCount: 3,
      date: undefined,
      time: editService.scheduled_time?.slice(0, 5) || undefined,
      servicePrice: editService.service_price?.toString() || undefined,
      requiresReminder: editService.requires_reminder || false,
      reminderDaysBefore: editService.reminder_days_before?.toString() || "3",
      internalNote: editService.special_instructions || undefined,
    })

    if (editService.scheduled_date) {
      setDate(new Date(editService.scheduled_date))
    }
    setStep(0)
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
      if (onceFreq) form.setValue("frequency", onceFreq.code)
    } else {
      console.error("[CreateService] loadAllData failed:", result.error)
      toast.error("Error cargando datos: " + (result.error || "unknown"))
    }
  }

  useEffect(() => {
    const clientId = formValues.clientId
    if (clientId) {
      loadLocations(clientId)
      const client = clients.find((c) => c.id === clientId)
      if (client) {
        if (client.service_frequency && frequencies.length > 0) {
          const matchingFreq = frequencies.find(
            (f: any) =>
              f.name.toLowerCase() === client.service_frequency?.toLowerCase() ||
              f.code.toLowerCase() === client.service_frequency?.toLowerCase(),
          )
          if (matchingFreq) form.setValue("frequency", matchingFreq.code)
        }
        if (client.reminder_enabled) {
          form.setValue("requiresReminder", true)
          form.setValue("reminderDaysBefore", client.reminder_days_before?.toString() || "3")
        }
      }
    } else {
      setLocations([])
      const onceFreq = frequencies.find((f: any) => f.code === "once")
      if (onceFreq) form.setValue("frequency", onceFreq.code)
    }
  }, [formValues.clientId, clients, frequencies])

  useEffect(() => {
    if (formValues.locationId) {
      loadLocationData(formValues.locationId)
      if (!isEditMode) {
        loadLocationServices(formValues.locationId)
      }
      loadServiceSummary(formValues.locationId)
    }
  }, [formValues.locationId])

  function getServiceCategoryIds(): string[] {
    return formValues.services.map((cat) => {
      const match = serviceTypes.find((st) => st.category === cat)
      return match?.id
    }).filter(Boolean) as string[]
  }

  useEffect(() => {
    if (formValues.locationId && date && formValues.services.length > 0) {
      loadIntelligentSuggestions()
    } else {
      setSuggestedTechnicians([])
      setShowSuggestions(false)
    }
  }, [formValues.locationId, date, formValues.services])

  async function loadLocations(clientId: string) {
    const result = await getClientLocationsForSelect(clientId)
    if (result.success && result.data) setLocations(result.data)
  }

  async function loadLocationData(locationId: string) {
    const location = locations.find((l) => l.id === locationId)
    if (location) {
      setLocationData(location)
      if (location.reminder_enabled) {
        form.setValue("requiresReminder", true)
        form.setValue("reminderDaysBefore", location.reminder_days_before?.toString() || "3")
      }
    }
  }

  async function loadLocationServices(locationId: string) {
    const result = await getLocationServices(locationId)
    if (result.success && result.data) {
      const services = result.data.map((s: any) => s.service_category)
      setLocationServices(services)
      form.setValue("services", services)
    } else {
      setLocationServices([])
      form.setValue("services", [])
    }
  }

  async function loadServiceSummary(locationId: string) {
    const result = await getLocationServiceSummary(locationId)
    if (result.success) {
      setServiceSummary(result.data || [])
    } else {
      setServiceSummary([])
    }
  }

  async function loadIntelligentSuggestions() {
    if (!formValues.locationId || !date || formValues.services.length === 0) return
    setLoadingSuggestions(true)
    try {
      const result = await getSuggestedTechnicians({
        location_id: formValues.locationId,
        service_date: format(date, "yyyy-MM-dd"),
        service_category: formValues.services[0],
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
    const current = formValues.services
    form.setValue("services",
      current.includes(serviceId) ? current.filter((id) => id !== serviceId) : [...current, serviceId],
      { shouldValidate: step === 0 },
    )
  }

  function toggleTechnician(technicianId: string) {
    const current = formValues.technicianIds
    form.setValue("technicianIds",
      current.includes(technicianId) ? current.filter((id) => id !== technicianId) : [...current, technicianId],
      { shouldValidate: step === 1 },
    )
  }

  useEffect(() => {
    const techIds = formValues.technicianIds
    if (techIds.length === 0 || !date || !formValues.time) {
      setAvailabilityCheck(null)
      return
    }
    let cancelled = false
    async function check() {
      setCheckingAvailability(true)
      try {
        const dateStr = format(date!, "yyyy-MM-dd")
        const results = await Promise.all(
          techIds.map((techId) => checkTechnicianAvailability(techId, dateStr, formValues.time!))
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
  }, [formValues.technicianIds, date, formValues.time])

  function applyTopSuggestion() {
    if (suggestedTechnicians.length > 0) {
      form.setValue("technicianIds", [suggestedTechnicians[0].technician_id])
      toast.success(`Técnico sugerido: ${suggestedTechnicians[0].technician_name}`)
    }
  }

  function resetForm() {
    form.reset({
      clientId: "", locationId: "", services: [], technicianIds: [],
      frequency: frequencies.find((f: any) => f.code === "once")?.code || "once",
      schedulingType: "weekday", dayOfWeek: 1, weekOfMonth: 1, dayOfMonth: 1,
      occurrenceCount: 3, date: undefined, time: undefined, servicePrice: undefined,
      requiresReminder: false, reminderDaysBefore: "3", internalNote: undefined,
    })
    setDate(undefined)
    setClientSearch("")
    setClientComboOpen(false)
    setLocationData(null)
    setLocationServices([])
    setServiceSummary([])
    setStep(0)
  }

  async function nextStep() {
    const fields = STEP_FIELDS[step]
    const valid = await form.trigger(fields)
    if (valid && step < 2) setStep(step + 1)
  }

  function prevStep() {
    if (step > 0) setStep(step - 1)
  }

  const handleSubmit = form.handleSubmit(async (data) => {
    setLoading(true)
    try {
      if (isEditMode && editService) {
        const serviceCategoryIds = getServiceCategoryIds()
        const result = await updateServiceAdmin(editService.id, null, {
          technician_ids: data.technicianIds,
          scheduled_date: date ? format(date, "yyyy-MM-dd") : undefined,
          scheduled_time: data.time || undefined,
          special_instructions: data.internalNote || undefined,
          service_price: data.servicePrice ? Number.parseFloat(data.servicePrice) : null,
          requires_reminder: data.requiresReminder,
          reminder_days_before: data.requiresReminder ? Number.parseInt(data.reminderDaysBefore) : null,
          frequency_id: data.frequency || undefined,
          is_recurring: data.frequency !== "once" && data.frequency !== "",
        })

        if (!result.success) {
          toast.error(result.error || "Error al actualizar servicio")
          return
        }

        if (serviceCategoryIds.length > 0) {
          const catResult = await updateServiceCategories(editService.id, serviceCategoryIds)
          if (!catResult.success) console.error("Error updating categories:", catResult.error)
        }

        toast.success("Servicio actualizado exitosamente")
        setOpenSafe(false)
        onUpdated?.()
      } else {
        const selectedFrequency = frequencies.find((f: any) => f.code === data.frequency)
        const frequencyDays = selectedFrequency?.days_interval || 0
        const isRecurringService = selectedFrequency && selectedFrequency.days_interval > 0

        let scheduledDates: string[] = [format(date!, "yyyy-MM-dd")]
        if (isRecurringService) {
          scheduledDates = getNextOccurrences().map((d) => format(d, "yyyy-MM-dd"))
        }

        const serviceCategoryIds = getServiceCategoryIds()
        const serviceData = {
          client_id: data.clientId,
          location_id: data.locationId,
          service_categories: serviceCategoryIds,
          technician_ids: data.technicianIds,
          service_date: format(date!, "yyyy-MM-dd"),
          service_time: data.time,
          frequency_id: data.frequency,
          frequency_days: frequencyDays,
          scheduling_type: isRecurringService ? data.schedulingType : null,
          recurrence_day_of_week: isRecurringService && data.schedulingType === "weekday" ? data.dayOfWeek : null,
          recurrence_week_of_month: isRecurringService && data.schedulingType === "weekday" ? data.weekOfMonth : null,
          day_of_month: isRecurringService && data.schedulingType === "monthday" ? data.dayOfMonth : null,
          internal_note: data.internalNote,
          service_price: data.servicePrice ? Number.parseFloat(data.servicePrice) : null,
          requires_reminder: data.requiresReminder,
          reminder_days_before: data.requiresReminder ? Number.parseInt(data.reminderDaysBefore) : null,
          route_id: null,
          scheduled_dates: scheduledDates,
        }

        const result = await createService(serviceData)

        if (result.success) {
          const newCategories = formValues.services.filter((cat) => !locationServices.includes(cat))
          if (newCategories.length > 0) {
            await updateLocationServices(data.locationId, [...locationServices, ...newCategories])
          }
          const serviceCount = result.count || result.data?.length || 1
          const countLabel = serviceCount === 1 ? "Servicio creado" : `${serviceCount} servicios creados`
          toast.success(`${countLabel} exitosamente`, {
            description: `Para ${clients.find((c) => c.id === data.clientId)?.client_name || "el cliente"}`,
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
  })

  const getNextOccurrences = () => {
    if (!date || !formValues.frequency) return []
    const selectedFrequency = frequencies.find((f: any) => f.code === formValues.frequency)
    if (!selectedFrequency || selectedFrequency.days_interval === 0) return []

    const occurrences: Date[] = []
    const firstVisitDate = new Date(date)
    occurrences.push(new Date(firstVisitDate))

    // Semanal/Quincenal (menos de 28 dias de intervalo): sumar dias
    // directamente. "Semana del mes"/"Dia del mes" solo tienen sentido para
    // frecuencias mensuales o mas largas -- monthStep = Math.round(7/30) y
    // Math.round(14/30) redondean a 0, y el "|| 1" de mas abajo lo forzaba a
    // 1 mes completo, convirtiendo en silencio cualquier recurrencia semanal
    // o quincenal en mensual (ej: 17-ago, 24-ago, 31-ago pasaba a ser
    // 17-ago, 7-sep, 5-oct).
    if (selectedFrequency.days_interval < 28) {
      for (let i = 1; i < formValues.occurrenceCount; i++) {
        const nextDate = new Date(firstVisitDate)
        nextDate.setDate(nextDate.getDate() + i * selectedFrequency.days_interval)
        occurrences.push(nextDate)
      }
      return occurrences
    }

    const monthStep = Math.round(selectedFrequency.days_interval / 30) || 1

    if (formValues.schedulingType === "weekday") {
      for (let i = 1; i < formValues.occurrenceCount; i++) {
        const baseYear = firstVisitDate.getFullYear()
        const baseMonth = firstVisitDate.getMonth()
        const targetMonthNumber = baseMonth + (i * monthStep)
        const targetYear = baseYear + Math.floor(targetMonthNumber / 12)
        const targetMonth = targetMonthNumber % 12
        const firstDayOfMonth = new Date(targetYear, targetMonth, 1)
        const firstDayOfWeek = firstDayOfMonth.getDay()
        let daysToAdd = formValues.dayOfWeek - firstDayOfWeek
        if (daysToAdd < 0) daysToAdd += 7
        daysToAdd += (formValues.weekOfMonth - 1) * 7
        occurrences.push(new Date(targetYear, targetMonth, 1 + daysToAdd))
      }
    } else {
      for (let i = 1; i < formValues.occurrenceCount; i++) {
        const nextDate = new Date(date)
        nextDate.setMonth(nextDate.getMonth() + i * monthStep)
        const lastDayOfMonth = new Date(nextDate.getFullYear(), nextDate.getMonth() + 1, 0).getDate()
        nextDate.setDate(Math.min(formValues.dayOfMonth, lastDayOfMonth))
        occurrences.push(new Date(nextDate))
      }
    }
    return occurrences
  }

  const selectedFrequency = frequencies.find((f: any) => f.code === formValues.frequency)
  const isRecurring = selectedFrequency?.days_interval > 0

  const isDateTimeInPast = (() => {
    if (!date || !formValues.time) return false
    const [h, m] = formValues.time.split(":").map(Number)
    const dt = new Date(date)
    dt.setHours(h, m, 0, 0)
    return isBefore(dt, new Date())
  })()

  const filteredClients = useMemo(() => clients.filter((c) =>
    c.client_name.toLowerCase().includes(clientSearch.toLowerCase())
  ), [clients, clientSearch])

  const VISIBLE_CLIENTS_LIMIT = 50
  const visibleClients = filteredClients.slice(0, VISIBLE_CLIENTS_LIMIT)
  const selectedClientName = clients.find((c) => c.id === formValues.clientId)?.client_name

  return (
    <Dialog
      open={effectiveOpen}
      onOpenChange={(isOpen) => {
        setOpenSafe(isOpen)
        if (!isOpen && !isEditMode) resetForm()
      }}
    >
      {editOpen === undefined && <DialogTrigger asChild>{children}</DialogTrigger>}
      <DialogContent className="max-w-[95vw] sm:max-w-2xl max-h-[95vh] overflow-y-auto p-0">
        <DialogHeader className="p-5 sm:px-6 pb-0">
          <DialogTitle className="text-lg font-bold">{isEditMode ? "Editar Servicio" : "Crear Nuevo Servicio"}</DialogTitle>
        </DialogHeader>

        {/* Step indicator - hidden in edit mode (full view) */}
        {!isEditMode && (
        <div className="px-5 sm:px-6 pt-4">
          <div className="flex items-center justify-between relative">
            <div className="absolute top-4 left-[15%] right-[15%] h-[3px] bg-muted rounded-full" />
            <div
              className="absolute top-4 left-[15%] h-[3px] bg-[#2c3e50] dark:bg-[#e2e8f0] rounded-full transition-all duration-500 ease-out"
              style={{ width: `${(step / (STEPS.length - 1)) * 70}%` }}
            />
            {STEPS.map((s, i) => {
              const Icon = s.icon
              const isActive = i === step
              const isDone = i < step
              return (
                <div key={i} className="flex flex-col items-center relative z-10">
                  <div
                    className={cn(
                      "w-8 h-8 rounded-full flex items-center justify-center transition-all duration-300 border-2",
                      isActive && "bg-[#2c3e50] dark:bg-[#e2e8f0] border-[#2c3e50] dark:border-[#e2e8f0] text-white dark:text-[#2c3e50] shadow-lg shadow-[#2c3e50]/25 scale-110 ring-2 ring-[#2c3e50]/15 dark:ring-[#e2e8f0]/15",
                      isDone && "bg-[#2c3e50] dark:bg-[#e2e8f0] border-[#2c3e50] dark:border-[#e2e8f0] text-white dark:text-[#2c3e50] dark:text-[#e2e8f0]",
                      !isActive && !isDone && "bg-background border-muted-foreground/20 text-muted-foreground",
                    )}
                  >
                    {isDone ? (
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    ) : (
                      <Icon className="h-4 w-4" />
                    )}
                  </div>
                  <span className={cn(
                    "text-xs mt-1.5 transition-colors",
                    isActive ? "text-[#2c3e50] dark:text-[#e2e8f0] font-semibold" : isDone ? "text-[#2c3e50] dark:text-[#e2e8f0] font-medium" : "text-muted-foreground font-normal",
                  )}>
                    {s.label}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
        )}

        <Form {...form}>
          <form onSubmit={handleSubmit} className="p-5 sm:px-6 space-y-4">
            {/* STEP 0: Client + Location + Services */}
            {(step === 0 || isEditMode) && (
              <div className="space-y-5">
                {requiresNotice && (
                  <Alert className="border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    <AlertDescription className="text-amber-800 dark:text-amber-200 text-sm">
                      Este cliente requiere aviso previo de <strong>{noticeHours} horas</strong> antes del servicio.
                    </AlertDescription>
                  </Alert>
                )}

                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <div className="p-1.5 rounded-lg bg-[#2c3e50]/10 dark:bg-[#e2e8f0]/10">
                      <Building2 className="h-4 w-4 text-[#2c3e50] dark:text-[#e2e8f0]" />
                    </div>
                    <h3 className="text-sm font-semibold text-foreground">Cliente y Ubicación</h3>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField control={form.control} name="clientId" render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-medium text-foreground">Cliente <span className="text-destructive">*</span></FormLabel>
                        <Popover open={clientComboOpen} onOpenChange={setClientComboOpen}>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button variant="outline" role="combobox" aria-expanded={clientComboOpen}
                                className={cn("w-full justify-between font-normal h-10 border-border/60 focus:ring-[#2c3e50]/20 dark:focus:ring-[#e2e8f0]/20 focus:border-[#2c3e50] dark:focus:border-[#e2e8f0]", field.value && "text-foreground")}>
                                <span className={cn(!selectedClientName && "text-muted-foreground")}>
                                  {selectedClientName ?? "Buscar cliente..."}
                                </span>
                                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                              </Button>
                            </FormControl>
                          </PopoverTrigger>
                          <PopoverContent className="w-full p-0 z-[110]" align="start" style={{ width: "var(--radix-popover-trigger-width)" }}>
                            <Command>
                              <CommandInput placeholder="Buscar por nombre..." value={clientSearch} onValueChange={setClientSearch} />
                              <CommandList>
                                <CommandEmpty>No se encontraron clientes.</CommandEmpty>
                                <CommandGroup>
                                  {visibleClients.map((client) => (
                                    <CommandItem key={client.id} value={client.client_name}
                                      onSelect={() => { field.onChange(client.id); setClientSearch(""); setClientComboOpen(false) }}>
                                      <Check className={cn("mr-2 h-4 w-4", field.value === client.id ? "opacity-100" : "opacity-0")} />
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
                        <FormMessage />
                      </FormItem>
                    )} />

                    <FormField control={form.control} name="locationId" render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-medium text-foreground">Sede <span className="text-destructive">*</span></FormLabel>
                        <Select value={field.value} onValueChange={field.onChange} disabled={!formValues.clientId}>
                          <FormControl>
                            <SelectTrigger className={cn("h-10 border-border/60 focus:ring-[#2c3e50]/20 dark:focus:ring-[#e2e8f0]/20 focus:border-[#2c3e50] dark:focus:border-[#e2e8f0]")}>
                              <SelectValue placeholder="Seleccionar sede" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {locations.map((location) => (
                              <SelectItem key={location.id} value={location.id}>{location.location_name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>
                </div>

                {formValues.locationId && (
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <div className="p-1.5 rounded-lg bg-[#2c3e50]/10 dark:bg-[#e2e8f0]/10">
                          <FileText className="h-4 w-4 text-[#2c3e50] dark:text-[#e2e8f0]" />
                        </div>
                        <h3 className="text-sm font-semibold text-foreground">Servicios a Realizar</h3>
                        <span className="text-destructive">*</span>
                      </div>
                      {locationServices.length > 0 && (
                        <div className="flex items-center gap-1.5 text-xs text-[#2c3e50] dark:text-[#e2e8f0]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{locationServices.length} contratado{locationServices.length !== 1 ? "s" : ""}</span>
                        </div>
                      )}
                    </div>
                    <div className="grid grid-cols-1 gap-2.5">
                      {SERVICE_CATEGORIES.map((cat) => {
                        const isContracted = locationServices.includes(cat.id)
                        const isSelected = formValues.services.includes(cat.id)

                        const catItems = serviceSummary.filter((i) => i.service_category === cat.id)
                        const devices = catItems.filter((i) => i.type === "device")
                        const zones = catItems.filter((i) => i.type === "zone")
                        const hasItems = catItems.length > 0
                        const deviceCount = devices.reduce((s, d) => s + d.quantity, 0)
                        const itemSummary = [
                          deviceCount > 0 ? `${deviceCount} dispositivo${deviceCount !== 1 ? "s" : ""}` : "",
                          zones.length > 0 ? `${zones.length} zona${zones.length !== 1 ? "s" : ""}` : "",
                        ].filter(Boolean).join(" · ")

                        return (
                          <div key={cat.id} onClick={() => toggleService(cat.id)}
                            className={cn(
                              "group relative rounded-xl border-2 p-3 cursor-pointer transition-all duration-200",
                              isSelected
                                ? "border-[#2c3e50] dark:border-[#e2e8f0] bg-[#2c3e50]/5 dark:bg-[#e2e8f0]/5 shadow-sm"
                                : "border-border/50 hover:border-[#2c3e50]/30 dark:hover:border-[#e2e8f0]/30 hover:bg-accent/30",
                              isContracted && !isSelected && "border-[#2c3e50]/20 dark:border-[#e2e8f0]/20 bg-[#2c3e50]/[0.02] dark:bg-[#e2e8f0]/[0.02]",
                            )}>
                            <div className="flex items-center gap-3">
                              <Checkbox checked={isSelected} onCheckedChange={() => toggleService(cat.id)}
                                className="data-[state=checked]:bg-[#2c3e50] dark:data-[state=checked]:bg-[#e2e8f0] data-[state=checked]:border-[#2c3e50] dark:data-[state=checked]:border-[#e2e8f0] shrink-0" />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="font-medium text-sm">{cat.label}</span>
                                  {hasItems && (
                                    <span className="text-[11px] text-muted-foreground">
                                      · {itemSummary}
                                    </span>
                                  )}
                                  {isContracted && (
                                    <Badge variant="outline" className="text-[10px] h-5 px-1.5 text-[#2c3e50] dark:text-[#e2e8f0] border-[#2c3e50]/30 bg-[#2c3e50]/5 ml-auto shrink-0">Contratado</Badge>
                                  )}
                                </div>
                              </div>
                            </div>

                            {isSelected && hasItems && (
                              <div className="mt-2.5 ml-8 p-2.5 rounded-lg bg-blue-50/50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/30">
                                {devices.length > 0 && (
                                  <div className="space-y-0.5">
                                    {zones.length > 0 && (
                                      <p className="text-[10px] font-semibold text-blue-600/70 dark:text-blue-400/70 uppercase tracking-wider mb-1">Dispositivos</p>
                                    )}
                                    <div className="grid grid-cols-2 gap-x-4 gap-y-0.5">
                                      {devices.map((item, idx) => (
                                        <div key={idx} className="flex items-center justify-between text-[11px] text-blue-700 dark:text-blue-300">
                                          <span className="truncate">{item.label}</span>
                                          <span className="font-semibold ml-1 shrink-0">× {item.quantity}</span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                                {zones.length > 0 && (
                                  <div className={cn("space-y-0.5", devices.length > 0 && "mt-2 pt-2 border-t border-blue-100 dark:border-blue-900/30")}>
                                    {devices.length > 0 && (
                                      <p className="text-[10px] font-semibold text-emerald-600/70 dark:text-emerald-400/70 uppercase tracking-wider mb-1">Zonas</p>
                                    )}
                                    <div className="grid grid-cols-2 gap-x-4 gap-y-0.5">
                                      {zones.map((item, idx) => (
                                        <div key={idx} className="flex items-center text-[11px] text-emerald-700 dark:text-emerald-300">
                                          <span className="w-1 h-1 rounded-full bg-emerald-400 mr-1.5 shrink-0" />
                                          <span className="truncate">{item.label}</span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}

                            {isSelected && !hasItems && (
                              <div className="mt-2.5 ml-8 p-2.5 rounded-lg bg-muted/30 border border-border/30">
                                <p className="text-[11px] text-muted-foreground italic">Sin registros — el técnico definirá en terreno</p>
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                    <FormField control={form.control} name="services" render={() => (
                      <FormItem><FormMessage className="mt-2" /></FormItem>
                    )} />
                  </div>
                )}
              </div>
            )}

            {/* Edit mode: separator between sections */}
            {isEditMode && (
              <div className="flex items-center gap-3 py-1">
                <div className="flex-1 h-px bg-border/50" />
                <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Técnicos y Frecuencia</span>
                <div className="flex-1 h-px bg-border/50" />
              </div>
            )}

            {/* STEP 1: Technicians + Frequency */}
            {(step === 1 || isEditMode) && (
              <Card className="p-5 border-border/50 space-y-5">
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <div className="p-1.5 rounded-lg bg-[#2c3e50]/10 dark:bg-[#e2e8f0]/10">
                      <Clock className="h-4 w-4 text-[#2c3e50] dark:text-[#e2e8f0]" />
                    </div>
                    <h3 className="text-sm font-semibold text-foreground">Frecuencia</h3>
                  </div>
                  <FormField control={form.control} name="frequency" render={({ field }) => (
                    <FormItem>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger className="h-10 border-border/60 focus:ring-[#2c3e50]/20 dark:focus:ring-[#e2e8f0]/20 focus:border-[#2c3e50] dark:focus:border-[#e2e8f0]">
                            <SelectValue placeholder="Seleccionar frecuencia" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="max-h-[280px] overflow-y-auto">
                          <SelectGroup>
                            <SelectLabel className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Servicio único</SelectLabel>
                            {frequencies.filter((f) => f.days_interval === 0).map((freq) => (
                              <SelectItem key={freq.id} value={freq.code}>
                                <div className="flex flex-col">
                                  <span className="font-medium">{freq.name}</span>
                                  <span className="text-[11px] text-muted-foreground">Sin repetición</span>
                                </div>
                              </SelectItem>
                            ))}
                          </SelectGroup>
                          <SelectSeparator />
                          <SelectGroup>
                            <SelectLabel className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Servicio recurrente</SelectLabel>
                            {frequencies.filter((f) => f.days_interval > 0).map((freq) => (
                              <SelectItem key={freq.id} value={freq.code}>
                                <div className="flex flex-col">
                                  <span className="font-medium">{freq.name}</span>
                                  <span className="text-[11px] text-muted-foreground">Cada {freq.days_interval} días</span>
                                </div>
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>

                {isRecurring && (
                  <div className="p-4 rounded-xl border border-border/50 bg-muted/20 space-y-3">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Configuración de Recurrencia</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <FormField control={form.control} name="schedulingType" render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-medium text-foreground">Tipo de programación</FormLabel>
                          <Select value={field.value} onValueChange={field.onChange}>
                            <FormControl>
                              <SelectTrigger className="h-9 text-sm border-border/60 focus:ring-[#2c3e50]/20 dark:focus:ring-[#e2e8f0]/20 focus:border-[#2c3e50] dark:focus:border-[#e2e8f0]"><SelectValue /></SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="weekday">Por día de la semana</SelectItem>
                              <SelectItem value="monthday">Por día del mes</SelectItem>
                            </SelectContent>
                          </Select>
                        </FormItem>
                      )} />
                      <FormField control={form.control} name="occurrenceCount" render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-medium text-foreground">¿Cuántas visitas?</FormLabel>
                          <Select value={field.value.toString()} onValueChange={(v) => field.onChange(Number(v))}>
                            <FormControl>
                              <SelectTrigger className="h-9 text-sm border-border/60 focus:ring-[#2c3e50]/20 dark:focus:ring-[#e2e8f0]/20 focus:border-[#2c3e50] dark:focus:border-[#e2e8f0]"><SelectValue /></SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="3">3 visitas</SelectItem>
                              <SelectItem value="6">6 visitas</SelectItem>
                              <SelectItem value="12">12 visitas</SelectItem>
                              <SelectItem value="24">24 visitas</SelectItem>
                            </SelectContent>
                          </Select>
                        </FormItem>
                      )} />
                    </div>

                    {formValues.schedulingType === "weekday" ? (
                      <div className="grid grid-cols-2 gap-3">
                        <FormField control={form.control} name="weekOfMonth" render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-medium text-foreground">Semana del mes</FormLabel>
                            <Select value={field.value.toString()} onValueChange={(v) => field.onChange(Number(v))}>
                              <FormControl>
                                <SelectTrigger className="h-9 text-sm border-border/60 focus:ring-[#2c3e50]/20 dark:focus:ring-[#e2e8f0]/20 focus:border-[#2c3e50] dark:focus:border-[#e2e8f0]"><SelectValue /></SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="1">Primera</SelectItem>
                                <SelectItem value="2">Segunda</SelectItem>
                                <SelectItem value="3">Tercera</SelectItem>
                                <SelectItem value="4">Cuarta</SelectItem>
                              </SelectContent>
                            </Select>
                          </FormItem>
                        )} />
                        <FormField control={form.control} name="dayOfWeek" render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-medium text-foreground">Día de la semana</FormLabel>
                            <Select value={field.value.toString()} onValueChange={(v) => field.onChange(Number(v))}>
                              <FormControl>
                                <SelectTrigger className="h-9 text-sm border-border/60 focus:ring-[#2c3e50]/20 dark:focus:ring-[#e2e8f0]/20 focus:border-[#2c3e50] dark:focus:border-[#e2e8f0]"><SelectValue /></SelectTrigger>
                              </FormControl>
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
                          </FormItem>
                        )} />
                      </div>
                    ) : (
                      <FormField control={form.control} name="dayOfMonth" render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-medium text-foreground">Día del mes</FormLabel>
                          <Select value={field.value.toString()} onValueChange={(v) => field.onChange(Number(v))}>
                            <FormControl>
                              <SelectTrigger className="h-9 text-sm border-border/60 focus:ring-[#2c3e50]/20 dark:focus:ring-[#e2e8f0]/20 focus:border-[#2c3e50] dark:focus:border-[#e2e8f0]"><SelectValue /></SelectTrigger>
                            </FormControl>
                            <SelectContent className="max-h-[280px] overflow-y-auto">
                              {Array.from({ length: 28 }, (_, i) => (
                                <SelectItem key={i + 1} value={(i + 1).toString()}>Día {i + 1}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </FormItem>
                      )} />
                    )}

                    {getNextOccurrences().length > 0 && (
                      <div className="p-3 bg-[#2c3e50]/5 dark:bg-[#e2e8f0]/5 rounded-xl">
                        <p className="text-xs font-medium text-[#2c3e50] dark:text-[#e2e8f0] mb-1.5">Próximas visitas programadas:</p>
                        <div className="flex flex-wrap gap-1.5">
                          {getNextOccurrences().map((d, i) => (
                            <Badge key={i} variant="outline" className="text-[11px] border-[#2c3e50]/20 dark:border-[#e2e8f0]/20 text-[#2c3e50] dark:text-[#e2e8f0]">{format(d, "d MMM yyyy", { locale: es })}</Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-[#2c3e50]/10 dark:bg-[#e2e8f0]/10">
                        <Users className="h-4 w-4 text-[#2c3e50] dark:text-[#e2e8f0]" />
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
                        className="gap-1.5 h-7 text-xs border-[#2c3e50]/30 dark:border-[#e2e8f0]/30 text-[#2c3e50] dark:text-[#e2e8f0] hover:bg-[#2c3e50]/5 dark:hover:bg-[#e2e8f0]/5">
                        <Sparkles className="h-3 w-3" />
                        Auto-asignar
                      </Button>
                    )}
                  </div>

                  {showSuggestions && suggestedTechnicians.length > 0 && (
                    <div className="bg-[#2c3e50]/5 dark:bg-[#e2e8f0]/5 border border-[#2c3e50]/20 dark:border-[#e2e8f0]/20 rounded-xl p-3 space-y-2 mb-3">
                      <div className="flex items-center gap-2 text-xs font-medium text-[#2c3e50] dark:text-[#e2e8f0]">
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Sugerencias Inteligentes</span>
                      </div>
                      <div className="grid gap-1.5">
                        {suggestedTechnicians.slice(0, 3).map((suggestion, index) => (
                          <div key={suggestion.technician_id}
                            className={cn(
                              "flex items-center justify-between p-2.5 rounded-lg border cursor-pointer transition-all duration-200",
                              formValues.technicianIds.includes(suggestion.technician_id)
                                ? "bg-[#2c3e50]/10 dark:bg-[#e2e8f0]/10 border-[#2c3e50] dark:border-[#e2e8f0]"
                                : "bg-background hover:bg-accent border-border/50",
                              index === 0 && "border-[#2c3e50]/50 dark:border-[#e2e8f0]/50",
                            )}
                            onClick={() => toggleTechnician(suggestion.technician_id)}>
                            <div className="flex items-center gap-2.5">
                              <Checkbox checked={formValues.technicianIds.includes(suggestion.technician_id)}
                                onCheckedChange={() => toggleTechnician(suggestion.technician_id)}
                                className="data-[state=checked]:bg-[#2c3e50] dark:data-[state=checked]:bg-[#e2e8f0] data-[state=checked]:border-[#2c3e50] dark:data-[state=checked]:border-[#e2e8f0]" />
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-medium text-sm">{suggestion.technician_name}</span>
                                  {index === 0 && <Badge className="bg-[#2c3e50] dark:bg-[#e2e8f0] text-white dark:text-[#2c3e50] text-[10px] h-4 px-1.5">Mejor opción</Badge>}
                                </div>
                                <div className="text-[11px] text-muted-foreground mt-0.5 flex flex-wrap gap-2">
                                  {suggestion.distance_km && <span>{suggestion.distance_km.toFixed(1)} km</span>}
                                  <span className="text-[#2c3e50] dark:text-[#e2e8f0] font-medium">Score: {suggestion.score}/100</span>
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <p className="text-[11px] text-muted-foreground mb-2">Selecciona manualmente:</p>
                  <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto p-3 border border-border/50 rounded-xl bg-muted/20">
                    {technicians.map((technician) => (
                      <div
                        key={technician.id}
                        onClick={() => toggleTechnician(technician.id)}
                        className={cn(
                          "flex items-center gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-all duration-150",
                          formValues.technicianIds.includes(technician.id)
                            ? "border-[#2c3e50] dark:border-[#e2e8f0] bg-[#2c3e50]/5 dark:bg-[#e2e8f0]/5"
                            : "border-border/50 hover:border-border hover:bg-accent/50",
                        )}
                      >
                        <Checkbox checked={formValues.technicianIds.includes(technician.id)}
                          onCheckedChange={() => toggleTechnician(technician.id)}
                          className="data-[state=checked]:bg-[#2c3e50] dark:data-[state=checked]:bg-[#e2e8f0] data-[state=checked]:border-[#2c3e50] dark:data-[state=checked]:border-[#e2e8f0]" />
                        <span className="text-sm font-medium truncate">{technician.full_name}</span>
                      </div>
                    ))}
                  </div>
                  <FormField control={form.control} name="technicianIds" render={() => (
                    <FormItem><FormMessage className="mt-2" /></FormItem>
                  )} />
                </div>
              </Card>
            )}

            {/* Edit mode: separator between sections */}
            {isEditMode && (
              <div className="flex items-center gap-3 py-1">
                <div className="flex-1 h-px bg-border/50" />
                <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Fecha, Hora y Precio</span>
                <div className="flex-1 h-px bg-border/50" />
              </div>
            )}

            {/* STEP 2: Date + Time + Price + Reminder + Notes */}
            {(step === 2 || isEditMode) && (
              <Card className="p-5 border-border/50 space-y-5">
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <div className="p-1.5 rounded-lg bg-[#2c3e50]/10 dark:bg-[#e2e8f0]/10">
                      <CalendarIcon className="h-4 w-4 text-[#2c3e50] dark:text-[#e2e8f0]" />
                    </div>
                    <h3 className="text-sm font-semibold text-foreground">Fecha y Hora</h3>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <FormField control={form.control} name="date" render={() => (
                        <FormItem>
                          <FormLabel className="text-sm font-medium text-foreground">Fecha {isRecurring ? "de primera visita" : ""} *</FormLabel>
                          <Popover>
                            <PopoverTrigger asChild>
                              <FormControl>
                                <Button variant="outline"
                                  className={cn("w-full justify-start text-left font-normal h-10 border-border/60 focus:ring-[#2c3e50]/20 dark:focus:ring-[#e2e8f0]/20 focus:border-[#2c3e50] dark:focus:border-[#e2e8f0]", !date && "text-muted-foreground")}>
                                  <CalendarIcon className="mr-2 h-4 w-4" />
                                  {date ? format(date, "PPP", { locale: es }) : "Seleccionar fecha"}
                                </Button>
                              </FormControl>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0 z-[110]" align="start">
                              <Calendar mode="single" selected={date} onSelect={(d) => {
                                setDate(d ?? undefined)
                                form.setValue("date", d ? format(d, "yyyy-MM-dd") : undefined, { shouldValidate: true })
                              }} locale={es} initialFocus
                                disabled={(d) => isBefore(d, startOfDay(new Date()))} />
                            </PopoverContent>
                          </Popover>
                          <FormMessage />
                        </FormItem>
                      )} />
                    </div>

                    <FormField control={form.control} name="time" render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-medium text-foreground">Hora *</FormLabel>
                        <FormControl>
                          <Input type="time" {...field}
                            className={cn("h-10 border-border/60 focus:ring-[#2c3e50]/20 dark:focus:ring-[#e2e8f0]/20 focus:border-[#2c3e50] dark:focus:border-[#e2e8f0]", isDateTimeInPast && "border-amber-400 focus-visible:ring-amber-400")} />
                        </FormControl>
                        <FormMessage />
                        {isDateTimeInPast && (
                          <p className="text-xs text-amber-600 flex items-center gap-1">
                            <AlertTriangle className="h-3 w-3" /> La fecha y hora ya pasaron
                          </p>
                        )}
                        {checkingAvailability && formValues.technicianIds.length > 0 && date && formValues.time && (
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
                      </FormItem>
                    )} />
                  </div>
                </div>

                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <div className="p-1.5 rounded-lg bg-[#2c3e50]/10 dark:bg-[#e2e8f0]/10">
                      <CreditCard className="h-4 w-4 text-[#2c3e50] dark:text-[#e2e8f0]" />
                    </div>
                    <h3 className="text-sm font-semibold text-foreground">Precio</h3>
                  </div>
                  <FormField control={form.control} name="servicePrice" render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <Input type="number" {...field} value={field.value ?? ""}
                          placeholder="0" min="0" step="100"
                          className="h-10 border-border/60 focus:ring-[#2c3e50]/20 dark:focus:ring-[#e2e8f0]/20 focus:border-[#2c3e50] dark:focus:border-[#e2e8f0]" />
                      </FormControl>
                      {locationData?.flat_rate_per_visit && !formValues.servicePrice && (
                        <p className="text-[11px] text-muted-foreground mt-1.5">
                          Tarifa de la sede: ${locationData.flat_rate_per_visit.toLocaleString("es-CL")}
                        </p>
                      )}
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>

                <div className="space-y-4">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="p-1.5 rounded-lg bg-[#2c3e50]/10 dark:bg-[#e2e8f0]/10">
                      <Bell className="h-4 w-4 text-[#2c3e50] dark:text-[#e2e8f0]" />
                    </div>
                    <h3 className="text-sm font-semibold text-foreground">Recordatorio y Notas</h3>
                  </div>
                  <FormField control={form.control} name="requiresReminder" render={({ field }) => (
                    <FormItem className="flex flex-row items-center space-x-2 space-y-0">
                      <FormControl>
                        <Checkbox checked={field.value} onCheckedChange={field.onChange}
                          className="data-[state=checked]:bg-[#2c3e50] dark:data-[state=checked]:bg-[#e2e8f0] data-[state=checked]:border-[#2c3e50] dark:data-[state=checked]:border-[#e2e8f0]" />
                      </FormControl>
                      <FormLabel className="text-sm font-medium text-foreground cursor-pointer">Enviar recordatorio al cliente</FormLabel>
                    </FormItem>
                  )} />
                  {formValues.requiresReminder && (
                    <FormField control={form.control} name="reminderDaysBefore" render={({ field }) => (
                      <FormItem className="pl-6">
                        <FormLabel className="text-xs font-medium text-foreground">Días antes del servicio</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl>
                            <SelectTrigger className="w-32 h-9 text-sm border-border/60 focus:ring-[#2c3e50]/20 dark:focus:ring-[#e2e8f0]/20 focus:border-[#2c3e50] dark:focus:border-[#e2e8f0]"><SelectValue /></SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="1">1 día</SelectItem>
                            <SelectItem value="2">2 días</SelectItem>
                            <SelectItem value="3">3 días</SelectItem>
                            <SelectItem value="5">5 días</SelectItem>
                            <SelectItem value="7">7 días</SelectItem>
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )} />
                  )}
                  <FormField control={form.control} name="internalNote" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium text-foreground">Nota Interna (opcional)</FormLabel>
                      <FormControl>
                        <Textarea {...field} value={field.value ?? ""}
                          placeholder="Observaciones o instrucciones especiales..." rows={2}
                          className="border-border/60 focus:ring-[#2c3e50]/20 dark:focus:ring-[#e2e8f0]/20 focus:border-[#2c3e50] dark:focus:border-[#e2e8f0]" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>
              </Card>
            )}

            {/* Navigation buttons */}
            <div className="flex justify-between gap-3 pt-3 border-t border-muted/50">
              <div>
                {!isEditMode && step > 0 && (
                  <Button type="button" variant="outline" onClick={prevStep} className="gap-1.5 h-9 border-muted-foreground/20 text-sm">
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Anterior
                  </Button>
                )}
              </div>
              <div className="flex gap-2">
                <Button type="button" variant="ghost" onClick={() => setOpenSafe(false)} className="text-muted-foreground h-9 text-sm">
                  Cancelar
                </Button>
                {isEditMode ? (
                  <Button type="submit" disabled={loading}
                    className="h-9 bg-[#2c3e50] dark:bg-[#e2e8f0] dark:text-[#2c3e50] text-white shadow-md hover:shadow-lg transition-all text-sm">
                    {loading ? (
                      <><Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> Guardando...</>
                    ) : (
                      "Guardar Cambios"
                    )}
                  </Button>
                ) : step < 2 ? (
                  <Button type="button" onClick={nextStep}
                    className="gap-1.5 h-9 bg-[#2c3e50] dark:bg-[#e2e8f0] dark:text-[#2c3e50] dark:text-[#e2e8f0] text-white shadow-md hover:shadow-lg transition-all text-sm">
                    Siguiente
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                ) : (
                  <Button type="submit" disabled={loading}
                    className="h-9 bg-[#2c3e50] dark:bg-[#e2e8f0] dark:text-[#2c3e50] dark:text-[#e2e8f0] text-white shadow-md hover:shadow-lg transition-all text-sm">
                    {loading ? (
                      <><Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> Creando...</>
                    ) : (
                      "Crear Servicio"
                    )}
                  </Button>
                )}
              </div>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
