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
import { updateDeviceInspectionAdmin, createDeviceInspectionForDevice, getDeviceFormFields } from "@/actions/service-execution"
import { toast } from "sonner"
import { ScrollArea } from "@/components/ui/scroll-area"
import { SERVICE_CATEGORIES } from "@/lib/import-template"
import { renderDeviceInspectionField, GROUP_LABELS, setFieldWithTriggers } from "@/lib/device-inspection-widgets"
import type { DeviceFormField } from "@/types/service-execution"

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

// Estado visual de una unidad para la grilla -- normaliza los distintos
// campos "estado"/"estado_dispositivo" que cada tipo de dispositivo usa
// (Trampa: Intacta/Disparada/Dañada; Estacion: Buena/Deteriorada/Dañada;
// Lamina: Buena/Con polvo/Saturada; Captura: Sin captura/Captura...) a un
// solo glosario de 5 colores. "Actividad" es informativo (algo paso), no
// necesariamente un problema -- por eso queda separado de "dañado".
type VisualStatus = "buen_estado" | "danado" | "atencion" | "actividad" | "sin_inspeccionar"

const GOOD_VALUES = new Set(["buena", "bien", "intacta", "sin captura"])
const BAD_VALUES = new Set(["dañada", "danada", "deteriorada", "mal estado", "extraviada", "bloqueada", "con fallas"])
const ATTENTION_VALUES = new Set(["saturada", "con polvo", "con suciedad", "con insectos", "mojada"])
const ACTIVITY_VALUES = new Set(["captura", "disparada"])

const VISUAL_STATUS_CONFIG: Record<VisualStatus, { label: string; className: string }> = {
  buen_estado: { label: "Buen estado", className: "bg-green-500" },
  danado: { label: "Dañado", className: "bg-red-500" },
  atencion: { label: "Requiere atención", className: "bg-yellow-500" },
  actividad: { label: "Con actividad", className: "bg-blue-500" },
  sin_inspeccionar: { label: "Sin inspeccionar", className: "bg-gray-300" },
}

