"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { getServiceInvoices, getCollectionSummary } from "@/actions/service-invoices"
import type { ServiceInvoice, CollectionSummary } from "@/types/service-invoices"
import { DollarSign, AlertTriangle, CheckCircle, Clock, Search, RefreshCw } from "lucide-react"
import { RecordPaymentDialog } from "./record-payment-dialog"

export function CollectionDashboard() {
  const [invoices, setInvoices] = useState<ServiceInvoice[]>([])
  const [summary, setSummary] = useState<CollectionSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")

  const loadData = async () => {
    setLoading(true)
    const [invoicesResult, summaryResult] = await Promise.all([getServiceInvoices(), getCollectionSummary()])

    if (invoicesResult.success) {
      setInvoices(invoicesResult.data || [])
    }

    if (summaryResult.success) {
      setSummary(summaryResult.data || null)
    }

    setLoading(false)
  }

  useEffect(() => {
    loadData()
  }, [])

  const filteredInvoices = invoices.filter((invoice) => {
    const matchesSearch =
      searchTerm === "" ||
      invoice.invoice_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      invoice.client?.name.toLowerCase().includes(searchTerm.toLowerCase())

    const matchesStatus = statusFilter === "all" || invoice.status === statusFilter

    return matchesSearch && matchesStatus
  })

  const getStatusBadge = (status: string) => {
    const variants = {
      paid: "default",
      pending: "secondary",
      overdue: "destructive",
      cancelled: "outline",
    } as const

    const labels = {
      paid: "Pagada",
      pending: "Pendiente",
      overdue: "Vencida",
      cancelled: "Anulada",
    }

    return (
      <Badge variant={variants[status as keyof typeof variants] || "outline"}>
        {labels[status as keyof typeof labels] || status}
      </Badge>
    )
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("es-CL", {
      style: "currency",
      currency: "CLP",
    }).format(amount)
  }

  if (loading) {
    return <div className="text-center py-8">Cargando dashboard de cobranza...</div>
  }

  return (
    <div className="space-y-6">
      {/* Métricas principales */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Facturado</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(summary?.total_amount || 0)}</div>
            <p className="text-xs text-muted-foreground">{summary?.total_invoices || 0} facturas totales</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Por Cobrar</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">{formatCurrency(summary?.pending_amount || 0)}</div>
            <p className="text-xs text-muted-foreground">Facturas pendientes</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Vencidas</CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{formatCurrency(summary?.overdue_amount || 0)}</div>
            <p className="text-xs text-muted-foreground">{summary?.overdue_count || 0} facturas vencidas</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Cobrado</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{formatCurrency(summary?.paid_amount || 0)}</div>
            <p className="text-xs text-muted-foreground">Total pagado</p>
          </CardContent>
        </Card>
      </div>

      {/* Análisis de morosidad */}
      {summary && summary.overdue_amount > 0 && (
        <Card className="border-red-200 bg-red-50/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-red-700">
              <AlertTriangle className="h-5 w-5" />
              Análisis de Morosidad
            </CardTitle>
            <CardDescription>Distribución de facturas vencidas por días de atraso</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-4">
              <div className="space-y-1">
                <p className="text-sm font-medium">1-7 días</p>
                <p className="text-2xl font-bold text-orange-600">{formatCurrency(summary.overdue_1_7_days)}</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium">8-15 días</p>
                <p className="text-2xl font-bold text-red-500">{formatCurrency(summary.overdue_8_15_days)}</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium">16-30 días</p>
                <p className="text-2xl font-bold text-red-600">{formatCurrency(summary.overdue_16_30_days)}</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium">Más de 30 días</p>
                <p className="text-2xl font-bold text-red-700">{formatCurrency(summary.overdue_30_plus_days)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filtros y búsqueda */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Facturas de Servicios</CardTitle>
              <CardDescription>
                {filteredInvoices.length} de {invoices.length} facturas
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={loadData}>
              <RefreshCw className="h-4 w-4 mr-2" />
              Actualizar
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4 mb-6">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar por folio o cliente..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Estado" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="pending">Pendientes</SelectItem>
                <SelectItem value="overdue">Vencidas</SelectItem>
                <SelectItem value="paid">Pagadas</SelectItem>
                <SelectItem value="cancelled">Anuladas</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Tabla de facturas */}
          <div className="space-y-4">
            {filteredInvoices.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                {searchTerm || statusFilter !== "all"
                  ? "No se encontraron facturas con los filtros aplicados"
                  : "No hay facturas registradas"}
              </div>
            ) : (
              filteredInvoices.map((invoice) => {
                const totalPaid = invoice.payments?.reduce((sum, p) => sum + p.amount, 0) || 0
                const remaining = invoice.total_amount - totalPaid

                return (
                  <Card key={invoice.id} className={invoice.status === "overdue" ? "border-red-200" : ""}>
                    <CardContent className="p-6">
                      <div className="flex items-start justify-between">
                        <div className="space-y-1 flex-1">
                          <div className="flex items-center gap-3">
                            <h3 className="font-semibold text-lg">{invoice.invoice_number}</h3>
                            {getStatusBadge(invoice.status)}
                            {invoice.days_overdue > 0 && (
                              <Badge variant="destructive">{invoice.days_overdue} días de mora</Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground">{invoice.client?.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {invoice.location?.name} - {new Date(invoice.invoice_date).toLocaleDateString()}
                          </p>
                        </div>

                        <div className="text-right space-y-2">
                          <div>
                            <p className="text-sm text-muted-foreground">Total</p>
                            <p className="text-xl font-bold">{formatCurrency(invoice.total_amount)}</p>
                          </div>
                          {invoice.status !== "paid" && totalPaid > 0 && (
                            <div>
                              <p className="text-xs text-muted-foreground">Pendiente</p>
                              <p className="text-sm font-semibold text-orange-600">{formatCurrency(remaining)}</p>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="mt-4 flex items-center justify-between">
                        <div className="text-sm text-muted-foreground">
                          Vence: {new Date(invoice.due_date).toLocaleDateString()}
                        </div>
                        <div className="flex gap-2">
                          {invoice.status !== "paid" && invoice.status !== "cancelled" && (
                            <RecordPaymentDialog
                              invoiceId={invoice.id}
                              invoiceNumber={invoice.invoice_number}
                              totalAmount={invoice.total_amount}
                              paidAmount={totalPaid}
                              onSuccess={loadData}
                            />
                          )}
                        </div>
                      </div>

                      {invoice.notes && (
                        <div className="mt-3 pt-3 border-t">
                          <p className="text-sm text-muted-foreground">{invoice.notes}</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )
              })
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
