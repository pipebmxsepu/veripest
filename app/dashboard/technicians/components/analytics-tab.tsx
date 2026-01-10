"use client"

import { useEffect, useState } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  getTechnicianEfficiencyMetrics,
  getTechnicianProfitabilityMetrics,
  getTechnicianServiceHistory,
} from "@/actions/technician-analytics"
import { RefreshCw, DollarSign, Clock, History } from "lucide-react"
import { Badge } from "@/components/ui/badge"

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
    return <div className="text-center py-8">Cargando analytics...</div>
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Analytics de Eficiencia y Rentabilidad</h3>
        <Button variant="outline" size="sm" onClick={loadData}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Actualizar
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Eficiencia Operativa */}
        <Card className="p-6">
          <div className="flex items-center gap-2 mb-4">
            <Clock className="h-5 w-5 text-blue-600" />
            <h4 className="font-semibold">Eficiencia Operativa</h4>
          </div>
          <div className="space-y-3">
            <div>
              <p className="text-sm text-muted-foreground">Tiempo Promedio por Servicio</p>
              <p className="text-2xl font-bold">{efficiency?.averageTimeMinutes || 0} min</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Puntualidad</p>
              <div className="flex items-center gap-2">
                <p className="text-2xl font-bold">{efficiency?.onTimePercentage || 0}%</p>
                <Badge variant={efficiency?.onTimePercentage >= 80 ? "default" : "destructive"}>
                  {efficiency?.onTimePercentage >= 80 ? "Excelente" : "Mejorar"}
                </Badge>
              </div>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Score de Puntualidad</p>
              <p className="text-2xl font-bold">{efficiency?.punctualityScore || 0} / 10</p>
            </div>
          </div>
        </Card>

        {/* Rentabilidad */}
        <Card className="p-6">
          <div className="flex items-center gap-2 mb-4">
            <DollarSign className="h-5 w-5 text-green-600" />
            <h4 className="font-semibold">Rentabilidad</h4>
          </div>
          <div className="space-y-3">
            <div>
              <p className="text-sm text-muted-foreground">Ingresos Generados</p>
              <p className="text-2xl font-bold text-green-600">${profitability?.totalRevenue?.toLocaleString() || 0}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Costos de Productos</p>
              <p className="text-2xl font-bold text-red-600">${profitability?.totalCosts?.toLocaleString() || 0}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Margen de Ganancia</p>
              <div className="flex items-center gap-2">
                <p className="text-2xl font-bold">{profitability?.profitMargin || 0}%</p>
                <Badge variant={profitability?.profitMargin >= 50 ? "default" : "secondary"}>
                  {profitability?.profitMargin >= 50 ? "Rentable" : "Bajo"}
                </Badge>
              </div>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Ingreso Promedio/Servicio</p>
              <p className="text-lg font-semibold">${profitability?.averageRevenuePerService?.toLocaleString() || 0}</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Historial Reciente */}
      <Card className="p-6">
        <div className="flex items-center gap-2 mb-4">
          <History className="h-5 w-5 text-purple-600" />
          <h4 className="font-semibold">Historial Reciente de Servicios</h4>
        </div>
        {history.length === 0 ? (
          <p className="text-center text-muted-foreground py-8">No hay servicios completados aún</p>
        ) : (
          <div className="space-y-3">
            {history.map((service) => (
              <div key={service.id} className="flex items-center justify-between p-3 border rounded-lg">
                <div className="flex-1">
                  <p className="font-medium">{service.scheduled_services?.location?.client?.name || "Cliente"}</p>
                  <p className="text-sm text-muted-foreground">
                    {service.scheduled_services?.location?.name || "Sede"}
                  </p>
                </div>
                <div className="text-right">
                  <Badge variant={service.status === "completed" ? "default" : "secondary"}>{service.status}</Badge>
                  <p className="text-sm text-muted-foreground mt-1">
                    {new Date(service.completed_at || service.created_at).toLocaleDateString("es-CL")}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}
