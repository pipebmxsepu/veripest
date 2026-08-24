"use client"

import { useState, useEffect } from "react"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Loader2, PencilLine, Sparkles, Check, X, Plus, AlertTriangle, CheckCircle2, Bell, ArrowLeft, ArrowRight } from "lucide-react"
import { updateServiceAdmin, updateServiceCategories } from "@/actions/services"
import { updateDeviceInspectionAdmin, addManualDeviceInspection, getExecutionInspectionsForAdmin, getDeviceFormFields } from "@/actions/service-execution"
import { getTechnicians } from "@/actions/users"
import { correctSpanishText } from "@/actions/ai-correction"
import { checkTechnicianAvailability } from "@/actions/check-availability"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { cn } from "@/lib/utils"
import { renderDeviceInspectionField, GROUP_LABELS, setFieldWithTriggers, getMissingRequiredLabels } from "@/lib/device-inspection-widgets"
import type { DeviceFormField } from "@/types/service-execution"

interface InspectionEdit {
  id: string
  deviceNumber: string | number
  deviceName: string
  zone?: string
  customData: Record<string, unknown>
  observations: string
  baitGramsUsed: number
  isAreaTreatment: boolean
  areaServiceTypeId: string | null
  deviceTypeId: string | null
  requiresBait?: boolean
  category: string | null
}

interface EditServiceModalProps {
  onClose: () => void
  onSuccess: () => void
  service: {
    id: string
    execution_id?: string
    technician_id?: string
    technician_name?: string
    observations?: string
    recommendations?: string
    work_description?: string
    actual_start_time?: string
    actual_end_time?: string
    after_photos?: string[]
    special_instructions?: string
    status?: string
    scheduled_date?: string
    scheduled_time?: string
    estimated_duration_minutes?: number
    service_price?: number | null
    client_contact_email?: string
    client_name_signed?: string
    client_rut?: string
    client_position?: string
    representative_email?: string
    client_signature_url?: string
    original_signature_url?: string
    inspections?: any[]
    service_categories?: string[]
    service_category_names?: string[]
    all_service_types?: { id: string; name: string; category: string }[]
    requires_reminder?: boolean
    reminder_days_before?: number | null
    reminder_status?: string | null
    pest_species?: string | null
    infestation_grade?: string | null
  }
}

import { fieldLabel } from "@/lib/utils/field-labels"

