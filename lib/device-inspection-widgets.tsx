"use client"

// Widgets y logica de formulario de inspeccion de unidades, compartidos entre
// el formulario del tecnico (app/tecnico/service/[id]/components/device-inspection-step.tsx)
// y el editor del portal administrativo (app/dashboard/services/[id]/components/edit-service-modal.tsx).
//
// Antes existian dos copias de esta logica (visibilidad condicional,
// auto-triggers, widgets) y se desincronizaban -- ver lib/device-form-conditions.ts.
// Al ser el mismo codigo, no pueden volver a separarse: si el admin corrige un
// campo, debe ver exactamente el mismo tipo de control y las mismas opciones
// que vio el tecnico en terreno.

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Plus, Minus } from "lucide-react"
import { isFieldVisible as isFieldVisibleGeneric } from "@/lib/device-form-conditions"
import type { DeviceFormField } from "@/types/service-execution"

// ─── visibilidad condicional (con las 2 excepciones dependientes de estado en memoria) ──

export function isDeviceFieldVisible(
  field: DeviceFormField,
  formData: Record<string, unknown>,
): boolean {
  const estadoDisp = formData["estado_dispositivo"]
  const reponeUnidad = formData["repone_unidad"]

  if (field.field_name === "porcentaje_consumo") {
    // "Consumo normal" se separo en "Consumo total"/"Consumo parcial" (feedback
    // de un tecnico: era ambiguo). Datos historicos guardados como "Consumo
    // normal" siguen mostrando el campo -- de lo contrario un registro viejo
    // dejaria de verse completo.
    const condicionCebo = formData["condicion_cebo"]
    return formData["unidad_presente"] === true &&
           estadoDisp !== "Dañada" &&
           (condicionCebo === "Consumo total" || condicionCebo === "Consumo parcial" || condicionCebo === "Consumo normal")
  }

  if (field.field_name === "cantidad_cebo_gr") {
    const unidadPresente = formData["unidad_presente"]
    const reponeCebo = formData["repone_cebo"]
    const reponeCeboVisible = unidadPresente === true && estadoDisp !== "Dañada"
    if (reponeCebo === true ||
        ((unidadPresente === false || estadoDisp === "Dañada") && reponeUnidad === true && !reponeCeboVisible)) {
      return true
    }
    return false
  }

  return isFieldVisibleGeneric(field, formData)
}

// ─── auto-triggers ────────────────────────────────────────────────────────────

export function getAutoTriggerWatchedField(autoTrigger: string): string | null {
  for (const pattern of autoTrigger.split("|")) {
    const trimmed = pattern.trim()
    const m =
      trimmed.match(/^force_value_if:(\w+)=/) ||
      trimmed.match(/^force_true_if:(\w+)_(?:in|includes)_/) ||
      trimmed.match(/^force_false_if:(\w+)_(?:in|includes)_/) ||
      trimmed.match(/^force_true_if:(\w+)=/) ||
      trimmed.match(/^auto_true_unless:(\w+)=/)
    if (m) return m[1]
  }
  return null
}

export function applyAutoTriggers(
  field: DeviceFormField,
  formData: Record<string, unknown>,
  newData: Record<string, unknown>,
): Record<string, unknown> {
  if (!field.auto_trigger) return newData
  const patterns = field.auto_trigger.split("|")
  let result = { ...newData }
  for (const pattern of patterns) {
    const trimmed = pattern.trim()
    const matchForceValue = trimmed.match(/^force_value_if:(\w+)=(.+):(.+)$/)
    const matchExact = trimmed.match(/^force_true_if:(\w+)=(.+)$/)
    const matchIn = trimmed.match(/^force_true_if:(\w+)_(?:in|includes)_(.+)$/)
    const matchForceFalseIn = trimmed.match(/^force_false_if:(\w+)_(?:in|includes)_(.+)$/)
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

export function setFieldWithTriggers(
  fields: DeviceFormField[],
  prev: Record<string, unknown>,
  fieldName: string,
  value: unknown,
): Record<string, unknown> {
  let next = { ...prev, [fieldName]: value }
  fields.forEach((f) => {
    if (f.auto_trigger && isDeviceFieldVisible(f, next)) {
      const watchField = getAutoTriggerWatchedField(f.auto_trigger)
      if (watchField === fieldName) {
        next = applyAutoTriggers(f, prev, next)
      }
    }
  })
  return next
}

// ─── labels de grupo ───────────────────────────────────────────────────────────

export const GROUP_LABELS: Record<string, string> = {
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

// ─── widgets ───────────────────────────────────────────────────────────────────

export function BooleanButtons({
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
            ? "bg-[#2c3e50] hover:bg-[#1e293b] text-white border-[#2c3e50]"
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

export function SelectChips({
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

export function NumberStepper({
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

// ─── renderizador de campo, compartido por tecnico y admin ─────────────────────
//
// onPhotoChange ausente => campo "photo" se muestra solo de lectura (sin
// captura de camara), pensado para el editor de administracion.

export function renderDeviceInspectionField(
  field: DeviceFormField,
  formData: Record<string, unknown>,
  setField: (fieldName: string, value: unknown) => void,
  options?: { onPhotoCapture?: (fieldName: string) => void },
) {
  if (!isDeviceFieldVisible(field, formData)) return null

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
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={value} alt={field.field_label} className="w-full h-48 object-cover rounded-lg border" />
          ) : options?.onPhotoCapture ? (
            <button
              type="button"
              onClick={() => options.onPhotoCapture?.(field.field_name)}
              className="w-full flex items-center justify-center gap-2 py-8 border-2 border-dashed rounded-lg text-muted-foreground hover:border-[#2c3e50] hover:text-[#2c3e50] transition-colors"
            >
              <span className="text-sm font-medium">Tomar o seleccionar foto</span>
            </button>
          ) : (
            <p className="text-xs text-muted-foreground">Sin foto</p>
          )}
        </div>
      )}
    </div>
  )
}

// ─── validacion de campos requeridos ────────────────────────────────────────────

export function getMissingRequiredLabels(
  fields: DeviceFormField[],
  formData: Record<string, unknown>,
): string[] {
  return fields
    .filter((f) => f.is_required && isDeviceFieldVisible(f, formData))
    .filter((f) => {
      const v = formData[f.field_name]
      return v === undefined || v === null || v === ""
    })
    .map((f) => f.field_label)
}