function visualStatusOf(insp: any, isUninspectedDevice = false): VisualStatus {
  if (isUninspectedDevice) return "sin_inspeccionar"
  if (insp.status === "pending" || insp.status === "skipped") return "sin_inspeccionar"

  const cd: Record<string, unknown> = insp.custom_data ?? {}
  const raw = String(cd["estado"] ?? cd["estado_dispositivo"] ?? cd["estado_lamina"] ?? "").toLowerCase().trim()
  if (!raw) return "buen_estado" // inspeccionado sin problemas reportados
  if (BAD_VALUES.has(raw)) return "danado"
  if (ATTENTION_VALUES.has(raw)) return "atencion"
  if (ACTIVITY_VALUES.has(raw)) return "actividad"
  if (GOOD_VALUES.has(raw)) return "buen_estado"
  // Valor de "estado" no reconocido -- mejor marcarlo para revisar que
  // asumir que esta bien sin saberlo realmente.
  return "atencion"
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
  const [editMeta, setEditMeta] = useState<{ deviceName: string; deviceNumber: string | number; zone?: string } | null>(null)
  const [editSchema, setEditSchema] = useState<DeviceFormField[]>([])
  const [loadingSchema, setLoadingSchema] = useState(false)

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

  // Numero de dispositivo para ordenar la grilla -- los tratamientos de
  // area no tienen numero real (se muestran como "A"), asi que quedan al
  // final en vez de intercalados entre los dispositivos numerados.
  function deviceNumberOf(item: any, isUninspectedDevice = false): number {
    const raw = isUninspectedDevice
      ? item.device_number
      : item.client_location_devices?.device_number
    const n = Number(raw)
    return Number.isFinite(n) ? n : Number.POSITIVE_INFINITY
  }

  const visibleInspections = (selectedCategory
    ? inspections.filter((insp) => categoryOf(insp) === selectedCategory)
    : inspections
  ).slice().sort((a, b) => deviceNumberOf(a) - deviceNumberOf(b))
  const visibleUninspectedDevices = (selectedCategory
    ? uninspectedDevices.filter((d) => categoryOf(d, true) === selectedCategory)
    : uninspectedDevices
  ).slice().sort((a, b) => deviceNumberOf(a, true) - deviceNumberOf(b, true))

  function toggleExpand(id: string) {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  function loadEditSchema(deviceTypeId: string | null, deviceName: string, requiresBait: boolean | undefined, category: string | null) {
    setEditSchema([])
    setLoadingSchema(true)
    getDeviceFormFields(deviceTypeId ?? "", deviceName, requiresBait, category ?? "").then((res) => {
      setEditSchema(res.success ? res.data ?? [] : [])
      setLoadingSchema(false)
    })
  }

  function openEdit(inspection: any) {
    const device = inspection.client_location_devices
    const isAreaTreatment = !device && !!inspection.area_service_type_id
    const deviceName = isAreaTreatment
      ? inspection.service_types?.name ?? "Tratamiento de área"
      : device?.device_name ?? device?.device_types?.name ?? "Dispositivo"
    const category = isAreaTreatment
      ? inspection.service_types?.category ?? null
      : device?.device_types?.service_category ?? null

    setEditingId(inspection.id)
    setEditingDeviceId(null)
    setEditStatus(inspection.status === "inspected" ? "ok" : inspection.status ?? "ok")
    setEditMeta({
      deviceName,
      deviceNumber: isAreaTreatment ? "A" : device?.device_number ?? "—",
      zone: device?.location_zones?.name,
    })

    const deviceTypeId = device?.device_types?.id ?? null
    loadEditSchema(deviceTypeId, deviceName, device?.device_types?.requires_bait, category)

    const existing = { ...(inspection.custom_data ?? {}) }
    setEditData({ ...existing, observaciones: inspection.observations ?? existing.observaciones ?? "" })
  }

  function openEditUninspected(device: any) {
    setEditingId(null)
    setEditingDeviceId(device.id)
    setEditStatus("ok")
    const deviceName = device.device_name ?? device.device_types?.name ?? "Dispositivo"
    setEditMeta({
      deviceName,
      deviceNumber: device.device_number ?? "—",
      zone: device.location_zones?.name,
    })
    loadEditSchema(device.device_types?.id ?? null, deviceName, device.device_types?.requires_bait, device.device_types?.service_category ?? null)
    setEditData({ observaciones: "" })
  }

  function setEditField(fieldName: string, value: unknown) {
    setEditData((prev) =>
      editSchema.length > 0 ? setFieldWithTriggers(editSchema, prev, fieldName, value) : { ...prev, [fieldName]: value }
    )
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

      {/* Grilla de unidades -- reemplaza la lista de filas: cada unidad es
          un recuadro chico coloreado segun su estado real (glosario abajo).
          Un click abre el mismo dialogo de editar/ver detalle que antes
          se abria con el lapiz. */}
      <ScrollArea className={visibleInspections.length + visibleUninspectedDevices.length > 60 ? "h-[520px] pr-3" : ""}>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1.5">
          {visibleInspections.map((insp) => {
            const device = insp.client_location_devices
            // Tratamientos de area (Desinsectación química / Higienizado /
            // Sanitizado) no tienen client_location_devices -- se guardan con
            // area_service_type_id en vez de device_id (ver migracion
            // 20260807000007_area_inspections_storage.sql).
            const isAreaTreatment = !device && insp.area_service_type_id
            const deviceNum = isAreaTreatment ? "A" : device?.device_number ?? "—"
            const deviceName = isAreaTreatment
              ? insp.service_types?.name || "Tratamiento de área"
              : device?.device_name ?? device?.device_types?.name ?? "Dispositivo"
            const zone = device?.location_zones?.name
            const location = device?.location_detail
            const visual = visualStatusOf(insp)
            const vcfg = VISUAL_STATUS_CONFIG[visual]

            return (
              <button
                key={insp.id}
                type="button"
                onClick={() => openEdit(insp)}
                title={`#${deviceNum} — ${deviceName}${zone || location ? ` (${[zone, location].filter(Boolean).join(" · ")})` : ""} — ${vcfg.label}`}
                className={`aspect-square rounded-md ${vcfg.className} text-white text-[10px] font-bold flex items-center justify-center hover:opacity-80 hover:scale-105 transition-all shadow-sm`}
              >
                {deviceNum}
              </button>
            )
          })}

          {visibleUninspectedDevices.map((device) => (
            <button
              key={device.id}
              type="button"
              onClick={() => openEditUninspected(device)}
              title={`#${device.device_number ?? "—"} — ${device.device_name ?? device.device_types?.name ?? "Dispositivo"} — Sin inspeccionar`}
              className="aspect-square rounded-md bg-gray-200 border-2 border-dashed border-gray-300 text-gray-500 text-[10px] font-bold flex items-center justify-center hover:opacity-80 hover:scale-105 transition-all"
            >
              {device.device_number ?? "—"}
            </button>
          ))}
        </div>
      </ScrollArea>

      {/* Glosario */}
      <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-4 pt-3 border-t">
        {(Object.entries(VISUAL_STATUS_CONFIG) as [VisualStatus, typeof VISUAL_STATUS_CONFIG[VisualStatus]][]).map(([key, cfg]) => (
          <div key={key} className="flex items-center gap-1.5">
            <span className={`h-3 w-3 rounded-sm shrink-0 ${cfg.className}`} />
            <span className="text-xs text-muted-foreground">{cfg.label}</span>
          </div>
        ))}
      </div>

      {/* Edit Modal — mismo formulario y widgets que usa el tecnico en terreno
          (renderDeviceInspectionField, agrupado por display_group), para que
          el admin edite exactamente lo mismo que vio el tecnico, no una
          version generica por clave. */}
      <Dialog open={!!editingId || !!editingDeviceId} onOpenChange={(open) => { if (!open) { setEditingId(null); setEditingDeviceId(null); setEditMeta(null); setEditSchema([]) } }}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto p-0 gap-0">
          {/* Header oscuro, mismo estilo que la pantalla de inspeccion del tecnico */}
          <div className="bg-[#1b263b] text-white px-5 pt-5 pb-4 rounded-t-lg">
            <DialogHeader className="space-y-1">
              {editMeta?.zone && (
                <p className="text-[11px] text-white/60 uppercase tracking-widest">{editMeta.zone}</p>
              )}
              <DialogTitle className="text-white text-lg font-bold">
                {editMeta ? `${editMeta.deviceName} #${editMeta.deviceNumber}` : "Editar inspección"}
              </DialogTitle>
            </DialogHeader>
          </div>

          <div className="space-y-4 p-5">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Estado de la inspección</Label>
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

            <Separator />

            {loadingSchema ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : editSchema.length > 0 ? (
              (() => {
                const groups: Record<string, DeviceFormField[]> = {}
                for (const f of editSchema) {
                  if (["producto_usado", "producto_utilizado", "producto_cebo", "producto_cebo_1"].includes(f.field_name)) continue
                  const g = f.display_group ?? "otros"
                  if (!groups[g]) groups[g] = []
                  groups[g].push(f)
                }
                return Object.entries(groups).map(([group, groupFields]) => {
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
                      {groupFields.map((f) => renderDeviceInspectionField(f, editData, setEditField))}
                    </div>
                  )
                })
              })()
            ) : (
              <>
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
              </>
            )}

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
          <div className="flex gap-2 justify-end p-5 pt-2">
            <Button variant="outline" onClick={() => { setEditingId(null); setEditingDeviceId(null); setEditMeta(null); setEditSchema([]) }} disabled={saving}>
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
