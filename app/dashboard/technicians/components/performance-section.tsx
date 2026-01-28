"use client"

import { Card } from "@/components/ui/card"
import { TrendingUp, Clock, CheckCircle, XCircle, DollarSign, Star } from "lucide-react"

interface PerformanceSectionProps {
  technicianId: string
  performance: any
}

export function PerformanceSection({ technicianId, performance }: PerformanceSectionProps) {
  if (!performance) {
    return (
      <Card className="p-8 text-center text-muted-foreground">
        <TrendingUp className="mx-auto h-12 w-12 mb-4 opacity-30" />
        <p>No hay datos de desempeño disponibles</p>
        <p className="text-sm mt-2">Los datos se generarán automáticamente cuando se completen servicios</p>
      </Card>
    )
  }

  const completionRate =
    performance.total_services > 0
      ? ((performance.completed_services / performance.total_services) * 100).toFixed(1)
      : 0

  const metrics = [
    {
      label: "Total de Servicios",
      value: performance.total_services,
      icon: TrendingUp,
      color: "text-blue-600",
    },
    {
      label: "Completados",
      value: performance.completed_services,
      icon: CheckCircle,
      color: "text-green-600",
    },
    {
      label: "Cancelados",
      value: performance.cancelled_services,
      icon: XCircle,
      color: "text-red-600",
    },
    {
      label: "Tasa de Completitud",
      value: `${completionRate}%`,
      icon: Star,
      color: "text-yellow-600",
    },
    {
      label: "Ingresos Generados",
      value: `$${performance.total_revenue?.toLocaleString() || 0}`,
      icon: DollarSign,
      color: "text-emerald-600",
    },
    {
      label: "Tiempo Promedio",
      value: performance.average_service_time ? `${Math.round(performance.average_service_time)} min` : "N/A",
      icon: Clock,
      color: "text-purple-600",
    },
  ]

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {metrics.map((metric) => {
          const Icon = metric.icon
          return (
            <Card key={metric.label} className="p-6">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <p className="text-sm text-muted-foreground mb-1">{metric.label}</p>
                  <p className="text-2xl font-bold">{metric.value}</p>
                </div>
                <Icon className={`h-8 w-8 ${metric.color}`} />
              </div>
            </Card>
          )
        })}
      </div>

      {performance.average_rating && (
        <Card className="p-6">
          <div className="flex items-center gap-4">
            <Star className="h-8 w-8 text-yellow-500 fill-yellow-500" />
            <div>
              <p className="text-sm text-muted-foreground">Calificación Promedio</p>
              <p className="text-3xl font-bold">{performance.average_rating.toFixed(1)} / 5.0</p>
            </div>
          </div>
        </Card>
      )}

      {performance.last_service_date && (
        <Card className="p-6">
          <p className="text-sm text-muted-foreground mb-1">Último Servicio</p>
          <p className="text-lg font-semibold">
            {new Date(performance.last_service_date).toLocaleDateString("es-CL", {
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </p>
        </Card>
      )}
    </div>
  )
}
