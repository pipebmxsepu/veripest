"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Plus, Calendar, FileText, TrendingUp, Trash2, Settings } from "lucide-react"
import { CreateDeviceDialog } from "./create-device-dialog"
import { deleteDevice } from "@/actions/devices"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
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

interface AreaServiceSectionProps {
  locationId: string
  clientId: string
  companyId: string
  serviceCategory: string
  services: any[]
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

export function AreaServiceSection({
  locationId,
  clientId,
  companyId,
  serviceCategory,
  services,
}: AreaServiceSectionProps) {
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [serviceToDelete, setServiceToDelete] = useState<any>(null)
  const [preSelectedCategory, setPreSelectedCategory] = useState<string | undefined>(undefined)
  const [preSelectedZoneId, setPreSelectedZoneId] = useState<string | undefined>(undefined)
  const [isDeleting, setIsDeleting] = useState(false)
  const router = useRouter()

  const totalServices = services.length
  const lastService = services[0]
  const activeServices = services.filter((s) => s.is_active).length

  const handleDeleteService = (service: any) => {
    setServiceToDelete(service)
    setIsDeleteDialogOpen(true)
  }

  const handleConfigureService = (service: any) => {
    setPreSelectedCategory(service.service_category)
    setPreSelectedZoneId(service.zone_id)
    setIsCreateDialogOpen(true)
  }

  const confirmDelete = async () => {
    if (!serviceToDelete) return

    setIsDeleting(true)
    try {
      await deleteDevice(serviceToDelete.id)
      toast.success("Servicio eliminado correctamente")
      router.refresh()
    } catch (error) {
      console.error("Error deleting service:", error)
      toast.error("Error al eliminar el servicio")
    } finally {
      setIsDeleting(false)
      setIsDeleteDialogOpen(false)
      setServiceToDelete(null)
    }
  }

  const handleDialogChange = (open: boolean) => {
    setIsCreateDialogOpen(open)
    if (!open) {
      setPreSelectedCategory(undefined)
      setPreSelectedZoneId(undefined)
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="p-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg">
              <TrendingUp className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total Servicios</p>
              <p className="text-2xl font-bold">{totalServices}</p>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-100 rounded-lg">
              <Calendar className="h-5 w-5 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Servicios Activos</p>
              <p className="text-2xl font-bold">{activeServices}</p>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-100 rounded-lg">
              <FileText className="h-5 w-5 text-purple-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Último Servicio</p>
              <p className="text-lg font-semibold">
                {lastService
                  ? new Date(lastService.installation_date).toLocaleDateString("es-CL", {
                      timeZone: "America/Santiago",
                    })
                  : "Sin servicios"}
              </p>
            </div>
          </div>
        </Card>
      </div>

      <Card className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">Historial de Servicios</h3>
          <Button onClick={() => setIsCreateDialogOpen(true)} size="sm">
            <Plus className="h-4 w-4 mr-2" />
            Registrar Servicio
          </Button>
        </div>

        {services.length > 0 ? (
          <div className="space-y-3">
            {services.map((service) => (
              <div
                key={service.id}
                className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors"
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="font-medium">
                      {CATEGORY_LABELS[service.service_category] || service.service_category}
                    </p>
                    <Badge variant={service.is_active ? "default" : "secondary"}>
                      {service.is_active ? "Activo" : "Inactivo"}
                    </Badge>
                  </div>
                  {service.location_zones && (
                    <p className="text-sm text-muted-foreground">Zona: {service.location_zones.name}</p>
                  )}
                  {service.notes && <p className="text-sm text-muted-foreground mt-1">{service.notes}</p>}
                  <p className="text-xs text-muted-foreground mt-2">
                    Fecha:{" "}
                    {new Date(service.last_service_date || service.created_at).toLocaleDateString("es-CL", {
                      timeZone: "America/Santiago",
                    })}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleConfigureService(service)}
                    className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                  >
                    <Settings className="h-4 w-4 mr-1" />
                    Configurar
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDeleteService(service)}
                    className="text-red-600 hover:text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-12 text-muted-foreground">
            <FileText className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p className="text-lg font-medium mb-1">No hay servicios registrados</p>
            <p className="text-sm">Comienza registrando el primer servicio</p>
          </div>
        )}
      </Card>

      <CreateDeviceDialog
        open={isCreateDialogOpen}
        onOpenChange={handleDialogChange}
        locationId={locationId}
        clientId={clientId}
        companyId={companyId}
        preSelectedServiceCategory={preSelectedCategory}
        preSelectedZoneId={preSelectedZoneId}
      />

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar servicio?</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Estás seguro de que deseas eliminar el servicio de{' '}
              <strong>{CATEGORY_LABELS[serviceToDelete?.service_category] || serviceToDelete?.service_category}</strong>? Esta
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
      </AlertDialog>
    </div>
  )
}
