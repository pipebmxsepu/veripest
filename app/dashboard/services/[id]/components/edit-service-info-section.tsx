"use client"

import { useState, useEffect } from "react"
import { Card } from "@/components/ui/card"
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
import { Loader2, PencilLine, Check, X, Plus, AlertTriangle, CheckCircle2, Bell } from "lucide-react"
import { updateServiceAdmin, updateServiceCategories } from "@/actions/services"
import { getTechnicians } from "@/actions/users"
import { checkTechnicianAvailability } from "@/actions/check-availability"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { cn } from "@/lib/utils"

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

interface EditServiceInfoSectionProps {
  onCancel: () => void
  onSaved: () => void
  service: {
    id: string
    execution_id?: string
    technician_id?: string
    special_instructions?: string
    scheduled_date?: string
    scheduled_time?: string
    estimated_duration_minutes?: number
    service_price?: number | null
    service_categories?: string[]
    all_service_types?: { id: string; name: string; category: string }[]
    requires_reminder?: boolean
    reminder_days_before?: number | null
    reminder_status?: string | null
    pest_species?: string | null
    infestation_grade?: string | null
  }
}

export function EditServiceInfoSection({ onCancel, onSaved, service }: EditServiceInfoSectionProps) {
  const [technicians, setTechnicians] = useState<any[]>([])
  const [loadingTechs, setLoadingTechs] = useState(true)
  const [saving, setSaving] = useState(false)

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

  const [availabilityCheck, setAvailabilityCheck] = useState<{
    available: boolean
    worksThatDay: boolean
    timeInSchedule: boolean
    inLunchBreak: boolean
    message: string
  } | null>(null)
  const [checkingAvailability, setCheckingAvailability] = useState(false)

  const [selectedCategories, setSelectedCategories] = useState<string[]>(service.service_categories ?? [])
  const [allServiceTypes] = useState<{ id: string; name: string; category: string }[]>(service.all_service_types ?? [])
  const [savingCategories, setSavingCategories] = useState(false)
  const [showCategoryPicker, setShowCategoryPicker] = useState(false)

  useEffect(() => {
    setLoadingTechs(true)
    getTechnicians().then((res) => {
      setTechnicians(Array.isArray(res) ? res : (res.data ?? []))
      setLoadingTechs(false)
    })
  }, [])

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
        onSaved()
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
        onSaved()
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
      const res = await updateServiceAdmin(service.id, service.execution_id ?? null, {
        technician_id: technicianId || undefined,
        scheduled_date: scheduledDate || undefined,
        scheduled_time: scheduledTime || undefined,
        estimated_duration_minutes: estimatedDuration ? Number(estimatedDuration) : undefined,
        service_price: servicePrice !== "" ? Number(servicePrice) : undefined,
        special_instructions: specialInstructions,
        requires_reminder: editRequiresReminder,
        reminder_days_before: editRequiresReminder ? Number(editReminderDays) : null,
        pest_species: pestSpecies,
        infestation_grade: infestationGrade,
      })
      if (!res.success) {
        toast.error(res.error ?? "Error al guardar cambios")
        return
      }
      toast.success("Servicio actualizado")
      onSaved()
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card className="p-5 space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-2">
          <PencilLine className="h-4 w-4" />
          Editar información del servicio
        </h2>
      </div>

      <div className="space-y-4">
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
            <Input type="date" value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)} className="text-sm" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Hora</Label>
            <Input type="time" value={scheduledTime} onChange={(e) => setScheduledTime(e.target.value)} className="text-sm" />
          </div>
        </div>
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
            <Input type="number" min={15} step={15} value={estimatedDuration} onChange={(e) => setEstimatedDuration(e.target.value)} placeholder="60" className="text-sm" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Precio del servicio ($)</Label>
            <Input type="number" min={0} step={100} value={servicePrice} onChange={(e) => setServicePrice(e.target.value)} placeholder="0" className="text-sm" />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Instrucciones especiales para el técnico</Label>
          <Textarea value={specialInstructions} onChange={(e) => setSpecialInstructions(e.target.value)} placeholder="Instrucciones adicionales..." className="text-sm resize-none h-20" />
        </div>

        {/* Diagnóstico previo */}
        <div className="space-y-3 pt-3 border-t">
          <Label className="text-xs font-medium text-muted-foreground">Diagnóstico previo (para el certificado)</Label>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Especies a controlar</Label>
            <Input value={pestSpecies} onChange={(e) => setPestSpecies(e.target.value)} placeholder="Ej: Ratón común, Rata de tejado, Rata de Alcantarilla" className="text-sm" />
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

        {/* Recordatorio */}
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

        {/* Categorías del servicio */}
        <div className="space-y-3 pt-3 border-t">
          <Label className="text-xs font-medium text-muted-foreground">Categorías del servicio</Label>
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
                    disabled={selectedCategories.length <= 1 || savingCategories}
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
      </div>

      <div className="flex items-center justify-end gap-2 pt-3 border-t">
        <Button variant="outline" onClick={onCancel} disabled={saving}>
          Cancelar
        </Button>
        <Button onClick={handleSave} disabled={saving} className="bg-[#2c3e50] hover:bg-[#1e293b] text-white gap-1.5">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          {saving ? "Guardando..." : "Guardar cambios"}
        </Button>
      </div>
    </Card>
  )
}
