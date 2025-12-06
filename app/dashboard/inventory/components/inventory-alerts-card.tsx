"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { AlertTriangle, CheckCircle } from "lucide-react"
import type { InventoryAlert } from "@/types/operational"
import { resolveInventoryAlert } from "@/actions/inventory"
import { toast } from "sonner"

interface InventoryAlertsCardProps {
  alerts: InventoryAlert[]
}

export function InventoryAlertsCard({ alerts }: InventoryAlertsCardProps) {
  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "critical":
        return "bg-red-500/10 text-red-600 border-red-500/20"
      case "warning":
        return "bg-yellow-500/10 text-yellow-600 border-yellow-500/20"
      default:
        return "bg-blue-500/10 text-blue-600 border-blue-500/20"
    }
  }

  const getAlertTypeLabel = (type: string) => {
    switch (type) {
      case "low_stock":
        return "Stock Bajo"
      case "out_of_stock":
        return "Sin Stock"
      case "expiring_soon":
        return "Por Vencer"
      case "expired":
        return "Vencido"
      default:
        return type
    }
  }

  const handleResolve = async (alertId: string) => {
    const result = await resolveInventoryAlert(alertId)
    if (result.success) {
      toast.success("Alerta resuelta")
    } else {
      toast.error(result.error || "Error al resolver la alerta")
    }
  }

  return (
    <Card className="border-yellow-500/50 bg-yellow-500/5">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <AlertTriangle className="h-5 w-5 text-yellow-500" />
          Alertas de Inventario ({alerts.length})
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {alerts.slice(0, 5).map((alert) => (
            <div key={alert.id} className="flex items-center justify-between rounded-lg border bg-background p-3">
              <div className="flex items-center gap-3">
                <Badge className={getSeverityColor(alert.severity)}>{getAlertTypeLabel(alert.alert_type)}</Badge>
                <div>
                  <p className="font-medium">{alert.product?.name || "Producto"}</p>
                  <p className="text-sm text-muted-foreground">{alert.alert_message}</p>
                </div>
              </div>
              <Button variant="ghost" size="icon" onClick={() => handleResolve(alert.id)} title="Marcar como resuelta">
                <CheckCircle className="h-4 w-4 text-green-500" />
              </Button>
            </div>
          ))}
          {alerts.length > 5 && (
            <p className="text-sm text-muted-foreground text-center">Y {alerts.length - 5} alertas más...</p>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
