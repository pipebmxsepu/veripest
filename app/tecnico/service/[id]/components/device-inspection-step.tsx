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
} from "lucide-react"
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
  presencia: "Estado de la unidad",
  estado_fisico: "Condicion fisica",
  cebo: "Cebo",
  conteo: "Conteo de insectos",
  mantenimiento: "Mantenimiento",
  estado_final: "Estado final",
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
  useEffect(() => {
    if (!currentDevice?.device_types?.id) return
    setLoadingFields(true)
    setFormData({})
    setShowSecondBait(false)
    setSaveError(null)

    getDeviceFormFields(currentDevice.device_types.id).then((res) => {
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

  async function handleSave() {
    setIsSaving(true)
    setSaveError(null)

    const deviceTypeName =
      currentDevice?.device_types?.name ?? currentDevice?.device_type ?? "Desconocido"

    const result = await saveDeviceInspectionV4(
      currentDevice.id, // inspection id is the device record id in this flow
      currentDevice.device_id ?? currentDevice.id,
      deviceTypeName,
      formData,
    )

    if (!result.success) {
      setSaveError(result.error ?? "Error al guardar")
      setIsSaving(false)
      return
    }

    // Accumulate materials
    const unitReplaced = formData["repone_unidad"] === true
    const grams1 = Number(formData["gramos_cebo_1"] ?? 0)
    const grams2 = Number(formData["gramos_cebo_2"] ?? 0)
    const plates = Number(formData["cantidad_placas"] ?? (formData["cambio_placa_adhesiva"] ? 1 : 0))
    const tubes = formData["cambio_tubo"] === true ? 1 : 0

    const deviceMaterials: Partial<AccumulatedMaterials> = {
      units_by_type: unitReplaced ? { [deviceTypeName]: 1 } : {},
      total_bait_grams: grams1 + grams2,
      adhesive_plates: plates,
      uv_tubes: tubes,
    }

    setAccumulated((prev) => ({
      units_by_type: {
        ...prev.units_by_type,
        [deviceTypeName]: (prev.units_by_type[deviceTypeName] ?? 0) + (unitReplaced ? 1 : 0),
      },
      total_bait_grams: prev.total_bait_grams + grams1 + grams2,
      adhesive_plates: prev.adhesive_plates + plates,
      uv_tubes: prev.uv_tubes + tubes,
    }))

    onDeviceInspected(currentDevice.id, deviceMaterials)

    if (currentIndex < devices.length - 1) {
      setCurrentIndex((i) => i + 1)
    } else {
      // Pass final accumulated materials to parent
      onComplete({
        units_by_type: {
          ...accumulated.units_by_type,
          [deviceTypeName]: (accumulated.units_by_type[deviceTypeName] ?? 0) + (unitReplaced ? 1 : 0),
        },
        total_bait_grams: accumulated.total_bait_grams + grams1 + grams2,
        adhesive_plates: accumulated.adhesive_plates + plates,
        uv_tubes: accumulated.uv_tubes + tubes,
      })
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

        {(field.field_type === "select") && field.field_options && (
          <SelectChips
            options={field.field_options}
            value={typeof value === "string" ? value : null}
            onChange={(v) => setField(field.field_name, v)}
          />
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

          {/* Second bait toggle — only inside cebo group */}
          {group === "cebo" &&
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

  const deviceTypeName =
    currentDevice?.device_types?.name ?? currentDevice?.device_type ?? "Unidad"
  const deviceNumber = currentDevice?.device_number ?? currentIndex + 1
  const zoneName = currentDevice?.location_zones?.name ?? currentDevice?.location_detail ?? ""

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
    </div>
  )
}
