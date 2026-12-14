"use client"

import { useEffect, useRef, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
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

  const [loadError, setLoadError] = useState(false)
  const opener = useRef<HTMLButtonElement | null>(null)
  const card = useRef<HTMLDivElement | null>(null)

  async function load({ initial = false } = {}) {
    if (initial) setLoading(true)
    setLoadError(false)
    try {
      const res = await getTopDebtors(10)
      if (res.success && res.data) setDebtors(res.data)
      else setLoadError(true)
    } catch {
      setLoadError(true)
    } finally {
      if (initial) setLoading(false)
    }
  }

  useEffect(() => {
    load({ initial: true })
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

  return (
    <>
      <Card ref={card} tabIndex={-1}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingDown className="h-5 w-5" />
            Clientes con mayor deuda
          </CardTitle>
          <CardDescription>Selecciona un cliente para revisar sus documentos y registrar un pago.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-1">
          {loadError && (
            <div role="alert" className="flex flex-wrap items-center gap-2 text-sm">
              No se pudo actualizar la lista de clientes.
              <Button size="sm" variant="outline" onClick={() => load()}>Reintentar</Button>
            </div>
          )}
          {!loadError && debtors.length === 0 && <p className="text-sm text-muted-foreground">Ningún cliente tiene saldo pendiente.</p>}
          {debtors.map((debtor) => (
            <button
              key={debtor.clientId}
              type="button"
              onClick={(event) => { opener.current = event.currentTarget; setSelectedDebtor(debtor) }}
              className="flex w-full items-center gap-3 rounded-lg p-3 text-left outline-none motion-safe:transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring"
            >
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
          }
        }}
      >
        <DialogContent className="max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain rounded-2xl motion-reduce:animate-none sm:max-w-lg"
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            if (opener.current?.isConnected) opener.current.focus()
            else card.current?.focus()
          }}>
          <DialogHeader>
            <DialogTitle className="break-words pr-6">{selectedDebtor?.clientName}</DialogTitle>
            <DialogDescription>Documentos con saldo pendiente.</DialogDescription>
          </DialogHeader>
          {selectedDebtor && (
            <ClientOutstandingInvoices clientId={selectedDebtor.clientId} clientName={selectedDebtor.clientName} onBalanceChange={() => load()} />
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
