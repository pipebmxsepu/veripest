"use client"

import { compareInspectionUnits } from "@/lib/inspection-evidence"
import { useState, useEffect } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Plus, Trash2, Edit, Settings, MapPin, Calendar } from "lucide-react"
import { DevicesTable } from "./devices-table"
import { CreateDeviceDialog } from "./create-device-dialog"
import { BulkEditDeviceDialog } from "./bulk-edit-device-dialog"
import { getDeviceTypes, deleteDevice, deleteMultipleDevices, deleteAreaService } from "@/actions/devices"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { DownloadQRPDF } from "@/components/device-qr/download-qr-pdf"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

interface ServiceTabsProps {
  locationId: string
  locationName?: string
  clientId: string
  companyId: string
  devices: any[]
  serviceOnlyRecords: any[]
}

const CATEGORY_LABELS: Record<string, string> = {
  desratizacion: "Desratización",
  desinsectacion: "Desinsectación",
  control_aves: "Control de Aves",
  higienizado: "Higienizado",
  sanitizacion: "Sanitización",
  exclusion_plagas: "Exclusión de Plagas",
  otros: "Otros",
}

const SERVICE_ONLY_CATEGORIES = ["higienizado", "sanitizacion"]
const FLEXIBLE_CATEGORIES = ["desinsectacion"]

function groupByCategory(devices: any[], services: any[]) {
  const map = new Map<string, { devices: any[]; services: any[] }>()

  for (const device of devices) {
    const cat = device.device_types?.service_category || "otros"
    if (!map.has(cat)) map.set(cat, { devices: [], services: [] })
    map.get(cat)!.devices.push(device)
  }

  for (const service of services) {
    const cat = service.service_category || "otros"
    if (!map.has(cat)) map.set(cat, { devices: [], services: [] })
    map.get(cat)!.services.push(service)
  }

  return map
}

function sortDevices(devices: any[]) {
  return [...devices].sort((a, b) => compareInspectionUnits(a.device_number, b.device_number))
}

