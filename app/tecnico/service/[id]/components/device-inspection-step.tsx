"use client"

import { useState, useEffect, useCallback, useRef, useMemo } from "react"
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
  Check,
  AlertCircle,
  Plus,
  Minus,
  Copy,
  X,
  List,
  ArrowRight,
  Camera,
  Trash2,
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
import { saveDraftInspection, cacheFormFields, getCachedFormFields, queueOperation } from "@/lib/offline-db"
import type { DraftInspection } from "@/lib/offline-db"

interface DeviceInspectionStepProps {
  executionId: string
  devices: any[]
  availableProducts: any[]
  onDeviceInspected: (deviceId: string, materials: Partial<AccumulatedMaterials>, formData: Record<string, unknown>) => void
  onComplete: (materials: AccumulatedMaterials, savedData: Record<string, Record<string, unknown>>, inspectedIds: Set<string>) => void
  onBack?: () => void
  locationCoords: GPSCoordinates | null
  // Persisted state from parent — restores data when navigating back from summary
  initialSavedData?: Record<string, Record<string, unknown>>
  initialInspectedIds?: Set<string>
  initialAccumulated?: AccumulatedMaterials
}

// ─── helpers ──────────────────────────────────────────────────────────────────

function isFieldVisible(
  field: DeviceFormField,
  formData: Record<string, unknown>,
): boolean {
  // ── Client-side safety net for Captura Viva con Lámina ──
  // Ensures correct field visibility even when DB custom fields have outdated conditions
  // DB may use "estado" instead of "estado_conservacion" — check both
  // Presence is derived from estado: Sin captura/Captura = present, Extraviada/Bloqueada = not present
  const esc = formData["estado_conservacion"] ?? formData["estado"]

  // Hide estado_lamina when Extraviada or Bloqueada
  if (field.field_name === "estado_lamina" &&
      (esc === "Extraviada" || esc === "Bloqueada")) {
    return false
  }

  // Hide unidad_operativa when Extraviada (unit is lost, no operativity check)
  // But SHOW when Bloqueada (unit exists but blocked — need to check operativity)
  if (field.field_name === "unidad_operativa" && esc === "Extraviada") {
    return false
  }

  // Show reemplazo_lamina when estado has been answered (any state including Extraviada/Bloqueada)
  if (field.field_name === "reemplazo_lamina" && esc) {
    return true
  }

  // Show cantidad_laminas_usadas when reemplazo_lamina is true
  if (field.field_name === "cantidad_laminas_usadas" && formData["reemplazo_lamina"] === true) {
    return true
  }

  // Show repone_unidad when Extraviada or Bloqueada
  if (field.field_name === "repone_unidad" && (esc === "Extraviada" || esc === "Bloqueada")) {
    return true
  }

  // ── Client-side safety net for Bait Station (Tubo Cebadero / Caja Cebadora) ──
  // Show motivo_ausencia when unidad NOT present
  if (field.field_name === "motivo_ausencia") {
    const unidadPresente = formData["unidad_presente"]
    if (unidadPresente === false) return true
    return false
  }

  // Hide estado_dispositivo when unidad NOT present
  if (field.field_name === "estado_dispositivo") {
    const unidadPresente = formData["unidad_presente"]
    if (unidadPresente === false) return false
  }

  // Hide bait-related fields when device is Dañada (but NOT if repone_unidad = true)
  const estadoDisp = formData["estado_dispositivo"]
  const reponeUnidad = formData["repone_unidad"]
  if (
    (field.field_name === "condicion_cebo" ||
     field.field_name === "porcentaje_consumo" ||
     field.field_name === "repone_cebo") &&
    estadoDisp === "Dañada"
  ) {
    return false
  }

  // Force-show bait-related fields when unit IS present and device is NOT Dañada
  // (overrides DB conditional_on which may incorrectly require repone_unidad=false)
  if (
    (field.field_name === "condicion_cebo" ||
     field.field_name === "repone_cebo") &&
    formData["unidad_presente"] === true &&
    estadoDisp !== "Dañada"
  ) {
    return true
  }

  // porcentaje_consumo only shows when condicion_cebo = "Consumo normal"
  if (field.field_name === "porcentaje_consumo") {
    if (formData["unidad_presente"] === true && estadoDisp !== "Dañada" && formData["condicion_cebo"] === "Consumo normal") {
      return true
    }
    return false
  }

  // Show repone_unidad when: unidad not present OR device is Deteriorada/Dañada
  if (field.field_name === "repone_unidad") {
    const unidadPresente = formData["unidad_presente"]
    if (unidadPresente === false || ["Deteriorada", "Dañada"].includes(String(estadoDisp ?? ""))) {
      return true
    }
    return false
  }

  // Show cantidad_cebo_gr when:
  // - repone_cebo = true (normal flow), OR
  // - (unidad not present OR Dañada) AND repone_unidad = true AND repone_cebo is NOT visible
  if (field.field_name === "cantidad_cebo_gr") {
    const unidadPresente = formData["unidad_presente"]
    const reponeCebo = formData["repone_cebo"]
    // Check if repone_cebo field would be visible
    const reponeCeboVisible = unidadPresente === true && estadoDisp !== "Dañada"
    if (reponeCebo === true ||
        ((unidadPresente === false || estadoDisp === "Dañada") && reponeUnidad === true && !reponeCeboVisible)) {
      return true
    }
    return false
  }

  if (!field.conditional_on) return true

  // Support compound conditions: "field1&&field2" (AND) or "field1||field2" (OR)
  if (field.conditional_on.includes("&&")) {
    const parts = field.conditional_on.split("&&")
    const values = field.conditional_value?.split("&&") || []
    return parts.every((part, i) => {
      const val = values[i] || "any"
      return evaluateCondition(part.trim(), val.trim(), formData)
    })
  }
  if (field.conditional_on.includes("||")) {
    const parts = field.conditional_on.split("||")
    const values = field.conditional_value?.split("||") || []
    return parts.some((part, i) => {
      const val = values[i] || "any"
      return evaluateCondition(part.trim(), val.trim(), formData)
    })
  }

  return evaluateCondition(field.conditional_on, field.conditional_value || "any", formData)
}

function evaluateCondition(
  depField: string,
  condValue: string,
  formData: Record<string, unknown>,
): boolean {
  const depValue = formData[depField]

  // "any" means: show once the dependency has been answered
  if (condValue === "any") return depValue !== undefined && depValue !== null

  // "gt:0" means: show when numeric dependency is greater than zero
  if (condValue.startsWith("gt:")) {
    const threshold = Number(condValue.slice(3))
    return Number(depValue ?? 0) > threshold
  }

  // "not:VALUE" means: show when value is NOT equal
  if (condValue.startsWith("not:")) {
    const notValue = condValue.slice(4)
    return String(depValue ?? "") !== notValue
  }

  // "includes:VALUE" means: show when multiselect array contains the value
  if (condValue.startsWith("includes:")) {
    const needle = condValue.slice(9)
    if (Array.isArray(depValue)) return depValue.includes(needle)
    return String(depValue ?? "") === needle
  }

  // "not_in:V1,V2" means: show when value is NOT in the list
  if (condValue.startsWith("not_in:")) {
    const excluded = condValue.slice(7).split(",")
    return !excluded.includes(String(depValue ?? ""))
  }

  // "in:V1,V2" means: show when value IS in the list
  if (condValue.startsWith("in:")) {
    const allowed = condValue.slice(3).split(",")
    return allowed.includes(String(depValue ?? ""))
  }

  // boolean field
  if (condValue === "true") return depValue === true
  if (condValue === "false") return depValue === false

  // string/select field: exact match
  return String(depValue ?? "") === condValue
}