// Convierte un timestamp ISO a formato "yyyy-MM-ddTHH:mm" en hora local, el
// formato que espera un input datetime-local.
function toDatetimeLocalValue(iso?: string | null): string {
  if (!iso) return ""
  const d = new Date(iso)
  if (isNaN(d.getTime())) return ""
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function EditServiceModal({ onClose, onSuccess, service }: EditServiceModalProps) {
  const [technicians, setTechnicians] = useState<any[]>([])
  const [loadingTechs, setLoadingTechs] = useState(true)
  const [saving, setSaving] = useState(false)
  const [activeTab, setActiveTab] = useState("servicio")

  // Tab 1 — Servicio
  const [technicianId, setTechnicianId] = useState(service.technician_id ?? "")
  const [scheduledDate, setScheduledDate] = useState(service.scheduled_date ?? "")
  const [scheduledTime, setScheduledTime] = useState(service.scheduled_time?.slice(0, 5) ?? "")
  const [estimatedDuration, setEstimatedDuration] = useState(service.estimated_duration_minutes?.toString() ?? "")
  const [servicePrice, setServicePrice] = useState(service.service_price?.toString() ?? "")
  const [specialInstructions, setSpecialInstructions] = useState(service.special_instructions ?? "")
  const [editRequiresReminder, setEditRequiresReminder] = useState(service.requires_reminder ?? false)
  const [editReminderDays, setEditReminderDays] = useState(service.reminder_days_before?.toString() ?? "3")
  const [pestSpecies, setPestSpecies] = useState(service.pest_species ?? "")
  const [infestationGrade, setInfestationGrade] = useState(service.infestation_grade ?? "")

  // Tab 2 — Ejecución
  const [observations, setObservations] = useState(() => {
    // Strip "Correo representante: xxx" from observations if stored inline
    return (service.observations ?? "").replace(/\n?Correo representante:\s*[^\n]*/gi, "").trim()
  })
  const [recommendations, setRecommendations] = useState(service.recommendations ?? "")
  const [workDescription, setWorkDescription] = useState(service.work_description ?? "")
  const [startedAt, setStartedAt] = useState(toDatetimeLocalValue(service.actual_start_time))
  const [completedAt, setCompletedAt] = useState(toDatetimeLocalValue(service.actual_end_time))
  const [photos, setPhotos] = useState<string[]>(service.after_photos ?? [])
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [deletingPhoto, setDeletingPhoto] = useState<string | null>(null)

  // Tab 3 — Representante
  const [clientNameSigned, setClientNameSigned] = useState(service.client_name_signed ?? "")
  const [clientRut, setClientRut] = useState(service.client_rut ?? "")
  const [clientPosition, setClientPosition] = useState(service.client_position ?? "")
  const [representativeEmail, setRepresentativeEmail] = useState(() => {
    if (service.representative_email) return service.representative_email
    const match = (service.observations ?? "").match(/Correo representante:\s*([^\n]+)/i)
    return match?.[1]?.trim() ?? service.client_contact_email ?? ""
  })
  const [signatureUrl, setSignatureUrl] = useState(service.client_signature_url ?? "")
  const [uploadingSignature, setUploadingSignature] = useState(false)

  // Tab 2 — AI correction state
  const [correctingObs, setCorrectingObs] = useState(false)
  const [correctedObsPreview, setCorrectedObsPreview] = useState<string | null>(null)

  // Availability check
  const [availabilityCheck, setAvailabilityCheck] = useState<{
    available: boolean
    worksThatDay: boolean
    timeInSchedule: boolean
    inLunchBreak: boolean
    message: string
  } | null>(null)
  const [checkingAvailability, setCheckingAvailability] = useState(false)

  // Tab 4 — Unidades (inspections)
  const [inspEdits, setInspEdits] = useState<Record<string, InspectionEdit>>({})
  const [showAddUnit, setShowAddUnit] = useState(false)
  const [newUnitName, setNewUnitName] = useState("")
  const [newUnitNumber, setNewUnitNumber] = useState("")
  const [newUnitZone, setNewUnitZone] = useState("")
  const [newUnitObs, setNewUnitObs] = useState("")
  const [newUnitBait, setNewUnitBait] = useState("")
  const [newUnitServiceTypeId, setNewUnitServiceTypeId] = useState("")
  const [addingUnit, setAddingUnit] = useState(false)
  const [fieldSchemas, setFieldSchemas] = useState<Record<string, DeviceFormField[]>>({})
  const [unitFilter, setUnitFilter] = useState<string>("all")

  // Tab — Servicios (categorías)
  const SERVICE_CATEGORY_LABELS: Record<string, string> = {
    desratizacion: "Desratización",
    desratizacion_escalera: "Desratización Escalera",
    desinsectacion: "Desinsectación",
    desinsectacion_quimica: "Desinsectación Química",
    desinsectacion_tuv: "Monitoreo TUV",
    higienizacion: "Higienización",
    higienizado: "Higienizado",
    sanitizacion: "Sanitización",
    aves: "Control de Aves",
    exclusion: "Exclusión",
  }
  const [selectedCategories, setSelectedCategories] = useState<string[]>(service.service_categories ?? [])
  const [allServiceTypes, setAllServiceTypes] = useState<{ id: string; name: string; category: string }[]>(service.all_service_types ?? [])
  const [savingCategories, setSavingCategories] = useState(false)
  const [showCategoryPicker, setShowCategoryPicker] = useState(false)

  const hasExecution = !!service.execution_id

  // Preset recommendations for the service type
  const RECOMMENDATION_PRESETS = [
    "Se recomienda no bloquear estaciones",
    "Se recomienda mantener sellados puntos de ingreso",
    "Se recomienda revisar periódicamente las estaciones",
    "Se recomienda mantener áreas limpias y sin residuos de alimentos",
    "Se recomienda programar visita de seguimiento",
    "Se recomienda almacenar productos alimenticios en recipientes herméticos",
  ]

  useEffect(() => {
    // Reset all fields to current service values.
    //
    // Depende de service.id, no del objeto `service` completo: page.tsx lo
    // pasa como un literal `{...}` que se recrea en cada render del padre.
    // Si este efecto dependiera del objeto entero, cualquier re-render del
    // padre mientras el wizard esta abierto (por ej. Fast Refresh en
    // desarrollo, o una revalidacion en curso) lo reiniciaba de vuelta al
    // paso "Servicio" y pisaba cualquier cambio sin guardar del usuario.
    setActiveTab("servicio")
    setTechnicianId(service.technician_id ?? "")
    setScheduledDate(service.scheduled_date ?? "")
    setScheduledTime(service.scheduled_time?.slice(0, 5) ?? "")
    setEstimatedDuration(service.estimated_duration_minutes?.toString() ?? "")
    setServicePrice(service.service_price?.toString() ?? "")
    setSpecialInstructions(service.special_instructions ?? "")
    setPestSpecies(service.pest_species ?? "")
    setInfestationGrade(service.infestation_grade ?? "")
    setObservations((service.observations ?? "").replace(/\n?Correo representante:\s*[^\n]*/gi, "").trim())
    setRecommendations(service.recommendations ?? "")
    setWorkDescription(service.work_description ?? "")
    setStartedAt(toDatetimeLocalValue(service.actual_start_time))
    setCompletedAt(toDatetimeLocalValue(service.actual_end_time))
    setPhotos(service.after_photos ?? [])
    setClientNameSigned(service.client_name_signed ?? "")
    setClientRut(service.client_rut ?? "")
    setClientPosition(service.client_position ?? "")
    setSignatureUrl(service.client_signature_url ?? "")
    setSelectedCategories(service.service_categories ?? [])
    setAllServiceTypes(service.all_service_types ?? [])
    setShowCategoryPicker(false)
    setRepresentativeEmail(() => {
      if (service.representative_email) return service.representative_email
      const match = (service.observations ?? "").match(/Correo representante:\s*([^\n]+)/i)
      return match?.[1]?.trim() ?? service.client_contact_email ?? ""
    })

    // Build inspection edits map — either from prop or by fetching directly
    function buildInspEdits(inspections: any[]) {
      const map: Record<string, InspectionEdit> = {}
      for (const insp of inspections) {
        const device = insp.client_location_devices
        const isAreaTreatment = !device && !!insp.area_service_type_id
        map[insp.id] = {
          id: insp.id,
          deviceNumber: device?.device_number ?? "—",
          deviceName: isAreaTreatment
            ? insp.service_types?.name ?? "Tratamiento de área"
            : device?.device_name ?? device?.device_types?.name ?? "Dispositivo",
          zone: device?.location_zones?.name,
          customData: { ...(insp.custom_data ?? {}) },
          observations: insp.observations ?? insp.custom_data?.observaciones ?? "",
          baitGramsUsed: insp.bait_grams_used ?? 0,
          isAreaTreatment,
          areaServiceTypeId: insp.area_service_type_id ?? null,
          deviceTypeId: device?.device_types?.id ?? null,
          requiresBait: device?.device_types?.requires_bait,
          category: isAreaTreatment
            ? insp.service_types?.category ?? null
            : device?.device_types?.service_category ?? null,
        }
      }
      setInspEdits(map)
      setUnitFilter("all")

      // Trae el esquema real de campos (el mismo que usa el tecnico) por cada
      // combinacion unica de tipo de dispositivo / categoria de area, para que
      // el editor de unidades renderice exactamente los mismos controles.
      const uniqueKeys = new Map<string, { deviceTypeId: string; deviceName: string; requiresBait?: boolean; category: string }>()
      for (const insp of Object.values(map)) {
        const key = insp.deviceTypeId ?? `area:${insp.category ?? ""}`
        if (!uniqueKeys.has(key)) {
          uniqueKeys.set(key, {
            deviceTypeId: insp.deviceTypeId ?? "",
            deviceName: insp.deviceName,
            requiresBait: insp.requiresBait,
            category: insp.category ?? "",
          })
        }
      }
      Promise.all(
        Array.from(uniqueKeys.entries()).map(([key, info]) =>
          getDeviceFormFields(info.deviceTypeId, info.deviceName, info.requiresBait, info.category).then((res) => [
            key,
            res.success ? res.data ?? [] : [],
          ] as const)
        )
      ).then((results) => {
        setFieldSchemas(Object.fromEntries(results))
      })
    }

    if (service.inspections?.length) {
      buildInspEdits(service.inspections)
    } else if (service.execution_id) {
      // Inspections weren't passed in yet — fetch directly so the Unidades tab is never empty
      getExecutionInspectionsForAdmin(service.execution_id).then((res) => {
        if (res.success && res.data?.length) buildInspEdits(res.data)
        else setInspEdits({})
      })
    } else {
      setInspEdits({})
    }

    // Load technicians
    setLoadingTechs(true)
    getTechnicians().then((res) => {
      setTechnicians(Array.isArray(res) ? res : (res.data ?? []))
      setLoadingTechs(false)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [service.id])

  // Check technician availability when fields change
  useEffect(() => {
    if (!technicianId || !scheduledDate || !scheduledTime) {
      setAvailabilityCheck(null)
      return
    }
    let cancelled = false
    async function check() {
      setCheckingAvailability(true)
      try {
        const result = await checkTechnicianAvailability(technicianId, scheduledDate, scheduledTime)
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
  }, [technicianId, scheduledDate, scheduledTime])

  async function handleRemoveCategory(catId: string) {
    if (selectedCategories.length <= 1) {
      toast.error("Debe haber al menos una categoría de servicio")
      return
    }
    const newCategories = selectedCategories.filter((c) => c !== catId)
    setSavingCategories(true)
    try {
      const res = await updateServiceCategories(service.id, newCategories)
      if (res.success) {
        setSelectedCategories(newCategories)
        toast.success("Categoría eliminada")
        onSuccess()
      } else {
        toast.error(res.error ?? "Error al eliminar categoría")
      }
    } catch {
      toast.error("Error al eliminar categoría")
    } finally {
      setSavingCategories(false)
    }
  }

  async function handleAddCategory(typeId: string) {
    const newCategories = [...selectedCategories, typeId]
    setSavingCategories(true)
    try {
      const res = await updateServiceCategories(service.id, newCategories)
      if (res.success) {
        setSelectedCategories(newCategories)
        setShowCategoryPicker(false)
        toast.success("Categoría agregada")
        onSuccess()
      } else {
        toast.error(res.error ?? "Error al agregar categoría")
      }
    } catch {
      toast.error("Error al agregar categoría")
    } finally {
      setSavingCategories(false)
    }
  }

  async function handleSave() {
    setSaving(true)
    try {
      // 1. Update service and execution fields
      const res = await updateServiceAdmin(service.id, service.execution_id ?? null, {
        technician_id: technicianId || undefined,
        scheduled_date: scheduledDate || undefined,
        scheduled_time: scheduledTime || undefined,
        estimated_duration_minutes: estimatedDuration ? Number(estimatedDuration) : undefined,
        service_price: servicePrice !== "" ? Number(servicePrice) : undefined,
        special_instructions: specialInstructions,
        observations,
        recommendations,
        work_description: workDescription,
        started_at: startedAt ? new Date(startedAt).toISOString() : undefined,
        completed_at: completedAt ? new Date(completedAt).toISOString() : undefined,
        after_photos: photos,
        client_name_signed: clientNameSigned,
        client_rut: clientRut,
        client_position: clientPosition,
        representative_email: representativeEmail,
        client_signature_url: signatureUrl || null,
        requires_reminder: editRequiresReminder,
        reminder_days_before: editRequiresReminder ? Number(editReminderDays) : null,
        pest_species: pestSpecies,
        infestation_grade: infestationGrade,
      })

      if (!res.success) {
        toast.error(res.error ?? "Error al guardar cambios")
        return
      }

      // 2. Save inspection edits
      const inspPromises = Object.values(inspEdits).map((insp) =>
        updateDeviceInspectionAdmin(insp.id, {
          custom_data: insp.customData,
          observations: insp.observations,
          bait_grams_used:
            insp.customData.gramos_cebo_1 != null || insp.customData.gramos_cebo_2 != null
              ? Number(insp.customData.gramos_cebo_1 ?? 0) + Number(insp.customData.gramos_cebo_2 ?? 0)
              : insp.baitGramsUsed,
          ...(insp.isAreaTreatment && insp.areaServiceTypeId ? { area_service_type_id: insp.areaServiceTypeId } : {}),
        })
      )
      if (inspPromises.length) {
        const results = await Promise.all(inspPromises)
        const failed = results.find((r) => !r.success)
        if (failed) {
          toast.error("Servicio guardado, pero hubo un error en una inspección")
        }
      }

      toast.success("Servicio actualizado")
      onSuccess()
      onClose()
    } finally {
      setSaving(false)
    }
  }

  const hasInspections = Object.keys(inspEdits).length > 0
  // Show Unidades tab whenever the service has an execution (even with 0 inspections recorded)
  const showUnidadesTab = !!service.execution_id

  const STEPS: { id: string; label: string; description: string }[] = [
    { id: "servicio", label: "Servicio", description: "Datos, horario y precio" },
    { id: "servicios", label: "Servicios", description: "Categorías aplicadas" },
    ...(hasExecution
      ? [
          { id: "ejecucion", label: "Ejecución", description: "Trabajo realizado" },
          { id: "representante", label: "Representante", description: "Firma y contacto" },
        ]
      : []),
    ...(showUnidadesTab ? [{ id: "unidades", label: "Unidades", description: "Inspecciones registradas" }] : []),
  ]
  const currentIndex = Math.max(0, STEPS.findIndex((s) => s.id === activeTab))
  const isLastStep = currentIndex === STEPS.length - 1

  function goNext() {
    if (currentIndex < STEPS.length - 1) setActiveTab(STEPS[currentIndex + 1].id)
    else handleSave()
  }
  function goPrev() {
    if (currentIndex > 0) setActiveTab(STEPS[currentIndex - 1].id)
    else onClose()
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center gap-4 pb-2 border-b">
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
          aria-label="Volver al detalle del servicio"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <PencilLine className="h-5 w-5 text-[#2c3e50]" />
            <h1 className="text-xl font-bold">Editar servicio</h1>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            {service.technician_name ? `Técnico: ${service.technician_name}` : "Sin técnico asignado"}
          </p>
        </div>
      </div>

      {/* Step bar */}
      <div className="w-full overflow-x-auto pb-1">
        <div className="flex items-center gap-0 min-w-max">
          {STEPS.map((s, idx) => {
            const isDone = idx < currentIndex
            const isActive = idx === currentIndex
            return (
              <div key={s.id} className="flex items-center flex-1 last:flex-none">
                <button type="button" onClick={() => setActiveTab(s.id)} className="flex flex-col items-center gap-1 min-w-[84px]">
                  <div
                    className={cn(
                      "h-8 w-8 rounded-full flex items-center justify-center text-sm font-semibold transition-colors",
                      isDone && "bg-[#2c3e50] text-white",
                      isActive && "bg-[#2c3e50] text-white ring-4 ring-[#2c3e50]/20",
                      !isDone && !isActive && "bg-muted text-muted-foreground"
                    )}
                  >
                    {isDone ? <Check className="h-4 w-4" /> : <span>{idx + 1}</span>}
                  </div>
                  <div className="text-center">
                    <p className={cn("text-xs font-medium leading-tight", isActive ? "text-foreground" : "text-muted-foreground")}>
                      {s.label}
                    </p>
                    <p className="text-[10px] text-muted-foreground leading-tight hidden sm:block">
                      {s.description}
                    </p>
                  </div>
                </button>
                {idx < STEPS.length - 1 && (
                  <div className={cn("flex-1 h-0.5 mx-1 mt-[-16px]", isDone ? "bg-[#2c3e50]" : "bg-muted")} />
                )}
              </div>
            )
          })}
        </div>
      </div>

      <Separator />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <div className="rounded-xl border bg-card p-5 md:p-6">
          {/* ── Tab 1: Servicio ──────────────────────────────────────── */}
          <TabsContent value="servicio" className="space-y-4 mt-0">
            {/* Technician */}
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Técnico asignado</Label>
              {loadingTechs ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Cargando técnicos...
                </div>
              ) : (
                <Select value={technicianId} onValueChange={setTechnicianId}>
                  <SelectTrigger className="text-sm">
                    <SelectValue placeholder="Seleccionar técnico..." />
                  </SelectTrigger>
                  <SelectContent>
                    {technicians.map((t: any) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.full_name ?? t.name ?? t.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            {/* Date / Time / Duration */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Fecha</Label>
                <Input
                  type="date"
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  className="text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Hora</Label>
                <Input
                  type="time"
                  value={scheduledTime}
                  onChange={(e) => setScheduledTime(e.target.value)}
                  className="text-sm"
                />
              </div>
            </div>
            {/* Availability check warning */}
            {checkingAvailability && technicianId && scheduledDate && scheduledTime && (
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
                      El servicio se registrará como <strong>horas extras estimadas</strong>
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
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Duración estimada (min)</Label>
                <Input
                  type="number"
                  min={15}
                  step={15}
                  value={estimatedDuration}
                  onChange={(e) => setEstimatedDuration(e.target.value)}
                  placeholder="60"
                  className="text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Precio del servicio ($)</Label>
                <Input
                  type="number"
                  min={0}
                  step={100}
                  value={servicePrice}
                  onChange={(e) => setServicePrice(e.target.value)}
                  placeholder="0"
                  className="text-sm"
                />
              </div>
            </div>

            {/* Special instructions */}
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Instrucciones especiales para el técnico</Label>
              <Textarea
                value={specialInstructions}
                onChange={(e) => setSpecialInstructions(e.target.value)}
                placeholder="Instrucciones adicionales..."
                className="text-sm resize-none h-20"
              />
            </div>

            {/* Diagnóstico previo — usado en el certificado */}
            <div className="space-y-3 pt-3 border-t">
              <Label className="text-xs font-medium text-muted-foreground">Diagnóstico previo (para el certificado)</Label>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Especies a controlar</Label>
                <Input
                  value={pestSpecies}
                  onChange={(e) => setPestSpecies(e.target.value)}
                  placeholder="Ej: Ratón común, Rata de tejado, Rata de Alcantarilla"
                  className="text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Grado de infestación</Label>
                <Select value={infestationGrade || "none"} onValueChange={(v) => setInfestationGrade(v === "none" ? "" : v)}>
                  <SelectTrigger className="text-sm">
                    <SelectValue placeholder="Sin especificar" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sin especificar</SelectItem>
                    <SelectItem value="Bajo">Bajo</SelectItem>
                    <SelectItem value="Medio">Medio</SelectItem>
                    <SelectItem value="Alto">Alto</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* R5 — Recordatorio */}
            <div className="space-y-3 pt-3 border-t">
              <div className="flex items-center gap-2">
                <div className="p-1 rounded bg-amber-100 dark:bg-amber-900/30">
                  <Bell className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                </div>
                <Label className="text-xs font-medium text-muted-foreground">Recordatorio</Label>
              </div>
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="edit-reminder"
                  checked={editRequiresReminder}
                  onChange={(e) => setEditRequiresReminder(e.target.checked)}
                  className="rounded border-gray-300"
                />
                <Label htmlFor="edit-reminder" className="text-sm">Enviar recordatorio al cliente</Label>
              </div>
              {editRequiresReminder && (
                <div className="pl-6 space-y-1.5">
                  <Label className="text-xs text-muted-foreground">Días antes del servicio</Label>
                  <Select value={editReminderDays} onValueChange={setEditReminderDays}>
                    <SelectTrigger className="w-28 h-8 text-xs">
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
              {service.reminder_status && (
                <div className="pl-6">
                  <Label className="text-xs text-muted-foreground">Estado actual</Label>
                  <div className="mt-1">
                    {(() => {
                      const rs = service.reminder_status
                      const coordConfig: Record<string, { label: string; className: string }> = {
                        pending: { label: "Pendiente", className: "bg-amber-50 text-amber-700 border-amber-200" },
                        sent: { label: "Avisado", className: "bg-orange-50 text-orange-700 border-orange-200" },
                        confirmed: { label: "Coordinado", className: "bg-green-50 text-green-700 border-green-200" },
                        not_needed: { label: "No requiere", className: "bg-muted text-muted-foreground" },
                      }
                      const cfg = coordConfig[rs] || coordConfig.pending
                      return <Badge variant="outline" className={`text-xs ${cfg.className}`}>{cfg.label}</Badge>
                    })()}
                  </div>
                </div>
              )}
            </div>
          </TabsContent>

          {/* ── Tab: Servicios (categorías) ─────────────────────────── */}
          <TabsContent value="servicios" className="space-y-4 mt-0">
            <div className="space-y-3">
              <Label className="text-xs text-muted-foreground">Categorías del servicio</Label>
              <p className="text-xs text-muted-foreground">
                Selecciona los tipos de servicio que se aplicarán en esta visita.
              </p>

              {/* Current categories */}
              <div className="flex flex-wrap gap-2">
                {selectedCategories.map((catId) => {
                  const serviceType = allServiceTypes.find((st) => st.id === catId)
                  const label = SERVICE_CATEGORY_LABELS[serviceType?.category ?? catId] ?? serviceType?.name ?? catId
                  return (
                    <Badge
                      key={catId}
                      variant="secondary"
                      className="gap-1.5 py-1 px-2.5 text-sm bg-[#2c3e50]/10 text-[#2c3e50] border border-[#2c3e50]/20 hover:bg-[#2c3e50]/20"
                    >
                      {label}
                      <button
                        type="button"
                        onClick={() => handleRemoveCategory(catId)}
                        className="ml-0.5 rounded-full p-0.5 hover:bg-[#2c3e50]/30 transition-colors"
                        disabled={selectedCategories.length <= 1}
                        title={selectedCategories.length <= 1 ? "Debe haber al menos una categoría" : "Eliminar categoría"}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  )
                })}

                {selectedCategories.length === 0 && (
                  <p className="text-xs text-destructive">Debe haber al menos una categoría de servicio.</p>
                )}
              </div>

              {/* Add category picker */}
              {allServiceTypes.length > selectedCategories.length && (
                <div className="relative">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1.5 text-xs h-8 border-dashed"
                    onClick={() => setShowCategoryPicker(!showCategoryPicker)}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Agregar categoría
                  </Button>

                  {showCategoryPicker && (
                    <div className="absolute top-full left-0 mt-1 z-50 bg-popover border rounded-lg shadow-lg p-2 max-h-48 overflow-y-auto w-64">
                      {allServiceTypes
                        .filter((st) => !selectedCategories.includes(st.id))
                        .map((st) => {
                          const label = SERVICE_CATEGORY_LABELS[st.category] ?? st.name
                          return (
                            <button
                              key={st.id}
                              type="button"
                              className="w-full text-left px-2 py-1.5 text-sm rounded hover:bg-accent transition-colors flex items-center gap-2"
                              onClick={() => handleAddCategory(st.id)}
                            >
                              <Plus className="h-3.5 w-3.5 text-muted-foreground" />
                              {label}
                            </button>
                          )
                        })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </TabsContent>

          {/* ── Tab 2: Ejecución ─────────────────────────────────────── */}
          <TabsContent value="ejecucion" className="space-y-4 mt-0">
            {!service.execution_id ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                Disponible después de que el técnico inicie la ejecución del servicio.
              </p>
            ) : (
              <>
                {/* Real execution time */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">Inicio real</Label>
                    <Input
                      type="datetime-local"
                      value={startedAt}
                      onChange={(e) => setStartedAt(e.target.value)}
                      className="text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">Fin real</Label>
                    <Input
                      type="datetime-local"
                      value={completedAt}
                      onChange={(e) => setCompletedAt(e.target.value)}
                      className="text-sm"
                    />
                  </div>
                </div>

                {/* Work performed */}
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">Trabajo realizado</Label>
                  <Textarea
                    value={workDescription}
                    onChange={(e) => setWorkDescription(e.target.value)}
                    placeholder="Describe el trabajo realizado..."
                    className="text-sm resize-none h-24"
                  />
                </div>

                {/* Observations (= what the technician did) with AI correction */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs text-muted-foreground">Observaciones del servicio</Label>
                    {!correctedObsPreview ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-6 px-2 text-xs gap-1 text-muted-foreground hover:text-foreground"
                        disabled={correctingObs || !observations.trim()}
                        onClick={async () => {
                          setCorrectingObs(true)
                          try {
                            const corrected = await correctSpanishText(observations)
                            if (corrected !== observations) {
                              setCorrectedObsPreview(corrected)
                            } else {
                              toast.info("El texto ya está bien escrito.")
                            }
                          } catch {
                            toast.error("No se pudo corregir el texto.")
                          } finally {
                            setCorrectingObs(false)
                          }
                        }}
                      >
                        {correctingObs ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                        Corregir con IA
                      </Button>
                    ) : (
                      <div className="flex gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-6 px-2 text-xs gap-1 text-green-600 hover:text-green-700"
                          onClick={() => { setObservations(correctedObsPreview); setCorrectedObsPreview(null) }}
                        >
                          <Check className="h-3 w-3" /> Aplicar
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-6 px-2 text-xs gap-1 text-muted-foreground"
                          onClick={() => setCorrectedObsPreview(null)}
                        >
                          <X className="h-3 w-3" /> Descartar
                        </Button>
                      </div>
                    )}
                  </div>

                  {correctedObsPreview ? (
                    <div className="space-y-2">
                      <div className="rounded-md border border-dashed border-muted-foreground/30 bg-muted/30 p-2.5 text-xs text-muted-foreground line-through leading-relaxed">
                        {observations}
                      </div>
                      <div className="rounded-md border border-green-500/40 bg-green-50/50 dark:bg-green-950/20 p-2.5 text-sm leading-relaxed">
                        {correctedObsPreview}
                      </div>
                    </div>
                  ) : (
                    <Textarea
                      value={observations}
                      onChange={(e) => setObservations(e.target.value)}
                      placeholder="Describe el trabajo realizado y observaciones generales..."
                      className="text-sm resize-none h-28"
                    />
                  )}
                </div>

                {/* Recommendations: presets + free text */}
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Recomendaciones</Label>

                  {/* Preset chips */}
                  <div className="flex flex-wrap gap-1.5">
                    {RECOMMENDATION_PRESETS.map((preset) => {
                      const isActive = recommendations.includes(preset)
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            if (isActive) {
                              // Remove preset from text
                              setRecommendations(prev =>
                                prev.replace(preset, "").replace(/\n{2,}/g, "\n").trim()
                              )
                            } else {
                              // Add preset to text
                              setRecommendations(prev =>
                                prev.trim() ? `${prev.trim()}\n${preset}` : preset
                              )
                            }
                          }}
                          className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs transition-colors cursor-pointer ${
                            isActive
                              ? "border-primary bg-primary/10 text-primary"
                              : "border-border bg-background text-muted-foreground hover:border-primary/50 hover:text-foreground"
                          }`}
                        >
                          {isActive && <Check className="mr-1 h-3 w-3" />}
                          {preset}
                        </button>
                      )
                    })}
                  </div>

                  <Textarea
                    value={recommendations}
                    onChange={(e) => setRecommendations(e.target.value)}
                    placeholder="Agrega recomendaciones adicionales para el cliente..."
                    className="text-sm resize-none h-20"
                  />
                </div>

                {/* Service photos */}
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Fotos del servicio</Label>
                  <div className="grid grid-cols-3 gap-2">
                    {photos.map((url, i) => (
                      <div key={url + i} className="relative group">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={url}
                          alt={`Foto ${i + 1}`}
                          className="rounded-lg border border-border/50 object-cover w-full h-20"
                        />
                        <button
                          type="button"
                          disabled={deletingPhoto === url}
                          onClick={async () => {
                            setDeletingPhoto(url)
                            try {
                              const { deleteServicePhoto } = await import("@/lib/upload-service-photo")
                              await deleteServicePhoto(url)
                            } finally {
                              setPhotos((prev) => prev.filter((_, idx) => idx !== i))
                              setDeletingPhoto(null)
                            }
                          }}
                          className="absolute top-1 right-1 rounded-full bg-black/60 text-white p-0.5 opacity-0 group-hover:opacity-100 transition-opacity disabled:opacity-100"
                          title="Eliminar foto"
                        >
                          {deletingPhoto === url ? <Loader2 className="h-3 w-3 animate-spin" /> : <X className="h-3 w-3" />}
                        </button>
                      </div>
                    ))}
                    <label
                      className={cn(
                        "flex flex-col items-center justify-center gap-1 h-20 rounded-lg border-2 border-dashed text-muted-foreground text-xs cursor-pointer hover:border-primary/50 hover:text-foreground transition-colors",
                        uploadingPhoto && "opacity-50 pointer-events-none"
                      )}
                    >
                      {uploadingPhoto ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                      Agregar
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        disabled={uploadingPhoto || !service.execution_id}
                        onChange={async (e) => {
                          const files = Array.from(e.target.files ?? [])
                          e.target.value = ""
                          if (!files.length || !service.execution_id) return
                          setUploadingPhoto(true)
                          try {
                            const { uploadServicePhoto } = await import("@/lib/upload-service-photo")
                            for (const file of files) {
                              const url = await uploadServicePhoto(service.execution_id, file)
                              if (url) setPhotos((prev) => [...prev, url])
                              else toast.error(`No se pudo subir ${file.name}`)
                            }
                          } finally {
                            setUploadingPhoto(false)
                          }
                        }}
                      />
                    </label>
                  </div>
                </div>
              </>
            )}
          </TabsContent>

          {/* ── Tab 3: Representante ─────────────────────────────────── */}
          <TabsContent value="representante" className="space-y-4 mt-0">
            {!service.execution_id ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                Disponible después de que el técnico registre la ejecución.
              </p>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5 col-span-2">
                    <Label className="text-xs text-muted-foreground">Nombre de quien recibió</Label>
                    <Input
                      value={clientNameSigned}
                      onChange={(e) => setClientNameSigned(e.target.value)}
                      placeholder="Nombre completo..."
                      className="text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">RUT</Label>
                    <Input
                      value={clientRut}
                      onChange={(e) => setClientRut(e.target.value)}
                      placeholder="12.345.678-9"
                      className="text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">Cargo</Label>
                    <Input
                      value={clientPosition}
                      onChange={(e) => setClientPosition(e.target.value)}
                      placeholder="Gerente, Encargado..."
                      className="text-sm"
                    />
                  </div>
                  <div className="space-y-1.5 col-span-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs text-muted-foreground">Correo del representante</Label>
                      {service.client_contact_email && representativeEmail !== service.client_contact_email && (
                        <button
                          type="button"
                          className="text-xs text-primary hover:underline"
                          onClick={() => setRepresentativeEmail(service.client_contact_email ?? "")}
                        >
                          Usar correo del perfil
                        </button>
                      )}
                    </div>
                    <Input
                      type="email"
                      value={representativeEmail}
                      onChange={(e) => setRepresentativeEmail(e.target.value)}
                      placeholder={service.client_contact_email ?? "correo@empresa.cl"}
                      className="text-sm"
                    />
                    {service.client_contact_email && (
                      <p className="text-[11px] text-muted-foreground">
                        Perfil del cliente: {service.client_contact_email}
                      </p>
                    )}
                  </div>
                </div>

                {/* Signature — preview, replace, delete, revert to original */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs text-muted-foreground">Firma del representante</Label>
                    <div className="flex items-center gap-3">
                      {service.original_signature_url && signatureUrl !== service.original_signature_url && (
                        <button
                          type="button"
                          className="text-xs text-primary hover:underline flex items-center gap-1"
                          onClick={() => setSignatureUrl(service.original_signature_url ?? "")}
                        >
                          Revertir a firma original
                        </button>
                      )}
                      {signatureUrl && (
                        <button
                          type="button"
                          className="text-xs text-destructive hover:underline flex items-center gap-1"
                          onClick={() => setSignatureUrl("")}
                        >
                          <X className="h-3 w-3" /> Eliminar firma
                        </button>
                      )}
                    </div>
                  </div>
                  {signatureUrl ? (
                    <div className="border rounded-xl bg-white p-3 flex justify-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={signatureUrl}
                        alt="Firma del representante"
                        className="max-h-28 object-contain"
                      />
                    </div>
                  ) : (
                    <div className="border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center gap-2 text-muted-foreground">
                      <p className="text-xs">Sin firma registrada</p>
                      <p className="text-[11px]">La firma se captura en el dispositivo del técnico durante la ejecución.</p>
                    </div>
                  )}
                  <label
                    className={cn(
                      "flex items-center justify-center gap-1.5 h-9 rounded-lg border-2 border-dashed text-muted-foreground text-xs cursor-pointer hover:border-primary/50 hover:text-foreground transition-colors",
                      uploadingSignature && "opacity-50 pointer-events-none"
                    )}
                  >
                    {uploadingSignature ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                    {signatureUrl ? "Reemplazar firma" : "Subir firma"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={uploadingSignature || !service.execution_id}
                      onChange={async (e) => {
                        const file = e.target.files?.[0]
                        e.target.value = ""
                        if (!file || !service.execution_id) return
                        setUploadingSignature(true)
                        try {
                          const { uploadServicePhoto } = await import("@/lib/upload-service-photo")
                          const url = await uploadServicePhoto(service.execution_id, file)
                          if (url) setSignatureUrl(url)
                          else toast.error("No se pudo subir la firma")
                        } finally {
                          setUploadingSignature(false)
                        }
                      }}
                    />
                  </label>
                  {service.original_signature_url && (
                    <p className="text-[11px] text-muted-foreground">
                      {signatureUrl === service.original_signature_url
                        ? "Esta es la firma original registrada por el cliente."
                        : "La firma original del cliente queda respaldada y se puede restaurar en cualquier momento."}
                    </p>
                  )}
                </div>
              </>
            )}
          </TabsContent>

          {/* ── Tab 4: Unidades ─────────────────────────────────────── */}
          {showUnidadesTab && (
            <TabsContent value="unidades" className="mt-0">
              <div className="space-y-4">
                {/* Add unit button + inline form */}
                {showAddUnit ? (
                  <div className="border rounded-lg p-4 space-y-3 bg-muted/30">
                    <p className="text-sm font-medium">Nueva unidad</p>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1 col-span-2">
                        <Label className="text-xs text-muted-foreground">Nombre del equipo / estación *</Label>
                        <Input value={newUnitName} onChange={(e) => setNewUnitName(e.target.value)} placeholder="Ej: Estación de cebo, Trampa adhesiva..." className="text-sm" />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">Número</Label>
                        <Input value={newUnitNumber} onChange={(e) => setNewUnitNumber(e.target.value)} placeholder="Ej: 01" className="text-sm" />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">Zona / Sector</Label>
                        <Input value={newUnitZone} onChange={(e) => setNewUnitZone(e.target.value)} placeholder="Ej: Bodega, Comedor..." className="text-sm" />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">Gramos de cebo usados</Label>
                        <Input type="number" min={0} value={newUnitBait} onChange={(e) => setNewUnitBait(e.target.value)} placeholder="0" className="text-sm" />
                      </div>
                      <div className="space-y-1 col-span-2">
                        <Label className="text-xs text-muted-foreground">Tipo de servicio *</Label>
                        <Select value={newUnitServiceTypeId} onValueChange={setNewUnitServiceTypeId}>
                          <SelectTrigger className="text-sm">
                            <SelectValue placeholder="Selecciona el tipo de servicio" />
                          </SelectTrigger>
                          <SelectContent>
                            {allServiceTypes.map((st) => (
                              <SelectItem key={st.id} value={st.id}>
                                {st.name} <span className="text-muted-foreground">({SERVICE_CATEGORY_LABELS[st.category] ?? st.category})</span>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1 col-span-2">
                        <Label className="text-xs text-muted-foreground">Observaciones</Label>
                        <Textarea value={newUnitObs} onChange={(e) => setNewUnitObs(e.target.value)} placeholder="Observaciones de la unidad..." className="text-sm resize-none h-16" />
                      </div>
                    </div>
                    <div className="flex gap-2 justify-end">
                      <Button type="button" variant="outline" size="sm" onClick={() => setShowAddUnit(false)} disabled={addingUnit}>
                        Cancelar
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        className="bg-[#2c3e50] hover:bg-[#1e293b] text-white"
                        disabled={addingUnit || !newUnitName.trim() || !newUnitServiceTypeId || !service.execution_id}
                        onClick={async () => {
                          if (!service.execution_id || !newUnitServiceTypeId) return
                          setAddingUnit(true)
                          try {
                            const res = await addManualDeviceInspection(service.execution_id, {
                              device_name: newUnitName.trim(),
                              device_number: newUnitNumber.trim() || undefined,
                              zone: newUnitZone.trim() || undefined,
                              observations: newUnitObs.trim() || undefined,
                              bait_grams_used: newUnitBait ? Number(newUnitBait) : 0,
                              area_service_type_id: newUnitServiceTypeId,
                            })
                            if (!res.success) {
                              toast.error(res.error ?? "Error al agregar unidad")
                            } else {
                              // Add to local inspEdits so it shows immediately
                              const tempId = res.id ?? `manual-${Date.now()}`
                              const st = allServiceTypes.find((t) => t.id === newUnitServiceTypeId)
                              setInspEdits((prev) => ({
                                ...prev,
                                [tempId]: {
                                  id: tempId,
                                  deviceNumber: newUnitNumber || "–",
                                  deviceName: newUnitName,
                                  zone: newUnitZone || undefined,
                                  customData: {},
                                  observations: newUnitObs,
                                  baitGramsUsed: newUnitBait ? Number(newUnitBait) : 0,
                                  isAreaTreatment: true,
                                  areaServiceTypeId: newUnitServiceTypeId,
                                  deviceTypeId: null,
                                  category: st?.category ?? null,
                                },
                              }))
                              setNewUnitName(""); setNewUnitNumber(""); setNewUnitZone(""); setNewUnitObs(""); setNewUnitBait(""); setNewUnitServiceTypeId("")
                              setShowAddUnit(false)
                              toast.success("Unidad agregada")
                            }
                          } finally {
                            setAddingUnit(false)
                          }
                        }}
                      >
                        {addingUnit ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <Plus className="h-3 w-3 mr-1" />}
                        Agregar
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full gap-1.5"
                    onClick={() => {
                      setNewUnitServiceTypeId((prev) => prev || selectedCategories[0] || "")
                      setShowAddUnit(true)
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" /> Agregar unidad manualmente
                  </Button>
                )}

              {hasInspections && (() => {
                // Categorías presentes entre las unidades registradas -- para
                // poder filtrar "presiona Desratización y solo ve esas unidades".
                const presentCategories = Array.from(
                  new Set(Object.values(inspEdits).map((i) => i.category).filter((c): c is string => !!c))
                )
                if (presentCategories.length < 2) return null
                return (
                  <div className="flex flex-wrap gap-1.5 pb-1">
                    <button
                      type="button"
                      onClick={() => setUnitFilter("all")}
                      className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                        unitFilter === "all" ? "bg-[#2c3e50] text-white border-[#2c3e50]" : "border-border text-muted-foreground hover:border-[#2c3e50]/50"
                      }`}
                    >
                      Todos ({Object.keys(inspEdits).length})
                    </button>
                    {presentCategories.map((cat) => {
                      const count = Object.values(inspEdits).filter((i) => i.category === cat).length
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setUnitFilter(cat)}
                          className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                            unitFilter === cat ? "bg-[#2c3e50] text-white border-[#2c3e50]" : "border-border text-muted-foreground hover:border-[#2c3e50]/50"
                          }`}
                        >
                          {SERVICE_CATEGORY_LABELS[cat] ?? cat} ({count})
                        </button>
                      )
                    })}
                  </div>
                )
              })()}

              {!hasInspections ? (
                <div className="flex flex-col items-center justify-center py-8 text-center text-muted-foreground">
                  <p className="text-sm font-medium">Sin unidades registradas</p>
                  <p className="text-xs mt-1">El técnico no registró inspecciones. Puedes agregarlas manualmente arriba.</p>
                </div>
              ) : (
              <div className="space-y-4">
                {Object.values(inspEdits)
                  .filter((insp) => unitFilter === "all" || insp.category === unitFilter)
                  .map((insp) => (
                  <div key={insp.id} className="border rounded-lg p-4 space-y-3">
                    {/* Device header */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold">
                        {insp.isAreaTreatment
                          ? allServiceTypes.find((st) => st.id === insp.areaServiceTypeId)?.name ?? insp.deviceName
                          : `#${insp.deviceNumber} — ${insp.deviceName}`}
                      </span>
                      {insp.zone && (
                        <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">{insp.zone}</span>
                      )}
                      {insp.isAreaTreatment && (
                        <div className="flex items-center gap-1.5 ml-auto">
                          <Label className="text-[11px] text-muted-foreground">Tipo de servicio</Label>
                          <Select
                            value={insp.areaServiceTypeId ?? ""}
                            onValueChange={(v) =>
                              setInspEdits((prev) => ({
                                ...prev,
                                [insp.id]: { ...prev[insp.id], areaServiceTypeId: v },
                              }))
                            }
                          >
                            <SelectTrigger className="h-7 text-xs w-44">
                              <SelectValue placeholder="Sin asignar" />
                            </SelectTrigger>
                            <SelectContent>
                              {allServiceTypes.map((st) => (
                                <SelectItem key={st.id} value={st.id}>
                                  {st.name} <span className="text-muted-foreground">({SERVICE_CATEGORY_LABELS[st.category] ?? st.category})</span>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                    </div>

                    {/* Custom data fields — mismo esquema y widgets que ve el técnico */}
                    {(() => {
                      const schemaKey = insp.deviceTypeId ?? `area:${insp.category ?? ""}`
                      const schema = fieldSchemas[schemaKey]

                      const setCustomField = (fieldName: string, value: unknown) => {
                        setInspEdits((prev) => ({
                          ...prev,
                          [insp.id]: {
                            ...prev[insp.id],
                            customData: schema
                              ? setFieldWithTriggers(schema, prev[insp.id].customData, fieldName, value)
                              : { ...prev[insp.id].customData, [fieldName]: value },
                          },
                        }))
                      }

                      if (!schema || schema.length === 0) {
                        // Sin esquema (aun cargando, o unidad agregada manualmente sin
                        // tipo real): editor genérico como respaldo, por campo.
                        return (
                          <div className="grid grid-cols-2 gap-3">
                            {Object.entries(insp.customData)
                              .filter(([key]) => key !== "observaciones")
                              .map(([key, value]) => {
                                const isBoolean = typeof value === "boolean"
                                const isNumber = typeof value === "number"
                                const isArray = Array.isArray(value)
                                return (
                                  <div key={key} className="space-y-1">
                                    <Label className="text-[11px] text-muted-foreground">{fieldLabel(key)}</Label>
                                    {isBoolean ? (
                                      <Select value={value ? "true" : "false"} onValueChange={(v) => setCustomField(key, v === "true")}>
                                        <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                          <SelectItem value="true">Sí</SelectItem>
                                          <SelectItem value="false">No</SelectItem>
                                        </SelectContent>
                                      </Select>
                                    ) : isNumber ? (
                                      <Input type="number" value={value as number} className="h-8 text-xs" onChange={(e) => setCustomField(key, Number(e.target.value))} />
                                    ) : isArray ? (
                                      <div className="flex flex-wrap gap-1 p-2 border rounded-md bg-muted/30 min-h-[32px]">
                                        {(value as unknown[]).map((item, i) => (
                                          <span key={i} className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-[#1b263b]/10 text-[#1b263b]">
                                            {String(item)}
                                          </span>
                                        ))}
                                      </div>
                                    ) : (
                                      <Input value={value as string} className="h-8 text-xs" onChange={(e) => setCustomField(key, e.target.value)} />
                                    )}
                                  </div>
                                )
                              })}
                          </div>
                        )
                      }

                      const missing = getMissingRequiredLabels(schema, insp.customData)
                      const groups: Record<string, DeviceFormField[]> = {}
                      for (const f of schema) {
                        if (["producto_usado", "producto_utilizado", "producto_cebo", "producto_cebo_1"].includes(f.field_name)) continue
                        const g = f.display_group ?? "otros"
                        if (!groups[g]) groups[g] = []
                        groups[g].push(f)
                      }

                      return (
                        <div className="space-y-4">
                          {missing.length > 0 && (
                            <p className="text-[11px] text-amber-600 flex items-center gap-1">
                              <AlertTriangle className="h-3 w-3" /> Falta completar: {missing.join(", ")}
                            </p>
                          )}
                          {Object.entries(groups).map(([group, groupFields]) => (
                            <div key={group} className="space-y-3">
                              {GROUP_LABELS[group] && (
                                <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">{GROUP_LABELS[group]}</p>
                              )}
                              <div className="grid grid-cols-2 gap-3">
                                {groupFields.map((f) => renderDeviceInspectionField(f, insp.customData, setCustomField))}
                              </div>
                            </div>
                          ))}
                        </div>
                      )
                    })()}

                    {/* Observations + grams */}
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label className="text-[11px] text-muted-foreground">Gramos de cebo usados</Label>
                        <Input
                          type="number"
                          min={0}
                          value={insp.baitGramsUsed}
                          className="h-8 text-xs"
                          onChange={(e) =>
                            setInspEdits((prev) => ({
                              ...prev,
                              [insp.id]: { ...prev[insp.id], baitGramsUsed: Number(e.target.value) },
                            }))
                          }
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px] text-muted-foreground">Observaciones de la unidad</Label>
                      <Textarea
                        value={insp.observations}
                        rows={2}
                        className="text-xs resize-none"
                        placeholder="Observaciones para esta unidad..."
                        onChange={(e) =>
                          setInspEdits((prev) => ({
                            ...prev,
                            [insp.id]: { ...prev[insp.id], observations: e.target.value },
                          }))
                        }
                      />
                    </div>
                  </div>
                ))}
              </div>
              )}
              </div>{/* end outer space-y-4 */}
            </TabsContent>
          )}
        </div>
      </Tabs>

      <Separator />

      {/* Footer nav */}
      <div className="flex items-center justify-between gap-2">
        <Button variant="outline" onClick={goPrev} disabled={saving} className="gap-1.5">
          <ArrowLeft className="h-4 w-4" />
          {currentIndex === 0 ? "Cancelar" : "Anterior"}
        </Button>
        <div className="flex items-center gap-2">
          {!isLastStep && (
            <Button variant="ghost" onClick={handleSave} disabled={saving} className="text-xs">
              Guardar y salir
            </Button>
          )}
          <Button
            onClick={goNext}
            disabled={saving}
            className="bg-[#2c3e50] hover:bg-[#1e293b] text-white gap-1.5"
          >
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Guardando...
              </>
            ) : isLastStep ? (
              "Guardar cambios"
            ) : (
              <>
                Siguiente
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  )
}