export function ServiceTabs({ locationId, locationName = "Sede", clientId, companyId, devices, serviceOnlyRecords }: ServiceTabsProps) {
  const router = useRouter()
  const groupedByCategory = groupByCategory(devices, serviceOnlyRecords)
  const categories = Array.from(groupedByCategory.keys()).sort()

  // Controlled tabs so the summary pills can switch tabs
  const [activeTab, setActiveTab] = useState(categories[0] || "")

  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [deviceTypes, setDeviceTypes] = useState<any[]>([])

  // Device selection & operations
  const [selectedDevices, setSelectedDevices] = useState<string[]>([])
  const [editingDevice, setEditingDevice] = useState<any>(null)
  const [editingService, setEditingService] = useState<any>(null)
  const [isBulkEditOpen, setIsBulkEditOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [deviceToDelete, setDeviceToDelete] = useState<any>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  // Area service dialogs
  const [isConfigureDialogOpen, setIsConfigureDialogOpen] = useState(false)
  const [preSelectedCategory, setPreSelectedCategory] = useState<string | undefined>(undefined)
  const [preSelectedZoneId, setPreSelectedZoneId] = useState<string | undefined>(undefined)
  const [dialogKey, setDialogKey] = useState(0)

  useEffect(() => {
    getDeviceTypes(companyId).then(setDeviceTypes).catch(() => {})
  }, [companyId])

  function handleEdit(device: any) {
    setEditingDevice(device)
    setEditingService(null)
    setDialogKey((k) => k + 1)
    setIsConfigureDialogOpen(true)
  }

  function handleDeleteClick(device: any) {
    setDeviceToDelete(device)
    setIsDeleteDialogOpen(true)
  }

  async function handleDeleteConfirm() {
    if (!deviceToDelete) return
    setIsDeleting(true)
    try {
      // Detect if it's an area service or a device
      if (deviceToDelete.service_category && !deviceToDelete.device_number) {
        await deleteAreaService(deviceToDelete.id)
        toast.success("Servicio de área eliminado correctamente")
      } else {
        await deleteDevice(deviceToDelete.id)
        toast.success("Dispositivo eliminado correctamente")
      }
      router.refresh()
      setSelectedDevices([])
    } catch {
      toast.error("Error al eliminar")
    } finally {
      setIsDeleting(false)
      setIsDeleteDialogOpen(false)
      setDeviceToDelete(null)
    }
  }

  async function handleDeleteSelected() {
    if (selectedDevices.length === 0) return
    setIsDeleting(true)
    try {
      await deleteMultipleDevices(selectedDevices)
      toast.success(`${selectedDevices.length} dispositivo(s) eliminado(s)`)
      router.refresh()
      setSelectedDevices([])
    } catch {
      toast.error("Error al eliminar dispositivos")
    } finally {
      setIsDeleting(false)
    }
  }

  function handleConfigureService(service: any) {
    setEditingService(service)
    setEditingDevice(null)
    setDialogKey((k) => k + 1)
    setIsConfigureDialogOpen(true)
  }

  if (categories.length === 0) {
    return (
      <div className="space-y-4">
        <div className="flex justify-end">
          <Button onClick={() => setShowCreateDialog(true)} size="sm">
            <Plus className="h-4 w-4 mr-2" />
            Registrar Servicio
          </Button>
        </div>
        <DevicesTable
          devices={[]}
          selectedDevices={selectedDevices}
          clientId={clientId}
          locationId={locationId}
          onSelectionChange={setSelectedDevices}
        />
        <CreateDeviceDialog open={showCreateDialog} onOpenChange={setShowCreateDialog} locationId={locationId} clientId={clientId} companyId={companyId} />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Action bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {selectedDevices.length > 0 ? (
            <>
              <span className="text-sm text-muted-foreground whitespace-nowrap">
                {selectedDevices.length} seleccionado(s)
              </span>
              <Button variant="outline" size="sm" onClick={() => setIsBulkEditOpen(true)}>
                <Edit className="h-4 w-4 mr-1" />
                Editar
              </Button>
              <Button variant="destructive" size="sm" onClick={handleDeleteSelected} disabled={isDeleting}>
                <Trash2 className="h-4 w-4 mr-1" />
                Eliminar
              </Button>
            </>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <DownloadQRPDF locationId={locationId} locationName={locationName} />
          <Button onClick={() => setShowCreateDialog(true)} size="sm">
            <Plus className="h-4 w-4 mr-2" />
            Registrar Servicio
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList
          aria-label="Categorías de servicio de la sede"
          className="grid h-auto w-full grid-cols-1 gap-1 min-[360px]:grid-cols-2 lg:grid-cols-3"
        >
          {categories.map((cat) => {
            const data = groupedByCategory.get(cat)!
            return (
              <TabsTrigger key={cat} value={cat} className="min-h-10 gap-1 whitespace-normal px-1 text-center">
                {CATEGORY_LABELS[cat] || cat}
                {data.devices.length > 0 && (
                  <Badge variant="secondary" className="ml-1">{data.devices.length}</Badge>
                )}
                {data.services.length > 0 && data.devices.length === 0 && (
                  <Badge variant="secondary" className="ml-1">{data.services.length} área</Badge>
                )}
              </TabsTrigger>
            )
          })}
        </TabsList>

        {categories.map((cat) => {
          const data = groupedByCategory.get(cat)!
          const sorted = sortDevices(data.devices)

          return (
            <TabsContent key={cat} value={cat} className="mt-6 space-y-6">
              {data.devices.length > 0 && (
                <div className="space-y-2">
                  <DevicesTable
                    devices={sorted}
                    selectedDevices={selectedDevices}
                    clientId={clientId}
                    locationId={locationId}
                    onEdit={handleEdit}
                    onDelete={handleDeleteClick}
                    onSelectionChange={setSelectedDevices}
                  />
                </div>
              )}

              {data.services.length > 0 && (SERVICE_ONLY_CATEGORIES.includes(cat) || FLEXIBLE_CATEGORIES.includes(cat)) && (
                <div className="space-y-2">
                  <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
                    Servicios de Área
                  </h4>
                  <div className="divide-y border rounded-lg">
                    {data.services.map((svc) => (
                      <div key={svc.id} className="flex items-center justify-between p-3 hover:bg-muted/50">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <Badge variant={svc.is_active ? "default" : "secondary"}>
                              {svc.is_active ? "Activo" : "Inactivo"}
                            </Badge>
                            {svc.location_zones && (
                              <span className="text-sm text-muted-foreground truncate">
                                <MapPin className="inline h-3 w-3 mr-1" />
                                {svc.location_zones.name}
                              </span>
                            )}
                          </div>
                          {svc.notes && (
                            <p className="text-sm text-muted-foreground mt-1 truncate">{svc.notes}</p>
                          )}
                          <p className="text-xs text-muted-foreground mt-1">
                            <Calendar className="inline h-3 w-3 mr-1" />
                            {new Date(svc.last_service_date || svc.created_at).toLocaleDateString("es-CL")}
                          </p>
                        </div>
                         <div className="flex items-center gap-1 shrink-0">
                           <Button variant="ghost" size="sm" onClick={() => handleConfigureService(svc)} aria-label="Editar servicio de área">
                             <Settings className="h-4 w-4" />
                           </Button>
                           <Button
                             variant="ghost"
                             size="sm"
                             onClick={() => {
                               setDeviceToDelete(svc)
                               setIsDeleteDialogOpen(true)
                             }}
                             className="text-destructive"
                             aria-label="Eliminar servicio de área"
                           >
                             <Trash2 className="h-4 w-4" />
                           </Button>
                         </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </TabsContent>
          )
        })}
      </Tabs>

      <CreateDeviceDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        locationId={locationId}
        clientId={clientId}
        companyId={companyId}
      />

      <CreateDeviceDialog
        key={dialogKey}
        open={isConfigureDialogOpen}
        onOpenChange={(open) => {
          setIsConfigureDialogOpen(open)
          if (!open) {
            setEditingDevice(null)
            setEditingService(null)
          }
        }}
        locationId={locationId}
        clientId={clientId}
        companyId={companyId}
        editingDevice={editingDevice}
        editingDeviceTypes={editingDevice ? deviceTypes : undefined}
        editingService={editingService}
      />

      <BulkEditDeviceDialog
        open={isBulkEditOpen}
        onOpenChange={setIsBulkEditOpen}
        deviceIds={selectedDevices}
        locationId={locationId}
        onSuccess={() => {
          setSelectedDevices([])
          router.refresh()
        }}
      />

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {deviceToDelete?.device_number
                ? `¿Eliminar dispositivo ${deviceToDelete.device_number}?`
                : deviceToDelete?.service_category
                  ? `¿Eliminar servicio de área?`
                  : "¿Eliminar?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {deviceToDelete?.device_number ? (
                <>
                  Se eliminará el dispositivo <strong>{deviceToDelete.device_number}</strong>{" "}
                  ({deviceToDelete.device_types?.name || "sin tipo"}). Esta acción no se puede deshacer.
                </>
              ) : deviceToDelete?.service_category ? (
                <>
                  Se eliminará el servicio de área de la categoría <strong>{CATEGORY_LABELS[deviceToDelete.service_category] || deviceToDelete.service_category}</strong>. Esta acción no se puede deshacer.
                </>
              ) : (
                "¿Estás seguro? Esta acción no se puede deshacer."
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? "Eliminando..." : "Eliminar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}