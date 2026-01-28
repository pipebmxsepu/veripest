"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  MapPin,
  Clock,
  QrCode,
  Shield,
  ShieldCheck,
  ShieldAlert,
  User,
  List,
  Map,
} from "lucide-react"
import { format } from "date-fns"
import { es } from "date-fns/locale"

interface VerificationMapViewProps {
  service: any
  inspections: any[]
  verificationLogs: any[]
  locationCoords: {
    latitude?: number
    longitude?: number
  }
}

export function VerificationMapView({
  service,
  inspections,
  verificationLogs,
  locationCoords,
}: VerificationMapViewProps) {
  const [viewMode, setViewMode] = useState<"list" | "map">("list")

  // Calcular estadísticas
  const stats = {
    total: inspections.length,
    inspected: inspections.filter((i) => i.status === "inspected").length,
    skipped: inspections.filter((i) => i.status === "skipped").length,
    qrVerified: inspections.filter((i) => i.qr_scanned).length,
    withinRange: verificationLogs.filter((l) => l.within_radius).length,
    outOfRange: verificationLogs.filter((l) => l.verification_status === "out_of_range").length,
    invalidQR: verificationLogs.filter((l) => l.verification_status === "invalid_qr").length,
  }

  const getVerificationBadge = (log: any) => {
    switch (log?.verification_status) {
      case "valid":
        return <Badge className="bg-emerald-500">Válido</Badge>
      case "out_of_range":
        return <Badge variant="destructive">Fuera de rango</Badge>
      case "invalid_qr":
        return <Badge variant="destructive">QR inválido</Badge>
      case "no_gps":
        return <Badge variant="secondary">Sin GPS</Badge>
      default:
        return <Badge variant="outline">Sin verificar</Badge>
    }
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Dispositivos</p>
                <p className="text-2xl font-bold">
                  {stats.inspected}/{stats.total}
                </p>
              </div>
              <Shield className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">QR Verificados</p>
                <p className="text-2xl font-bold text-emerald-600">{stats.qrVerified}</p>
              </div>
              <QrCode className="h-8 w-8 text-emerald-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">En Rango</p>
                <p className="text-2xl font-bold text-blue-600">{stats.withinRange}</p>
              </div>
              <MapPin className="h-8 w-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Alertas</p>
                <p className="text-2xl font-bold text-amber-600">{stats.outOfRange + stats.invalidQR}</p>
              </div>
              <AlertTriangle className="h-8 w-8 text-amber-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Service Info */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5" />
            Información del Servicio
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Técnico</p>
              <p className="font-medium">
                {service.user_profiles?.first_name} {service.user_profiles?.last_name}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Ubicación</p>
              <p className="font-medium">{service.client_locations?.address}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Coordenadas Base</p>
              <p className="font-medium">
                {locationCoords.latitude && locationCoords.longitude
                  ? `${locationCoords.latitude}, ${locationCoords.longitude}`
                  : "No configuradas"}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* View Toggle */}
      <div className="flex justify-end">
        <div className="flex gap-2">
          <Button variant={viewMode === "list" ? "default" : "outline"} size="sm" onClick={() => setViewMode("list")}>
            <List className="h-4 w-4 mr-2" />
            Lista
          </Button>
          <Button variant={viewMode === "map" ? "default" : "outline"} size="sm" onClick={() => setViewMode("map")}>
            <Map className="h-4 w-4 mr-2" />
            Mapa
          </Button>
        </div>
      </div>

      {viewMode === "list" ? (
        /* Inspection Timeline */
        <Card>
          <CardHeader>
            <CardTitle>Recorrido del Técnico</CardTitle>
            <CardDescription>Historial de inspecciones con verificación de presencia</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {inspections
                .sort((a, b) => new Date(a.inspected_at || 0).getTime() - new Date(b.inspected_at || 0).getTime())
                .map((inspection, index) => {
                  const log = verificationLogs.find((l) => l.device_inspection_id === inspection.id)

                  return (
                    <div key={inspection.id} className="flex gap-4 pb-4 border-b last:border-0">
                      {/* Timeline indicator */}
                      <div className="flex flex-col items-center">
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center ${
                            inspection.qr_scanned
                              ? "bg-emerald-500/20 text-emerald-600"
                              : inspection.status === "skipped"
                                ? "bg-gray-500/20 text-gray-500"
                                : "bg-amber-500/20 text-amber-600"
                          }`}
                        >
                          {inspection.qr_scanned ? (
                            <ShieldCheck className="h-5 w-5" />
                          ) : inspection.status === "skipped" ? (
                            <XCircle className="h-5 w-5" />
                          ) : (
                            <ShieldAlert className="h-5 w-5" />
                          )}
                        </div>
                        {index < inspections.length - 1 && <div className="w-0.5 h-full bg-border mt-2" />}
                      </div>

                      {/* Content */}
                      <div className="flex-1">
                        <div className="flex items-start justify-between">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-medium">#{inspection.device_number}</span>
                              <Badge variant="outline">{inspection.device_type}</Badge>
                              {getVerificationBadge(log)}
                            </div>
                            {inspection.zone_name && (
                              <p className="text-sm text-muted-foreground">{inspection.zone_name}</p>
                            )}
                          </div>
                          {inspection.inspected_at && (
                            <span className="text-sm text-muted-foreground flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {format(new Date(inspection.inspected_at), "HH:mm:ss", {
                                locale: es,
                              })}
                            </span>
                          )}
                        </div>

                        {/* Verification details */}
                        {log && (
                          <div className="mt-2 p-3 bg-muted/50 rounded-lg text-sm">
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <span className="text-muted-foreground">Distancia:</span>{" "}
                                <span className="font-medium">
                                  {log.distance_meters ? `${Math.round(log.distance_meters)}m` : "N/A"}
                                </span>
                              </div>
                              <div>
                                <span className="text-muted-foreground">Precisión GPS:</span>{" "}
                                <span className="font-medium">
                                  {log.accuracy ? `${Math.round(log.accuracy)}m` : "N/A"}
                                </span>
                              </div>
                              <div>
                                <span className="text-muted-foreground">QR Match:</span>{" "}
                                {log.qr_match ? (
                                  <CheckCircle2 className="inline h-4 w-4 text-emerald-500" />
                                ) : (
                                  <XCircle className="inline h-4 w-4 text-red-500" />
                                )}
                              </div>
                              <div>
                                <span className="text-muted-foreground">En rango:</span>{" "}
                                {log.within_radius ? (
                                  <CheckCircle2 className="inline h-4 w-4 text-emerald-500" />
                                ) : (
                                  <XCircle className="inline h-4 w-4 text-red-500" />
                                )}
                              </div>
                            </div>
                            {log.latitude && log.longitude && (
                              <div className="mt-2 pt-2 border-t">
                                <span className="text-muted-foreground">Coordenadas:</span>{" "}
                                <a
                                  href={`https://www.google.com/maps?q=${log.latitude},${log.longitude}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-blue-500 hover:underline"
                                >
                                  {log.latitude.toFixed(6)}, {log.longitude.toFixed(6)}
                                </a>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Inspection result */}
                        {inspection.condition && (
                          <div className="mt-2 flex items-center gap-2">
                            <Badge
                              variant={
                                inspection.condition === "good"
                                  ? "default"
                                  : inspection.condition === "damaged"
                                    ? "secondary"
                                    : "destructive"
                              }
                            >
                              {inspection.condition === "good"
                                ? "Bueno"
                                : inspection.condition === "damaged"
                                  ? "Dañado"
                                  : inspection.condition === "needs_replacement"
                                    ? "Reemplazar"
                                    : "Faltante"}
                            </Badge>
                            <span className="text-sm text-muted-foreground">
                              Actividad: {inspection.activity_level || 0}/5
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
            </div>
          </CardContent>
        </Card>
      ) : (
        /* Map View */
        <Card>
          <CardHeader>
            <CardTitle>Mapa de Verificación</CardTitle>
            <CardDescription>Ubicaciones GPS de cada inspección</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="aspect-video bg-muted rounded-lg flex items-center justify-center">
              {/* Map integration would go here - using iframe for Google Maps */}
              {locationCoords.latitude && locationCoords.longitude ? (
                <iframe
                  width="100%"
                  height="100%"
                  style={{ border: 0, borderRadius: "0.5rem" }}
                  loading="lazy"
                  allowFullScreen
                  src={`https://www.google.com/maps/embed/v1/place?key=YOUR_API_KEY&q=${locationCoords.latitude},${locationCoords.longitude}&zoom=18`}
                />
              ) : (
                <div className="text-center text-muted-foreground">
                  <MapPin className="h-12 w-12 mx-auto mb-2" />
                  <p>No hay coordenadas configuradas para esta ubicación</p>
                  <p className="text-sm">Configure las coordenadas en la ficha del cliente</p>
                </div>
              )}
            </div>

            {/* Legend */}
            <div className="mt-4 flex flex-wrap gap-4 justify-center">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded-full bg-blue-500" />
                <span className="text-sm">Ubicación base</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded-full bg-emerald-500" />
                <span className="text-sm">Verificado en rango</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded-full bg-red-500" />
                <span className="text-sm">Fuera de rango</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded-full bg-amber-500" />
                <span className="text-sm">Sin verificar</span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Alerts Section */}
      {(stats.outOfRange > 0 || stats.invalidQR > 0) && (
        <Card className="border-amber-500/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-amber-600">
              <AlertTriangle className="h-5 w-5" />
              Alertas de Verificación
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {verificationLogs
                .filter((l) => l.verification_status !== "valid")
                .map((log) => {
                  const inspection = inspections.find((i) => i.id === log.device_inspection_id)
                  return (
                    <div key={log.id} className="flex items-center justify-between p-3 bg-amber-500/10 rounded-lg">
                      <div className="flex items-center gap-3">
                        <ShieldAlert className="h-5 w-5 text-amber-600" />
                        <div>
                          <p className="font-medium">Dispositivo #{inspection?.device_number}</p>
                          <p className="text-sm text-muted-foreground">
                            {log.verification_status === "out_of_range"
                              ? `Fuera de rango: ${Math.round(log.distance_meters)}m`
                              : log.verification_status === "invalid_qr"
                                ? "Código QR no coincide"
                                : "Sin GPS"}
                          </p>
                        </div>
                      </div>
                      <span className="text-sm text-muted-foreground">
                        {format(new Date(log.created_at), "HH:mm:ss", { locale: es })}
                      </span>
                    </div>
                  )
                })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
