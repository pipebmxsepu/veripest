"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { AlertTriangle, AlertCircle, Info, TrendingUp, RefreshCw, CheckCircle } from "lucide-react"
import { generateInventoryAlerts, getRechargeRecommendations } from "@/actions/inventory-alerts"
import type { InventoryAlertItem } from "@/actions/inventory-alerts"
import { toast } from "sonner"

export function InventoryAlertsPanel({ onTransferRequest }: { onTransferRequest?: (productId: string) => void }) {
  const [alerts, setAlerts] = useState<InventoryAlertItem[]>([])
  const [recommendations, setRecommendations] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [view, setView] = useState<"alerts" | "recommendations">("alerts")

  const loadData = async () => {
    try {
      setRefreshing(true)
      const [alertsData, recsData] = await Promise.all([generateInventoryAlerts(), getRechargeRecommendations()])
      setAlerts(alertsData)
      setRecommendations(recsData)
    } catch (error) {
      console.error("Error loading alerts:", error)
      toast.error("Error al cargar alertas")
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    loadData()
    // Auto-refresh every 5 minutes
    const interval = setInterval(loadData, 5 * 60 * 1000)
    return () => clearInterval(interval)
  }, [])

  const criticalAlerts = alerts.filter((a) => a.severity === "critical")
  const warningAlerts = alerts.filter((a) => a.severity === "warning")

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case "critical":
        return <AlertTriangle className="h-5 w-5 text-destructive" />
      case "warning":
        return <AlertCircle className="h-5 w-5 text-yellow-600 dark:text-yellow-400" />
      default:
        return <Info className="h-5 w-5 text-blue-600 dark:text-blue-400" />
    }
  }

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "critical":
        return "destructive"
      case "warning":
        return "secondary"
      default:
        return "default"
    }
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high":
        return "destructive"
      case "medium":
        return "secondary"
      default:
        return "secondary"
    }
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Alertas Críticas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-8 w-8 text-destructive" />
              <span className="text-3xl font-bold">{criticalAlerts.length}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Advertencias</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <AlertCircle className="h-8 w-8 text-yellow-600 dark:text-yellow-400" />
              <span className="text-3xl font-bold">{warningAlerts.length}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Técnicos con Alertas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <TrendingUp className="h-8 w-8 text-blue-600 dark:text-blue-400" />
              <span className="text-3xl font-bold">{recommendations.length}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Panel */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Centro de Alertas de Inventario</CardTitle>
              <CardDescription>Monitoreo automático y recomendaciones inteligentes</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button variant={view === "alerts" ? "default" : "outline"} size="sm" onClick={() => setView("alerts")}>
                Alertas
              </Button>
              <Button
                variant={view === "recommendations" ? "default" : "outline"}
                size="sm"
                onClick={() => setView("recommendations")}
              >
                Recomendaciones
              </Button>
              <Button variant="outline" size="sm" onClick={loadData} disabled={refreshing}>
                <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {view === "alerts" ? (
            <ScrollArea className="h-[500px] pr-4">
              {alerts.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <CheckCircle className="h-12 w-12 text-emerald-600 dark:text-emerald-400" />
                  <p className="mt-4 text-sm text-muted-foreground">No hay alertas de inventario</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {alerts.map((alert) => (
                    <Alert key={alert.id} variant={alert.severity === "critical" ? "destructive" : "default"}>
                      <div className="flex items-start gap-3">
                        {getSeverityIcon(alert.severity)}
                        <div className="flex-1 space-y-1">
                          <div className="flex items-start justify-between">
                            <div>
                              <p className="font-semibold">{alert.title}</p>
                              <AlertDescription>{alert.message}</AlertDescription>
                            </div>
                            <Badge variant={getSeverityColor(alert.severity) as any} className="shrink-0">
                              {alert.severity === "critical" ? "CRÍTICO" : "ADVERTENCIA"}
                            </Badge>
                          </div>
                          {alert.recommendedAction && (
                            <div className="mt-2 rounded bg-background/50 p-2">
                              <p className="text-sm">
                                <span className="font-medium">Acción recomendada:</span> {alert.recommendedAction}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    </Alert>
                  ))}
                </div>
              )}
            </ScrollArea>
          ) : (
            <ScrollArea className="h-[500px] pr-4">
              {recommendations.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <CheckCircle className="h-12 w-12 text-emerald-600 dark:text-emerald-400" />
                  <p className="mt-4 text-sm text-muted-foreground">Todos los técnicos tienen stock suficiente</p>
                </div>
              ) : (
                <div className="space-y-6">
                  {recommendations.map((rec) => (
                    <div key={rec.technicianId} className="rounded-lg border bg-card p-4">
                      <h3 className="mb-3 font-semibold">{rec.technician}</h3>
                      <div className="space-y-2">
                        {rec.recommendations.map((item: any, idx: number) => (
                          <div key={idx} className="flex items-start justify-between rounded border p-3">
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <p className="font-medium">{item.productName}</p>
                                <Badge variant={getPriorityColor(item.priority) as any} className="text-xs">
                                  {item.priority === "high"
                                    ? "URGENTE"
                                    : item.priority === "medium"
                                      ? "PRIORIDAD"
                                      : "NORMAL"}
                                </Badge>
                              </div>
                              <p className="mt-1 text-sm text-muted-foreground">{item.reason}</p>
                              <div className="mt-2 flex items-center gap-4 text-sm">
                                <span>
                                  Stock:{" "}
                                  <span className="font-medium">
                                    {item.currentStock}
                                    {item.unit}
                                  </span>
                                </span>
                                {item.recommendedQuantity !== null && (
                                  <span className="text-emerald-600 dark:text-emerald-400">
                                    Recargar:{" "}
                                    <span className="font-semibold">
                                      +{item.recommendedQuantity}
                                      {item.unit}
                                    </span>
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                      <Separator className="my-3" />
                      <Button variant="outline" size="sm" className="w-full bg-transparent" onClick={() => onTransferRequest?.(rec.recommendations[0]?.productId)}>
                        Transferir productos a {rec.technician}
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