function applyAutoTriggers(
  field: DeviceFormField,
  formData: Record<string, unknown>,
  newData: Record<string, unknown>,
): Record<string, unknown> {
  if (!field.auto_trigger) return newData
  // Support compound patterns separated by "|": pattern1|pattern2
  // Each pattern is evaluated in order; last match wins
  const patterns = field.auto_trigger.split("|")
  let result = { ...newData }
  for (const pattern of patterns) {
    const trimmed = pattern.trim()
    // force_value_if:field=value:newValue
    const matchForceValue = trimmed.match(/^force_value_if:(\w+)=(.+):(.+)$/)
    // force_true_if:field=value
    const matchExact = trimmed.match(/^force_true_if:(\w+)=(.+)$/)
    // force_true_if:field_in_val1,val2
    const matchIn = trimmed.match(/^force_true_if:(\w+)_(?:in|includes)_(.+)$/)
    // force_false_if:field_in_val1,val2
    const matchForceFalseIn = trimmed.match(/^force_false_if:(\w+)_(?:in|includes)_(.+)$/)
    // auto_true_unless:field=value
    const matchUnless = trimmed.match(/^auto_true_unless:(\w+)=(.+)$/)

    if (matchForceValue) {
      const [, watchField, watchValue, setValue] = matchForceValue
      if (String(result[watchField] ?? formData[watchField] ?? "") === watchValue) {
        result = { ...result, [field.field_name]: setValue }
      }
    } else if (matchExact) {
      const [, watchField, watchValue] = matchExact
      if (String(result[watchField] ?? formData[watchField] ?? "") === watchValue) {
        result = { ...result, [field.field_name]: true }
      }
    } else if (matchIn) {
      const [, watchField, valuesStr] = matchIn
      const allowedValues = valuesStr.split(",")
      const currentVal = String(result[watchField] ?? formData[watchField] ?? "")
      if (allowedValues.includes(currentVal)) {
        result = { ...result, [field.field_name]: true }
      }
    } else if (matchForceFalseIn) {
      const [, watchField, valuesStr] = matchForceFalseIn
      const allowedValues = valuesStr.split(",")
      const currentVal = String(result[watchField] ?? formData[watchField] ?? "")
      if (allowedValues.includes(currentVal)) {
        result = { ...result, [field.field_name]: false }
      }
    } else if (matchUnless) {
      const [, watchField, unlessValue] = matchUnless
      const currentVal = String(result[watchField] ?? formData[watchField] ?? "")
      if (currentVal !== unlessValue && currentVal !== "") {
        result = { ...result, [field.field_name]: true }
      }
    }
  }
  return result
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
            ? "bg-[#1a1a2e] hover:bg-[#141428] text-white border-[#1a1a2e]"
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
  id,
  value,
  onChange,
  min = 0,
  step = 5,
  suffix,
}: {
  id?: string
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
        aria-label={`Disminuir ${suffix || "valor"}`}
      >
        <Minus className="h-4 w-4" />
      </Button>
      <div className="flex-1 text-center">
        <Input
          id={id}
          type="number"
          value={value}
          min={min}
          step={step}
          onChange={(e) => onChange(Math.max(min, Number(e.target.value)))}
          className="text-center text-xl font-bold h-12 border-2"
          aria-label={suffix ? `${suffix}` : "Valor numérico"}
        />
        {suffix && <p className="text-xs text-muted-foreground mt-1">{suffix}</p>}
      </div>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-12 w-12 rounded-full border-2 bg-transparent"
        onClick={() => onChange(value + step)}
        aria-label={`Aumentar ${suffix || "valor"}`}
      >
        <Plus className="h-4 w-4" />
      </Button>
    </div>
  )
}

// ─── group label map ──────────────────────────────────────────────────────────

const GROUP_LABELS: Record<string, string> = {
  presencia:     "Presencia",
  inspeccion:    "Inspección",
  saturacion:    "Saturación de la lámina",
  lamina:        "Estado de la lámina",
  cebo:          "Cebo y consumo",
  captura:       "Captura",
  conteo:        "Conteo de insectos",
  mantenimiento: "Mantenimiento",
  cierre:        "Estado final",
  datos:         "Datos del tratamiento",
  tratamiento:   "Tratamiento",
  plagas:        "Plagas",
  areas:         "Áreas",
  OBJETIVO:      "Objetivo del tratamiento",
  CONDICION:     "Condición del vector",
}

// ─── main component ───────────────────────────────────────────────────────────

