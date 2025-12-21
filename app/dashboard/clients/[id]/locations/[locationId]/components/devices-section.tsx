"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Plus, Trash2, Edit } from "lucide-react"
import { DevicesTable } from "./devices-table"
import { CreateDeviceDialog } from "./create-device-dialog"
import { EditDeviceDialog } from "./edit-device-dialog"
import { BulkEditDeviceDialog } from "./bulk-edit-device-dialog"
import { getDeviceTypes, deleteDevice, deleteMultipleDevices } from "@/actions/devices"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { DownloadQRPDF } from "@/components/device-qr/download-qr-pdf"

interface DevicesSectionProps {
  locationId: string
  clientId: string
  companyId: string
  initialDevices: any[]
  serviceCategory?: string // Added serviceCategory prop to preselect service when adding devices
}

export function DevicesSection({
  locationId,
  clientId,
  companyId,
  initialDevices,
  serviceCategory,
}: DevicesSectionProps) {
  const router = useRouter()
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [isBulkEditDialogOpen, setIsBulkEditDialogOpen] = useState(false)
  const [selectedDevice, setSelectedDevice] = useState<any>(null)
  const [deviceTypes, setDeviceTypes] = useState<any[]>([])
  const [selectedDevices, setSelectedDevices] = useState<string[]>([])
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [deviceToDelete, setDeviceToDelete] = useState<any>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  useEffect(() => {
    const loadDeviceTypes = async () => {
      const types = await getDeviceTypes(companyId)
      setDeviceTypes(types)
    }
    loadDeviceTypes()
  }, [companyId])

  const handleEdit = (device: any) => {
    setSelectedDevice(device)
    setIsEditDialogOpen(true)
  }

  const handleDelete = (device: any) => {
    setDeviceToDelete(device)
    setIsDeleteDialogOpen(true)
  }

  const confirmDelete = async () => {
    if (!deviceToDelete) return

    setIsDeleting(true)
    try {
      await deleteDevice(deviceToDelete.id)
      toast.success("Dispositivo eliminado correctamente")
      router.refresh()
      setSelectedDevices([])
    } catch (error) {
      console.error("Error deleting device:", error)
      toast.error("Error al eliminar el dispositivo")
    } finally {
      setIsDeleting(false)
      setIsDeleteDialogOpen(false)
      setDeviceToDelete(null)
    }
  }

  const handleDeleteSelected = async () => {
    if (selectedDevices.length === 0) return

    setIsDeleting(true)
    try {
      await deleteMultipleDevices(selectedDevices)
      toast.success(`${selectedDevices.length} dispositivo(s) eliminado(s) correctamente`)
      router.refresh()
      setSelectedDevices([])
    } catch (error) {
      console.error("Error deleting devices:", error)
      toast.error("Error al eliminar los dispositivos")
    } finally {
      setIsDeleting(false)
    }
  }

  const handleBulkEdit = () => {
    setIsBulkEditDialogOpen(true)
  }

  const sortedDevices = [...initialDevices].sort((a, b) => {
    const numA = Number.parseInt(a.device_number) || 0
    const numB = Number.parseInt(b.device_number) || 0
    return numA - numB
  })

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        {selectedDevices.length > 0 ? (
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">
              {selectedDevices.length} dispositivo(s) seleccionado(s)
            </span>
            <Button variant="outline" size="sm" onClick={handleBulkEdit}>
              <Edit className="h-4 w-4 mr-2" />
              Editar seleccionados
            </Button>
            <Button variant="destructive" size="sm" onClick={handleDeleteSelected} disabled={isDeleting}>
              <Trash2 className="h-4 w-4 mr-2" />
              Eliminar seleccionados
            </Button>
          </div>
        ) : (
          <div />
        )}

        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
          <DownloadQRPDF locationId={locationId} devices={sortedDevices} />
          <Button onClick={() => setIsCreateDialogOpen(true)} size="sm" className="w-full sm:w-auto">
            <Plus className="h-4 w-4 mr-2" />
            Agregar Dispositivos
          </Button>
        </div>
      </div>

      <DevicesTable
        devices={sortedDevices}
        selectedDevices={selectedDevices}
        clientId={clientId}
        locationId={locationId}
        onEdit={handleEdit}
        onDelete={handleDelete}
        onSelectionChange={setSelectedDevices}
      />

      <CreateDeviceDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
        locationId={locationId}
        clientId={clientId}
        companyId={companyId}
        preSelectedServiceCategory={serviceCategory}
      />

      {selectedDevice && (
        <EditDeviceDialog
          open={isEditDialogOpen}
          onOpenChange={setIsEditDialogOpen}
          device={selectedDevice}
          deviceTypes={deviceTypes}
          locationId={locationId}
        />
      )}

      <BulkEditDeviceDialog
        open={isBulkEditDialogOpen}
        onOpenChange={setIsBulkEditDialogOpen}
        deviceIds={selectedDevices}
        locationId={locationId}
        onSuccess={() => {
          setSelectedDevices([])
          router.refresh()
        }}
      />

      {/* Add AlertDialog for QR download */}
      {/* <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar dispositivo?</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Estás seguro de que deseas eliminar el dispositivo <strong>{deviceToDelete?.device_number}</strong>? Esta
              acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? "Eliminando..." : "Eliminar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog> */}
    </div>
  )
}
