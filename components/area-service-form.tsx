"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { getDeviceFormFields, saveDeviceInspectionV4 } from "@/actions/service-execution"
import type { DeviceFormField } from "@/types/service-execution"
import { toast } from "sonner"
import { saveDraftInspection, cacheFormFields, getCachedFormFields, queueOperation } from "@/lib/offline-db"

interface AreaServiceFormProps {
  executionId: string
  serviceTypeCategory: string
  serviceTypeName: string
  onComplete: () => void
}

export function AreaServiceForm({ executionId, serviceTypeCategory, serviceTypeName, onComplete }: AreaServiceFormProps) {
  const [formFields, setFormFields] = useState<DeviceFormField[]>([])
  const [formData, setFormData] = useState<Record<string, any>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    loadFields()
  }, [])

  const loadFields = async () => {
    setLoading(true)
    const cacheKey = `area_${serviceTypeCategory}`

    // Try cache first
    const cachedFields = await getCachedFormFields(cacheKey).catch(() => null)
    if (cachedFields) {
      setFormFields(cachedFields as DeviceFormField[])
      const initial: Record<string, any> = {}
      for (const f of cachedFields as DeviceFormField[]) {
        if (f.field_type === "number") initial[f.field_name] = 0
        else if (f.field_type === "boolean") initial[f.field_name] = false
        else if (f.field_type === "multiselect") initial[f.field_name] = []
        else initial[f.field_name] = ""
      }
      setFormData(initial)
      setLoading(false)
      // Refresh cache in background
      getDeviceFormFields("", `${serviceTypeName || ""} ${serviceTypeCategory || ""}`, true, serviceTypeCategory).then((res) => {
        if (res.success && res.data) cacheFormFields(cacheKey, res.data).catch(() => {})
      })
      return
    }

    const result = await getDeviceFormFields("", `${serviceTypeName || ""} ${serviceTypeCategory || ""}`, true, serviceTypeCategory)
    if (result.success && result.data) {
      setFormFields(result.data)
      cacheFormFields(cacheKey, result.data).catch(() => {})
      const initial: Record<string, any> = {}
      for (const f of result.data) {
        if (f.field_type === "number") initial[f.field_name] = 0
        else if (f.field_type === "boolean") initial[f.field_name] = false
        else if (f.field_type === "multiselect") initial[f.field_name] = []
        else initial[f.field_name] = ""
      }
      setFormData(initial)
    }
    setLoading(false)
  }

  const updateField = (name: string, value: any) => {
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleSave = async () => {
    setSaving(true)

    // Validate required fields
    const missingRequired = formFields
      .filter((f) => f.is_required)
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

    const virtualId = `area_${executionId}_${serviceTypeCategory}`

    // Try online save, fallback to offline
    if (!navigator.onLine) {
      await saveDraftInspection(executionId, virtualId, serviceTypeName || serviceTypeCategory, formData)
      await queueOperation("area-inspection", "/api/services/record-inspection", {
        execution_id: executionId,
        device_id: virtualId,
        device_type_name: serviceTypeName || serviceTypeCategory,
        custom_data: formData,
      })
      toast.success("Guardado localmente — se sincronizará cuando haya conexión")
      onComplete()
    } else {
      const result = await saveDeviceInspectionV4(executionId, virtualId, serviceTypeName || serviceTypeCategory, formData)
      if (result.success) {
        toast.success("Datos del servicio guardados")
        onComplete()
      } else {
        // Server failed — save offline as fallback
        await saveDraftInspection(executionId, virtualId, serviceTypeName || serviceTypeCategory, formData)
        await queueOperation("area-inspection", "/api/services/record-inspection", {
          execution_id: executionId,
          device_id: virtualId,
          device_type_name: serviceTypeName || serviceTypeCategory,
          custom_data: formData,
        })
        toast.success("Guardado localmente — se sincronizará cuando haya conexión")
        onComplete()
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
      {formFields.length === 0 ? (
        <p className="text-muted-foreground text-center py-8">No hay campos configurados para este servicio.</p>
      ) : (
        formFields.map((field) => {
          const value = formData[field.field_name] ?? ""
          const conditional = field.conditional_on && field.conditional_value
            ? field.conditional_value.startsWith("includes:")
              ? (Array.isArray(formData[field.conditional_on]) && formData[field.conditional_on].includes(field.conditional_value.slice(9)))
              : formData[field.conditional_on] === field.conditional_value
            : true
          if (field.conditional_on && !conditional) return null

          return (
            <div key={field.id || field.field_name} className="space-y-2">
              <Label htmlFor={field.field_name}>
                {field.field_label}
                {field.is_required && <span className="text-destructive ml-1">*</span>}
              </Label>

              {field.field_type === "text" ? (
                <Textarea
                  id={field.field_name}
                  value={value as string}
                  onChange={(e) => updateField(field.field_name, e.target.value)}
                  rows={2}
                />
              ) : field.field_type === "number" ? (
                <Input
                  id={field.field_name}
                  type="number"
                  value={value as number}
                  onChange={(e) => updateField(field.field_name, Number(e.target.value))}
                />
              ) : field.field_type === "boolean" ? (
                <div className="flex items-center gap-2">
                  <Checkbox
                    id={field.field_name}
                    checked={!!value}
                    onCheckedChange={(checked) => updateField(field.field_name, !!checked)}
                  />
                  <Label htmlFor={field.field_name}>{field.field_label}</Label>
                </div>
              ) : field.field_type === "select" && field.field_options ? (
                <Select
                  value={value as string}
                  onValueChange={(v) => updateField(field.field_name, v)}
                >
                  <SelectTrigger id={field.field_name}>
                    <SelectValue placeholder={`Seleccionar ${field.field_label.toLowerCase()}...`} />
                  </SelectTrigger>
                  <SelectContent>
                    {field.field_options.map((opt) => (
                      <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : field.field_type === "multiselect" && field.field_options ? (
                <div className="space-y-1">
                  {field.field_options.map((opt) => (
                    <label key={opt} className="flex items-center gap-2 p-2 rounded border hover:bg-muted/50 cursor-pointer">
                      <Checkbox
                        checked={Array.isArray(value) && value.includes(opt)}
                        onCheckedChange={(checked) => {
                          const arr = Array.isArray(value) ? [...value] : []
                          if (checked) arr.push(opt); else { const i = arr.indexOf(opt); if (i >= 0) arr.splice(i, 1) }
                          updateField(field.field_name, arr)
                        }}
                      />
                      <span className="text-sm">{opt}</span>
                    </label>
                  ))}
                </div>
              ) : field.field_type === "info" ? (
                <p className="text-sm text-muted-foreground">{field.field_label}</p>
              ) : (
                <Input
                  id={field.field_name}
                  value={value as string}
                  onChange={(e) => updateField(field.field_name, e.target.value)}
                />
              )}
            </div>
          )
        })
      )}

      <div className="flex justify-end pt-4 border-t">
        <Button onClick={handleSave} disabled={saving || loading}>
          {saving ? "Guardando..." : "Guardar y Continuar"}
        </Button>
      </div>
    </div>
  )
}
