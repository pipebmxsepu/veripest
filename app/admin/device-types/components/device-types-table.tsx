"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Settings2, Plus } from "lucide-react"
import { ManageFormFieldsDialog } from "./manage-form-fields-dialog"
import { CreateDeviceTypeDialog } from "./create-device-type-dialog"

interface DeviceType {
  id: string
  name: string
  description: string | null
  service_category: string
  company: { id: string; name: string } | null
  is_active: boolean
}

interface DeviceTypesTableProps {
  deviceTypes: DeviceType[]
}

const categoryLabels: Record<string, string> = {
  desratizacion: "Desratización",
  desinsectacion: "Desinsectación",
  control_aves: "Control de Aves",
  higienizado: "Higienizado",
  sanitizacion: "Sanitización",
  exclusion_plagas: "Exclusión de Plagas",
}

const categoryColors: Record<string, string> = {
  desratizacion: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  desinsectacion: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
  control_aves: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  higienizado: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  sanitizacion: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  exclusion_plagas: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
}

export function DeviceTypesTable({ deviceTypes }: DeviceTypesTableProps) {
  const [selectedDeviceType, setSelectedDeviceType] = useState<DeviceType | null>(null)
  const [isFormDialogOpen, setIsFormDialogOpen] = useState(false)
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)

  console.log("[v0] DeviceTypesTable rendering with", deviceTypes.length, "device types")

  if (deviceTypes.length === 0) {
    return (
      <>
        <Card className="p-12">
          <div className="flex flex-col items-center justify-center text-center space-y-4">
            <div className="rounded-full bg-muted p-4">
              <Settings2 className="h-8 w-8 text-muted-foreground" />
            </div>
            <div className="space-y-2">
              <h3 className="text-lg font-semibold">No hay tipos de dispositivos</h3>
              <p className="text-sm text-muted-foreground max-w-md">
                Comienza creando los tipos de dispositivos que estarán disponibles para todas las empresas. Cada tipo
                puede tener su propio formulario de inspección personalizado.
              </p>
            </div>
            <Button onClick={() => setIsCreateDialogOpen(true)} size="lg">
              <Plus className="mr-2 h-4 w-4" />
              Crear Primer Tipo de Dispositivo
            </Button>
          </div>
        </Card>

        <CreateDeviceTypeDialog
          open={isCreateDialogOpen}
          onOpenChange={setIsCreateDialogOpen}
          onSuccess={() => window.location.reload()}
        />
      </>
    )
  }

  const groupedByCategory = deviceTypes.reduce(
    (acc, deviceType) => {
      if (!acc[deviceType.service_category]) {
        acc[deviceType.service_category] = []
      }
      acc[deviceType.service_category].push(deviceType)
      return acc
    },
    {} as Record<string, DeviceType[]>,
  )

  const handleManageForm = (deviceType: DeviceType) => {
    setSelectedDeviceType(deviceType)
    setIsFormDialogOpen(true)
  }

  return (
    <>
      <div className="space-y-6">
        {Object.entries(groupedByCategory).map(([category, types]) => (
          <Card key={category} className="p-6">
            <div className="mb-4">
              <Badge className={categoryColors[category]}>{categoryLabels[category] || category}</Badge>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {types.map((deviceType) => (
                <Card key={deviceType.id} className="p-4 hover:shadow-md transition-shadow">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-sm mb-1 truncate">{deviceType.name}</h3>
                      {deviceType.description && (
                        <p className="text-xs text-muted-foreground line-clamp-2">{deviceType.description}</p>
                      )}
                      {deviceType.company && (
                        <p className="text-xs text-muted-foreground mt-2">Empresa: {deviceType.company.name}</p>
                      )}
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleManageForm(deviceType)}
                      className="shrink-0"
                    >
                      <Settings2 className="h-4 w-4" />
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          </Card>
        ))}
      </div>

      {selectedDeviceType && (
        <ManageFormFieldsDialog
          open={isFormDialogOpen}
          onOpenChange={setIsFormDialogOpen}
          deviceType={selectedDeviceType}
        />
      )}
    </>
  )
}
