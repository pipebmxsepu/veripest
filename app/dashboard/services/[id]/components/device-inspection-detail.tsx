"use client"

import { useState } from "react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import {
  CheckCircle2,
  XCircle,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Pencil,
  MapPin,
  Loader2,
  ClipboardList,
} from "lucide-react"
import { updateDeviceInspectionAdmin, createDeviceInspectionForDevice } from "@/actions/service-execution"
import { toast } from "sonner"
import { ScrollArea } from "@/components/ui/scroll-area"
import { SERVICE_CATEGORIES } from "@/lib/import-template"

const CATEGORY_LABEL_BY_VALUE = Object.fromEntries(SERVICE_CATEGORIES.map((c) => [c.value, c.label]))
const UNCATEGORIZED = "sin_categoria"

interface DeviceInspectionDetailProps {
  inspections: any[]
  onUpdated: () => void
  // Todos los dispositivos activos de la sede (no solo los inspeccionados).
  // Si se pasa, se muestran tambien los dispositivos sin inspeccion --
  // "Todas las Unidades" en vez de solo "Unidades Inspeccionadas".
  allDevices?: any[]
  executionId?: string
}

const NOT_INSPECTED = {
  label: "Sin inspeccionar",
  icon: AlertCircle,
  className: "bg-gray-100 text-gray-500 border-gray-200",
}

const statusConfig: Record<string, { label: string; icon: any; className: string }> = {
  ok: {
    label: "Inspeccionado",
    icon: CheckCircle2,
    className: "bg-green-100 text-green-700 border-green-200",
  },
  inspected: {
    label: "Inspeccionado",
    icon: CheckCircle2,
    className: "bg-green-100 text-green-700 border-green-200",
  },
  skipped: {
    label: "Omitido",
    icon: XCircle,
    className: "bg-yellow-100 text-yellow-700 border-yellow-200",
  },
  pending: {
    label: "Pendiente",
    icon: AlertCircle,
    className: "bg-gray-100 text-gray-600 border-gray-200",
  },
}

import { fieldLabel } from "@/lib/utils/field-labels"

