"use client"

import { useState, useEffect, useCallback } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  Plus,
  Minus,
  Copy,
  X,
} from "lucide-react"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from "@/components/ui/sheet"
import { Checkbox } from "@/components/ui/checkbox"
import { ScrollArea } from "@/components/ui/scroll-area"
import { getDeviceFormFields, saveDeviceInspectionV4 } from "@/actions/service-execution"
import type { DeviceFormField, AccumulatedMaterials } from "@/types/service-execution"
import type { GPSCoordinates } from "@/lib/gps-validation"

interface DeviceInspectionStepProps {
  executionId: string
  devices: any[]
  availableProducts: any[]
  onDeviceInspected: (deviceId: string, materials: Partial<AccumulatedMaterials>) => void
  onComplete: (materials: AccumulatedMaterials) => void
  locationCoords: GPSCoordinates | null
}

// ─── helpers ──────────────────────────────────────────────────────────────────

function isFieldVisible(
  field: DeviceFormField,
  formData: Record<string, unknown>,
): boolean {
  if (!field.conditional_on) return true
  const depValue = formData[field.conditional_on]

  // boolean field: the condition_value is 'true' or 'false'
  if (field.conditional_value === "true") return depValue === true
  if (field.conditional_value === "false") return depValue === false

  // string/select field: exact match
  return String(depValue ?? "") === field.conditional_value
}

function applyAutoTriggers(
  field: DeviceFormField,
  formData: Record<string, unknown>,
  newData: Record<string, unknown>,
): Record<string, unknown> {
  if (!field.auto_trigger) return newData
  // Pattern: 'force_true_if:FIELD_NAME=VALUE'
  const match = field.auto_trigger.match(/^force_true_if:(\w+)=(.+)$/)
  if (!match) return newData
  const [, watchField, watchValue] = match
  if (String(newData[watchField] ?? formData[watchField] ?? "") === watchValue) {
    return { ...newData, [field.field_name]: true }
  }
  return newData
}

// ─── boolean big button ───────────────────────────────────────────────────────

function BooleanButtons({
  value,
  onChange,
  disabled,
}: {
  value: boolean | null
  onChange: (v: boolean) => void
  disabled?: boolean
}) {
  return (
    <div className="flex gap-3">
      <Button
        type="button"
        size="lg"
        variant={value === true ? "default" : "outline"}
        className={`flex-1 h-14 text-base font-semibold ${
          value === true
            ? "bg-[#2d6a4f] hover:bg-[#1b4332] text-white border-[#2d6a4f]"
            : "bg-transparent border-2"
        }`}
        disabled={disabled}
        onClick={() => onChange(true)}
      >
        Si
      </Button>
      <Button
        type="button"
        size="lg"
        variant={value === false ? "default" : "outline"}
        className={`flex-1 h-14 text-base font-semibold ${
          value === false
            ? "bg-red-600 hover:bg-red-700 text-white border-red-600"
            : "bg-transparent border-2"
        }`}
        disabled={disabled}
        onClick={() => onChange(false)}
      >
        No
      </Button>
    </div>
  )
}

// ─── select chips ─────────────────────────────────────────────────────────────

function SelectChips({
  options,
  value,
  onChange,
}: {
  options: string[]
  value: string | null
  onChange: (v: string) => void
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => (
        <button
          key={opt}
          type="button"
          onClick={() => onChange(opt)}
          className={`px-4 py-2 rounded-full text-sm font-medium border-2 transition-all ${
            value === opt
              ? "bg-[#1b263b] text-white border-[#1b263b]"
              : "bg-transparent text-[#1b263b] border-[#1b263b]/30 hover:border-[#1b263b]/60"
          }`}
        >
          {opt}
        </button>
      ))}
    </div>
  )
}

// ─── number stepper ───────────────────────────────────────────────────────────

