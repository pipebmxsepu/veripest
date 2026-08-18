"use client"

import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import {
  TrendingUp,
  Clock,
  CheckCircle,
  XCircle,
  DollarSign,
  Star,
  Zap,
  Target,
  Calendar,
} from "lucide-react"

interface PerformanceSectionProps {
  technicianId: string
  performance: any
}

export function PerformanceSection({ technicianId, performance }: PerformanceSectionProps) {
  if (!performance) {
    return (
      <div className="rounded-2xl border border-border p-12 text-center">
        <TrendingUp className="mx-auto h-12 w-12 text-muted-foreground/30 mb-3" />
        <p className="text-sm font-medium text-muted-foreground">No hay datos de desempeño disponibles</p>
        <p className="text-xs text-muted-foreground/70 mt-1">
          Los datos se generarán cuando se completen servicios
        </p>
      </div>
    )
  }

  const completionRate =
    performance.total_services > 0
      ? Math.round((performance.completed_services / performance.total_services) * 100)
      : 0

  const cancellationRate =
    performance.total_services > 0
      ? Math.round((performance.cancelled_services / performance.total_services) * 100)
      : 0

  const getRatingColor = (rating: number) => {
    if (rating >= 4.5) return "text-emerald-600"
    if (rating >= 3.5) return "text-blue-600"
    if (rating >= 2.5) return "text-yellow-600"
    return "text-red-600"
  }

  const getRatingBadge = (rating: number) => {
    if (rating >= 4.5) return { label: "Excelente", variant: "default" as const, color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300" }
    if (rating >= 3.5) return { label: "Bueno", variant: "default" as const, color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300" }
    if (rating >= 2.5) return { label: "Regular", variant: "secondary" as const, color: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300" }
    return { label: "Mejorar", variant: "destructive" as const, color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300" }
  }

  const metrics = [
    {
      label: "Total Servicios",
      value: performance.total_services,
      icon: Target,
      color: "from-blue-500 to-blue-600",
      bgLight: "bg-blue-50 dark:bg-blue-950/30",
    },
    {
      label: "Completados",
      value: performance.completed_services,
      icon: CheckCircle,
      color: "from-emerald-500 to-emerald-600",
      bgLight: "bg-emerald-50 dark:bg-emerald-950/30",
      badge: completionRate > 0 ? `${completionRate}%` : undefined,
      badgeColor: completionRate >= 80 ? "bg-emerald-100 text-emerald-700" : completionRate >= 50 ? "bg-yellow-100 text-yellow-700" : "bg-red-100 text-red-700",
    },
    {
      label: "Cancelados",
      value: performance.cancelled_services,
      icon: XCircle,
      color: "from-red-500 to-red-600",
      bgLight: "bg-red-50 dark:bg-red-950/30",
      badge: cancellationRate > 0 ? `${cancellationRate}%` : undefined,
      badgeColor: "bg-red-100 text-red-700",
    },
    {
      label: "Ingresos",
      // "Sin datos aún" en vez de "$0" pelado -- un $0 sin contexto se lee
      // como que el tecnico no genera ingresos, cuando en realidad es que
      // todavia no termina ningun servicio.
      value: performance.completed_services > 0
        ? `$${(performance.total_revenue || 0).toLocaleString("es-CL")}`
        : "Sin datos aún",
      icon: DollarSign,
      color: "from-emerald-500 to-green-600",
      bgLight: "bg-emerald-50 dark:bg-emerald-950/30",
    },
    {
      label: "Tiempo Promedio",
      value: performance.average_service_time
        ? `${Math.round(performance.average_service_time)} min`
        : "Sin datos aún",
      icon: Clock,
      color: "from-purple-500 to-purple-600",
      bgLight: "bg-purple-50 dark:bg-purple-950/30",
    },
    {
      label: "Último Servicio",
      value: performance.last_service_date
        ? new Date(performance.last_service_date).toLocaleDateString("es-CL", { day: "numeric", month: "short" })
        : "Sin datos aún",
      icon: Calendar,
      color: "from-orange-500 to-orange-600",
      bgLight: "bg-orange-50 dark:bg-orange-950/30",
    },
  ]

  const ratingBadge = performance.average_rating ? getRatingBadge(performance.average_rating) : null

  return (
    <div className="space-y-4">
      {/* Rating Highlight */}
      {performance.average_rating && (
        <div className="rounded-2xl border border-border bg-card p-6">
          <div className="flex items-center gap-4">
            <div className={`p-3 rounded-xl bg-gradient-to-br ${performance.average_rating >= 4 ? "from-emerald-500 to-green-600" : performance.average_rating >= 3 ? "from-blue-500 to-blue-600" : "from-yellow-500 to-orange-600"} shadow-lg`}>
              <Star className="h-6 w-6 text-white fill-white" />
            </div>
            <div className="flex-1">
              <p className="text-sm text-muted-foreground">Calificación Promedio</p>
              <div className="flex items-center gap-3">
                <p className={`text-3xl font-bold ${getRatingColor(performance.average_rating)}`}>
                  {performance.average_rating.toFixed(1)}
                </p>
                <span className="text-lg text-muted-foreground">/ 5.0</span>
                {ratingBadge && (
                  <Badge className={`rounded-full text-xs ${ratingBadge.color}`}>
                    {ratingBadge.label}
                  </Badge>
                )}
              </div>
            </div>
            {/* Star visualization */}
            <div className="hidden sm:flex gap-0.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  className={`h-5 w-5 ${
                    star <= Math.round(performance.average_rating)
                      ? "text-yellow-400 fill-yellow-400"
                      : "text-gray-200 dark:text-gray-700"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        {metrics.map((metric) => {
          const Icon = metric.icon
          return (
            <Card key={metric.label} className="p-4 hover:shadow-sm transition-shadow">
              <div className="flex items-start gap-3">
                <div className={`p-2 rounded-lg ${metric.bgLight}`}>
                  <Icon className={`h-4 w-4 bg-gradient-to-br ${metric.color} bg-clip-text`} style={{ color: "inherit" }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-muted-foreground">{metric.label}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <p className="text-lg font-bold truncate">{metric.value}</p>
                    {metric.badge && (
                      <Badge className={`rounded-full text-[10px] px-1.5 py-0 ${metric.badgeColor}`}>
                        {metric.badge}
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          )
        })}
      </div>

      {/* Completion Rate Bar */}
      {performance.total_services > 0 && (
        <Card className="p-5">
          <div className="flex items-center gap-2 mb-3">
            <Zap className="h-4 w-4 text-muted-foreground" />
            <p className="text-sm font-medium">Tasa de Completitud</p>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Progreso</span>
              <span className="font-bold">{completionRate}%</span>
            </div>
            <div className="h-3 rounded-full bg-muted overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  completionRate >= 80
                    ? "bg-gradient-to-r from-emerald-500 to-green-500"
                    : completionRate >= 50
                      ? "bg-gradient-to-r from-yellow-500 to-orange-500"
                      : "bg-gradient-to-r from-red-500 to-red-600"
                }`}
                style={{ width: `${completionRate}%` }}
              />
            </div>
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{performance.completed_services} completados</span>
              <span>{performance.total_services} total</span>
            </div>
          </div>
        </Card>
      )}
    </div>
  )
}
