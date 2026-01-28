"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { getInvoicesNeedingReminders } from "@/actions/service-invoices"
import type { ServiceInvoice } from "@/types/service-invoices"
import { AlertTriangle, Bell, Calendar, Clock } from "lucide-react"
import { SendReminderDialog } from "./send-invoice-reminder-dialog"

export function PaymentAlertsPanel() {
  const [invoices, setInvoices] = useState<ServiceInvoice[]>([])
  const [loading, setLoading] = useState(true)

  const loadAlerts = async () => {
    setLoading(true)
    const result = await getInvoicesNeedingReminders()

    if (result.success) {
      setInvoices(result.data || [])
    }

    setLoading(false)
  }

  useEffect(() => {
    loadAlerts()
    // Auto-refresh cada 5 minutos
    const interval = setInterval(loadAlerts, 5 * 60 * 1000)
    return () => clearInterval(interval)
  }, [])

  // Categorizar facturas
  const criticalInvoices = invoices.filter((inv) => inv.days_overdue > 30)
  const urgentInvoices = invoices.filter((inv) => inv.days_overdue >= 15 && inv.days_overdue <= 30)
  const recentOverdue = invoices.filter((inv) => inv.days_overdue >= 1 && inv.days_overdue < 15)
  const dueSoon = invoices.filter((inv) => {
    const daysUntilDue = Math.ceil((new Date(inv.due_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))
    return daysUntilDue > 0 && daysUntilDue <= 3 && inv.status === "pending"
  })

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("es-CL", {
      style: "currency",
      currency: "CLP",
    }).format(amount)
  }

  if (loading) {
    return <div className="text-center py-4">Cargando alertas...</div>
  }

  const totalAlerts = criticalInvoices.length + urgentInvoices.length + recentOverdue.length + dueSoon.length

  if (totalAlerts === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-green-700">
            <Bell className="h-5 w-5" />
            Sin Alertas
          </CardTitle>
          <CardDescription>No hay facturas que requieran atención en este momento</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5" />
            Alertas de Cobranza ({totalAlerts})
          </CardTitle>
          <CardDescription>Facturas que requieren atención o recordatorio de pago</CardDescription>
        </CardHeader>
      </Card>

      {/* Alertas Críticas - Más de 30 días */}
      {criticalInvoices.length > 0 && (
        <Card className="border-red-500 bg-red-50/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-red-700 text-base">
              <AlertTriangle className="h-5 w-5" />
              Crítico - Más de 30 días de mora ({criticalInvoices.length})
            </CardTitle>
            <CardDescription>Estas facturas requieren acción inmediata de cobranza</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {criticalInvoices.map((invoice) => (
              <Alert key={invoice.id} className="border-red-200 bg-white">
                <AlertDescription>
                  <div className="flex items-start justify-between">
                    <div className="space-y-1 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold">{invoice.invoice_number}</p>
                        <Badge variant="destructive">{invoice.days_overdue} días de mora</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">{invoice.client?.name}</p>
                      <p className="text-sm font-medium text-red-700">{formatCurrency(invoice.total_amount)}</p>
                    </div>
                    <SendReminderDialog
                      invoice={invoice}
                      reminderType="overdue_30"
                      onSuccess={loadAlerts}
                      variant="destructive"
                    />
                  </div>
                </AlertDescription>
              </Alert>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Alertas Urgentes - 15-30 días */}
      {urgentInvoices.length > 0 && (
        <Card className="border-orange-500 bg-orange-50/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-orange-700 text-base">
              <AlertTriangle className="h-5 w-5" />
              Urgente - 15 a 30 días de mora ({urgentInvoices.length})
            </CardTitle>
            <CardDescription>Enviar recordatorio urgente de pago</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {urgentInvoices.map((invoice) => (
              <Alert key={invoice.id} className="border-orange-200 bg-white">
                <AlertDescription>
                  <div className="flex items-start justify-between">
                    <div className="space-y-1 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold">{invoice.invoice_number}</p>
                        <Badge variant="destructive" className="bg-orange-600">
                          {invoice.days_overdue} días de mora
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">{invoice.client?.name}</p>
                      <p className="text-sm font-medium text-orange-700">{formatCurrency(invoice.total_amount)}</p>
                    </div>
                    <SendReminderDialog
                      invoice={invoice}
                      reminderType="overdue_15"
                      onSuccess={loadAlerts}
                      variant="outline"
                    />
                  </div>
                </AlertDescription>
              </Alert>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Vencidas Recientemente - 1-14 días */}
      {recentOverdue.length > 0 && (
        <Card className="border-yellow-500 bg-yellow-50/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-yellow-700 text-base">
              <Clock className="h-5 w-5" />
              Vencidas Recientemente - 1 a 14 días ({recentOverdue.length})
            </CardTitle>
            <CardDescription>Enviar recordatorio de pago vencido</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentOverdue.map((invoice) => (
              <Alert key={invoice.id} className="border-yellow-200 bg-white">
                <AlertDescription>
                  <div className="flex items-start justify-between">
                    <div className="space-y-1 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold">{invoice.invoice_number}</p>
                        <Badge variant="secondary" className="bg-yellow-100 text-yellow-800">
                          {invoice.days_overdue} días de mora
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">{invoice.client?.name}</p>
                      <p className="text-sm font-medium">{formatCurrency(invoice.total_amount)}</p>
                    </div>
                    <SendReminderDialog
                      invoice={invoice}
                      reminderType="overdue_7"
                      onSuccess={loadAlerts}
                      variant="outline"
                    />
                  </div>
                </AlertDescription>
              </Alert>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Por Vencer - Preventivo */}
      {dueSoon.length > 0 && (
        <Card className="border-blue-500 bg-blue-50/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-blue-700 text-base">
              <Calendar className="h-5 w-5" />
              Por Vencer - Próximos 3 días ({dueSoon.length})
            </CardTitle>
            <CardDescription>Enviar recordatorio preventivo de vencimiento</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {dueSoon.map((invoice) => {
              const daysUntilDue = Math.ceil(
                (new Date(invoice.due_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24),
              )
              return (
                <Alert key={invoice.id} className="border-blue-200 bg-white">
                  <AlertDescription>
                    <div className="flex items-start justify-between">
                      <div className="space-y-1 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold">{invoice.invoice_number}</p>
                          <Badge variant="secondary" className="bg-blue-100 text-blue-800">
                            Vence en {daysUntilDue} día{daysUntilDue !== 1 ? "s" : ""}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">{invoice.client?.name}</p>
                        <p className="text-sm font-medium">{formatCurrency(invoice.total_amount)}</p>
                      </div>
                      <SendReminderDialog
                        invoice={invoice}
                        reminderType="preventive"
                        onSuccess={loadAlerts}
                        variant="outline"
                      />
                    </div>
                  </AlertDescription>
                </Alert>
              )
            })}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