function NumberStepper({
  value,
  onChange,
  min = 0,
  step = 5,
  suffix,
}: {
  value: number
  onChange: (v: number) => void
  min?: number
  step?: number
  suffix?: string
}) {
  return (
    <div className="flex items-center gap-3">
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-12 w-12 rounded-full border-2 bg-transparent"
        onClick={() => onChange(Math.max(min, value - step))}
      >
        <Minus className="h-4 w-4" />
      </Button>
      <div className="flex-1 text-center">
        <Input
          type="number"
          value={value}
          min={min}
          step={step}
          onChange={(e) => onChange(Math.max(min, Number(e.target.value)))}
          className="text-center text-xl font-bold h-12 border-2"
        />
        {suffix && <p className="text-xs text-muted-foreground mt-1">{suffix}</p>}
      </div>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-12 w-12 rounded-full border-2 bg-transparent"
        onClick={() => onChange(value + step)}
      >
        <Plus className="h-4 w-4" />
      </Button>
    </div>
  )
}

// ─── group label map ──────────────────────────────────────────────────────────

const GROUP_LABELS: Record<string, string> = {
  INSPECCION:    "Inspeccion de la unidad",
  CEBO:          "Cebo",
  CONTEO:        "Conteo de insectos",
  MANTENIMIENTO: "Mantenimiento",
  CIERRE:        "Estado final",
  OBJETIVO:      "Objetivo del tratamiento",
  CONDICION:     "Condicion del vector",
  // fallback lowercase variants (just in case)
  inspeccion:    "Inspeccion de la unidad",
  cebo:          "Cebo",
  conteo:        "Conteo de insectos",
  mantenimiento: "Mantenimiento",
  cierre:        "Estado final",
}

// ─── main component ───────────────────────────────────────────────────────────

