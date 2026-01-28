"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Calendar, MapPin, Clock, CheckCircle2, AlertCircle, TrendingUp, Wrench } from "lucide-react"
import Link from "next/link"
import { useEffect, useState } from "react"
import type { GPSCoordinates } from "@/lib/gps-validation"
import { getCurrentPosition } from "@/lib/gps-validation"

interface TechnicianDashboardProps {
  technician: any
  todayServices: any[]
  upcomingServices: any[]
  metrics: any
}

export function TechnicianDashboard({
  technician,
  todayServices,
  upcomingServices,
  metrics,
}: TechnicianDashboardProps) {
  const [currentLocation, setCurrentLocation] = useState<GPSCoordinates | null>(null)
  const [locationError, setLocationError] = useState<string | null>(null)

  useEffect(() => {
    async function getLocation() {
      try {
        const coords = await getCurrentPosition()
        setCurrentLocation(coords)
      } catch (error) {
        setLocationError((error as Error).message)
      }
    }

    getLocation()
  }, [])

  const pendingServices = todayServices.filter((s) => s.status === "scheduled" || s.status === "confirmed")
  const inProgressServices = todayServices.filter((s) => s.status === "in_progress")
  const completedServices = todayServices.filter((s) => s.status === "completed")

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-6">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-2xl font-bold">Hola, {technician.full_name?.split(" ")[0] || "Técnico"}</h1>
              <p className="text-blue-100 text-sm">
                {new Date().toLocaleDateString("es-CL", {
                  weekday: "long",
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </p>
            </div>
            <div className="bg-white/20 backdrop-blur-sm rounded-full p-3">
              <Wrench className="h-6 w-6" />
            </div>
          </div>

          {/* GPS Status */}
          {locationError && (
            <div className="bg-yellow-500/20 border border-yellow-500/30 rounded-lg p-3 mb-4">
              <div className="flex items-start gap-2">
                <AlertCircle className="h-5 w-5 text-yellow-300 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-yellow-100">GPS desactivado</p>
                  <p className="text-xs text-yellow-200 mt-1">{locationError}</p>
                </div>
              </div>
            </div>
          )}

          {currentLocation && (
            <div className="bg-white/10 backdrop-blur-sm rounded-lg p-3">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-green-300" />
                <p className="text-sm text-white">
                  GPS activo - Precisión: {Math.round(currentLocation.accuracy || 0)}m
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 -mt-4">
        {/* Métricas del día */}
        <div className="grid grid-cols-3 gap-3 mb-6">
          <Card className="border-0 shadow-md">
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-blue-600">{pendingServices.length}</div>
              <p className="text-xs text-gray-600 mt-1">Pendientes</p>
            </CardContent>
          </Card>
          <Card className="border-0 shadow-md">
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-orange-600">{inProgressServices.length}</div>
              <p className="text-xs text-gray-600 mt-1">En Progreso</p>
            </CardContent>
          </Card>
          <Card className="border-0 shadow-md">
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-green-600">{completedServices.length}</div>
              <p className="text-xs text-gray-600 mt-1">Completados</p>
            </CardContent>
          </Card>
        </div>

        {/* Servicios de hoy */}
        <Card className="border-0 shadow-md mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Servicios de Hoy
            </CardTitle>
            <CardDescription>{todayServices.length} servicios programados</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {todayServices.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <CheckCircle2 className="h-12 w-12 mx-auto mb-3 text-gray-300" />
                <p>No tienes servicios programados para hoy</p>
              </div>
            ) : (
              todayServices.map((service) => (
                <Link key={service.id} href={`/tecnico/service/${service.id}`}>
                  <div className="bg-gray-50 rounded-lg p-4 hover:bg-gray-100 transition-colors cursor-pointer border border-gray-200">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1">
                        <h3 className="font-semibold text-gray-900">{service.client?.client_name}</h3>
                        <p className="text-sm text-gray-600">{service.location?.location_name}</p>
                      </div>
                      <StatusBadge status={service.status} />
                    </div>
                    <div className="flex items-center gap-4 text-sm text-gray-600">
                      <div className="flex items-center gap-1">
                        <Clock className="h-4 w-4" />
                        <span>{service.scheduled_time || "No especificada"}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <MapPin className="h-4 w-4" />
                        <span className="truncate">{service.location?.address}</span>
                      </div>
                    </div>
                    <div className="mt-2">
                      <Badge variant="secondary" className="text-xs">
                        {service.service_type?.name}
                      </Badge>
                    </div>
                  </div>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        {/* Servicios próximos */}
        {upcomingServices.length > 0 && (
          <Card className="border-0 shadow-md mb-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                Próximos Servicios
              </CardTitle>
              <CardDescription>Próximos 7 días</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {upcomingServices.slice(0, 5).map((service) => (
                <div key={service.id} className="flex items-center justify-between py-2 border-b last:border-0">
                  <div className="flex-1">
                    <p className="font-medium text-sm">{service.client?.client_name}</p>
                    <p className="text-xs text-gray-600">{service.location?.location_name}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium text-gray-900">
                      {new Date(service.scheduled_date).toLocaleDateString("es-CL", {
                        day: "numeric",
                        month: "short",
                      })}
                    </p>
                    <p className="text-xs text-gray-600">{service.scheduled_time}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Métricas de rendimiento */}
        {metrics && (
          <Card className="border-0 shadow-md">
            <CardHeader>
              <CardTitle>Mi Desempeño</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-2xl font-bold text-gray-900">{metrics.services_completed || 0}</p>
                  <p className="text-sm text-gray-600">Servicios Completados</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-gray-900">
                    {metrics.average_rating ? metrics.average_rating.toFixed(1) : "N/A"}
                  </p>
                  <p className="text-sm text-gray-600">Calificación Promedio</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const statusConfig = {
    scheduled: { label: "Programado", className: "bg-blue-100 text-blue-700" },
    confirmed: { label: "Confirmado", className: "bg-green-100 text-green-700" },
    in_progress: { label: "En Progreso", className: "bg-orange-100 text-orange-700" },
    completed: { label: "Completado", className: "bg-green-100 text-green-700" },
    cancelled: { label: "Cancelado", className: "bg-red-100 text-red-700" },
  }

  const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.scheduled

  return <Badge className={`${config.className} text-xs`}>{config.label}</Badge>
}
