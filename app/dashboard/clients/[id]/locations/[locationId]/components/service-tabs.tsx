"use client"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Plus } from "lucide-react"
import { DevicesSection } from "./devices-section"
import { AreaServiceSection } from "./area-service-section"
import { CreateDeviceDialog } from "./create-device-dialog"
import { useState } from "react"

interface ServiceTabsProps {
  locationId: string
  locationName?: string
  clientId: string
  companyId: string
  devices: any[]
  serviceOnlyRecords: any[]
}

function groupDevicesByCategory(devices: any[], serviceOnlyRecords: any[]) {
  const groupedByCategory = new Map<string, { devices: any[]; services: any[] }>()

  // Group devices by category
  devices.forEach((device) => {
    const category = device.device_types?.service_category || "otros"
    if (!groupedByCategory.has(category)) {
      groupedByCategory.set(category, { devices: [], services: [] })
    }
    groupedByCategory.get(category)!.devices.push(device)
  })

  // Group service-only records by category
  serviceOnlyRecords.forEach((service) => {
    const category = service.service_category || "otros"
    if (!groupedByCategory.has(category)) {
      groupedByCategory.set(category, { devices: [], services: [] })
    }
    groupedByCategory.get(category)!.services.push(service)
  })

  return groupedByCategory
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

export function ServiceTabs({ locationId, locationName = "Sede", clientId, companyId, devices, serviceOnlyRecords }: ServiceTabsProps) {
  const [showRegisterDialog, setShowRegisterDialog] = useState(false)

  const groupedByCategory = groupDevicesByCategory(devices, serviceOnlyRecords)
  const categories = Array.from(groupedByCategory.keys()).sort()

  if (categories.length === 0) {
    return <DevicesSection locationId={locationId} locationName={locationName} clientId={clientId} companyId={companyId} initialDevices={[]} />
  }

  if (categories.length === 1) {
    const category = categories[0]
    const categoryData = groupedByCategory.get(category) || { devices: [], services: [] }

    if (categoryData.services.length > 0 && categoryData.devices.length === 0) {
      return (
        <AreaServiceSection
          locationId={locationId}
          clientId={clientId}
          companyId={companyId}
          serviceCategory={category}
          services={categoryData.services}
        />
      )
    }

    return (
      <div className="space-y-6">
        <DevicesSection
          locationId={locationId}
          locationName={locationName}
          clientId={clientId}
          companyId={companyId}
          initialDevices={categoryData.devices}
          serviceCategory={category}
        />
        {categoryData.services.length > 0 && (
          <AreaServiceSection
            locationId={locationId}
            clientId={clientId}
            companyId={companyId}
            serviceCategory={category}
            services={categoryData.services}
          />
        )}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end">
        <Button onClick={() => setShowRegisterDialog(true)} size="sm">
          <Plus className="h-4 w-4 mr-2" />
          Registrar Servicio
        </Button>
      </div>

      <Tabs defaultValue={categories[0]} className="w-full">
        <TabsList className="grid w-full" style={{ gridTemplateColumns: `repeat(${categories.length}, 1fr)` }}>
          {categories.map((category) => {
            const categoryData = groupedByCategory.get(category) || { devices: [], services: [] }
            const showDeviceCount = categoryData.devices.length > 0
            const showServiceCount = categoryData.services.length > 0
            return (
              <TabsTrigger key={category} value={category} className="flex items-center gap-2">
                {CATEGORY_LABELS[category] || category}
                {showDeviceCount && (
                  <Badge variant="secondary" className="ml-1">
                    {categoryData.devices.length}
                  </Badge>
                )}
                {showServiceCount && !showDeviceCount && (
                  <Badge variant="secondary" className="ml-1">
                    {categoryData.services.length} área
                  </Badge>
                )}
              </TabsTrigger>
            )
          })}
        </TabsList>

        {categories.map((category) => {
          const categoryData = groupedByCategory.get(category) || { devices: [], services: [] }
          const hasDevices = categoryData.devices.length > 0
          const hasServices = categoryData.services.length > 0

          return (
            <TabsContent key={category} value={category} className="mt-6 space-y-6">
              {hasDevices && (
                <DevicesSection
                  locationId={locationId}
                  locationName={locationName}
                  clientId={clientId}
                  companyId={companyId}
                  initialDevices={categoryData.devices}
                  serviceCategory={category}
                />
              )}
              {hasServices && (
                <AreaServiceSection
                  locationId={locationId}
                  clientId={clientId}
                  companyId={companyId}
                  serviceCategory={category}
                  services={categoryData.services}
                />
              )}
            </TabsContent>
          )
        })}
      </Tabs>

      <CreateDeviceDialog
        open={showRegisterDialog}
        onOpenChange={setShowRegisterDialog}
        locationId={locationId}
        clientId={clientId}
        companyId={companyId}
      />
    </div>
  )
}
