"use client"

import { useState, useEffect, useMemo, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Skeleton } from "@/components/ui/skeleton"
import { ArrowLeft, Minus, Plus } from "lucide-react"
import { getDeviceFormFields, saveDeviceInspectionV4 } from "@/actions/service-execution"
import type { DeviceFormField } from "@/types/service-execution"
import { toast } from "sonner"
import { saveDraftInspection, cacheFormFields, getCachedFormFields, queueOperation } from "@/lib/offline-db"

const SECTION_LABELS: Record<string, string> = {
  tratamiento: "Datos del Tratamiento",
  plagas: "Control de Plagas",
  datos: "Datos del Servicio",
  observaciones: "Observaciones",
}

interface AreaServiceFormProps {
  executionId: string
  serviceTypeId: string
  serviceTypeCategory: string
  serviceTypeName: string
  onComplete: (formData: Record<string, unknown>) => void
  onBack?: () => void
}

// ─── boolean big button ───────────────────────────────────────────────────────

function BooleanButtons({
  value,
  onChange,
}: {
  value: boolean | null
  onChange: (v: boolean) => void
}) {
  return (
    <div className="flex gap-3">
      <Button
        type="button"
        size="lg"
        variant={value === true ? "default" : "outline"}
        className={`flex-1 h-14 text-base font-semibold ${
          value === true
            ? "bg-[#2c3e50] hover:bg-[#1e293b] text-white border-[#2c3e50]"
            : "bg-transparent border-2"
        }`}
        onClick={() => onChange(true)}
      >
        Sí
      </Button>
      <Button
        type="button"
        size="lg"
        variant={value === false ? "default" : "outline"}
        className={`flex-1 h-14 text-base font-semibold ${
          value === false
            ? "bg-[#d32f2f] hover:bg-[#b71c1c] text-white border-[#d32f2f]"
            : "bg-transparent border-2"
        }`}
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

// ─── multiselect chips ────────────────────────────────────────────────────────

function MultiselectChips({
  options,
  value,
  onChange,
}: {
  options: string[]
  value: string[]
  onChange: (v: string[]) => void
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => {
        const selected = value.includes(opt)
        return (
          <button
            key={opt}
            type="button"
            onClick={() => {
              if (selected) {
                onChange(value.filter((v) => v !== opt))
              } else {
                onChange([...value, opt])
              }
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
  )
}

// ─── main component ───────────────────────────────────────────────────────────

export function AreaServiceForm({ executionId, serviceTypeId, serviceTypeCategory, serviceTypeName, onComplete, onBack }: AreaServiceFormProps) {
  const [formFields, setFormFields] = useState<DeviceFormField[]>([])
  const [formData, setFormData] = useState<Record<string, any>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [draftSaved, setDraftSaved] = useState(false)
  const draftRestoredRef = useRef(false)

  // ── Restore draft from IndexedDB on mount ──────────────────────────────────
  useEffect(() => {
    if (!executionId || !serviceTypeCategory) return
    let cancelled = false
    ;(async () => {
      try {
        const { getDraftInspections } = await import("@/lib/offline-db")
        const virtualId = `area_${serviceTypeId}`
        const drafts = await getDraftInspections(executionId)
        if (cancelled || !drafts || drafts.length === 0) return
        const match = drafts.find((d) => d.deviceId === virtualId)
        if (match && match.formData && Object.keys(match.formData).length > 0) {
          setFormData(match.formData)
          draftRestoredRef.current = true
        }
      } catch { /* ignore */ }
    })()
    return () => { cancelled = true }
  }, [executionId, serviceTypeId, serviceTypeCategory])

  // ── Debounced auto-save to IndexedDB ──────────────────────────────────────
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const formDataRef = useRef(formData)
  formDataRef.current = formData

  useEffect(() => {
    if (!executionId || !serviceTypeCategory || loading || Object.keys(formData).length === 0) return

    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current)
    autoSaveTimerRef.current = setTimeout(async () => {
      try {
        const { saveDraftInspection } = await import("@/lib/offline-db")
        const virtualId = `area_${serviceTypeId}`
        await saveDraftInspection(executionId, virtualId, serviceTypeName || serviceTypeCategory, formData)
        setDraftSaved(true)
        setTimeout(() => setDraftSaved(false), 2000)
      } catch { /* ignore */ }
    }, 1500)

    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current)
    }
  }, [formData, executionId, serviceTypeId, serviceTypeCategory, loading])

  // ── Warn before leaving with unsaved changes ──────────────────────────────
  const hasUnsavedRef = useRef(false)
  hasUnsavedRef.current = Object.keys(formData).length > 0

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

  useEffect(() => {
    loadFields()
  }, [])

  const loadFields = async () => {
    setLoading(true)
    const cacheKey = `area_${serviceTypeCategory}`

    const cachedFields = await getCachedFormFields(cacheKey).catch(() => null)
    if (cachedFields) {
      setFormFields(cachedFields as DeviceFormField[])
      if (!draftRestoredRef.current) {
        initFormData(cachedFields as DeviceFormField[])
      }
      setLoading(false)
      getDeviceFormFields("", `${serviceTypeName || ""} ${serviceTypeCategory || ""}`, true, serviceTypeCategory).then((res) => {
        if (res.success && res.data) cacheFormFields(cacheKey, res.data).catch(() => {})
      })
      return
    }

    const result = await getDeviceFormFields("", `${serviceTypeName || ""} ${serviceTypeCategory || ""}`, true, serviceTypeCategory)
    if (result.success && result.data) {
      setFormFields(result.data)
      cacheFormFields(cacheKey, result.data).catch(() => {})
      if (!draftRestoredRef.current) {
        initFormData(result.data)
      }
    }
    setLoading(false)
  }

  const initFormData = (fields: DeviceFormField[]) => {
    const initial: Record<string, any> = {}
    for (const f of fields) {
      if (f.field_type === "number") initial[f.field_name] = 0
      else if (f.field_type === "boolean") initial[f.field_name] = false
      else if (f.field_type === "multiselect") initial[f.field_name] = []
      else initial[f.field_name] = ""
    }
    setFormData(initial)
  }

  const updateField = (name: string, value: any) => {
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const isFieldVisible = (field: DeviceFormField) => {
    if (!field.conditional_on || !field.conditional_value) return true
    if (field.conditional_value.startsWith("includes:")) {
      const target = field.conditional_value.slice(9)
      return Array.isArray(formData[field.conditional_on]) && formData[field.conditional_on].includes(target)
    }
    const actual = formData[field.conditional_on]
    const expected = field.conditional_value
    if (typeof actual === "boolean") return String(actual) === expected
    return actual === expected
  }

  const sections = useMemo(() => {
    const grouped: { key: string; label: string; fields: DeviceFormField[] }[] = []
    const seen = new Set<string>()

    for (const field of formFields) {
      if (!isFieldVisible(field)) continue
      const sectionKey = field.display_group || "__default__"
      if (seen.has(`${sectionKey}_${field.field_name}`)) continue
      seen.add(`${sectionKey}_${field.field_name}`)

      let section = grouped.find((s) => s.key === sectionKey)
      if (!section) {
        section = { key: sectionKey, label: SECTION_LABELS[sectionKey] || "", fields: [] }
        grouped.push(section)
      }
      section.fields.push(field)
    }

    return grouped
  }, [formFields, formData])

  const handleSave = async () => {
    setSaving(true)

    const missingRequired = formFields
      .filter((f) => f.is_required && isFieldVisible(f))
      .filter((f) => {
        const val = formData[f.field_name]
        if (val === undefined || val === null || val === "") return true
        if (typeof val === "string" && val.trim() === "") return true
        if (Array.isArray(val) && val.length === 0) return true
        return false
      })

    if (missingRequired.length > 0) {
      toast.error(`Completa los campos requeridos: ${missingRequired.map((f) => f.field_label).join(", ")}`)
      setSaving(false)
      return
    }

    const virtualId = `area_${serviceTypeId}`

    if (!navigator.onLine) {
      await saveDraftInspection(executionId, virtualId, serviceTypeName || serviceTypeCategory, formData)
      await queueOperation("area-inspection", "/api/services/record-inspection", {
        execution_id: executionId,
        device_id: virtualId,
        device_type_name: serviceTypeName || serviceTypeCategory,
        custom_data: formData,
      })
      toast.success("Guardado localmente — se sincronizará cuando haya conexión")
      onComplete(formData)
    } else {
      const result = await saveDeviceInspectionV4(executionId, virtualId, serviceTypeName || serviceTypeCategory, formData)
      if (result.success) {
        toast.success("Datos del servicio guardados")
        onComplete(formData)
      } else {
        await saveDraftInspection(executionId, virtualId, serviceTypeName || serviceTypeCategory, formData)
        await queueOperation("area-inspection", "/api/services/record-inspection", {
          execution_id: executionId,
          device_id: virtualId,
          device_type_name: serviceTypeName || serviceTypeCategory,
          custom_data: formData,
        })
        toast.success("Guardado localmente — se sincronizará cuando haya conexión")
        onComplete(formData)
      }
    }
    setSaving(false)
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 text-gray-600 hover:text-gray-900 text-sm mb-2 -ml-0.5 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver
        </button>
      )}

      {formFields.length === 0 ? (
        <div className="text-center py-8 space-y-3">
          <p className="text-muted-foreground">No hay campos configurados para este servicio.</p>
          {onBack && (
            <Button variant="outline" onClick={onBack}>
              Volver al listado
            </Button>
          )}
        </div>
      ) : (
        sections.map((section) => {
          if (section.fields.length === 0) return null

          return (
            <div key={section.key} className="space-y-4">
              {section.label && (
                <div className="flex items-center gap-2">
                  <div className="h-px flex-1 bg-border" />
                  <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground px-2">
                    {section.label}
                  </span>
                  <div className="h-px flex-1 bg-border" />
                </div>
              )}
              {section.fields.map((field) => {
                const value = formData[field.field_name]

                return (
                  <div key={field.id || field.field_name} className="space-y-2">
                    <div>
                      <label htmlFor={`area-field-${field.field_name}`} className="text-sm font-semibold text-foreground">{field.field_label}</label>
                      {field.input_hint && (
                        <p className="text-xs text-muted-foreground mt-0.5">{field.input_hint}</p>
                      )}
                      {field.field_name === "tiempo_reingreso_min" && (() => {
                        // El nombre del campo de metodo varia segun el tipo de
                        // tratamiento: "metodo_aplicacion" (Higienizado/
                        // Sanitizado, select de un solo valor) o "metodologia"
                        // (Desinsectación química, multiselect). Se revisan
                        // ambos por substring en vez de valores exactos, ya
                        // que las opciones tambien varian segun el tipo
                        // ("Nebulización (ULV)" vs "Nebulización ULV" vs
                        // "Fogging térmico").
                        const raw = formData["metodo_aplicacion"] ?? formData["metodologia"]
                        const valores = Array.isArray(raw) ? raw : typeof raw === "string" ? [raw] : []
                        const usaNebulizacion = valores.some((m) => {
                          const ml = String(m).toLowerCase()
                          return ml.includes("nebuliz") || ml.includes("fogging") || ml.includes("humo")
                        })
                        if (!usaNebulizacion) return null
                        return (
                          <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1.5 mt-1.5">
                            Con nebulización/fogging, considera el tiempo cerrado más el tiempo de
                            ventilación posterior antes de que el cliente pueda reingresar con normalidad.
                          </p>
                        )
                      })()}
                    </div>

                    {field.field_type === "boolean" && (
                      <BooleanButtons
                        value={value === true ? true : value === false ? false : null}
                        onChange={(v) => updateField(field.field_name, v)}
                      />
                    )}

                    {field.field_type === "select" && field.field_options && (
                      <SelectChips
                        options={field.field_options}
                        value={typeof value === "string" ? value : null}
                        onChange={(v) => updateField(field.field_name, v)}
                      />
                    )}

                    {field.field_type === "multiselect" && field.field_options && (
                      <MultiselectChips
                        options={field.field_options}
                        value={Array.isArray(value) ? value : []}
                        onChange={(v) => updateField(field.field_name, v)}
                      />
                    )}

                    {field.field_type === "number" && (
                      field.field_name === "tiempo_reingreso_min" ? (
                        <NumberStepper
                          id={`area-field-${field.field_name}`}
                          value={Number(value ?? 0)}
                          onChange={(v) => updateField(field.field_name, v)}
                          step={5}
                          suffix="minutos"
                        />
                      ) : (
                        <NumberStepper
                          id={`area-field-${field.field_name}`}
                          value={Number(value ?? 0)}
                          onChange={(v) => updateField(field.field_name, v)}
                          step={1}
                        />
                      )
                    )}

                    {field.field_type === "text" && (
                      <Textarea
                        id={`area-field-${field.field_name}`}
                        value={typeof value === "string" ? value : ""}
                        onChange={(e) => updateField(field.field_name, e.target.value)}
                        placeholder={field.input_hint ?? ""}
                        rows={2}
                        className="text-sm"
                      />
                    )}
                  </div>
                )
              })}
            </div>
          )
        })
      )}

      <div className="flex justify-between items-center pt-4 border-t gap-3">
        {draftSaved && (
          <span className="text-xs text-blue-600 font-medium">Borrador guardado</span>
        )}
        <Button onClick={handleSave} disabled={saving || loading} className="ml-auto">
          {saving ? "Guardando..." : "Guardar y Continuar"}
        </Button>
      </div>
    </div>
  )
}
