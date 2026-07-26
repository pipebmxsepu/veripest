"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  Plus,
  Minus,
  Copy,
  X,
  List,
  ArrowRight,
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

interface DeviceInspectionStepProps {
  executionId: string
  devices: any[]
  availableProducts: any[]
  onDeviceInspected: (deviceId: string, materials: Partial<AccumulatedMaterials>) => void
  onComplete: (materials: AccumulatedMaterials, savedData: Record<string, Record<string, unknown>>, inspectedIds: Set<string>) => void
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
  if (!field.conditional_on) return true
  const depValue = formData[field.conditional_on]

  // "any" means: show once the dependency has been answered (true, false, or a string)
  if (field.conditional_value === "any") return depValue !== undefined && depValue !== null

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

// ─── product selector for per-inspection tracking ────────────────────────────

function ProductSelect({
  label,
  products,
  selectedProductId,
  onChange,
  serviceCategory,
}: {
  label: string
  products: any[]
  selectedProductId: string | null
  onChange: (productId: string | null) => void
  serviceCategory?: string
}) {
  // Filter by service_category: NULL = all, otherwise must match
  const filtered = serviceCategory
    ? products.filter((p) => {
        const productCat = (p.product?.service_category || "").toLowerCase()
        if (!productCat) return true
        const normalizeCat = (c: string) => {
          if (c.includes("desrat")) return "desratizacion"
          if (c.includes("desinsect")) return "desinsectacion"
          if (c.includes("higieniz") || c.includes("higienizado")) return "higienizacion"
          if (c.includes("sanitiz") || c.includes("sanitizado")) return "sanitizacion"
          return c
        }
        return normalizeCat(productCat) === normalizeCat(serviceCategory.toLowerCase())
      })
    : products

  if (filtered.length === 0 && !selectedProductId) return null
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <Select
        value={selectedProductId ?? ""}
        onValueChange={(val) => onChange(val || null)}
      >
        <SelectTrigger className="text-sm h-11">
          <SelectValue placeholder="Seleccionar producto de bodega" />
        </SelectTrigger>
        <SelectContent>
          {filtered.map((p) => (
            <SelectItem key={p.id} value={p.id} className="text-sm">
              {p.product?.name ?? p.name} — {p.current_stock ?? p.technician_stock ?? 0} {p.product?.application_unit ?? p.application_unit ?? "un"}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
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

  // Restore saved state when navigating back from summary
  const [savedData, setSavedData] = useState<Record<string, Record<string, unknown>>>(initialSavedData ?? {})
  const [inspectedIds, setInspectedIds] = useState<Set<string>>(initialInspectedIds ?? new Set())

  const [accumulated, setAccumulated] = useState<AccumulatedMaterials>(
    initialAccumulated ?? {
      units_by_type: {},
      total_bait_grams: 0,
      adhesive_plates: 0,
      uv_tubes: 0,
      product_usages: [],
    }
  )

  // ── navigation: carousel ref ──────────────────────────────────────────────
  const [showAllDevices, setShowAllDevices] = useState(false)
  const carouselRef = useRef<HTMLDivElement>(null)

  const currentDevice = devices[currentIndex]
  const progress = Math.round(((inspectedIds.size) / devices.length) * 100)

  const getDeviceTypeId = (d: any) =>
    d?.device_type?.id ?? d?.device_types?.id ?? null
  const getDeviceTypeName = (d: any) =>
    d?.device_type?.name ?? d?.device_types?.name ?? d?.device_type_name ?? "Unidad"
  const getZoneName = (d: any) =>
    d?.location_zones?.name ?? d?.location_detail ?? d?.zone_name ?? ""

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
    const cacheKey = `${typeId || typeName}_${serviceCategory}_${requiresBait ? "bait" : "no-bait"}`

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
              cantidad_cebo_gr_1: undefined,
              unidad_operativa: undefined,
              motivo_no_operativa: undefined,
              motivo_no_operativa_otro: undefined,
              queda_operativo: undefined,
              motivo_no_operativo: undefined,
              motivo_no_operativo_otro: undefined,
              // product fields for present branch
              producto_cebo_id: undefined,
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
              // plate/tube product fields
              producto_placa_id: undefined,
              producto_tubo_id: undefined,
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
              cantidad_cebo_ausente: undefined,
              // product fields for absent branch
              producto_unidad_id: undefined,
              producto_cebo_ausente_id: undefined,
            }
          }
        }

        // When repone_cebo changes to false, clear its dependent fields
        if (fieldName === "repone_cebo" && value === false) {
          next = { ...next, motivo_reposicion_cebo: undefined, motivo_reposicion_otro: undefined, cantidad_cebo_gr_1: undefined, producto_cebo_id: undefined }
        }

        // When repone_unidad changes to false, clear bait fields for absent unit
        if (fieldName === "repone_unidad" && value === false) {
          next = { ...next, repone_cebo_ausente: undefined, cantidad_cebo_ausente: undefined, producto_unidad_id: undefined, producto_cebo_ausente_id: undefined }
        }

        // When repone_cebo_ausente changes to false, clear quantity
        if (fieldName === "repone_cebo_ausente" && value === false) {
          next = { ...next, cantidad_cebo_ausente: undefined, producto_cebo_ausente_id: undefined }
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

        // Clear product IDs when plate/tube change is rejected
        if (fieldName === "cambio_placa" && value === false) {
          next = { ...next, producto_placa_id: undefined }
        }
        if (fieldName === "cambio_placa_adhesiva" && value === false) {
          next = { ...next, producto_placa_id: undefined }
        }
        if (fieldName === "cambio_tubo" && value === false) {
          next = { ...next, producto_tubo_id: undefined }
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

  // ── Replicate to other devices ─────────────────────────────────────────────
  const [showReplicate, setShowReplicate] = useState(false)
  const [replicateTargets, setReplicateTargets] = useState<Set<string>>(new Set())
  const [isReplicating, setIsReplicating] = useState(false)

  const currentTypeId = getDeviceTypeId(currentDevice)
  const currentCategory = currentDevice?.device_type?.service_category || currentDevice?.device_types?.service_category || ""
  const replicateCandidates = devices.filter((d, i) => {
    if (i === currentIndex) return false
    // Allow replicate to same type OR same service category (e.g. all desratización bait devices)
    if (getDeviceTypeId(d) === currentTypeId) return true
    const dCategory = d?.device_type?.service_category || d?.device_types?.service_category || ""
    if (currentCategory && dCategory === currentCategory) return true
    return false
  })

  async function handleReplicate() {
    if (replicateTargets.size === 0) return
    setIsReplicating(true)
    const deviceTypeName = getDeviceTypeName(currentDevice)
    const newSaved: Record<string, Record<string, unknown>> = {}
    const newInspected = new Set(inspectedIds)

    // 1. Auto-save the CURRENT device first so it's also persisted
    await saveDeviceInspectionV4(executionId, currentDevice.id, deviceTypeName, formData)
    newSaved[currentDevice.id] = { ...formData }
    newInspected.add(currentDevice.id)

    // Compute materials from current device formData
    const grams1Current = Number(formData["cantidad_cebo_gr_1"] ?? formData["gramos_cebo_1"] ?? 0)
    const grams2Current = Number(formData["cantidad_cebo_ausente"] ?? formData["gramos_cebo_2"] ?? 0)
    const unitReplacedCurrent = formData["repone_unidad"] === true
    const platesCurrent = formData["cambio_placa"] === true || formData["cambio_placa_adhesiva"] === true ? 1 : 0
    const tubesCurrent = formData["cambio_tubo"] === true ? 1 : 0

    // 2. Save each replicated device and accumulate
    let totalBaitAdded = grams1Current + grams2Current
    let totalUnitsAdded = unitReplacedCurrent ? 1 : 0
    let totalPlatesAdded = platesCurrent
    let totalTubesAdded = tubesCurrent

    for (const targetDeviceId of Array.from(replicateTargets)) {
      const target = devices.find((d) => d.id === targetDeviceId)
      if (!target) continue
      await saveDeviceInspectionV4(executionId, target.id, deviceTypeName, formData)
      newSaved[target.id] = { ...formData }
      newInspected.add(target.id)

      // Accumulate the same materials for each replicated device
      totalBaitAdded += grams1Current + grams2Current
      totalUnitsAdded += unitReplacedCurrent ? 1 : 0
      totalPlatesAdded += platesCurrent
      totalTubesAdded += tubesCurrent
    }

    // 3. Update accumulated totals for ALL saved/replicated devices
    // Extract product usage from current formData
    const replicateProductUsages = [...(accumulated.product_usages ?? [])]
    const replicateCount = Array.from(replicateTargets).length + 1 // +1 for current device

    // Bait product (present unit)
    if (formData["repone_cebo"] === true && formData["producto_cebo_id"]) {
      const product = availableProducts.find((p) => p.id === formData["producto_cebo_id"])
      if (product) {
        replicateProductUsages.push({
          product_id: product.product?.id ?? product.id,
          product_name: product.product?.name ?? product.name,
          quantity: grams1Current * replicateCount,
          unit: "gr",
          material_type: "bait",
        })
      }
    }

    // Unit replacement product
    if (unitReplacedCurrent && formData["producto_unidad_id"]) {
      const product = availableProducts.find((p) => p.id === formData["producto_unidad_id"])
      if (product) {
        replicateProductUsages.push({
          product_id: product.product?.id ?? product.id,
          product_name: product.product?.name ?? product.name,
          quantity: replicateCount,
          unit: "u",
          material_type: "unit",
        })
      }
    }

    // Bait for absent unit
    if (formData["repone_cebo_ausente"] === true && formData["producto_cebo_ausente_id"]) {
      const gramsAbsentCurrent = Number(formData["cantidad_cebo_ausente"] ?? 0)
      const product = availableProducts.find((p) => p.id === formData["producto_cebo_ausente_id"])
      if (product && gramsAbsentCurrent > 0) {
        replicateProductUsages.push({
          product_id: product.product?.id ?? product.id,
          product_name: product.product?.name ?? product.name,
          quantity: gramsAbsentCurrent * replicateCount,
          unit: "gr",
          material_type: "bait",
        })
      }
    }

    // Adhesive plate product
    if (platesCurrent > 0 && formData["producto_placa_id"]) {
      const product = availableProducts.find((p) => p.id === formData["producto_placa_id"])
      if (product) {
        replicateProductUsages.push({
          product_id: product.product?.id ?? product.id,
          product_name: product.product?.name ?? product.name,
          quantity: platesCurrent * replicateCount,
          unit: "u",
          material_type: "plate",
        })
      }
    }

    // UV tube product
    if (tubesCurrent > 0 && formData["producto_tubo_id"]) {
      const product = availableProducts.find((p) => p.id === formData["producto_tubo_id"])
      if (product) {
        replicateProductUsages.push({
          product_id: product.product?.id ?? product.id,
          product_name: product.product?.name ?? product.name,
          quantity: tubesCurrent * replicateCount,
          unit: "u",
          material_type: "tube",
        })
      }
    }

    setAccumulated((prev) => ({
      units_by_type: {
        ...prev.units_by_type,
        [deviceTypeName]: (prev.units_by_type[deviceTypeName] ?? 0) + totalUnitsAdded,
      },
      total_bait_grams: prev.total_bait_grams + totalBaitAdded,
      adhesive_plates: prev.adhesive_plates + totalPlatesAdded,
      uv_tubes: prev.uv_tubes + totalTubesAdded,
      product_usages: replicateProductUsages,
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

    // Accumulate materials
    const unitReplaced = formData["repone_unidad"] === true
    const grams1 = Number(formData["cantidad_cebo_gr_1"] ?? formData["gramos_cebo_1"] ?? 0)
    const grams2 = Number(formData["gramos_cebo_2"] ?? 0)
    const plates = formData["cambio_placa"] === true || formData["cambio_placa_adhesiva"] === true ? 1 : 0
    const tubes = formData["cambio_tubo"] === true ? 1 : 0

    // Extract product usage from formData
    const newProductUsages = [...(accumulated.product_usages ?? [])]

    // Bait product (present unit)
    if (formData["repone_cebo"] === true && formData["producto_cebo_id"]) {
      const product = availableProducts.find((p) => p.id === formData["producto_cebo_id"])
      if (product) {
        newProductUsages.push({
          product_id: product.product?.id ?? product.id,
          product_name: product.product?.name ?? product.name,
          quantity: grams1,
          unit: "gr",
          material_type: "bait",
        })
      }
    }

    // Unit replacement product (absent unit)
    if (unitReplaced && formData["producto_unidad_id"]) {
      const product = availableProducts.find((p) => p.id === formData["producto_unidad_id"])
      if (product) {
        newProductUsages.push({
          product_id: product.product?.id ?? product.id,
          product_name: product.product?.name ?? product.name,
          quantity: 1,
          unit: "u",
          material_type: "unit",
        })
      }
    }

    // Bait product for absent unit
    if (formData["repone_cebo_ausente"] === true && formData["producto_cebo_ausente_id"]) {
      const gramsAbsent = Number(formData["cantidad_cebo_ausente"] ?? 0)
      const product = availableProducts.find((p) => p.id === formData["producto_cebo_ausente_id"])
      if (product && gramsAbsent > 0) {
        newProductUsages.push({
          product_id: product.product?.id ?? product.id,
          product_name: product.product?.name ?? product.name,
          quantity: gramsAbsent,
          unit: "gr",
          material_type: "bait",
        })
      }
    }

    // Adhesive plate product
    if (plates > 0 && formData["producto_placa_id"]) {
      const product = availableProducts.find((p) => p.id === formData["producto_placa_id"])
      if (product) {
        newProductUsages.push({
          product_id: product.product?.id ?? product.id,
          product_name: product.product?.name ?? product.name,
          quantity: plates,
          unit: "u",
          material_type: "plate",
        })
      }
    }

    // UV tube product
    if (tubes > 0 && formData["producto_tubo_id"]) {
      const product = availableProducts.find((p) => p.id === formData["producto_tubo_id"])
      if (product) {
        newProductUsages.push({
          product_id: product.product?.id ?? product.id,
          product_name: product.product?.name ?? product.name,
          quantity: tubes,
          unit: "u",
          material_type: "tube",
        })
      }
    }

    const deviceMaterials: Partial<AccumulatedMaterials> = {
      units_by_type: unitReplaced ? { [deviceTypeName]: 1 } : {},
      total_bait_grams: grams1 + grams2,
      adhesive_plates: plates,
      uv_tubes: tubes,
    }

    const nextAccumulated: AccumulatedMaterials = {
      units_by_type: {
        ...accumulated.units_by_type,
        [deviceTypeName]: (accumulated.units_by_type[deviceTypeName] ?? 0) + (unitReplaced ? 1 : 0),
      },
      total_bait_grams: accumulated.total_bait_grams + grams1 + grams2,
      adhesive_plates: accumulated.adhesive_plates + plates,
      uv_tubes: accumulated.uv_tubes + tubes,
      product_usages: newProductUsages,
    }

    setAccumulated(nextAccumulated)
    onDeviceInspected(currentDevice.id, deviceMaterials)

    // Don't auto-advance: let the user navigate manually or use "Continuar al siguiente paso".
    // If this was the last device, the completion button below will call onComplete.
    setIsSaving(false)
  }

  function handlePrevious() {
    if (currentIndex > 0) setCurrentIndex((i) => i - 1)
  }

  // ── render field ──────────────────────────────────────────────────────────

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
            {field.field_name === "cantidad_cebo_gr_1" || field.field_name === "gramos_cebo_1" || field.field_name === "gramos_cebo_2" ? (
              <NumberStepper
                value={Number(value ?? 0)}
                onChange={(v) => setField(field.field_name, v)}
                step={5}
                suffix="gramos"
              />
            ) : field.field_name.startsWith("moscas") ||
              ["drosofilas","avispas","zancudos_mosquitos","polillas","otros_insectos","mosquitos"].includes(field.field_name) ? (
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

        {field.field_type === "info" && field.field_options && (
          // Read-only display chip — auto-fills the value in formData
          <div className="flex flex-wrap gap-2">
            {field.field_options.map((opt) => {
              // Auto-fill on first render
              if (formData[field.field_name] !== opt) {
                setTimeout(() => setField(field.field_name, opt), 0)
              }
              return (
                <span
                  key={opt}
                  className="px-4 py-2 rounded-full text-sm font-medium border-2 bg-[#1b263b] text-white border-[#1b263b]"
                >
                  {opt}
                </span>
              )
            })}
          </div>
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

  // ── group fields by display_group ──��──────────────────────────────────────

  function renderGroupedFields() {
    const groups: Record<string, DeviceFormField[]> = {}
    fields.forEach((f) => {
      // Skip product-related fields — products are selected in the summary step only
      if (f.field_name === "producto_utilizado") return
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

    return Object.entries(groups).map(([group, groupFields]) => {
      const visibleFields = groupFields.filter((f) => isFieldVisible(f, formData))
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
            formData["repone_cebo"] === true && (
              <ProductSelect
                label="Producto de cebo utilizado"
                products={availableProducts}
                selectedProductId={formData["producto_cebo_id"] as string | null}
                onChange={(id) => setField("producto_cebo_id", id)}
                serviceCategory={currentCategory}
              />
            )}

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
  const hasInspectedAny = inspectedIds.size > 0

  return (
    <div className="min-h-screen bg-background pb-8">
      {/* Header */}
      <div className="bg-[#1b263b] text-white px-4 pt-5 pb-3">
        <div className="max-w-xl mx-auto">
          <div className="flex items-center justify-between mb-2">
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
          <div className="w-full bg-white/20 rounded-full h-1.5 mb-3">
            <div
              className="bg-[#52b788] rounded-full h-1.5 transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>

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
                  className={`flex-shrink-0 h-7 min-w-7 px-2 rounded-full text-xs font-bold transition-all ${
                    isCurrent
                      ? "bg-white text-[#1b263b] shadow"
                      : isDone
                      ? "bg-[#52b788] text-white"
                      : "bg-white/15 text-white/70"
                  }`}
                >
                  {d.device_number ?? i + 1}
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
            <div className="h-8 w-8 border-4 border-[#52b788]/30 border-t-[#52b788] rounded-full animate-spin" />
          </div>
        ) : (
          <Card className="border shadow-sm">
            <CardContent className="pt-5 pb-6 space-y-5">
              {renderGroupedFields()}
            </CardContent>
          </Card>
        )}

        {/* ── Product selectors for non-bait materials (unit, plate, tube) ── */}
        {!loadingFields && (
          <>
            {formData["repone_unidad"] === true && (
              <Card className="border shadow-sm border-[#2d6a4f]/30">
                <CardContent className="pt-4 pb-4 space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#2d6a4f]">
                    Producto — Unidad de reemplazo
                  </p>
                  <ProductSelect
                    label="Producto utilizado"
                    products={availableProducts}
                    selectedProductId={formData["producto_unidad_id"] as string | null}
                    onChange={(id) => setField("producto_unidad_id", id)}
                    serviceCategory={currentCategory}
                  />
                </CardContent>
              </Card>
            )}

            {formData["repone_cebo_ausente"] === true && (
              <Card className="border shadow-sm border-[#2d6a4f]/30">
                <CardContent className="pt-4 pb-4 space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#2d6a4f]">
                    Producto — Cebo para unidad ausente
                  </p>
                  <ProductSelect
                    label="Producto de cebo"
                    products={availableProducts}
                    selectedProductId={formData["producto_cebo_ausente_id"] as string | null}
                    onChange={(id) => setField("producto_cebo_ausente_id", id)}
                    serviceCategory={currentCategory}
                  />
                </CardContent>
              </Card>
            )}

            {(formData["cambio_placa"] === true || formData["cambio_placa_adhesiva"] === true) && (
              <Card className="border shadow-sm border-[#2d6a4f]/30">
                <CardContent className="pt-4 pb-4 space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#2d6a4f]">
                    Producto — Lámina / placa adhesiva
                  </p>
                  <ProductSelect
                    label="Producto utilizado"
                    products={availableProducts}
                    selectedProductId={formData["producto_placa_id"] as string | null}
                    onChange={(id) => setField("producto_placa_id", id)}
                    serviceCategory="desinsectacion"
                  />
                </CardContent>
              </Card>
            )}

            {formData["cambio_tubo"] === true && (
              <Card className="border shadow-sm border-[#2d6a4f]/30">
                <CardContent className="pt-4 pb-4 space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#2d6a4f]">
                    Producto — Tubo UV
                  </p>
                  <ProductSelect
                    label="Producto utilizado"
                    products={availableProducts}
                    selectedProductId={formData["producto_tubo_id"] as string | null}
                    onChange={(id) => setField("producto_tubo_id", id)}
                    serviceCategory="desinsectacion"
                  />
                </CardContent>
              </Card>
            )}
          </>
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
                : "bg-[#2d6a4f] hover:bg-[#1b4332] text-white"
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

          {offlineSaved && (
            <div className="w-full text-center">
              <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-300">
                Guardado localmente — se sincronizará cuando haya conexión
              </Badge>
            </div>
          )}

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

        {/* Continue to next step */}
        {hasInspectedAny && (
          inspectedIds.size === devices.length ? (
            <Button
              size="lg"
              className="w-full bg-[#2d6a4f] hover:bg-[#1b4332] text-white font-semibold"
              onClick={() => onComplete(accumulated, savedData, inspectedIds)}
            >
              <ArrowRight className="h-5 w-5 mr-2" />
              Continuar al siguiente paso
            </Button>
          ) : (
            <button
              type="button"
              onClick={() => onComplete(accumulated, savedData, inspectedIds)}
              className="w-full flex items-center justify-center gap-1.5 py-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              Continuar sin terminar ({inspectedIds.size}/{devices.length} listas)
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
              {inspectedIds.size} de {devices.length} inspeccionadas.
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
                                  ? "bg-[#52b788] text-white"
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
                              <Badge className="bg-[#52b788]/10 text-[#2d6a4f] border-[#52b788]/20 text-[10px]">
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
                      <span className="text-[10px] text-[#2d6a4f] font-medium">Sobrescribir</span>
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
