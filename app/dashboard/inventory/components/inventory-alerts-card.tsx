"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { AlertTriangle, CheckCircle, ChevronDown, ChevronUp } from "lucide-react"
import type { InventoryAlert } from "@/types/operational"
import { resolveInventoryAlert } from "@/actions/inventory"
import { toast } from "sonner"

interface InventoryAlertsCardProps {
  alerts: InventoryAlert[]
}

export function InventoryAlertsCard({ alerts }: InventoryAlertsCardProps) {
  const [expanded, setExpanded] = useState(false)

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "critical":
        return "bg-red-500/10 text-red-600 border-red-500/20"
      case "warning":
        return "bg-amber-500/10 text-amber-600 border-amber-500/20"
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
    const alert = alerts.find((a) => a.id === alertId)
    const confirmed = window.confirm(`¿Marcar como resuelta la alerta "${alert?.product?.name || 'Producto'}"?`)
    if (!confirmed) return
    const result = await resolveInventoryAlert(alertId)
    if (result.success) {
      toast.success("Alerta resuelta")
    } else {
      toast.error(result.error || "Error al resolver la alerta")
    }
  }

  return (
    <Card className="border-amber-500/30 bg-amber-500/[0.05]">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold">
            <AlertTriangle className="h-4 w-4 text-amber-500" />
            Alertas de Inventario
            <Badge variant="secondary" className="text-[11px] px-1.5 py-0.5 font-normal">{alerts.length}</Badge>
          </CardTitle>
          {alerts.length > 1 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setExpanded(!expanded)}
              className="h-7 text-xs text-muted-foreground"
            >
              {expanded ? <ChevronUp className="h-3.5 w-3.5 mr-1" /> : <ChevronDown className="h-3.5 w-3.5 mr-1" />}
              {expanded ? "Colapsar" : `Ver ${alerts.length}`}
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          {(expanded ? alerts : alerts.slice(0, 2)).map((alert) => (
            <div key={alert.id} className="flex items-center justify-between gap-3 rounded-lg border bg-background p-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <Badge className={`${getSeverityColor(alert.severity)} text-[11px] px-1.5 py-0.5 shrink-0`}>
                  {getAlertTypeLabel(alert.alert_type)}
                </Badge>
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{alert.product?.name || "Producto"}</p>
                  <p className="text-[11px] text-muted-foreground truncate">{alert.alert_message}</p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => handleResolve(alert.id)}
                title="Marcar como resuelta"
                aria-label="Marcar alerta como resuelta"
                className="h-7 w-7 shrink-0"
              >
                <CheckCircle className="h-3.5 w-3.5 text-emerald-500" />
              </Button>
            </div>
          ))}
          {!expanded && alerts.length > 2 && (
            <button onClick={() => setExpanded(true)} className="text-[11px] text-muted-foreground text-center hover:text-foreground transition-colors w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded">
              +{alerts.length - 2} alerta{alerts.length - 2 !== 1 ? "s" : ""} más
            </button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