export function DeviceInspectionStep({
  executionId,
  devices,
  availableProducts,
  onDeviceInspected,
  onComplete,
  onBack,
  locationCoords,
  initialSavedData,
  initialInspectedIds,
  initialAccumulated,
}: DeviceInspectionStepProps) {
  const [currentIndex, setCurrentIndex] = useState(0)
  const [formData, setFormData] = useState<Record<string, unknown>>({})
  const [fields, setFields] = useState<DeviceFormField[]>([])
  const [loadingFields, setLoadingFields] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [offlineSaved, setOfflineSaved] = useState(false)
  const [showSecondBait, setShowSecondBait] = useState(false)

  // Progressive disclosure: track current section (1-4)
  // Section 1: PRESENCIA, Section 2: INSPECCIÓN, Section 3: CEBO, Section 4: CIERRE
  const [currentSection, setCurrentSection] = useState(1)

  // Restore saved state when navigating back from summary
  const [savedData, setSavedData] = useState<Record<string, Record<string, unknown>>>(initialSavedData ?? {})
  const [inspectedIds, setInspectedIds] = useState<Set<string>>(initialInspectedIds ?? new Set())
  const [draftSaved, setDraftSaved] = useState(false)

  const [accumulated, setAccumulated] = useState<AccumulatedMaterials>(
    initialAccumulated ?? {
      units_by_type: {},
      total_bait_grams: 0,
      adhesive_plates: 0,
      cv_plates: 0,
      uv_tubes: 0,
    }
  )

  // Track per-device materials to avoid double-counting on re-save
  const [deviceMaterialsMap, setDeviceMaterialsMap] = useState<Record<string, Partial<AccumulatedMaterials>>>({})

  // ── Load existing inspections from IndexedDB drafts on mount ───────────────
  // Only restore savedData and inspectedIds — accumulated is managed by the parent
  // to avoid double-counting when both parent and child restore from drafts.
  useEffect(() => {
    if (!executionId) return
    // If parent already provided savedData, skip — it's already restored
    if (initialSavedData && Object.keys(initialSavedData).length > 0) return
    let cancelled = false
    ;(async () => {
      try {
        const { getDraftInspections } = await import("@/lib/offline-db")
        const drafts = await getDraftInspections(executionId)
        if (cancelled || !drafts || drafts.length === 0) return

        const newSaved: Record<string, Record<string, unknown>> = {}
        const newIds = new Set<string>()

        for (const draft of drafts) {
          if (draft.deviceId.startsWith("area_") || draft.deviceId.startsWith("virtual_")) continue
          newSaved[draft.deviceId] = draft.formData
          newIds.add(draft.deviceId)
        }

        if (Object.keys(newSaved).length > 0) {
          setSavedData((prev) => ({ ...prev, ...newSaved }))
          setInspectedIds((prev) => new Set([...prev, ...newIds]))
        }
      } catch {
        // IndexedDB not available or error — ignore
      }
    })()
    return () => { cancelled = true }
  }, [executionId])

  // ── navigation: carousel ref ──────────────────────────────────────────────
  const [showAllDevices, setShowAllDevices] = useState(false)
  const carouselRef = useRef<HTMLDivElement>(null)
  const photoInputRef = useRef<HTMLInputElement>(null)

  const currentDevice = devices[currentIndex]
  // Count only inspected devices that belong to the current category
  const categoryInspectedCount = useMemo(
    () => devices.filter((d) => inspectedIds.has(d.id)).length,
    [inspectedIds, devices],
  )
  const progress = Math.round((categoryInspectedCount / devices.length) * 100)

  const getDeviceTypeId = (d: any) =>
    d?.device_type?.id ?? d?.device_types?.id ?? null
  const getDeviceTypeName = (d: any) =>
    d?.device_type?.name ?? d?.device_types?.name ?? d?.device_type_name ?? "Unidad"
  const getZoneName = (d: any) =>
    d?.location_zones?.name ?? d?.location_detail ?? d?.zone_name ?? ""

  // ── Progressive disclosure: section advancement logic ──────────────────────
  // Only for bait stations (Tubo Cebadero / Caja Cebadora)
  const isBaitStationDevice = (getDeviceTypeName(currentDevice).toLowerCase().includes("ceba") ||
    getDeviceTypeName(currentDevice).toLowerCase().includes("tubo")) && fields.some(f => f.display_group === "presencia")

  // Captura Viva devices need progressive disclosure when state is Extraviada/Bloqueada
  const deviceNameLower = getDeviceTypeName(currentDevice).toLowerCase()
  const isCapturaVivaDevice = (deviceNameLower.includes("captura viva") || deviceNameLower.includes("trampa viva")) &&
    !deviceNameLower.includes("peg") && !deviceNameLower.includes("golpe")

  // Determine which section should be visible based on form data
  const getVisibleSection = (): number => {
    if (!isBaitStationDevice && !isCapturaVivaDevice) return 99 // Show all for non-section devices

    const unidadPresente = formData["unidad_presente"]
    const esc = formData["estado_conservacion"] ?? formData["estado"]

    // ── Bait station flow ──
    if (isBaitStationDevice) {
      const motivoAusencia = formData["motivo_ausencia"]
      const estadoDisp = formData["estado_dispositivo"]
      const reponeUnidad = formData["repone_unidad"]
      const cantidadCeboGr = formData["cantidad_cebo_gr"]
      const condicionCebo = formData["condicion_cebo"]
      const porcentajeConsumo = formData["porcentaje_consumo"]
      const reponeCebo = formData["repone_cebo"]
      const unidadOperativa = formData["unidad_operativa"]

      if (unidadPresente === undefined || unidadPresente === null) return 1

      if (unidadPresente === false) {
        if (!motivoAusencia) return 2
        if (reponeUnidad === undefined || reponeUnidad === null) return 2
        if (reponeUnidad === true && (cantidadCeboGr === undefined || cantidadCeboGr === null || cantidadCeboGr === 0)) return 2
        return 4
      } else {
        if (!estadoDisp) return 2
        if (["Deteriorada", "Dañada"].includes(String(estadoDisp))) {
          if (reponeUnidad === undefined || reponeUnidad === null) return 2
        }
      }

      if (condicionCebo === undefined || condicionCebo === null) return 3
      if (condicionCebo === "Consumo normal") {
        if (!porcentajeConsumo) return 3
      }
      if (reponeCebo === undefined || reponeCebo === null) return 3
      if (reponeCebo === true && (cantidadCeboGr === undefined || cantidadCeboGr === null || cantidadCeboGr === 0)) return 3

      if (unidadOperativa === undefined || unidadOperativa === null) return 4
      return 99
    }

    // ── Captura Viva flow (progressive disclosure for all states) ──
    if (isCapturaVivaDevice) {
      // Section 1: PRESENCIA
      if (unidadPresente === undefined || unidadPresente === null) return 1

      // When NOT present: skip to section 5 (repone_unidad → observaciones)
      if (unidadPresente === false) {
        const reponeUnidad = formData["repone_unidad"]
        if (reponeUnidad === undefined || reponeUnidad === null) return 5
        return 99
      }

      // Unit IS present: Section 2 INSPECCIÓN
      if (!esc) return 2

      // Extraviada/Bloqueada: skip to section 5 (repone → operativa → obs)
      if (esc === "Extraviada" || esc === "Bloqueada") {
        const reponeUnidad = formData["repone_unidad"]
        if (reponeUnidad === undefined || reponeUnidad === null) return 5
        if (esc === "Bloqueada") {
          const unidadOperativa = formData["unidad_operativa"]
          if (unidadOperativa === undefined || unidadOperativa === null) return 5
        }
        return 99
      }

      // Sin captura: skip capture section, go to mantenimiento
      if (esc === "Sin captura") {
        return 4
      }

      // Captura: Section 3 CAPTURA
      if (esc === "Captura") {
        const cantidad = formData["cantidad_capturada"]
        const especie = formData["especie_capturada"]
        if (cantidad === undefined || cantidad === null || cantidad === 0) return 3
        if (!especie) return 3
        if (especie === "Otro") {
          const especieOtra = formData["especie_otra"]
          if (!especieOtra) return 3
        }
      }

      // Section 4: MANTENIMIENTO (trampa_reseteada, cebo, lamina)
      const reseteadaVal = formData["trampa_reseteada"]
      const ceboEnTrampa = formData["cebo_en_trampa"]
      if (reseiteadaVal === undefined || reseiteadaVal === null) return 4
      if (ceboEnTrampa === undefined || ceboEnTrampa === null) return 4
      if (ceboEnTrampa === true) {
        const tipoCebo = formData["tipo_cebo_atraccion"]
        if (!tipoCebo) return 4
        if (tipoCebo === "Otro") {
          const tipoOtro = formData["tipo_cebo_otro"]
          if (!tipoOtro) return 4
        }
      }

      // Section 5: CIERRE (operativa, observaciones)
      const unidadOperativa = formData["unidad_operativa"]
      if (unidadOperativa === undefined || unidadOperativa === null) return 5

      return 99
    }

    return 99
  }

  // Update currentSection when formData changes
  useEffect(() => {
    const newSection = getVisibleSection()
    if (newSection !== currentSection) {
      setCurrentSection(newSection)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData, isBaitStationDevice, isCapturaVivaDevice])

  // Reset section when device changes
  useEffect(() => {
    setCurrentSection(1)
  }, [currentIndex])

  // ── Debounced auto-save to IndexedDB ──────────────────────────────────────
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!executionId || !currentDevice?.id) return
    if (Object.keys(formData).length === 0) return

    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current)
    autoSaveTimerRef.current = setTimeout(async () => {
      try {
        const deviceTypeName = getDeviceTypeName(currentDevice)
        await saveDraftInspection(executionId, currentDevice.id, deviceTypeName, formData)
        setDraftSaved(true)
        setTimeout(() => setDraftSaved(false), 2000)
      } catch { /* ignore */ }
    }, 1500)

    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current)
    }
  }, [formData, executionId, currentDevice?.id])

  // ── Warn before leaving with unsaved changes ──────────────────────────────
  const hasUnsavedRef = useRef(false)
  hasUnsavedRef.current = Object.keys(formData).length > 0 && !inspectedIds.has(currentDevice?.id)

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (hasUnsavedRef.current) {
        e.preventDefault()
        e.returnValue = ""
      }
    }
    window.addEventListener("beforeunload", handler)
    return () => window.removeEventListener("beforeunload", handler)
  }, [])

  // Scroll the carousel chip into view when currentIndex changes
  useEffect(() => {
    const container = carouselRef.current
    if (!container) return
    const chip = container.querySelector<HTMLElement>(`[data-chip="${currentIndex}"]`)
    if (chip) {
      chip.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" })
    }
  }, [currentIndex])

  // Load form fields when device changes; pre-fill from savedData if available
  useEffect(() => {
    const typeId = getDeviceTypeId(currentDevice)
    if (!typeId) return
    setLoadingFields(true)
    setShowSecondBait(false)
    setSaveError(null)

    const typeName    = getDeviceTypeName(currentDevice)
    const requiresBait: boolean | undefined = currentDevice?.device_type?.requires_bait
    const serviceCategory: string = currentDevice?.device_type?.service_category || currentDevice?.device_types?.service_category || ""
    const cacheKey = `v9_${typeId || typeName}_${serviceCategory}_${requiresBait ? "bait" : "no-bait"}`

    // Try cache first, then fetch from server
    getCachedFormFields(cacheKey).catch(() => null).then((cachedFields) => {
      if (cachedFields) {
        const defaults: Record<string, unknown> = {}
        ;(cachedFields as DeviceFormField[]).forEach((f) => {
          if (f.field_type === "number") defaults[f.field_name] = 0
        })
        setFields(cachedFields as DeviceFormField[])
        const prefill = savedData[currentDevice?.id]
        setFormData(prefill ? { ...defaults, ...prefill } : defaults)
        setLoadingFields(false)
        // Refresh cache in background
        getDeviceFormFields(typeId, typeName, requiresBait).then((res) => {
          if (res.success && res.data) cacheFormFields(cacheKey, res.data).catch(() => {})
        })
        return
      }

      getDeviceFormFields(typeId, typeName, requiresBait).then((res) => {
        if (res.success && res.data) {
          const defaults: Record<string, unknown> = {}
          res.data.forEach((f) => {
            if (f.field_type === "number") defaults[f.field_name] = 0
          })
          setFields(res.data)
          cacheFormFields(cacheKey, res.data).catch(() => {})
          const prefill = savedData[currentDevice?.id]
          setFormData(prefill ? { ...defaults, ...prefill } : defaults)
        }
        setLoadingFields(false)
      })
    }).catch(() => {
      // If cache fails, just fetch from server
      getDeviceFormFields(typeId, typeName, requiresBait).then((res) => {
        if (res.success && res.data) {
          const defaults: Record<string, unknown> = {}
          res.data.forEach((f) => {
            if (f.field_type === "number") defaults[f.field_name] = 0
          })
          setFields(res.data)
          const prefill = savedData[currentDevice?.id]
          setFormData(prefill ? { ...defaults, ...prefill } : defaults)
        }
        setLoadingFields(false)
      })
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex, currentDevice?.id])

  // Auto-fill info fields (read-only display chips) when fields load
  useEffect(() => {
    if (fields.length === 0) return
    let changed = false
    const updates: Record<string, unknown> = {}
    for (const f of fields) {
      if (f.field_type === "info" && f.field_options && f.field_options.length > 0) {
        const val = f.field_options[0]
        if (formData[f.field_name] !== val) {
          updates[f.field_name] = val
          changed = true
        }
      }
    }
    if (changed) {
      setFormData((prev) => ({ ...prev, ...updates }))
    }
  }, [fields])

  const setField = useCallback(
    (fieldName: string, value: unknown) => {
      setFormData((prev) => {
        let next = { ...prev, [fieldName]: value }

  // Apply auto_triggers ONLY when the watched field changes
  // This prevents auto-triggers from overriding manual user changes
  fields.forEach((f) => {
    if (f.auto_trigger && isFieldVisible(f, next)) {
      // Extract the watched field from auto_trigger pattern (e.g., "force_true_if:porcentaje_consumo_in_50%,80%,100%")
      const autoMatch = f.auto_trigger.match(/force_(?:true|false)_if:(\w+)_/)
      if (autoMatch) {
        const watchField = autoMatch[1]
        // Only run auto-trigger if the changed field is the watched field
        if (watchField === fieldName) {
          next = applyAutoTriggers(f, prev, next)
        }
      }
    }
  })

        // When unidad_presente changes, clear all fields that belong to the opposite branch
        // so ghost data doesn't get saved.
        if (fieldName === "unidad_presente") {
          if (value === false) {
            // Clear "present" branch fields (covers all device types)
            next = {
              ...next,
              estado_conservacion: undefined,
              presenta_actividad: undefined,
              porcentaje_consumo: undefined,
              repone_cebo: undefined,
              motivo_reposicion_cebo: undefined,
              motivo_reposicion_otro: undefined,
              cantidad_cebo: undefined,
              cantidad_cebo_gr: undefined,
              cantidad_cebo_gr_1: undefined,
              gramos_cebo_1: undefined,
              unidad_operativa: undefined,
              motivo_no_operativa: undefined,
              motivo_no_operativa_otro: undefined,
              queda_operativo: undefined,
              motivo_no_operativo: undefined,
              motivo_no_operativo_otro: undefined,
              // live trap fields
              animal_capturado: undefined,
              especie_capturada: undefined,
              especie_otra: undefined,
              cantidad_capturada: undefined,
              trampa_reseteada: undefined,
              cebo_en_trampa: undefined,
              tipo_cebo_atraccion: undefined,
              // glue board fields
              estado_trampa: undefined,
              insectos_capturados: undefined,
              tipo_insecto: undefined,
              cantidad_insectos: undefined,
              cambia_tablero: undefined,
              // auto-fill Extraviada
              estado_ausente: "Extraviada",
            }
          } else if (value === true) {
            // Clear "absent" branch fields
            next = {
              ...next,
              estado_ausente: undefined,
              repone_unidad: undefined,
              repone_cebo_ausente: undefined,
              cantidad_cebo_gr_2: undefined,
            }
          }
        }

        // When repone_cebo changes to false, clear its dependent fields
        if (fieldName === "repone_cebo" && value === false) {
          next = { ...next, motivo_reposicion_cebo: undefined, motivo_reposicion_otro: undefined, cantidad_cebo: undefined, cantidad_cebo_gr: undefined, cantidad_cebo_gr_1: undefined, gramos_cebo_1: undefined }
        }

        // When repone_unidad changes to false, clear bait fields for absent unit
        if (fieldName === "repone_unidad" && value === false) {
          next = { ...next, repone_cebo_ausente: undefined, cantidad_cebo_gr_2: undefined }
        }

        // When repone_cebo_ausente changes to false, clear quantity
        if (fieldName === "repone_cebo_ausente" && value === false) {
          next = { ...next, cantidad_cebo_gr_2: undefined }
        }

        // When estado/estado_conservacion changes to Extraviada/Bloqueada, clear lamina and operativa fields
        if ((fieldName === "estado_conservacion" || fieldName === "estado") && (value === "Extraviada" || value === "Bloqueada")) {
          next = {
            ...next,
            estado_lamina: undefined,
            cantidad_laminas_usadas: undefined,
            unidad_operativa: undefined,
            motivo_no_operativa: undefined,
            motivo_no_operativa_otro: undefined,
            repone_unidad: undefined,
          }
        }

        // When estado/estado_conservacion changes AWAY from Extraviada/Bloqueada, clear repone_unidad
        if ((fieldName === "estado_conservacion" || fieldName === "estado") && value !== "Extraviada" && value !== "Bloqueada") {
          next = { ...next, repone_unidad: undefined }
        }

        // Live trap: clear capture details when no animal
        if (fieldName === "animal_capturado" && value === false) {
          next = { ...next, especie_capturada: undefined, especie_otra: undefined, cantidad_capturada: undefined }
        }

        // Live trap: clear attraction bait type when no bait replenishment
        if (fieldName === "cebo_en_trampa" && value === false) {
          next = { ...next, tipo_cebo_atraccion: undefined }
        }

        // Glue board: clear insect details when no captures
        if (fieldName === "insectos_capturados" && value === false) {
          next = { ...next, tipo_insecto: undefined, cantidad_insectos: undefined }
        }

        return next
      })
    },
    [fields],
  )

  // ── Replicate to other devices ─────────────────────────────────────────────
  const [showReplicate, setShowReplicate] = useState(false)
  const [replicateTargets, setReplicateTargets] = useState<Set<string>>(new Set())
  const [isReplicating, setIsReplicating] = useState(false)

  const currentTypeId = getDeviceTypeId(currentDevice)
  const currentCategory = currentDevice?.device_type?.service_category || currentDevice?.device_types?.service_category || ""
  const currentName = (currentDevice?.device_type?.name || currentDevice?.device_types?.name || "").toLowerCase()
  const currentIsCapture = currentName.includes("captura") || currentName.includes("trampa")

  const replicateCandidates = devices.filter((d, i) => {
    if (i === currentIndex) return false
    const dTypeId = getDeviceTypeId(d)
    // Same device type → always allow
    if (dTypeId === currentTypeId) return true
    // Same service category AND neither is a capture device → allow
    // (e.g. cebadero ↔ caja cebadora, but NOT captura viva)
    const dCategory = d?.device_type?.service_category || d?.device_types?.service_category || ""
    const dName = (d?.device_type?.name || d?.device_types?.name || "").toLowerCase()
    const dIsCapture = dName.includes("captura") || dName.includes("trampa")
    if (currentCategory && dCategory === currentCategory && !currentIsCapture && !dIsCapture) return true
    return false
  })

  async function handleReplicate() {
    if (replicateTargets.size === 0) return
    setIsReplicating(true)
    const deviceTypeName = getDeviceTypeName(currentDevice)
    const newSaved: Record<string, Record<string, unknown>> = {}
    const newInspected = new Set(inspectedIds)

    const isOffline = !navigator.onLine

    // 1. Save the CURRENT device (online or offline)
    if (isOffline) {
      await saveDraftInspection(executionId, currentDevice.id, deviceTypeName, formData)
      await queueOperation("device-inspection", "/api/services/record-inspection", {
        execution_id: executionId,
        device_id: currentDevice.id,
        device_type_name: deviceTypeName,
        custom_data: formData,
      })
    } else {
      await saveDeviceInspectionV4(executionId, currentDevice.id, deviceTypeName, formData)
    }
    newSaved[currentDevice.id] = { ...formData }
    newInspected.add(currentDevice.id)

    // Compute materials from current device formData
    const grams1Current = Number(formData["cantidad_cebo"] ?? formData["cantidad_cebo_gr"] ?? formData["cantidad_cebo_gr_1"] ?? formData["gramos_cebo_1"] ?? 0)
    const grams2Current = Number(formData["cantidad_cebo_ausente"] ?? formData["cantidad_cebo_gr_2"] ?? formData["gramos_cebo_2"] ?? 0)
    const unitReplacedCurrent = formData["repone_unidad"] === true
    const isTuvPlateCurrent = formData["cambio_placa"] === true || formData["cambio_placa_adhesiva"] === true || formData["cambio_lamina"] === true
    const isCvPlateCurrent = formData["reemplazo_lamina"] === true
    const tuvPlatesCurrent = isTuvPlateCurrent ? Number(formData["cantidad_placas"] ?? formData["cantidad_laminas_usadas"]) || 1 : 0
    const cvPlatesCurrent = isCvPlateCurrent ? Number(formData["cantidad_laminas_usadas"] ?? formData["cantidad_placas"]) || 1 : 0
    const tubesCurrent = formData["cambio_tubo"] === true ? 1 : 0

    // 2. Save each replicated device
    let totalBaitAdded = grams1Current + grams2Current
    let totalUnitsAdded = unitReplacedCurrent ? 1 : 0
    let totalTuvPlatesAdded = tuvPlatesCurrent
    let totalCvPlatesAdded = cvPlatesCurrent
    let totalTubesAdded = tubesCurrent

    for (const targetDeviceId of Array.from(replicateTargets)) {
      const target = devices.find((d) => d.id === targetDeviceId)
      if (!target) continue
      if (isOffline) {
        await saveDraftInspection(executionId, target.id, deviceTypeName, formData)
        await queueOperation("device-inspection", "/api/services/record-inspection", {
          execution_id: executionId,
          device_id: target.id,
          device_type_name: deviceTypeName,
          custom_data: formData,
        })
      } else {
        await saveDeviceInspectionV4(executionId, target.id, deviceTypeName, formData)
      }
      newSaved[target.id] = { ...formData }
      newInspected.add(target.id)

      totalBaitAdded += grams1Current + grams2Current
      totalUnitsAdded += unitReplacedCurrent ? 1 : 0
      totalTuvPlatesAdded += tuvPlatesCurrent
      totalCvPlatesAdded += cvPlatesCurrent
      totalTubesAdded += tubesCurrent
    }

    // 3. Update accumulated totals for ALL saved/replicated devices
    setAccumulated((prev) => ({
      units_by_type: {
        ...prev.units_by_type,
        [deviceTypeName]: (prev.units_by_type[deviceTypeName] ?? 0) + totalUnitsAdded,
      },
      total_bait_grams: prev.total_bait_grams + totalBaitAdded,
      adhesive_plates: prev.adhesive_plates + totalTuvPlatesAdded,
      cv_plates: prev.cv_plates + totalCvPlatesAdded,
      uv_tubes: prev.uv_tubes + totalTubesAdded,
    }))

    setSavedData((prev) => ({ ...prev, ...newSaved }))
    setInspectedIds(newInspected)
    setIsReplicating(false)
    setShowReplicate(false)
    setReplicateTargets(new Set())
    setShowAllDevices(true)
  }

  async function handleSave() {
    setIsSaving(true)
    setSaveError(null)

    // Validate required fields
    const missingRequired = fields
      .filter((f) => f.is_required && isFieldVisible(f, formData))
      .filter((f) => {
        const val = formData[f.field_name]
        if (val === undefined || val === null || val === "") return true
        if (typeof val === "string" && val.trim() === "") return true
        return false
      })

    if (missingRequired.length > 0) {
      setSaveError(`Completa los campos requeridos: ${missingRequired.map((f) => f.field_label).join(", ")}`)
      setIsSaving(false)
      return
    }

    const deviceTypeName = getDeviceTypeName(currentDevice)
    const deviceId = currentDevice.id

    // Try online save first, fallback to offline
    let savedOffline = false
    if (!navigator.onLine) {
      savedOffline = true
    } else {
      const result = await saveDeviceInspectionV4(executionId, deviceId, deviceTypeName, formData)
      if (!result.success) {
        // Server failed — save offline as fallback
        savedOffline = true
      }
    }

    if (savedOffline) {
      await saveDraftInspection(executionId, deviceId, deviceTypeName, formData)
      await queueOperation("device-inspection", "/api/services/record-inspection", {
        execution_id: executionId,
        device_id: deviceId,
        device_type_name: deviceTypeName,
        custom_data: formData,
      })
      setOfflineSaved(true)
      setTimeout(() => setOfflineSaved(false), 4000)
    }

    // Store saved data so we can pre-fill if user revisits
    setSavedData((prev) => ({ ...prev, [currentDevice.id]: { ...formData } }))
    setInspectedIds((prev) => new Set([...prev, currentDevice.id]))

    // Accumulate materials with delta tracking (avoid double-counting on re-save)
    const unitReplaced = formData["repone_unidad"] === true
    const grams1 = Number(formData["cantidad_cebo"] ?? formData["cantidad_cebo_gr"] ?? formData["cantidad_cebo_gr_1"] ?? formData["gramos_cebo_1"] ?? 0)
    const grams2 = Number(formData["cantidad_cebo_ausente"] ?? formData["cantidad_cebo_gr_2"] ?? formData["gramos_cebo_2"] ?? 0)

    // Split plates: TUV (cambio_lamina/cambio_placa/uso_laminas) vs Captura Viva (reemplazo_lamina) vs Adhesive trap (cambio_tablero)
    const isTuvPlate = formData["cambio_placa"] === true || formData["cambio_placa_adhesiva"] === true || formData["cambio_lamina"] === true || formData["uso_laminas"] === true || formData["cambio_tablero"] === true
    const isCvPlate = formData["reemplazo_lamina"] === true
    const tuvPlates = isTuvPlate ? Number(formData["cantidad_placas"] ?? formData["cantidad_laminas_usadas"] ?? formData["cantidad_producto"]) || 1 : 0
    const cvPlates = isCvPlate ? Number(formData["cantidad_laminas_usadas"] ?? formData["cantidad_placas"]) || 1 : 0
    const tubes = formData["cambio_tubo"] === true ? 1 : 0

    const newDeviceMaterials: Partial<AccumulatedMaterials> = {
      units_by_type: unitReplaced ? { [deviceTypeName]: 1 } : {},
      total_bait_grams: grams1 + grams2,
      adhesive_plates: tuvPlates,
      cv_plates: cvPlates,
      uv_tubes: tubes,
    }

    // Compute delta vs previous save for this device
    const prevDeviceMaterials = deviceMaterialsMap[currentDevice.id] || {
      units_by_type: {},
      total_bait_grams: 0,
      adhesive_plates: 0,
      cv_plates: 0,
      uv_tubes: 0,
    }

    const deltaTuvPlates = tuvPlates - (prevDeviceMaterials.adhesive_plates || 0)
    const deltaCvPlates = cvPlates - (prevDeviceMaterials.cv_plates || 0)
    const deltaTubes = tubes - (prevDeviceMaterials.uv_tubes || 0)
    const deltaGrams = (grams1 + grams2) - (prevDeviceMaterials.total_bait_grams || 0)
    const prevUnitCount = Object.values(prevDeviceMaterials.units_by_type || {}).reduce((s, v) => s + v, 0) as number
    const newUnitCount = unitReplaced ? 1 : 0
    const deltaUnits = newUnitCount - prevUnitCount

    const nextAccumulated: AccumulatedMaterials = {
      units_by_type: {
        ...accumulated.units_by_type,
        [deviceTypeName]: Math.max(0, (accumulated.units_by_type[deviceTypeName] ?? 0) + deltaUnits),
      },
      total_bait_grams: Math.max(0, accumulated.total_bait_grams + deltaGrams),
      adhesive_plates: Math.max(0, accumulated.adhesive_plates + deltaTuvPlates),
      cv_plates: Math.max(0, accumulated.cv_plates + deltaCvPlates),
      uv_tubes: Math.max(0, accumulated.uv_tubes + deltaTubes),
    }

    // Update per-device tracking
    setDeviceMaterialsMap((prev) => ({ ...prev, [currentDevice.id]: newDeviceMaterials }))
    setAccumulated(nextAccumulated)
    onDeviceInspected(currentDevice.id, newDeviceMaterials, { ...formData })

    // Don't auto-advance: let the user navigate manually or use "Continuar al siguiente paso".
    // If this was the last device, the completion button below will call onComplete.
    setIsSaving(false)
  }

  function handlePrevious() {
    if (currentIndex > 0) setCurrentIndex((i) => i - 1)
  }

  // ── render field ──────────────────────────────────────────────────────────

  function getPercentageFieldName(field: DeviceFormField): string | null {
    if (!field.field_name.startsWith("porcentaje_")) return null
    const insect = field.field_name.replace("porcentaje_", "")
    const labelMap: Record<string, string> = {
      moscas: "moscas",
      moscas_metalicas: "moscas metálicas",
      moscas_cadavericas: "moscas cadavéricas",
      drosofilas: "drosófilas",
      avispas: "avispas",
      zancudos: "zancudos",
      polillas: "polillas",
      otros_insectos: "otros insectos",
    }
    return labelMap[insect] || insect.replace(/_/g, " ")
  }

  function getPercentageWarning(): string | null {
    // Only apply to TUV insect percentage fields, not desratización porcentaje_consumo
    const TUV_INSECT_PCT = [
      "porcentaje_moscas", "porcentaje_moscas_metalicas", "porcentaje_moscas_cadavericas",
      "porcentaje_drosofilas", "porcentaje_avispas", "porcentaje_zancudos", "porcentaje_polillas",
    ]
    const pctFields = fields.filter(
      (f) => TUV_INSECT_PCT.includes(f.field_name) && isFieldVisible(f, formData)
    )
    if (pctFields.length === 0) return null

    let total = 0
    let filled = 0
    for (const f of pctFields) {
      const raw = formData[f.field_name]
      if (raw != null && raw !== "") {
        const num = Number(String(raw).replace("%", ""))
        total += num
        filled++
      }
    }

    if (filled === 0) return null
    if (filled < pctFields.length) return `Faltan ${pctFields.length - filled} porcentaje(s) por completar`
    if (total !== 100) return `Los porcentajes suman ${total}% — deben sumar 100%`
    return null
  }

  function renderField(field: DeviceFormField) {
    if (!isFieldVisible(field, formData)) return null

    const value = formData[field.field_name]
    const pctInsect = getPercentageFieldName(field)

    return (
      <div key={field.field_name} className="space-y-2">
        <div>
          <label htmlFor={`field-${field.field_name}`} className="text-sm font-semibold text-foreground">{field.field_label}</label>
          {pctInsect && (
            <p className="text-xs text-muted-foreground mt-0.5">
              ¿Qué porcentaje del total de insectos capturados corresponden a {pctInsect}?
            </p>
          )}
          {!pctInsect && field.input_hint && (
            <p className="text-xs text-muted-foreground mt-0.5">{field.input_hint}</p>
          )}
        </div>

        {field.field_type === "boolean" && (
          <BooleanButtons
            value={value === true ? true : value === false ? false : null}
            onChange={(v) => setField(field.field_name, v)}
            disabled={
              !!field.auto_trigger &&
              field.auto_trigger.startsWith("force_true_if") &&
              !field.auto_trigger.includes("force_false_if") &&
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
          <div className="flex flex-wrap gap-2" role="group" aria-labelledby={`field-${field.field_name}`}>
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
                  aria-pressed={selected}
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
            {field.field_name === "cantidad_cebo" || field.field_name === "cantidad_cebo_gr" || field.field_name === "cantidad_cebo_gr_1" || field.field_name === "gramos_cebo_1" || field.field_name === "gramos_cebo_2" ? (
              <NumberStepper
                id={`field-${field.field_name}`}
                value={Number(value ?? 0)}
                onChange={(v) => setField(field.field_name, v)}
                step={5}
                suffix="gramos"
              />
            ) : field.field_name.startsWith("moscas") ||
              ["drosofilas","avispas","zancudos_mosquitos","polillas","otros_insectos","mosquitos"].includes(field.field_name) ? (
              <NumberStepper
                id={`field-${field.field_name}`}
                value={Number(value ?? 0)}
                onChange={(v) => setField(field.field_name, v)}
                step={1}
                suffix="insectos"
              />
            ) : (
              <NumberStepper
                id={`field-${field.field_name}`}
                value={Number(value ?? 0)}
                onChange={(v) => setField(field.field_name, v)}
                step={1}
              />
            )}
          </>
        )}

        {field.field_type === "info" && field.field_options && (
          <div className="flex flex-wrap gap-2">
            {field.field_options.map((opt) => (
              <span
                key={opt}
                className="px-4 py-2 rounded-full text-sm font-medium border-2 bg-[#1b263b] text-white border-[#1b263b]"
              >
                {opt}
              </span>
            ))}
          </div>
        )}

        {field.field_type === "text" && (
          <Textarea
            id={`field-${field.field_name}`}
            value={typeof value === "string" ? value : ""}
            onChange={(e) => setField(field.field_name, e.target.value)}
            placeholder={field.input_hint ?? ""}
            rows={2}
            className="text-sm"
          />
        )}

        {field.field_type === "photo" && (
          <div className="space-y-2">
            {typeof value === "string" && value ? (
              <div className="relative rounded-lg overflow-hidden border">
                <img src={value} alt={field.field_label} className="w-full h-48 object-cover" />
                <button
                  type="button"
                  onClick={() => setField(field.field_name, null)}
                  className="absolute top-2 right-2 p-1.5 bg-red-600 text-white rounded-full hover:bg-red-700 transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-2 py-8 border-2 border-dashed rounded-lg text-muted-foreground hover:border-[#1a1a2e] hover:text-[#1a1a2e] transition-colors"
              >
                <Camera className="h-5 w-5" />
                <span className="text-sm font-medium">Tomar o seleccionar foto</span>
              </button>
            )}
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (!file) return
                const reader = new FileReader()
                reader.onload = (ev) => {
                  setField(field.field_name, ev.target?.result as string)
                }
                reader.readAsDataURL(file)
                e.target.value = ""
              }}
            />
          </div>
        )}
      </div>
    )
  }

  // ── group fields by display_group ──��──────────────────────────────────────

  // Determine which section a field belongs to (for bait stations and Captura Viva)
  const getFieldSection = (f: DeviceFormField): number => {
    const esc = formData["estado_conservacion"] ?? formData["estado"]

    // ── Captura Viva: progressive disclosure for all states ──
    if (isCapturaVivaDevice) {
      const name = f.field_name

      // Section 1: PRESENCIA
      if (name === "unidad_presente") return 1

      // Section 2: INSPECCIÓN (only when unit present)
      if (name === "estado_conservacion" || name === "estado") return 2

      // When Extraviada/Bloqueada: skip to section5
      if (esc === "Extraviada" || esc === "Bloqueada") {
        if (name === "repone_unidad") return 5
        if (name === "unidad_operativa" && esc === "Bloqueada") return 5
        if (name === "observaciones") return 99
        // Hide captura, lamina, mantenimiento fields for these states
        return 99
      }

      // When NOT present: skip to section 5
      if (formData["unidad_presente"] === false) {
        if (name === "motivo_ausencia") return 5
        if (name === "repone_unidad") return 5
        if (name === "observaciones") return 99
        return 99
      }

      // Section 3: CAPTURA (only when estado = Captura)
      if (name === "cantidad_capturada" || name === "especie_capturada" || name === "especie_otra") return 3

      // Section 4: MANTENIMIENTO (trampa_reseteada, cebo, lamina fields)
      if (name === "trampa_reseteada" || name === "cebo_en_trampa" ||
          name === "tipo_cebo_atraccion" || name === "tipo_cebo_otro" ||
          name === "estado_lamina" || name === "reemplazo_lamina" ||
          name === "cantidad_laminas_usadas") return 4

      // Section 5: CIERRE (operativa, motivo, observaciones)
      if (name === "unidad_operativa" || name === "motivo_no_operativa" ||
          name === "motivo_no_operativa_otro" || name === "repone_unidad" ||
          name === "observaciones") return 5

      return 99
    }

    // ── Bait station sections ──
    if (!isBaitStationDevice) return 99 // Show all for non-bait-station

    const group = f.display_group?.toLowerCase() ?? ""
    const name = f.field_name

    // Section 1: PRESENCIA
    if (group === "presencia") return 1

    // Section 2: INSPECCIÓN
    if (group === "inspeccion" || name === "motivo_ausencia" || name === "repone_unidad") return 2

    // Section 3: CEBO (but cantidad_cebo_gr can be in Section 2 when unit not present/damaged)
    if (group === "cebo") {
      if (name === "cantidad_cebo_gr") {
        const unidadPresente = formData["unidad_presente"]
        const estadoDisp = formData["estado_dispositivo"]
        if (unidadPresente === false || estadoDisp === "Dañada") return 2
      }
      return 3
    }

    // Section 4: CIERRE
    return 4
  }

  function renderGroupedFields() {
    const groups: Record<string, DeviceFormField[]> = {}
    fields.forEach((f) => {
      // Skip product text fields — products are selected in the summary step only
      if (f.field_name === "producto_usado" || f.field_name === "producto_utilizado" || f.field_name === "producto_cebo" || f.field_name === "producto_cebo_1") return
      const g = f.display_group ?? "otros"
      if (!groups[g]) groups[g] = []
      groups[g].push(f)
    })

    if (fields.length === 0 && !loadingFields) {
      return (
        <p className="text-sm text-muted-foreground text-center py-8">
          No hay campos configurados para este tipo de unidad.
        </p>
      )
    }

    // Compute section directly to avoid stale state race condition on load
    const activeSection = getVisibleSection()

    return Object.entries(groups).map(([group, groupFields]) => {
      const visibleFields = groupFields.filter((f) => {
        if (!isFieldVisible(f, formData)) return false
        const fieldSection = getFieldSection(f)
        return fieldSection <= activeSection
      })
      if (visibleFields.length === 0) return null

      const showGroupLabel = group !== "otros" && group !== "OTROS"

      return (
        <div key={group} className="space-y-4">
          {showGroupLabel && (
            <div className="flex items-center gap-2">
              <div className="h-px flex-1 bg-border" />
              <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground px-2">
                {GROUP_LABELS[group] ?? group}
              </span>
              <div className="h-px flex-1 bg-border" />
            </div>
          )}
          {visibleFields.map(renderField)}

          {(group === "CEBO" || group === "cebo") &&
            formData["repone_cebo"] === true &&
            !showSecondBait &&
            !deviceTypeName.toLowerCase().includes("ceba") && (
              <button
                type="button"
                onClick={() => setShowSecondBait(true)}
                className="text-xs text-[#1a1a2e] font-medium underline underline-offset-2"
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
  const hasInspectedAny = categoryInspectedCount > 0

  return (
    <div className="min-h-screen bg-background pb-8">
      {/* Header */}
      <div className="bg-[#1b263b] text-white px-4 pt-5 pb-3">
        <div className="max-w-xl mx-auto">
          <div className="flex items-center justify-between mb-2">
            {onBack && (
              <button
                type="button"
                onClick={async () => {
                  // Save draft before going back so data is not lost
                  if (Object.keys(formData).length > 0 && currentDevice?.id) {
                    try {
                      const typeName = getDeviceTypeName(currentDevice)
                      await saveDraftInspection(executionId, currentDevice.id, typeName, formData)
                    } catch { /* ignore */ }
                  }
                  onBack()
                }}
                className="flex items-center gap-1.5 text-white/70 hover:text-white text-xs mb-1 transition-colors"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Volver
              </button>
            )}
            <div>
              <p className="text-xs text-white/60 uppercase tracking-widest mb-0.5">
                {zoneName}
              </p>
              <h1 className="text-lg font-bold leading-tight">
                {deviceTypeName} #{deviceNumber}
              </h1>
            </div>
            <div className="flex items-center gap-2">
              <Badge className="bg-white/15 text-white border-white/20 text-xs">
                {currentIndex + 1} / {devices.length}
              </Badge>
              <button
                type="button"
                onClick={() => setShowAllDevices(true)}
                className="bg-white/10 hover:bg-white/20 rounded-lg p-1.5 transition-colors"
                title="Ver todas las unidades"
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Progress bar */}
          <div className="w-full bg-white/20 rounded-full h-1.5 mb-2">
            <div
              className="bg-green-400 rounded-full h-1.5 transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-white/60 text-[11px] mb-2.5 tabular-nums">
            {categoryInspectedCount} de {devices.length} completados
          </p>

          {/* Device carousel chips */}
          <div
            ref={carouselRef}
            className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide"
            style={{ scrollbarWidth: "none" }}
          >
            {devices.map((d, i) => {
              const isDone = inspectedIds.has(d.id)
              const isCurrent = i === currentIndex
              return (
                <button
                  key={d.id}
                  data-chip={i}
                  type="button"
                  onClick={() => setCurrentIndex(i)}
                  className={`flex-shrink-0 h-7 min-w-7 px-2 rounded-full text-xs font-bold transition-all flex items-center justify-center gap-0.5 ${
                    isCurrent
                      ? "bg-white text-[#1b263b] shadow"
                      : isDone
                      ? "bg-green-500/80 text-white"
                      : "bg-white/15 text-white/70"
                  }`}
                >
                  {isDone && !isCurrent ? (
                    <Check className="h-3 w-3" />
                  ) : (
                    d.device_number ?? i + 1
                  )}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Form */}
      <div className="max-w-xl mx-auto px-4 mt-5 space-y-5">
        {loadingFields ? (
          <div className="flex items-center justify-center py-20">
            <div className="h-8 w-8 border-4 border-[#3a3a5c]/30 border-t-[#3a3a5c] rounded-full animate-spin" />
          </div>
        ) : (
          <Card className="border shadow-sm">
            <CardContent className="pt-5 pb-6 space-y-5">
              {renderGroupedFields()}
              {getPercentageWarning() && (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{getPercentageWarning()}</span>
                </div>
              )}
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
            className="w-full border-dashed border-[#1a1a2e]/40 text-[#1a1a2e] hover:bg-[#1a1a2e]/5 bg-transparent"
            onClick={() => {
              setReplicateTargets(new Set())
              setShowReplicate(true)
            }}
          >
            <Copy className="h-4 w-4 mr-2" />
            Replicar estos datos a otros dispositivos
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
            className={`flex-1 font-semibold ${
              inspectedIds.has(currentDevice?.id)
                ? "bg-[#1b263b] hover:bg-[#0f1a2a] text-white"
                : "bg-[#1a1a2e] hover:bg-[#141428] text-white"
            }`}
            onClick={handleSave}
            disabled={isSaving || loadingFields}
          >
            {isSaving ? (
              <div className="h-5 w-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                <CheckCircle2 className="h-5 w-5 mr-2" />
                {inspectedIds.has(currentDevice?.id) ? "Actualizar" : "Guardar"}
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

        {/* Save status badges */}
        {offlineSaved && (
          <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-300 w-full text-center justify-center">
            Guardado localmente — se sincronizará cuando haya conexión
          </Badge>
        )}
        {draftSaved && !offlineSaved && (
          <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-300 text-xs w-full text-center justify-center">
            Borrador guardado automáticamente
          </Badge>
        )}

        {/* Continue to next step */}
        {hasInspectedAny && (
          categoryInspectedCount === devices.length ? (
            <Button
              size="lg"
              className="w-full bg-[#1a1a2e] hover:bg-[#141428] text-white font-semibold"
              onClick={() => onComplete(accumulated, savedData, inspectedIds)}
            >
              <ArrowRight className="h-5 w-5 mr-2" />
              Continuar al siguiente paso
            </Button>
          ) : (
            <button
              type="button"
              onClick={() => onComplete(accumulated, savedData, inspectedIds)}
              className="w-full flex items-center justify-center gap-1.5 py-2.5 text-sm font-medium text-gray-500 hover:text-gray-700 border border-gray-200 hover:border-gray-300 rounded-lg transition-colors"
            >
              Continuar sin terminar ({categoryInspectedCount}/{devices.length} inspeccionados)
              <ArrowRight className="h-4 w-4" />
            </button>
          )
        )}
      </div>

      {/* ── All devices sheet ── */}
      <Sheet open={showAllDevices} onOpenChange={setShowAllDevices}>
        <SheetContent side="bottom" className="h-[80vh] flex flex-col p-0">
          <SheetHeader className="px-4 pt-5 pb-3 text-left border-b">
            <SheetTitle className="text-base">Todas las unidades</SheetTitle>
            <SheetDescription className="text-sm">
              {categoryInspectedCount} de {devices.length} inspeccionadas.
              Toca una para ir directo a ella.
            </SheetDescription>
          </SheetHeader>
          <ScrollArea className="flex-1">
            <div className="px-4 py-2">
              {(() => {
                // Group devices by type name, preserving original index for navigation
                const indexed = devices.map((d, i) => ({ d, i }))
                const groups: Record<string, { d: any; i: number }[]> = {}
                indexed.forEach(({ d, i }) => {
                  const typeName = getDeviceTypeName(d)
                  if (!groups[typeName]) groups[typeName] = []
                  groups[typeName].push({ d, i })
                })
                // Sort within each group by device_number ascending
                Object.values(groups).forEach((items) =>
                  items.sort((a, b) => (a.d.device_number ?? a.i + 1) - (b.d.device_number ?? b.i + 1))
                )
                // Sort groups alphabetically
                const sortedGroupNames = Object.keys(groups).sort()

                return sortedGroupNames.map((typeName) => (
                  <div key={typeName} className="mb-4">
                    {/* Group header — not sticky to avoid overlap inside ScrollArea */}
                    <div className="pt-4 pb-1 border-b border-border/60">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {typeName}
                        <span className="ml-2 font-normal normal-case tracking-normal">
                          ({groups[typeName].filter(({ d }) => inspectedIds.has(d.id)).length}/{groups[typeName].length})
                        </span>
                      </span>
                    </div>
                    {/* Items */}
                    <div className="divide-y">
                      {groups[typeName].map(({ d, i }) => {
                        const isDone = inspectedIds.has(d.id)
                        const isCurrent = i === currentIndex
                        return (
                          <button
                            key={d.id}
                            type="button"
                            className={`w-full flex items-center gap-3 py-3 text-left transition-colors ${
                              isCurrent ? "opacity-100" : "opacity-80 hover:opacity-100"
                            }`}
                            onClick={() => {
                              setCurrentIndex(i)
                              setShowAllDevices(false)
                            }}
                          >
                            <span
                              className={`flex-shrink-0 h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold ${
                                isCurrent
                                  ? "bg-[#1b263b] text-white ring-2 ring-[#1b263b]/40"
                                  : isDone
                                  ? "bg-[#3a3a5c] text-white"
                                  : "bg-muted text-muted-foreground"
                              }`}
                            >
                              {isDone && !isCurrent ? <CheckCircle2 className="h-4 w-4" /> : (d.device_number ?? i + 1)}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium truncate">
                                {typeName} #{d.device_number ?? i + 1}
                              </p>
                              <p className="text-xs text-muted-foreground truncate">{getZoneName(d)}</p>
                            </div>
                            {isCurrent && (
                              <Badge className="bg-[#1b263b]/10 text-[#1b263b] border-[#1b263b]/20 text-[10px]">
                                Actual
                              </Badge>
                            )}
                            {isDone && !isCurrent && (
                              <Badge className="bg-[#3a3a5c]/10 text-[#1a1a2e] border-[#3a3a5c]/20 text-[10px]">
                                Lista
                              </Badge>
                            )}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))
              })()}
            </div>
          </ScrollArea>
          <div className="px-4 py-4 border-t">
            <Button
              variant="outline"
              className="w-full bg-transparent"
              onClick={() => setShowAllDevices(false)}
            >
              Cerrar
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* ── Replicate selection sheet ── */}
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
              className="text-sm font-medium text-[#1a1a2e]"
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
                const alreadyDone = inspectedIds.has(d.id)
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
                    {alreadyDone && (
                      <span className="text-[10px] text-[#1a1a2e] font-medium">Sobrescribir</span>
                    )}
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
              className="flex-1 bg-[#1a1a2e] hover:bg-[#141428] text-white font-semibold"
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
