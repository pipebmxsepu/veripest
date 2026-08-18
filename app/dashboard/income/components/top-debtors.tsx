"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Loader2, TrendingDown, ChevronRight } from "lucide-react"
import { getTopDebtors, type DebtorSummary } from "@/actions/financial"
import { ClientOutstandingInvoices } from "./client-outstanding-invoices"

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" }).format(amount)
}

// ─── Ranking de clientes con mas deuda acumulada (sin importar el periodo
// filtrado en el resto de la pantalla de Ingresos) -- pensado para
// priorizar cobranza de un vistazo. Al hacer click en un cliente se abre el
// detalle de sus facturas pendientes con seleccion multiple.
export function TopDebtors() {
  const [debtors, setDebtors] = useState<DebtorSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedDebtor, setSelectedDebtor] = useState<DebtorSummary | null>(null)

  async function load() {
    setLoading(true)
    const res = await getTopDebtors(10)
    if (res.success && res.data) setDebtors(res.data)
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    )
  }

  if (debtors.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-green-700 text-base">
            <TrendingDown className="h-5 w-5" />
            Sin Deudores Pendientes
          </CardTitle>
          <CardDescription>Ningún cliente tiene saldo pendiente en este momento</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingDown className="h-5 w-5" />
            Clientes con Más Deuda
          </CardTitle>
          <CardDescription>Ordenado por saldo pendiente total · haz click para ver el detalle</CardDescription>
        </CardHeader>
        <CardContent className="space-y-1">
          {debtors.map((debtor, idx) => (
            <button
              key={debtor.clientId}
              type="button"
              onClick={() => setSelectedDebtor(debtor)}
              className="flex w-full items-center gap-3 rounded-lg p-3 text-left transition-colors hover:bg-muted/60"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
                {idx + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{debtor.clientName}</p>
                <p className="text-xs text-muted-foreground">
                  {debtor.invoiceCount} factura{debtor.invoiceCount !== 1 ? "s" : ""} pendiente{debtor.invoiceCount !== 1 ? "s" : ""}
                  {debtor.overdueDue > 0 && (
                    <Badge variant="outline" className="ml-2 bg-red-100 text-red-800 border-red-200">
                      {formatCurrency(debtor.overdueDue)} vencido
                    </Badge>
                  )}
                </p>
              </div>
              <p className="font-mono font-semibold shrink-0">{formatCurrency(debtor.totalDue)}</p>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </button>
          ))}
        </CardContent>
      </Card>

      <Dialog
        open={!!selectedDebtor}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedDebtor(null)
            load() // el saldo pudo haber cambiado (pago/recordatorio) mientras estaba abierto
          }
        }}
      >
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selectedDebtor?.clientName}</DialogTitle>
          </DialogHeader>
          {selectedDebtor && (
            <ClientOutstandingInvoices clientId={selectedDebtor.clientId} clientName={selectedDebtor.clientName} />
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
