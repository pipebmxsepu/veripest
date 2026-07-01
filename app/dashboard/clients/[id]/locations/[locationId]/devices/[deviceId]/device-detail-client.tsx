"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ArrowLeft, Calendar, MapPin, Activity, ImageIcon, FileText, Edit } from "lucide-react"
import Link from "next/link"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import { DeviceCarousel } from "./device-carousel"

interface DeviceDetailClientProps {
  device: any
  inspections: any[]
  siblingDevices: any[]
  clientId: string
  locationId: string
}

export function DeviceDetailClient({ device, inspections, siblingDevices, clientId, locationId }: DeviceDetailClientProps) {
  const [selectedTab, setSelectedTab] = useState("info")

  const formatDeviceNumber = (number: string | number): string => {
    if (typeof number === "number") {
      return number.toString().padStart(3, "0")
    }
    if (number.includes("-") || number.length > 3) {
      return number
    }
    return number.padStart(3, "0")
  }

  const formatCategory = (category: string): string => {
    if (!category) return "N/A"
    const categoryMap: Record<string, string> = {
      desratizacion: "Desratización",
      desinsectacion: "Desinsectación",
      control_aves: "Control de Aves",
      higienizado: "Higienizado",
      sanitizacion: "Sanitización",
      exclusion_plagas: "Exclusión de Plagas",
    }
    return categoryMap[category.toLowerCase()] || category
  }

  const getStatusBadge = (status: string) => {
    const statusMap: Record<string, { label: string; variant: any }> = {
      ok: { label: "OK", variant: "default" },
      needs_attention: { label: "Requiere Atención", variant: "secondary" },
      needs_replacement: { label: "Requiere Reemplazo", variant: "destructive" },
      removed: { label: "Removido", variant: "outline" },
      relocated: { label: "Reubicado", variant: "outline" },
    }
    const statusInfo = statusMap[status] || { label: status, variant: "outline" }
    return (
      <Badge variant={statusInfo.variant} className="capitalize">
        {statusInfo.label}
      </Badge>
    )
  }

  return (
    <div className="flex flex-col">
      {/* Device carousel — horizontal navigation between devices of this location */}
      <DeviceCarousel
        devices={siblingDevices}
        currentDeviceId={device.id}
        clientId={clientId}
        locationId={locationId}
      />

      <div className="container mx-auto py-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href={`/dashboard/clients/${clientId}/locations/${locationId}`}>
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold">Dispositivo {formatDeviceNumber(device.device_number)}</h1>
            <p className="text-muted-foreground">
              {device.device_types?.name} - {device.client_locations?.location_name}
            </p>
          </div>
        </div>
        <Link href={`/dashboard/clients/${clientId}/locations/${locationId}`}>
          <Button variant="outline" size="sm">
            <Edit className="h-4 w-4 mr-2" />
            Editar Dispositivo
          </Button>
        </Link>
      </div>

      {/* Main Content */}
      <Tabs value={selectedTab} onValueChange={setSelectedTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="info">Información General</TabsTrigger>
          <TabsTrigger value="history">Historial de Inspecciones</TabsTrigger>
          <TabsTrigger value="stats">Estadísticas</TabsTrigger>
        </TabsList>

        {/* General Info Tab */}
        <TabsContent value="info" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {/* Device Information Card */}
            <Card>
              <CardHeader>
                <CardTitle>Información del Dispositivo</CardTitle>
                <CardDescription>Detalles técnicos y de ubicación</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">N° de Unidad</p>
                    <p className="text-2xl font-bold">{formatDeviceNumber(device.device_number)}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Tipo</p>
                    <p className="text-lg font-semibold">{device.device_types?.name}</p>
                  </div>
                </div>

                <Separator />

                <div>
                  <p className="text-sm font-medium text-muted-foreground mb-2">Categoría de Servicio</p>
                  <Badge variant="outline" className="text-base">
                    {formatCategory(device.device_types?.service_category)}
                  </Badge>
                </div>

                <Separator />

                <div className="space-y-2">
                  <div className="flex items-start gap-2">
                    <MapPin className="h-4 w-4 mt-0.5 text-muted-foreground" />
                    <div className="flex-1">
                      <p className="text-sm font-medium text-muted-foreground">Zona</p>
                      <p className="font-medium">{device.location_zones?.name || device.zone || "No especificada"}</p>
                    </div>
                  </div>

                  {device.floor_level && (
                    <div className="flex items-start gap-2">
                      <MapPin className="h-4 w-4 mt-0.5 text-muted-foreground" />
                      <div className="flex-1">
                        <p className="text-sm font-medium text-muted-foreground">Piso</p>
                        <p className="font-medium">{device.floor_level}</p>
                      </div>
                    </div>
                  )}

                  {device.location_detail && (
                    <div className="flex items-start gap-2">
                      <FileText className="h-4 w-4 mt-0.5 text-muted-foreground" />
                      <div className="flex-1">
                        <p className="text-sm font-medium text-muted-foreground">Ubicación Detallada</p>
                        <p className="text-sm">{device.location_detail}</p>
                      </div>
                    </div>
                  )}
                </div>

                {device.notes && (
                  <>
                    <Separator />
                    <div>
                      <p className="text-sm font-medium text-muted-foreground mb-1">Notas</p>
                      <p className="text-sm">{device.notes}</p>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            {/* Status & Dates Card */}
            <Card>
              <CardHeader>
                <CardTitle>Estado y Fechas</CardTitle>
                <CardDescription>Información de instalación e inspección</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground mb-2">Estado Actual</p>
                  <Badge variant={device.is_active ? "default" : "secondary"} className="text-base">
                    {device.is_active ? "Activo" : "Inactivo"}
                  </Badge>
                </div>

                <Separator />

                <div className="space-y-3">
                  {device.installation_date && (
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">Fecha de Instalación</p>
                        <p className="font-medium">
                          {format(new Date(device.installation_date), "PPP", { locale: es })}
                        </p>
                      </div>
                    </div>
                  )}

                  {device.last_inspection_date && (
                    <div className="flex items-center gap-2">
                      <Activity className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">Última Inspección</p>
                        <p className="font-medium">
                          {format(new Date(device.last_inspection_date), "PPP", { locale: es })}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {(device.installation_photo_url || device.location_photo_url) && (
                  <>
                    <Separator />
                    <div>
                      <p className="text-sm font-medium text-muted-foreground mb-2">Fotografías</p>
                      <div className="flex gap-2">
                        {device.installation_photo_url && (
                          <a
                            href={device.installation_photo_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1 text-sm text-primary hover:underline"
                          >
                            <ImageIcon className="h-4 w-4" />
                            Instalación
                          </a>
                        )}
                        {device.location_photo_url && (
                          <a
                            href={device.location_photo_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1 text-sm text-primary hover:underline"
                          >
                            <ImageIcon className="h-4 w-4" />
                            Ubicación
                          </a>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* History Tab */}
        <TabsContent value="history" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Historial de Inspecciones</CardTitle>
              <CardDescription>
                {inspections.length === 0
                  ? "No hay inspecciones registradas para este dispositivo"
                  : `${inspections.length} inspección(es) registrada(s)`}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {inspections.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Activity className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>No hay inspecciones registradas</p>
                  <p className="text-sm">Las inspecciones aparecerán aquí cuando se realicen servicios</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {inspections.map((inspection) => (
                    <div key={inspection.id} className="border rounded-lg p-4 space-y-3">
                      <div className="flex items-start justify-between">
                        <div className="space-y-1">
                          <p className="font-semibold">
                            {inspection.service_executions?.scheduled_services?.service_types?.name || "Servicio"}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {format(new Date(inspection.inspection_date), "PPP 'a las' p", { locale: es })}
                          </p>
                          {inspection.service_executions?.user_profiles?.full_name && (
                            <p className="text-sm text-muted-foreground">
                              Técnico: {inspection.service_executions.user_profiles.full_name}
                            </p>
                          )}
                        </div>
                        {getStatusBadge(inspection.status)}
                      </div>

                      {inspection.actions_taken && inspection.actions_taken.length > 0 && (
                        <div>
                          <p className="text-sm font-medium mb-1">Acciones Realizadas:</p>
                          <ul className="list-disc list-inside text-sm text-muted-foreground">
                            {inspection.actions_taken.map((action: string, idx: number) => (
                              <li key={idx}>{action}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {inspection.observations && (
                        <div>
                          <p className="text-sm font-medium mb-1">Observaciones:</p>
                          <p className="text-sm text-muted-foreground">{inspection.observations}</p>
                        </div>
                      )}

                      {(inspection.photo_before || inspection.photo_after) && (
                        <div className="flex gap-2 pt-2">
                          {inspection.photo_before && (
                            <a
                              href={inspection.photo_before}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm text-primary hover:underline flex items-center gap-1"
                            >
                              <ImageIcon className="h-3 w-3" />
                              Foto Antes
                            </a>
                          )}
                          {inspection.photo_after && (
                            <a
                              href={inspection.photo_after}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm text-primary hover:underline flex items-center gap-1"
                            >
                              <ImageIcon className="h-3 w-3" />
                              Foto Después
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Stats Tab */}
        <TabsContent value="stats" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Total Inspecciones</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold">{inspections.length}</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Estado OK</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold text-green-600">
                  {inspections.filter((i) => i.status === "ok").length}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Requiere Atención</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold text-yellow-600">
                  {inspections.filter((i) => i.status === "needs_attention").length}
                </p>
              </CardContent>
            </Card>
          </div>

          {inspections.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Tendencia de Estados</CardTitle>
                <CardDescription>Últimas 10 inspecciones</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {inspections.slice(0, 10).map((inspection, idx) => (
                    <div key={inspection.id} className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">
                        {format(new Date(inspection.inspection_date), "dd/MM/yyyy", { locale: es })}
                      </span>
                      {getStatusBadge(inspection.status)}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
      </div>
    </div>
  )
}