function FormatFieldValue({ value }: { value: unknown }) {
  if (value === null || value === undefined || value === "") return <span className="text-muted-foreground">—</span>
  if (typeof value === "boolean") return <span>{value ? "Sí" : "No"}</span>
  if (typeof value === "number") return <span>{String(value)}</span>
  if (Array.isArray(value)) {
    return (
      <div className="flex flex-wrap gap-1">
        {value.map((item, i) => (
          <span key={i} className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-[#1b263b]/10 text-[#1b263b]">
            {String(item)}
          </span>
        ))}
      </div>
    )
  }
  return <span>{String(value)}</span>
}

export function DeviceInspectionDetail({ inspections, onUpdated, allDevices, executionId }: DeviceInspectionDetailProps) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingDeviceId, setEditingDeviceId] = useState<string | null>(null)
  const [editData, setEditData] = useState<Record<string, unknown>>({})
  const [editStatus, setEditStatus] = useState<string>("ok")
  const [saving, setSaving] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)

  const showAllUnits = !!allDevices
  const title = showAllUnits ? "Todas las Unidades" : "Unidades Inspeccionadas"

  // Dispositivos de la sede que no tienen inspeccion registrada en esta
  // ejecucion -- se muestran igual, marcados como "Sin inspeccionar", para
  // que el admin pueda completarlos manualmente.
  const inspectedDeviceIds = new Set(inspections.map((i) => i.device_id).filter(Boolean))
  const uninspectedDevices = showAllUnits
    ? (allDevices || []).filter((d) => !inspectedDeviceIds.has(d.id))
    : []

  if ((!inspections || inspections.length === 0) && uninspectedDevices.length === 0) {
    return (
      <Card className="p-5">
        <div className="flex items-center gap-2 mb-1">
          <ClipboardList className="h-4 w-4 text-muted-foreground" />
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">{title}</h2>
        </div>
        <p className="text-sm text-muted-foreground mt-3">
          {showAllUnits ? "Esta sede no tiene dispositivos registrados." : "No se registraron inspecciones de dispositivos para este servicio."}
        </p>
      </Card>
    )
  }

  // Categoria de servicio de una inspeccion (dispositivo fisico o
  // tratamiento de area) o de un dispositivo sin inspeccionar -- se usa
  // para agrupar la lista de unidades por servicio (Desratizacion,
  // Higienizado, Desinsectacion, etc.) en vez de mostrarlas todas mezcladas.
  function categoryOf(item: any, isUninspectedDevice = false): string {
    if (isUninspectedDevice) return item.device_types?.service_category || UNCATEGORIZED
    if (item.area_service_type_id) return item.service_types?.category || UNCATEGORIZED
    return item.client_location_devices?.device_types?.service_category || UNCATEGORIZED
  }

  const categoryCounts = new Map<string, number>()
  for (const insp of inspections) {
    const cat = categoryOf(insp)
    categoryCounts.set(cat, (categoryCounts.get(cat) || 0) + 1)
  }
  for (const device of uninspectedDevices) {
    const cat = categoryOf(device, true)
    categoryCounts.set(cat, (categoryCounts.get(cat) || 0) + 1)
  }
  const categories = Array.from(categoryCounts.entries()).sort((a, b) => b[1] - a[1])

  const visibleInspections = selectedCategory
    ? inspections.filter((insp) => categoryOf(insp) === selectedCategory)
    : inspections
  const visibleUninspectedDevices = selectedCategory
    ? uninspectedDevices.filter((d) => categoryOf(d, true) === selectedCategory)
    : uninspectedDevices

  function toggleExpand(id: string) {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  function openEdit(inspection: any) {
    setEditingId(inspection.id)
    setEditingDeviceId(null)
    setEditStatus(inspection.status === "inspected" ? "ok" : inspection.status ?? "ok")
    setEditData({ ...(inspection.custom_data ?? {}), observaciones: inspection.observations ?? inspection.custom_data?.observaciones ?? "" })
  }

  function openEditUninspected(device: any) {
    setEditingId(null)
    setEditingDeviceId(device.id)
    setEditStatus("ok")
    setEditData({ observaciones: "" })
  }

  async function handleSave() {
    setSaving(true)
    const payload = {
      custom_data: editData,
      observations: editData.observaciones as string,
      bait_grams_used: editData.gramos_cebo_1 != null || editData.gramos_cebo_2 != null
        ? Number(editData.gramos_cebo_1 ?? 0) + Number(editData.gramos_cebo_2 ?? 0)
        : undefined,
      units_consumed: editData.repone_unidad === true ? 1 : editData.repone_unidad === false ? 0 : undefined,
      status: editStatus,
    }
    const res = editingId
      ? await updateDeviceInspectionAdmin(editingId, payload)
      : executionId && editingDeviceId
        ? await createDeviceInspectionForDevice(executionId, editingDeviceId, payload)
        : { success: false, error: "Falta el ID de la ejecución" }
    setSaving(false)
    if (res.success) {
      toast.success(editingId ? "Inspección actualizada" : "Inspección registrada")
      setEditingId(null)
      setEditingDeviceId(null)
      onUpdated()
    } else {
      toast.error(res.error || "Error al guardar")
    }
  }

  // saveDeviceInspectionV4 guarda status="ok" (ver actions/service-execution.ts),
  // nunca "inspected" -- ese valor no lo escribe nada. statusConfig ya
  // mapeaba ambos al mismo badge "Inspeccionado", pero este conteo solo
  // miraba "inspected" y por eso el encabezado siempre mostraba "0
  // completadas" aunque las filas de abajo se vieran bien.
  const inspected = inspections.filter((i) => i.status === "ok" || i.status === "inspected")
  const skipped   = inspections.filter((i) => i.status === "skipped")
  const pending   = inspections.filter((i) => i.status === "pending")

  return (
    <Card className="p-5">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <ClipboardList className="h-4 w-4 text-muted-foreground" />
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">{title}</h2>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="text-green-600 font-medium">{inspected.length} completadas</span>
          {skipped.length > 0 && <span className="text-yellow-600">{skipped.length} omitidas</span>}
          {pending.length > 0 && <span className="text-gray-500">{pending.length} pendientes</span>}
          {uninspectedDevices.length > 0 && <span className="text-gray-500">{uninspectedDevices.length} sin inspeccionar</span>}
          <span className="text-muted-foreground">/ {inspections.length + uninspectedDevices.length} total</span>
        </div>
      </div>

      {/* Filtro por servicio -- separa la lista mezclada de unidades en
          botones por categoria (Desratizacion, Higienizado, etc.) cuando
          hay mas de un servicio contratado en la orden. */}
      {categories.length > 1 && (
        <div className="flex flex-wrap gap-1.5 mb-3">
          <Button
            type="button"
            size="sm"
            variant={selectedCategory === null ? "default" : "outline"}
            className={selectedCategory === null ? "bg-[#2c3e50] hover:bg-[#1e293b] text-white h-7 text-xs" : "h-7 text-xs"}
            onClick={() => setSelectedCategory(null)}
          >
            Todas ({inspections.length + uninspectedDevices.length})
          </Button>
          {categories.map(([cat, count]) => (
            <Button
              key={cat}
              type="button"
              size="sm"
              variant={selectedCategory === cat ? "default" : "outline"}
              className={selectedCategory === cat ? "bg-[#2c3e50] hover:bg-[#1e293b] text-white h-7 text-xs" : "h-7 text-xs"}
              onClick={() => setSelectedCategory(cat)}
            >
              {CATEGORY_LABEL_BY_VALUE[cat] || "Sin categoría"} ({count})
            </Button>
          ))}
        </div>
      )}

      {/* Inspection rows */}
      <ScrollArea className={visibleInspections.length + visibleUninspectedDevices.length > 8 ? "h-[520px] pr-3" : ""}>
      <div className="space-y-2">
        {visibleInspections.map((insp) => {
          const device = insp.client_location_devices
          // Tratamientos de area (Desinsectación química / Higienizado /
          // Sanitizado) no tienen client_location_devices -- se guardan con
          // area_service_type_id en vez de device_id (ver migracion
          // 20260807000007_area_inspections_storage.sql). Antes esto
          // mostraba "#— — Dispositivo" para cualquiera de los 3.
          const isAreaTreatment = !device && insp.area_service_type_id
          const deviceNum = isAreaTreatment ? "A" : device?.device_number ?? "—"
          const deviceName = isAreaTreatment
            ? insp.service_types?.name || "Tratamiento de área"
            : device?.device_name ?? device?.device_types?.name ?? "Dispositivo"
          const zone = device?.location_zones?.name
          const location = device?.location_detail
          const cfg = statusConfig[insp.status] ?? statusConfig.pending
          const StatusIcon = cfg.icon
          const customData: Record<string, unknown> = insp.custom_data ?? {}
          const hasData = Object.keys(customData).length > 0
          const canExpand = hasData || !!insp.observations
          const isExpanded = expanded[insp.id]

          return (
            <div key={insp.id} className="border rounded-lg overflow-hidden">
              {/* Row header */}
              <div
                className="flex items-center gap-3 px-3 py-2.5 cursor-pointer hover:bg-muted/40 transition-colors"
                onClick={() => canExpand && toggleExpand(insp.id)}
              >
                <StatusIcon className={`h-4 w-4 shrink-0 ${insp.status === "ok" || insp.status === "inspected" ? "text-green-600" : insp.status === "skipped" ? "text-yellow-600" : "text-gray-400"}`} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm">#{deviceNum} — {deviceName}</span>
                    <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${cfg.className}`}>{cfg.label}</Badge>
                  </div>
                  {(zone || location) && (
                    <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                      <MapPin className="h-3 w-3 shrink-0" />
                      <span>{[zone, location].filter(Boolean).join(" · ")}</span>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {insp.bait_grams_used > 0 && (
                    <span className="text-xs text-muted-foreground">{insp.bait_grams_used}g cebo</span>
                  )}
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); openEdit(insp) }}
                    className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                    title="Editar inspección"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  {canExpand && (
                    isExpanded
                      ? <ChevronUp className="h-4 w-4 text-muted-foreground" />
                      : <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  )}
                </div>
              </div>

              {/* Expanded detail */}
              {isExpanded && canExpand && (
                <div className="border-t bg-muted/20 px-4 py-3">
                  <div className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3">
                    {Object.entries(customData)
                      .filter(([, v]) => v !== null && v !== undefined && v !== "")
                      .map(([key, value]) => (
                        <div key={key}>
                          <p className="text-[10px] text-muted-foreground uppercase tracking-wide">{fieldLabel(key)}</p>
                          <FormatFieldValue value={value} />
                        </div>
                      ))}
                  </div>
                  {insp.observations && insp.observations !== customData.observaciones && (
                    <div className="mt-3 pt-3 border-t">
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wide mb-1">Observaciones</p>
                      <p className="text-sm">{insp.observations}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}

        {visibleUninspectedDevices.map((device) => (
          <div key={device.id} className="border border-dashed rounded-lg overflow-hidden">
            <div className="flex items-center gap-3 px-3 py-2.5">
              <AlertCircle className="h-4 w-4 shrink-0 text-gray-400" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm">#{device.device_number ?? "—"} — {device.device_name ?? device.device_types?.name ?? "Dispositivo"}</span>
                  <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${NOT_INSPECTED.className}`}>{NOT_INSPECTED.label}</Badge>
                </div>
                {(device.location_zones?.name || device.location_detail) && (
                  <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                    <MapPin className="h-3 w-3 shrink-0" />
                    <span>{[device.location_zones?.name, device.location_detail].filter(Boolean).join(" · ")}</span>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => openEditUninspected(device)}
                className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                title="Registrar inspección"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
      </ScrollArea>

      {/* Edit Modal */}
      <Dialog open={!!editingId || !!editingDeviceId} onOpenChange={(open) => { if (!open) { setEditingId(null); setEditingDeviceId(null) } }}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Editar inspección</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs">Estado de la inspección</Label>
              <select
                className="w-full border rounded-md px-3 py-2 text-sm bg-background"
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value)}
              >
                <option value="ok">Inspeccionado</option>
                <option value="skipped">Omitido</option>
                <option value="pending">Pendiente</option>
              </select>
            </div>
            {Object.keys(editData).length <= 1 && (
              <p className="text-xs text-muted-foreground">
                El técnico no registró datos adicionales para esta unidad. Puedes ajustar el estado y agregar observaciones.
              </p>
            )}
            {Object.entries(editData).map(([key, value]) => {
              if (key === "observaciones") return null // handled separately below
              const isBoolean = typeof value === "boolean"
              const isNumber = typeof value === "number"
              const isArray = Array.isArray(value)
              return (
                <div key={key} className="space-y-1.5">
                  <Label className="text-xs">{fieldLabel(key)}</Label>
                  {isBoolean ? (
                    <select
                      className="w-full border rounded-md px-3 py-2 text-sm bg-background"
                      value={value ? "true" : "false"}
                      onChange={(e) => setEditData((d) => ({ ...d, [key]: e.target.value === "true" }))}
                    >
                      <option value="true">Sí</option>
                      <option value="false">No</option>
                    </select>
                  ) : isArray ? (
                    <div className="flex flex-wrap gap-1 p-2 border rounded-md bg-muted/30 min-h-[38px]">
                      {value.map((item, i) => (
                        <span key={i} className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-[#1b263b]/10 text-[#1b263b]">
                          {String(item)}
                        </span>
                      ))}
                    </div>
                  ) : isNumber ? (
                    <Input
                      type="number"
                      value={value as number}
                      onChange={(e) => setEditData((d) => ({ ...d, [key]: Number(e.target.value) }))}
                    />
                  ) : (
                    <Input
                      value={value as string}
                      onChange={(e) => setEditData((d) => ({ ...d, [key]: e.target.value }))}
                    />
                  )}
                </div>
              )
            })}
            <Separator />
            <div className="space-y-1.5">
              <Label className="text-xs">Observaciones</Label>
              <Textarea
                value={editData.observaciones as string ?? ""}
                onChange={(e) => setEditData((d) => ({ ...d, observaciones: e.target.value }))}
                rows={3}
                placeholder="Observaciones del técnico sobre esta unidad..."
              />
            </div>
          </div>
          <div className="flex gap-2 justify-end pt-2">
            <Button variant="outline" onClick={() => setEditingId(null)} disabled={saving}>
              Cancelar
            </Button>
            <Button onClick={handleSave} disabled={saving} className="bg-[#2c3e50] hover:bg-[#1e293b] text-white">
              {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Guardar cambios
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
