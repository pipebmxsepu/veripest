"use client"

import { useEffect, useId, useRef, useState } from "react"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { EmailRecipientsField } from "@/components/email-recipients-field"
import { parseEmailRecipients } from "@/lib/email-recipients"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog"
import { Loader2, Mail, CircleDollarSign, CheckCircle2, MapPin } from "lucide-react"
import type { IncomeRecord } from "@/types/financial"
import { getClientOutstandingInvoices, getCollectionRecipient, sendBulkCollectionReminder, applyPaymentAcrossInvoices } from "@/actions/financial"
import { useToast } from "@/hooks/use-toast"

const clp = new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 2 })

function formatCurrency(amount: number) {
  return clp.format(amount)
}

function documentLabel(invoice: IncomeRecord) {
  if (!invoice.invoiceNumber) return invoice.documentType === "none" ? "Saldo de apertura" : "Documento sin folio"
  return `${invoice.documentType === "boleta" ? "Boleta" : "Factura"} ${invoice.invoiceNumber}`
}

function collectionPriority(invoice: IncomeRecord) {
  const date = Date.parse(invoice.dueDate || invoice.collectionCreatedAt || "")
  return Number.isFinite(date) ? date : Number.POSITIVE_INFINITY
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
export function ClientOutstandingInvoices({ clientId, clientName, onBalanceChange }: { clientId: string; clientName: string; onBalanceChange?: () => void }) {
  const [invoices, setInvoices] = useState<IncomeRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [paymentNotice, setPaymentNotice] = useState<{ applied: number; leftover: number } | null>(null)
  const [reviewReminder, setReviewReminder] = useState(false)
  const [recipients, setRecipients] = useState("")
  const [defaultRecipient, setDefaultRecipient] = useState("")
  const latestLoad = useRef(0)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [sendingReminder, setSendingReminder] = useState(false)
  const [showPaymentDialog, setShowPaymentDialog] = useState(false)
  const { toast } = useToast()

  async function load({ reset = false } = {}) {
    const request = ++latestLoad.current
    setLoading(true)
    setLoadError(false)
    try {
      const [res, email] = await Promise.all([getClientOutstandingInvoices(clientId), getCollectionRecipient(clientId)])
      if (request !== latestLoad.current) return
      if (!res.success || !res.data) {
        setLoadError(true)
        return
      }
      setDefaultRecipient(email ?? "")
      const next = res.data
      setInvoices(next)
      setSelected((previous) => reset ? new Set() : new Set(next.flatMap((row) => row.id && previous.has(row.id) ? [row.id] : [])))
    } catch {
      if (request === latestLoad.current) setLoadError(true)
    } finally {
      if (request === latestLoad.current) setLoading(false)
    }
  }

  useEffect(() => {
    setPaymentNotice(null)
    setReviewReminder(false)
    setRecipients("")
    setDefaultRecipient("")
    setShowPaymentDialog(false)
    load({ reset: true })
    return () => { latestLoad.current++ }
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
    if (selected.size === 0 || sendingReminder) return
    const { error } = parseEmailRecipients(recipients)
    if (error) {
      toast({ title: "Revisa los destinatarios", description: error, variant: "destructive" })
      return
    }
    setSendingReminder(true)
    try {
      const res = await sendBulkCollectionReminder(Array.from(selected), recipients)
      if (res.success) {
        if (res.failedRecipients.length) setRecipients(res.failedRecipients.join(", "))
        else setReviewReminder(false)
        toast({ title: res.warning ? "Revisa el envío" : "Envío aceptado por el proveedor", description: res.warning || clientName })
      } else {
        toast({ title: "No se pudo enviar", description: res.error, variant: "destructive" })
      }
    } catch {
      toast({ title: "No se pudo verificar el envío", variant: "destructive" })
    } finally {
      setSendingReminder(false)
    }
  }

  const selectableCount = invoices.filter((i) => i.id).length

  return (
    <div className="space-y-4">
      {paymentNotice && (
        <div role="status" className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm">
          <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-600" />
          <div>
            <p className="font-semibold">Pago registrado · {formatCurrency(paymentNotice.applied)} aplicados</p>
            {paymentNotice.leftover > 0 && <p>{formatCurrency(paymentNotice.leftover)} quedaron sin registrar.</p>}
          </div>
        </div>
      )}

      {loading ? (
        <p role="status" className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
          <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" /> Cargando facturas…
        </p>
      ) : loadError ? (
        <div role="alert" className="space-y-2 rounded-xl border p-4">
          <p>No se pudieron cargar las facturas.</p>
          <Button variant="outline" size="sm" onClick={() => load()}>Reintentar</Button>
        </div>
      ) : invoices.length === 0 ? (
        <p className="rounded-xl border p-4 text-sm text-muted-foreground">{clientName} no tiene facturas pendientes.</p>
      ) : (
        <>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 px-1 text-sm font-medium">
            <Checkbox
              checked={selected.size === 0 ? false : selected.size === selectableCount ? true : "indeterminate"}
              onCheckedChange={toggleAll}
              aria-label="Seleccionar todas"
            />
            Seleccionar todas ({selectableCount})
          </label>
          <div className="space-y-2">
            {invoices.map((invoice) => {
              const cfg = STATUS_CONFIG[invoice.paymentStatus]
              const checked = !!invoice.id && selected.has(invoice.id)
              return (
                <label key={invoice.id ?? invoice.serviceId}
                  className={`flex items-start gap-3 rounded-xl border p-3 motion-safe:transition-colors ${invoice.id ? "cursor-pointer hover:bg-muted/60" : ""} ${checked ? "border-primary/35 bg-primary/5" : ""}`}>
                  {invoice.id && <Checkbox className="mt-1" checked={checked} onCheckedChange={() => toggle(invoice.id!)} aria-label={`Seleccionar ${documentLabel(invoice)}`} />}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="break-words font-semibold">{documentLabel(invoice)}</span>
                      <Badge variant="outline" className={cfg.className}>{cfg.label}</Badge>
                    </div>
                    <div className="flex items-start gap-1.5 text-sm text-muted-foreground">
                      <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                      <span className="break-words">{invoice.locationName === "—" ? "Sin sede asignada" : invoice.locationName}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {invoice.dueDate ? `Vence ${format(new Date(`${invoice.dueDate}T12:00:00`), "dd MMM yyyy", { locale: es })}` : "Sin fecha de vencimiento"}
                      {invoice.amountPaid > 0 && ` · Abonado ${formatCurrency(invoice.amountPaid)}`}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-xs text-muted-foreground">Pendiente</p>
                    <p className="font-semibold tabular-nums">{formatCurrency(invoice.amountDue)}</p>
                  </div>
                </label>
              )
            })}
          </div>

          <div className="space-y-3 rounded-xl border bg-background p-3">
            <p aria-live="polite" className="text-sm">
              <strong className="tabular-nums">{formatCurrency(selectedTotal)}</strong> · {selected.size} seleccionadas
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              <Button className="min-h-11" disabled={!selected.size || sendingReminder} onClick={() => { setReviewReminder(false); setShowPaymentDialog(true) }}>
                <CircleDollarSign aria-hidden="true" className="size-4" /> Registrar pago
              </Button>
              <Button variant="outline" className="min-h-11" disabled={!selected.size || sendingReminder} onClick={() => {
                if (!reviewReminder) setRecipients(defaultRecipient)
                setReviewReminder(!reviewReminder)
              }} aria-expanded={reviewReminder}>
                <Mail aria-hidden="true" className="size-4" /> Recordatorio
              </Button>
            </div>
            {reviewReminder && (
              <div className="space-y-2 border-t pt-3">
                <p className="text-sm">Resumen de {clientName} para {selected.size} documentos seleccionados.</p>
                <EmailRecipientsField label="Correos para el recordatorio" value={recipients} onChange={setRecipients} disabled={sendingReminder} />
                <Button variant="outline" disabled={sendingReminder || !selected.size || !recipients.trim()} onClick={handleSendReminder}>
                  {sendingReminder ? "Enviando…" : "Enviar correo"}
                </Button>
              </div>
            )}
          </div>
        </>
      )}

      <MultiInvoicePaymentDialog
        open={showPaymentDialog}
        onOpenChange={setShowPaymentDialog}
        onRefresh={() => { setShowPaymentDialog(false); load() }}
        invoices={selectedInvoices}
        clientName={clientName}
        onSuccess={(notice) => {
          setShowPaymentDialog(false)
          setPaymentNotice(notice)
          load({ reset: true })
          onBalanceChange?.()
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
  onRefresh,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  invoices: IncomeRecord[]
  clientName: string
  onRefresh: () => void
  onSuccess: (notice: { applied: number; leftover: number }) => void
}) {
  const totalDue = invoices.reduce((sum, row) => sum + row.amountDue, 0)
  const [amount, setAmount] = useState("")
  const [paymentDate, setPaymentDate] = useState("")
  const [paymentMethod, setPaymentMethod] = useState("")
  const [reference, setReference] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [uncertain, setUncertain] = useState(false)
  const uid = useId()

  useEffect(() => {
    if (!open) return
    setAmount(String(Number(totalDue.toFixed(2))))
    setPaymentDate(new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Santiago" }).format())
    setPaymentMethod("")
    setReference("")
    setError("")
    setUncertain(false)
  }, [open, totalDue])

  const numericAmount = Number(amount)
  const amountIsValid = Number.isFinite(numericAmount) && numericAmount > 0
  let budget = amountIsValid ? Math.round(numericAmount * 100) : 0
  const ordered = [...invoices].sort((a, b) =>
    collectionPriority(a) - collectionPriority(b) || (a.id ?? "").localeCompare(b.id ?? ""),
  )
  const allocation = ordered.map((invoice) => {
    const due = Math.round(invoice.amountDue * 100)
    const apply = Math.min(budget, due)
    budget -= apply
    return { invoice, apply: apply / 100, remaining: (due - apply) / 100 }
  })
  const leftover = budget / 100
  const applied = allocation.reduce((total, row) => total + row.apply, 0)
  const remaining = allocation.reduce((total, row) => total + row.remaining, 0)

  async function handleConfirm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || uncertain || !amountIsValid || !applied || !paymentDate) return
    setSaving(true)
    setError("")
    try {
      const result = await applyPaymentAcrossInvoices({
        incomeIds: invoices.flatMap((row) => row.id ? [row.id] : []),
        totalAmount: numericAmount,
        payment_date: paymentDate,
        payment_method: paymentMethod.trim() || undefined,
        payment_reference: reference.trim() || undefined,
      })
      if (result.success) {
        const actualLeftover = result.leftoverAmount ?? 0
        onSuccess({ applied: numericAmount - actualLeftover, leftover: actualLeftover })
      } else {
        setError(result.error || "No se pudo registrar el pago.")
      }
    } catch {
      setUncertain(true)
      setError("No se pudo verificar el resultado. Revisa el saldo del cliente antes de intentarlo de nuevo.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!saving) { if (uncertain && !next) onRefresh(); else onOpenChange(next) } }}>
      <DialogContent showCloseButton={false}
        className="max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] gap-0 overflow-hidden rounded-2xl p-0 motion-reduce:animate-none sm:max-w-xl">
        <form onSubmit={handleConfirm} className="grid max-h-[calc(100dvh-1.5rem)] min-h-0 grid-rows-[auto_minmax(0,1fr)_auto]">
          <DialogHeader className="border-b px-4 py-4 text-left sm:px-6">
            <DialogTitle className="text-xl">Registrar pago</DialogTitle>
            <DialogDescription className="break-words">
              {clientName} · {invoices.length} facturas seleccionadas
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor={`${uid}-amount`}>Monto pagado (CLP)</Label>
                <Input id={`${uid}-amount`} type="number" inputMode="decimal" min="0.01" step="0.01" required
                  className="h-11 text-base tabular-nums" value={amount} onChange={(event) => setAmount(event.target.value)} disabled={saving} />
              </div>
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor={`${uid}-date`}>Fecha de pago</Label>
                <Input id={`${uid}-date`} type="date" required className="h-11 min-w-0 text-base"
                  value={paymentDate} onChange={(event) => setPaymentDate(event.target.value)} disabled={saving} />
              </div>
            </div>

            <section className="rounded-xl border" aria-label="Vista previa del reparto">
              <div className="space-y-1 border-b bg-muted/40 px-3 py-2.5">
                <h3 className="text-sm font-semibold">Reparto del pago</h3>
                <p className="text-xs text-muted-foreground">Se aplica primero a los vencimientos más antiguos.</p>
              </div>
              <ul className="divide-y">
                {allocation.map(({ invoice, apply, remaining: balance }) => (
                  <li key={invoice.id} className="flex flex-wrap justify-between gap-x-3 gap-y-1 px-3 py-2.5">
                    <div className="min-w-0 flex-1 basis-28">
                      <p className="break-words text-sm font-semibold">{documentLabel(invoice)}</p>
                      <p className="break-words text-xs text-muted-foreground">{invoice.locationName === "—" ? "Sin sede asignada" : invoice.locationName}</p>
                    </div>
                    <div className="text-right text-xs">
                      <p className="font-semibold tabular-nums">{formatCurrency(apply)} aplicados</p>
                      <p className={balance === 0 ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground"}>
                        {balance === 0 ? "Queda pagada" : `Queda ${formatCurrency(balance)}`}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <details className="rounded-xl border px-3 py-2">
              <summary className="min-h-8 cursor-pointer py-1 text-sm font-medium">Método y referencia (opcional)</summary>
              <div className="grid gap-3 py-2 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor={`${uid}-method`}>Método de pago</Label>
                  <Input id={`${uid}-method`} className="h-11 text-base" placeholder="Transferencia, efectivo…" value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)} disabled={saving} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`${uid}-reference`}>Referencia</Label>
                  <Input id={`${uid}-reference`} className="h-11 text-base" placeholder="Número de operación" value={reference} onChange={(event) => setReference(event.target.value)} disabled={saving} />
                </div>
              </div>
            </details>
          </div>

          <div className="space-y-3 border-t bg-muted/25 p-4 sm:px-6">
            <dl aria-live="polite" className="grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-muted-foreground">Se aplicarán</dt><dd className="text-lg font-bold tabular-nums">{formatCurrency(applied)}</dd></div>
              <div className="text-right"><dt className="text-muted-foreground">Saldo de la selección</dt><dd className="text-lg font-bold tabular-nums">{formatCurrency(remaining)}</dd></div>
            </dl>
            {leftover > 0 && <p role="status" className="text-sm text-amber-800 dark:text-amber-300">Excedente sin registrar · {formatCurrency(leftover)}</p>}
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <DialogFooter className="grid grid-cols-[auto_1fr] gap-2">
              <Button type="button" variant="outline" className="min-h-11" disabled={saving} onClick={uncertain ? onRefresh : () => onOpenChange(false)}>{uncertain ? "Revisar saldo" : "Volver"}</Button>
              <Button type="submit" className="min-h-11" disabled={!amountIsValid || !applied || !paymentDate || saving || uncertain}>
                {saving ? "Registrando…" : "Confirmar pago"}
              </Button>
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
