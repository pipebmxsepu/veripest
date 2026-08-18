"use client"

import { useEffect, useState } from "react"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Separator } from "@/components/ui/separator"
import { Loader2, Mail, CircleDollarSign } from "lucide-react"
import type { IncomeRecord } from "@/types/financial"
import { getClientOutstandingInvoices, sendBulkCollectionReminder, applyPaymentAcrossInvoices } from "@/actions/financial"
import { useToast } from "@/hooks/use-toast"

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" }).format(amount)
}

const STATUS_CONFIG: Record<IncomeRecord["paymentStatus"], { label: string; className: string }> = {
  unbilled: { label: "Sin facturar", className: "bg-slate-100 text-slate-700 border-slate-200" },
  pending: { label: "Pendiente", className: "bg-amber-100 text-amber-800 border-amber-200" },
  paid: { label: "Pagado", className: "bg-green-100 text-green-800 border-green-200" },
  overdue: { label: "Vencido", className: "bg-red-100 text-red-800 border-red-200" },
  partial: { label: "Parcial", className: "bg-blue-100 text-blue-800 border-blue-200" },
}

// ─── Panel de facturas pendientes de UN cliente, con seleccion multiple para
// enviar un recordatorio consolidado o registrar un pago repartido entre
// varias facturas a la vez. Se usa tanto en el detalle del ranking de
// deudores (Finanzas) como en la pestaña de Finanzas del perfil del cliente.
export function ClientOutstandingInvoices({ clientId, clientName }: { clientId: string; clientName: string }) {
  const [invoices, setInvoices] = useState<IncomeRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [sendingReminder, setSendingReminder] = useState(false)
  const [showPaymentDialog, setShowPaymentDialog] = useState(false)
  const { toast } = useToast()

  async function load() {
    setLoading(true)
    const res = await getClientOutstandingInvoices(clientId)
    if (res.success && res.data) {
      setInvoices(res.data)
      setSelected(new Set())
    }
    setLoading(false)
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId])

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleAll() {
    const selectable = invoices.filter((i) => i.id).map((i) => i.id as string)
    if (selected.size === selectable.length) setSelected(new Set())
    else setSelected(new Set(selectable))
  }

  const selectedInvoices = invoices.filter((i) => i.id && selected.has(i.id))
  const selectedTotal = selectedInvoices.reduce((s, i) => s + i.amountDue, 0)

  async function handleSendReminder() {
    if (selected.size === 0) return
    setSendingReminder(true)
    const res = await sendBulkCollectionReminder(Array.from(selected))
    setSendingReminder(false)
    if (res.success) {
      toast({ title: "Recordatorio enviado", description: `Se notificó a ${clientName} sobre ${selected.size} factura${selected.size > 1 ? "s" : ""}` })
      load()
    } else {
      toast({ title: "Error", description: res.error || "No se pudo enviar el recordatorio", variant: "destructive" })
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (invoices.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          {clientName} no tiene facturas pendientes.
        </CardContent>
      </Card>
    )
  }

  const selectableCount = invoices.filter((i) => i.id).length

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 px-1">
        <Checkbox
          checked={selectableCount > 0 && selected.size === selectableCount}
          onCheckedChange={toggleAll}
          aria-label="Seleccionar todas"
        />
        <span className="text-sm text-muted-foreground">Seleccionar todas ({selectableCount})</span>
      </div>

      <div className="space-y-2">
        {invoices.map((inv) => {
          const cfg = STATUS_CONFIG[inv.paymentStatus]
          return (
            <div
              key={inv.id ?? inv.serviceId}
              className="flex items-center gap-3 rounded-lg border p-3"
            >
              {inv.id ? (
                <Checkbox checked={selected.has(inv.id)} onCheckedChange={() => toggle(inv.id!)} />
              ) : (
                <div className="w-4" />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium truncate">{inv.invoiceNumber || inv.locationName}</p>
                  <Badge variant="outline" className={cfg.className}>
                    {cfg.label}
                    {inv.paymentStatus === "overdue" && inv.daysOverdue > 0 && ` (${inv.daysOverdue}d)`}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {inv.dueDate ? `Vence ${format(new Date(inv.dueDate), "dd MMM yyyy", { locale: es })}` : "Sin fecha de vencimiento"}
                  {inv.paymentStatus === "partial" && ` · Abonado ${formatCurrency(inv.amountPaid)} de ${formatCurrency(inv.amount)}`}
                </p>
              </div>
              <p className="font-mono font-semibold shrink-0">{formatCurrency(inv.amountDue)}</p>
            </div>
          )
        })}
      </div>

      <Separator />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm">
          <span className="text-muted-foreground">Seleccionado: </span>
          <span className="font-semibold">{formatCurrency(selectedTotal)}</span>
          <span className="text-muted-foreground"> ({selected.size} factura{selected.size !== 1 ? "s" : ""})</span>
        </p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={selected.size === 0 || sendingReminder} onClick={handleSendReminder}>
            {sendingReminder ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Mail className="h-4 w-4 mr-2" />}
            Enviar recordatorio
          </Button>
          <Button
            size="sm"
            disabled={selected.size === 0}
            className="bg-[#2c3e50] hover:bg-[#1e293b] text-white"
            onClick={() => setShowPaymentDialog(true)}
          >
            <CircleDollarSign className="h-4 w-4 mr-2" />
            Registrar pago
          </Button>
        </div>
      </div>

      <MultiInvoicePaymentDialog
        open={showPaymentDialog}
        onOpenChange={setShowPaymentDialog}
        invoices={selectedInvoices}
        clientName={clientName}
        onSuccess={() => {
          setShowPaymentDialog(false)
          load()
        }}
      />
    </div>
  )
}

// ─── Registra un pago repartido entre las facturas seleccionadas. El monto
// se reparte automaticamente en orden (la mas antigua primero, igual que el
// backend) hasta agotarse -- la vista previa deja ver exactamente como
// queda cada factura antes de confirmar.
function MultiInvoicePaymentDialog({
  open,
  onOpenChange,
  invoices,
  clientName,
  onSuccess,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  invoices: IncomeRecord[]
  clientName: string
  onSuccess: () => void
}) {
  const totalDue = invoices.reduce((s, i) => s + i.amountDue, 0)
  const [amount, setAmount] = useState("")
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split("T")[0])
  const [paymentMethod, setPaymentMethod] = useState("")
  const [reference, setReference] = useState("")
  const [saving, setSaving] = useState(false)
  const { toast } = useToast()

  // Se reinicia el monto sugerido (saldo total) cada vez que cambia la
  // seleccion de facturas o se vuelve a abrir el dialogo.
  useEffect(() => {
    if (open) setAmount(totalDue > 0 ? totalDue.toString() : "")
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, totalDue])

  const sortedForPreview = [...invoices].sort((a, b) => {
    const da = a.dueDate ? new Date(a.dueDate).getTime() : new Date(a.serviceDate).getTime()
    const db = b.dueDate ? new Date(b.dueDate).getTime() : new Date(b.serviceDate).getTime()
    return da - db
  })

  const numericAmount = Number(amount) || 0
  let budget = numericAmount
  const allocation = sortedForPreview.map((inv) => {
    const apply = Math.max(0, Math.min(budget, inv.amountDue))
    budget -= apply
    return { invoice: inv, apply, remaining: inv.amountDue - apply }
  })
  const leftover = Math.max(0, numericAmount - totalDue)

  async function handleConfirm() {
    if (!numericAmount || numericAmount <= 0) {
      toast({ title: "Monto inválido", description: "Ingresa el monto pagado", variant: "destructive" })
      return
    }
    setSaving(true)
    const res = await applyPaymentAcrossInvoices({
      incomeIds: invoices.map((i) => i.id!).filter(Boolean),
      totalAmount: numericAmount,
      payment_date: paymentDate,
      payment_method: paymentMethod || undefined,
      payment_reference: reference || undefined,
    })
    setSaving(false)
    if (res.success) {
      toast({ title: "Pago registrado", description: `${clientName} — ${formatCurrency(Math.min(numericAmount, totalDue))}` })
      onSuccess()
    } else {
      toast({ title: "Error", description: res.error || "No se pudo registrar el pago", variant: "destructive" })
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Registrar pago — {clientName}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="rounded-lg bg-muted/40 px-3 py-2 text-sm">
            <p className="text-muted-foreground">
              {invoices.length} factura{invoices.length !== 1 ? "s" : ""} seleccionada{invoices.length !== 1 ? "s" : ""} · Saldo total {formatCurrency(totalDue)}
            </p>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Monto pagado</Label>
            <Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} />
            {leftover > 0 && (
              <p className="text-xs text-amber-700">
                El monto supera el saldo seleccionado por {formatCurrency(leftover)} — ese excedente no se aplicará.
              </p>
            )}
          </div>

          {/* Vista previa del reparto */}
          <div className="space-y-1.5 rounded-lg border p-2">
            <p className="text-xs font-medium text-muted-foreground">Reparto por factura (más antigua primero)</p>
            {allocation.map(({ invoice, apply, remaining }) => (
              <div key={invoice.id} className="flex items-center justify-between text-xs">
                <span className="truncate text-muted-foreground">{invoice.invoiceNumber || invoice.locationName}</span>
                <span className={apply > 0 ? "font-medium" : "text-muted-foreground"}>
                  {apply > 0 ? `+${formatCurrency(apply)}` : "$0"}
                  {remaining > 0 && apply > 0 && (
                    <span className="text-blue-700"> · queda {formatCurrency(remaining)}</span>
                  )}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Fecha de pago</Label>
            <Input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Método de pago (opcional)</Label>
            <Input value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} placeholder="Transferencia, efectivo..." />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Referencia (opcional)</Label>
            <Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="N° de operación..." />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancelar</Button>
          <Button onClick={handleConfirm} disabled={saving} className="bg-[#2c3e50] hover:bg-[#1e293b] text-white">
            {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Confirmar pago
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