export function DeviceInspectionStep({
  executionId,
  devices,
  availableProducts,
  onDeviceInspected,
  onComplete,
  locationCoords,
}: DeviceInspectionStepProps) {
  const [currentIndex, setCurrentIndex] = useState(0)
  const [formData, setFormData] = useState<Record<string, unknown>>({})
  const [fields, setFields] = useState<DeviceFormField[]>([])
  const [loadingFields, setLoadingFields] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [showSecondBait, setShowSecondBait] = useState(false)
  const [accumulated, setAccumulated] = useState<AccumulatedMaterials>({
    units_by_type: {},
    total_bait_grams: 0,
    adhesive_plates: 0,
    uv_tubes: 0,
  })

  const currentDevice = devices[currentIndex]
  const progress = Math.round(((currentIndex) / devices.length) * 100)

  // Load form fields when device changes
  // devices come from page.tsx with join alias "device_type" (singular)
  // but getDevicesForInspection returns them with "device_types" (table name)
  // support both shapes:
  const getDeviceTypeId = (d: any) =>
    d?.device_type?.id ?? d?.device_types?.id ?? null
  const getDeviceTypeName = (d: any) =>
    d?.device_type?.name ?? d?.device_types?.name ?? d?.device_type_name ?? "Unidad"
  const getZoneName = (d: any) =>
    d?.location_zones?.name ?? d?.location_detail ?? d?.zone_name ?? ""

  useEffect(() => {
    const typeId = getDeviceTypeId(currentDevice)
    if (!typeId) return
    setLoadingFields(true)
    setFormData({})
    setShowSecondBait(false)
    setSaveError(null)

    getDeviceFormFields(typeId).then((res) => {
      if (res.success && res.data) {
        // Pre-fill number fields with 0
        const defaults: Record<string, unknown> = {}
        res.data.forEach((f) => {
          if (f.field_type === "number") defaults[f.field_name] = 0
        })
        setFields(res.data)
        setFormData(defaults)
      }
      setLoadingFields(false)
    })
  }, [currentIndex, currentDevice?.device_types?.id])

  const setField = useCallback(
    (fieldName: string, value: unknown) => {
      setFormData((prev) => {
        let next = { ...prev, [fieldName]: value }

        // Apply auto_triggers from all fields watching this fieldName
        fields.forEach((f) => {
          if (f.auto_trigger) {
            next = applyAutoTriggers(f, prev, next)
          }
        })

        // If unidad_presente turns false, mark as not operational directly
        if (fieldName === "unidad_presente" && value === false) {
          next = { ...next, unidad_operativa: false, queda_operativo: false }
        }

        // If 100% consumo, force repone_cebo
        if (fieldName === "porcentaje_consumo" && value === "100%") {
          next = { ...next, repone_cebo: true }
        }

        return next
      })
    },
    [fields],
  )

  // ── Replicate to other devices ────────────────────────────────────────────────
  const [showReplicate, setShowReplicate] = useState(false)
  const [replicateTargets, setReplicateTargets] = useState<Set<string>>(new Set())
  const [isReplicating, setIsReplicating] = useState(false)

  // Devices of the same type that haven't been inspected yet (excluding current)
  const currentTypeId = getDeviceTypeId(currentDevice)
  const replicateCandidates = devices.filter((d, i) => {
    if (i === currentIndex) return false
    if (getDeviceTypeId(d) !== currentTypeId) return false
    return true
  })

  async function handleReplicate() {
    if (replicateTargets.size === 0) return
    setIsReplicating(true)
    const deviceTypeName = getDeviceTypeName(currentDevice)

    for (const deviceId of Array.from(replicateTargets)) {
      const target = devices.find((d) => d.id === deviceId)
      if (!target) continue
      const inspectionId = target.service_execution_id
        ? target.id
        : target.inspection_id ?? target.id
      await saveDeviceInspectionV4(inspectionId, target.device_id ?? target.id, deviceTypeName, formData)
    }

    setIsReplicating(false)
    setShowReplicate(false)
    setReplicateTargets(new Set())
  }

  async function handleSave() {
    setIsSaving(true)
    setSaveError(null)

    const deviceTypeName = getDeviceTypeName(currentDevice)
    // currentDevice could be a device_inspection record (has service_execution_id)
    // or a raw client_location_devices record (has device_type join)
    // The inspection record id is what we pass to saveDeviceInspectionV4
    const inspectionId = currentDevice.service_execution_id
      ? currentDevice.id                          // already an inspection record
      : currentDevice.inspection_id ?? currentDevice.id // fallback
    const deviceId = currentDevice.device_id ?? currentDevice.id

    const result = await saveDeviceInspectionV4(
      inspectionId,
      deviceId,
      deviceTypeName,
      formData,
    )

    if (!result.success) {
      setSaveError(result.error ?? "Error al guardar")
      setIsSaving(false)
      return
    }

    // Accumulate materials from this device
    const unitReplaced = formData["repone_unidad"] === true
    const grams1 = Number(formData["gramos_cebo_1"] ?? 0)
    const grams2 = Number(formData["gramos_cebo_2"] ?? 0)
    const plates = formData["cambio_placa"] === true || formData["cambio_placa_adhesiva"] === true ? 1 : 0
    const tubes = formData["cambio_tubo"] === true ? 1 : 0

    const deviceMaterials: Partial<AccumulatedMaterials> = {
      units_by_type: unitReplaced ? { [deviceTypeName]: 1 } : {},
      total_bait_grams: grams1 + grams2,
      adhesive_plates: plates,
      uv_tubes: tubes,
    }

    // Build next accumulated state (must use functional update to get latest)
    const nextAccumulated: AccumulatedMaterials = {
      units_by_type: {
        ...accumulated.units_by_type,
        [deviceTypeName]: (accumulated.units_by_type[deviceTypeName] ?? 0) + (unitReplaced ? 1 : 0),
      },
      total_bait_grams: accumulated.total_bait_grams + grams1 + grams2,
      adhesive_plates: accumulated.adhesive_plates + plates,
      uv_tubes: accumulated.uv_tubes + tubes,
    }

    setAccumulated(nextAccumulated)
    onDeviceInspected(currentDevice.id, deviceMaterials)

    if (currentIndex < devices.length - 1) {
      setCurrentIndex((i) => i + 1)
    } else {
      onComplete(nextAccumulated)
    }

    setIsSaving(false)
  }

  function handlePrevious() {
    if (currentIndex > 0) setCurrentIndex((i) => i - 1)
  }

  // ── render field ─────────────────────────────────────────────────────────────

  function renderField(field: DeviceFormField) {
    if (!isFieldVisible(field, formData)) return null

    const value = formData[field.field_name]

    return (
      <div key={field.field_name} className="space-y-2">
        <div>
          <p className="text-sm font-semibold text-foreground">{field.field_label}</p>
          {field.input_hint && (
            <p className="text-xs text-muted-foreground mt-0.5">{field.input_hint}</p>
          )}
        </div>

        {field.field_type === "boolean" && (
          <BooleanButtons
            value={value === true ? true : value === false ? false : null}
            onChange={(v) => setField(field.field_name, v)}
            disabled={
              // force-locked fields (auto_trigger sets them)
              field.auto_trigger?.startsWith("force_true_if") &&
              field.auto_trigger !== undefined &&
              value === true
            }
          />
        )}

        {field.field_type === "select" && field.field_options && (
          <SelectChips
            options={field.field_options}
            value={typeof value === "string" ? value : null}
            onChange={(v) => setField(field.field_name, v)}
          />
        )}

        {field.field_type === "multiselect" && field.field_options && (
          <div className="flex flex-wrap gap-2">
            {field.field_options.map((opt) => {
              const selected = Array.isArray(value) && (value as string[]).includes(opt)
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    const current = Array.isArray(value) ? (value as string[]) : []
                    setField(
                      field.field_name,
                      selected ? current.filter((v) => v !== opt) : [...current, opt],
                    )
                  }}
                  className={`px-4 py-2 rounded-full text-sm font-medium border-2 transition-all ${
                    selected
                      ? "bg-[#1b263b] text-white border-[#1b263b]"
                      : "bg-transparent text-[#1b263b] border-[#1b263b]/30 hover:border-[#1b263b]/60"
                  }`}
                >
                  {opt}
                </button>
              )
            })}
          </div>
        )}

        {field.field_type === "number" && (
          <>
            {field.field_name === "gramos_cebo_1" || field.field_name === "gramos_cebo_2" ? (
              <NumberStepper
                value={Number(value ?? 0)}
                onChange={(v) => setField(field.field_name, v)}
                step={5}
                suffix="gramos"
              />
            ) : field.field_name.startsWith("moscas") ||
              ["drosofilas","avispas","zancudos_mosquitos","polillas","otros_insectos"].includes(field.field_name) ? (
              <NumberStepper
                value={Number(value ?? 0)}
                onChange={(v) => setField(field.field_name, v)}
                step={1}
                suffix="insectos"
              />
            ) : (
              <NumberStepper
                value={Number(value ?? 0)}
                onChange={(v) => setField(field.field_name, v)}
                step={1}
              />
            )}
          </>
        )}

        {field.field_type === "text" && (
          <Textarea
            value={typeof value === "string" ? value : ""}
            onChange={(e) => setField(field.field_name, e.target.value)}
            placeholder={field.input_hint ?? ""}
            rows={2}
            className="text-sm"
          />
        )}

        {field.field_type === "photo" && (
          <div className="border-2 border-dashed rounded-lg p-4 text-center text-muted-foreground text-sm">
            Captura de foto — disponible proximamente
          </div>
        )}
      </div>
    )
  }

  // ── group fields by display_group ────────────────────────────────────────────

  function renderGroupedFields() {
    const groups: Record<string, DeviceFormField[]> = {}
    fields.forEach((f) => {
      const g = f.display_group ?? "otros"
      if (!groups[g]) groups[g] = []
      groups[g].push(f)
    })

    // If no fields loaded yet, show skeleton
    if (fields.length === 0 && !loadingFields) {
      return (
        <p className="text-sm text-muted-foreground text-center py-8">
          No hay campos configurados para este tipo de unidad.
        </p>
      )
    }

    return Object.entries(groups).map(([group, groupFields]) => {
      const visibleFields = groupFields.filter((f) => isFieldVisible(f, formData))
      if (visibleFields.length === 0) return null

      return (
        <div key={group} className="space-y-4">
          <div className="flex items-center gap-2">
            <div className="h-px flex-1 bg-border" />
            <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground px-2">
              {GROUP_LABELS[group] ?? group}
            </span>
            <div className="h-px flex-1 bg-border" />
          </div>
          {visibleFields.map(renderField)}

          {/* Second bait toggle — only inside CEBO group */}
          {(group === "CEBO" || group === "cebo") &&
            formData["repone_cebo"] === true &&
            !showSecondBait && (
              <button
                type="button"
                onClick={() => setShowSecondBait(true)}
                className="text-xs text-[#2d6a4f] font-medium underline underline-offset-2"
              >
                + Agregar segundo producto de cebo
              </button>
            )}
        </div>
      )
    })
  }

  // ─── UI ──────────────────────────────────────────────────────────────────────

  const deviceTypeName = getDeviceTypeName(currentDevice)
  const deviceNumber = currentDevice?.device_number ?? currentIndex + 1
  const zoneName = getZoneName(currentDevice)

  return (
    <div className="min-h-screen bg-background pb-8">
      {/* Header */}
      <div className="bg-[#1b263b] text-white px-4 pt-5 pb-4">
        <div className="max-w-xl mx-auto">
          <div className="flex items-center justify-between mb-3">
            <div>
              <p className="text-xs text-white/60 uppercase tracking-widest mb-0.5">
                {zoneName}
              </p>
              <h1 className="text-lg font-bold leading-tight">
                {deviceTypeName} #{deviceNumber}
              </h1>
            </div>
            <Badge className="bg-white/15 text-white border-white/20 text-xs">
              {currentIndex + 1} / {devices.length}
            </Badge>
          </div>
          {/* Progress bar */}
          <div className="w-full bg-white/20 rounded-full h-1.5">
            <div
              className="bg-[#52b788] rounded-full h-1.5 transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </div>

      {/* Form */}
      <div className="max-w-xl mx-auto px-4 mt-5 space-y-5">
        {loadingFields ? (
          <div className="flex items-center justify-center py-16">
            <div className="h-8 w-8 border-4 border-[#52b788]/30 border-t-[#52b788] rounded-full animate-spin" />
          </div>
        ) : (
          <Card className="border shadow-sm">
            <CardContent className="pt-5 pb-6 space-y-5">
              {renderGroupedFields()}
            </CardContent>
          </Card>
        )}

        {saveError && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{saveError}</AlertDescription>
          </Alert>
        )}

        {/* Replicate to other devices of the same type */}
        {!loadingFields && replicateCandidates.length > 0 && (
          <Button
            variant="outline"
            size="lg"
            className="w-full border-dashed border-[#2d6a4f]/40 text-[#2d6a4f] hover:bg-[#2d6a4f]/5 bg-transparent"
            onClick={() => {
              setReplicateTargets(new Set())
              setShowReplicate(true)
            }}
          >
            <Copy className="h-4 w-4 mr-2" />
            Replicar estos datos a otros {deviceTypeName}
          </Button>
        )}

        {/* Navigation */}
        <div className="flex gap-3">
          <Button
            variant="outline"
            size="lg"
            className="flex-none px-4 bg-transparent"
            onClick={handlePrevious}
            disabled={currentIndex === 0}
          >
            <ChevronLeft className="h-5 w-5" />
          </Button>

          <Button
            size="lg"
            className="flex-1 bg-[#2d6a4f] hover:bg-[#1b4332] text-white font-semibold"
            onClick={handleSave}
            disabled={isSaving || loadingFields}
          >
            {isSaving ? (
              <div className="h-5 w-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                <CheckCircle2 className="h-5 w-5 mr-2" />
                {currentIndex < devices.length - 1 ? "Guardar y continuar" : "Guardar y finalizar"}
              </>
            )}
          </Button>

          {currentIndex < devices.length - 1 && (
            <Button
              variant="outline"
              size="lg"
              className="flex-none px-4 bg-transparent"
              onClick={() => setCurrentIndex((i) => i + 1)}
            >
              <ChevronRight className="h-5 w-5" />
            </Button>
          )}
        </div>
      </div>

      {/* Replicate selection sheet */}
      <Sheet open={showReplicate} onOpenChange={setShowReplicate}>
        <SheetContent side="bottom" className="h-[85vh] flex flex-col p-0">
          <SheetHeader className="px-4 pt-5 pb-3 text-left border-b">
            <SheetTitle className="text-base">Replicar inspección</SheetTitle>
            <SheetDescription className="text-sm">
              Se copiarán los datos del formulario actual a los dispositivos que selecciones.
              Solo se muestran dispositivos del tipo{" "}
              <span className="font-medium text-foreground">{deviceTypeName}</span>.
            </SheetDescription>
          </SheetHeader>

          {/* Select all bar */}
          <div className="flex items-center justify-between px-4 py-3 border-b bg-muted/40">
            <span className="text-sm text-muted-foreground">
              {replicateTargets.size} de {replicateCandidates.length} seleccionados
            </span>
            <button
              type="button"
              className="text-sm font-medium text-[#2d6a4f]"
              onClick={() => {
                if (replicateTargets.size === replicateCandidates.length) {
                  setReplicateTargets(new Set())
                } else {
                  setReplicateTargets(new Set(replicateCandidates.map((d) => d.id)))
                }
              }}
            >
              {replicateTargets.size === replicateCandidates.length ? "Deseleccionar todo" : "Seleccionar todo"}
            </button>
          </div>

          <ScrollArea className="flex-1">
            <div className="px-4 py-2 divide-y">
              {replicateCandidates.map((d) => {
                const num = d.device_number ?? "—"
                const zone = getZoneName(d)
                const checked = replicateTargets.has(d.id)
                return (
                  <label
                    key={d.id}
                    className="flex items-center gap-3 py-3 cursor-pointer"
                  >
                    <Checkbox
                      checked={checked}
                      onCheckedChange={(v) => {
                        setReplicateTargets((prev) => {
                          const next = new Set(prev)
                          if (v) next.add(d.id)
                          else next.delete(d.id)
                          return next
                        })
                      }}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">
                        {getDeviceTypeName(d)} #{num}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">{zone}</p>
                    </div>
                  </label>
                )
              })}
            </div>
          </ScrollArea>

          <SheetFooter className="px-4 py-4 border-t flex-row gap-3">
            <Button
              variant="outline"
              size="lg"
              className="flex-1 bg-transparent"
              onClick={() => setShowReplicate(false)}
              disabled={isReplicating}
            >
              <X className="h-4 w-4 mr-2" />
              Cancelar
            </Button>
            <Button
              size="lg"
              className="flex-1 bg-[#2d6a4f] hover:bg-[#1b4332] text-white font-semibold"
              onClick={handleReplicate}
              disabled={isReplicating || replicateTargets.size === 0}
            >
              {isReplicating ? (
                <div className="h-5 w-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <Copy className="h-4 w-4 mr-2" />
                  Replicar a {replicateTargets.size}
                </>
              )}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  )
}
