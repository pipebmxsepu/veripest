"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Settings2, Plus, CpuIcon } from "lucide-react"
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
  desratizacion: "bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-200 border-red-200 dark:border-red-800",
  desinsectacion: "bg-orange-100 dark:bg-orange-900/30 text-orange-800 dark:text-orange-200 border-orange-200 dark:border-orange-800",
  control_aves: "bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-200 border-blue-200 dark:border-blue-800",
  higienizado: "bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200 border-green-200 dark:border-green-800",
  sanitizacion: "bg-purple-100 dark:bg-purple-900/30 text-purple-800 dark:text-purple-200 border-purple-200 dark:border-purple-800",
  exclusion_plagas: "bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-200 border-yellow-200 dark:border-yellow-800",
}

const categoryIconBg: Record<string, string> = {
  desratizacion: "bg-red-500/10",
  desinsectacion: "bg-orange-500/10",
  control_aves: "bg-blue-500/10",
  higienizado: "bg-green-500/10",
  sanitizacion: "bg-purple-500/10",
  exclusion_plagas: "bg-yellow-500/10",
}

const categoryIconColor: Record<string, string> = {
  desratizacion: "text-red-600 dark:text-red-400",
  desinsectacion: "text-orange-600 dark:text-orange-400",
  control_aves: "text-blue-600 dark:text-blue-400",
  higienizado: "text-green-600 dark:text-green-400",
  sanitizacion: "text-purple-600 dark:text-purple-400",
  exclusion_plagas: "text-yellow-600 dark:text-yellow-400",
}

export function DeviceTypesTable({ deviceTypes }: DeviceTypesTableProps) {
  const [selectedDeviceType, setSelectedDeviceType] = useState<DeviceType | null>(null)
  const [isFormDialogOpen, setIsFormDialogOpen] = useState(false)
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)

  if (deviceTypes.length === 0) {
    return (
      <>
        <Card className="bg-card border shadow-lg rounded-2xl">
          <CardContent className="py-16 px-4">
            <div className="flex flex-col items-center justify-center text-center space-y-4">
              <div className="p-4 rounded-2xl bg-violet-500/10">
                <CpuIcon className="h-10 w-10 text-violet-600 dark:text-violet-400" />
              </div>
              <div className="space-y-2">
                <h3 className="text-lg font-semibold text-foreground">No hay tipos de dispositivos</h3>
                <p className="text-sm text-muted-foreground max-w-md">
                  Comienza creando los tipos de dispositivos que estarán disponibles para todas las empresas. Cada tipo
                  puede tener su propio formulario de inspección personalizado.
                </p>
              </div>
              <Button onClick={() => setIsCreateDialogOpen(true)} className="bg-gradient-to-r from-violet-500 to-violet-600 hover:from-violet-600 hover:to-violet-700 text-white rounded-xl">
                <Plus className="mr-2 h-4 w-4" />
                Crear Primer Tipo
              </Button>
            </div>
          </CardContent>
        </Card>

        <CreateDeviceTypeDialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen} onSuccess={() => window.location.reload()} />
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
      <div className="space-y-4">
        {Object.entries(groupedByCategory).map(([category, types]) => (
          <Card key={category} className="bg-card border shadow-lg rounded-2xl overflow-hidden">
            <CardHeader className="bg-muted/50 border-b border-border p-4 sm:p-5">
              <CardTitle className="flex items-center gap-3">
                <div className={`p-2 rounded-xl ${categoryIconBg[category] || "bg-gray-500/10"}`}>
                  <Settings2 className={`h-4 w-4 ${categoryIconColor[category] || "text-gray-600"}`} />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-lg font-bold text-foreground">{categoryLabels[category] || category}</span>
                  <Badge className={`rounded-full text-xs ${categoryColors[category]}`}>
                    {types.length} {types.length === 1 ? "tipo" : "tipos"}
                  </Badge>
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 sm:p-6">
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {types.map((deviceType) => (
                  <Card key={deviceType.id} className="bg-background border rounded-xl hover:shadow-md transition-all duration-200">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-sm text-foreground truncate">{deviceType.name}</h3>
                          {deviceType.description && (
                            <p className="text-xs text-muted-foreground line-clamp-2 mt-1">{deviceType.description}</p>
                          )}
                          {deviceType.company && (
                            <p className="text-xs text-muted-foreground mt-2">Empresa: {deviceType.company.name}</p>
                          )}
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleManageForm(deviceType)}
                          className="shrink-0 rounded-lg border-input hover:bg-muted bg-transparent"
                        >
                          <Settings2 className="h-4 w-4 text-muted-foreground" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {selectedDeviceType && (
        <ManageFormFieldsDialog open={isFormDialogOpen} onOpenChange={setIsFormDialogOpen} deviceType={selectedDeviceType} />
      )}
    </>
  )
}
