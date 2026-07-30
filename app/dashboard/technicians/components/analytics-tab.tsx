"use client"

import { useEffect, useState } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import {
  getTechnicianEfficiencyMetrics,
  getTechnicianProfitabilityMetrics,
  getTechnicianServiceHistory,
} from "@/actions/technician-analytics"
import {
  RefreshCw,
  DollarSign,
  Clock,
  History,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  CheckCircle,
  MapPin,
  Loader2,
  Zap,
  Target,
} from "lucide-react"

interface AnalyticsTabProps {
  technicianId: string
}

export function AnalyticsTab({ technicianId }: AnalyticsTabProps) {
  const [loading, setLoading] = useState(true)
  const [efficiency, setEfficiency] = useState<any>(null)
  const [profitability, setProfitability] = useState<any>(null)
  const [history, setHistory] = useState<any[]>([])

  const loadData = async () => {
    setLoading(true)
    const [efficiencyResult, profitabilityResult, historyResult] = await Promise.all([
      getTechnicianEfficiencyMetrics(technicianId),
      getTechnicianProfitabilityMetrics(technicianId),
      getTechnicianServiceHistory(technicianId, 10),
    ])

    if (efficiencyResult.success) setEfficiency(efficiencyResult.data)
    if (profitabilityResult.success) setProfitability(profitabilityResult.data)
    if (historyResult.success) setHistory(historyResult.data)
    setLoading(false)
  }

  useEffect(() => {
    loadData()
  }, [technicianId])

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">Cargando analytics...</p>
        </div>
      </div>
    )
  }

  const punctualityColor =
    (efficiency?.onTimePercentage || 0) >= 80
      ? "from-emerald-500 to-green-600"
      : (efficiency?.onTimePercentage || 0) >= 50
        ? "from-yellow-500 to-orange-500"
        : "from-red-500 to-red-600"

  const marginColor =
    (profitability?.profitMargin || 0) >= 50
      ? "text-emerald-600"
      : (profitability?.profitMargin || 0) >= 20
        ? "text-yellow-600"
        : "text-red-600"

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Eficiencia y Rentabilidad</h3>
        <Button variant="outline" size="sm" onClick={loadData} className="rounded-xl">
          <RefreshCw className="h-4 w-4 mr-2" />
          Actualizar
        </Button>
      </div>

      {/* Efficiency + Profitability Side by Side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Efficiency Card */}
        <Card className="p-5">
          <div className="flex items-center gap-2 mb-4">
            <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/30">
              <Zap className="h-4 w-4 text-blue-600" />
            </div>
            <h4 className="font-semibold">Eficiencia Operativa</h4>
          </div>

          <div className="space-y-4">
            {/* Punctuality */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-sm text-muted-foreground">Puntualidad</span>
                <div className="flex items-center gap-2">
                  <span className="text-lg font-bold">{efficiency?.onTimePercentage || 0}%</span>
                  <Badge
                    className={`rounded-full text-[10px] ${
                      (efficiency?.onTimePercentage || 0) >= 80
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-red-100 text-red-700"
                    }`}
                  >
                    {(efficiency?.onTimePercentage || 0) >= 80 ? "Excelente" : "Mejorar"}
                  </Badge>
                </div>
              </div>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${punctualityColor} transition-all duration-500`}
                  style={{ width: `${efficiency?.onTimePercentage || 0}%` }}
                />
              </div>
            </div>

            <Separator />

            {/* Average Time */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">Tiempo promedio</span>
              </div>
              <span className="text-lg font-bold">{efficiency?.averageTimeMinutes || 0} min</span>
            </div>

            <Separator />

            {/* Punctuality Score */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Target className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">Score de puntualidad</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-lg font-bold">{efficiency?.punctualityScore || 0}</span>
                <span className="text-sm text-muted-foreground">/ 10</span>
              </div>
            </div>
          </div>
        </Card>

        {/* Profitability Card */}
        <Card className="p-5">
          <div className="flex items-center gap-2 mb-4">
            <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/30">
              <DollarSign className="h-4 w-4 text-emerald-600" />
            </div>
            <h4 className="font-semibold">Rentabilidad</h4>
          </div>

          <div className="space-y-4">
            {/* Revenue */}
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Ingresos generados</span>
              <span className="text-lg font-bold text-emerald-600">
                ${(profitability?.totalRevenue || 0).toLocaleString("es-CL")}
              </span>
            </div>

            <Separator />

            {/* Costs */}
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Costos de productos</span>
              <span className="text-lg font-bold text-red-600">
                ${(profitability?.totalCosts || 0).toLocaleString("es-CL")}
              </span>
            </div>

            <Separator />

            {/* Profit Margin */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-sm text-muted-foreground">Margen de ganancia</span>
                <div className="flex items-center gap-2">
                  <span className={`text-lg font-bold ${marginColor}`}>{profitability?.profitMargin || 0}%</span>
                  <Badge
                    className={`rounded-full text-[10px] ${
                      (profitability?.profitMargin || 0) >= 50
                        ? "bg-emerald-100 text-emerald-700"
                        : (profitability?.profitMargin || 0) >= 20
                          ? "bg-yellow-100 text-yellow-700"
                          : "bg-red-100 text-red-700"
                    }`}
                  >
                    {(profitability?.profitMargin || 0) >= 50 ? "Rentable" : "Bajo"}
                  </Badge>
                </div>
              </div>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    (profitability?.profitMargin || 0) >= 50
                      ? "bg-gradient-to-r from-emerald-500 to-green-500"
                      : (profitability?.profitMargin || 0) >= 20
                        ? "bg-gradient-to-r from-yellow-500 to-orange-500"
                        : "bg-gradient-to-r from-red-500 to-red-600"
                  }`}
                  style={{ width: `${Math.min(profitability?.profitMargin || 0, 100)}%` }}
                />
              </div>
            </div>

            <Separator />

            {/* Avg per service */}
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Ingreso promedio/servicio</span>
              <span className="text-sm font-bold">
                ${(profitability?.averageRevenuePerService || 0).toLocaleString("es-CL")}
              </span>
            </div>
          </div>
        </Card>
      </div>

      {/* Service History */}
      <Card className="p-5">
        <div className="flex items-center gap-2 mb-4">
          <div className="p-2 rounded-lg bg-purple-50 dark:bg-purple-950/30">
            <History className="h-4 w-4 text-purple-600" />
          </div>
          <h4 className="font-semibold">Historial de Servicios</h4>
        </div>

        {history.length === 0 ? (
          <div className="text-center py-8">
            <History className="mx-auto h-10 w-10 text-muted-foreground/30 mb-2" />
            <p className="text-sm text-muted-foreground">No hay servicios completados aún</p>
          </div>
        ) : (
          <div className="space-y-2">
            {history.map((service, idx) => {
              const clientName = service.scheduled_services?.location?.client?.name || "Cliente"
              const locationName = service.scheduled_services?.location?.name || "Sede"
              const serviceDate = service.completed_at || service.created_at

              return (
                <div
                  key={service.id}
                  className="flex items-center gap-3 p-3 rounded-xl hover:bg-muted/50 transition-colors"
                >
                  <div className="flex-shrink-0">
                    <div
                      className={`h-8 w-8 rounded-lg flex items-center justify-center ${
                        service.status === "completed"
                          ? "bg-emerald-100 dark:bg-emerald-900/30"
                          : "bg-muted"
                      }`}
                    >
                      {service.status === "completed" ? (
                        <CheckCircle className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <Clock className="h-4 w-4 text-muted-foreground" />
                      )}
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{clientName}</p>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <MapPin className="h-3 w-3" />
                      <span className="truncate">{locationName}</span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <Badge
                      variant={service.status === "completed" ? "default" : "secondary"}
                      className="rounded-full text-[10px]"
                    >
                      {service.status === "completed" ? "Completado" : service.status}
                    </Badge>
                    <p className="text-xs text-muted-foreground mt-1">
                      {new Date(serviceDate).toLocaleDateString("es-CL", {
                        day: "numeric",
                        month: "short",
                      })}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Card>
    </div>
  )
}
