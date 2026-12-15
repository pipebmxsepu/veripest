"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { EmailRecipientsField } from "@/components/email-recipients-field"
import { parseEmailRecipients } from "@/lib/email-recipients"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { AlertTriangle, Bell, Calendar, Clock, CircleDollarSign, Loader2, Mail } from "lucide-react"
import type { IncomeRecord } from "@/types/financial"
import { getCollectionRecipient, getIncomeRecords, sendCollectionReminder } from "@/actions/financial"
import { CollectPaymentDialog } from "./income-table-enhanced"
import { useToast } from "@/hooks/use-toast"
import { format } from "date-fns"
import { es } from "date-fns/locale"

// Reemplaza el panel de alertas anterior, que leia de "service_invoices" --
// una tabla aparte, sin relacion con las boletas/facturas que realmente se
// registran desde el servicio (financial_incomes). Esos datos nunca
// coincidian. Ahora usa los mismos IncomeRecord que el resto del modulo.
//
// Se carga con rango "year" propio, independiente del filtro de periodo de
// la tabla de abajo -- una boleta vencida de hace 3 meses sigue siendo una
// alerta real aunque la tabla este filtrada a "este mes".
function formatCurrency(amount: number) {
  return new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" }).format(amount)
}

export function CollectionAlerts() {
  const [records, setRecords] = useState<IncomeRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [selected, setSelected] = useState<IncomeRecord | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [reminder, setReminder] = useState<IncomeRecord | null>(null)
  const [recipients, setRecipients] = useState("")
  const [loadingRecipient, setLoadingRecipient] = useState(false)
  const [sendingReminder, setSendingReminder] = useState(false)
  const { toast } = useToast()

  async function load() {
    setLoading(true)
    setLoadError(false)
    try {
      const res = await getIncomeRecords({ range: "year" })
      if (res.success && res.data) setRecords(res.data)
      else setLoadError(true)
    } catch {
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (loadError) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-2 rounded-lg border p-3 text-sm">
        No se pudieron cargar las alertas de cobranza.
        <Button variant="outline" size="sm" onClick={load}>Reintentar</Button>
      </div>
    )
  }

  const overdue = records.filter((r) => r.paymentStatus === "overdue")
  const critical = overdue.filter((r) => r.daysOverdue > 30)
  const urgent = overdue.filter((r) => r.daysOverdue >= 15 && r.daysOverdue <= 30)
  const recent = overdue.filter((r) => r.daysOverdue >= 1 && r.daysOverdue < 15)

  const dueSoon = records.filter((r) => {
    if (r.paymentStatus !== "pending" || !r.dueDate) return false
    const daysUntilDue = Math.ceil((new Date(r.dueDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    return daysUntilDue >= 0 && daysUntilDue <= 3
  })

  const total = critical.length + urgent.length + recent.length + dueSoon.length

  function openCollect(record: IncomeRecord) {
    setSelected(record)
    setDialogOpen(true)
  }

  async function openReminder(record: IncomeRecord) {
    setRecipients("")
    setReminder(record)
    setLoadingRecipient(true)
    try {
      setRecipients(await getCollectionRecipient(record.clientId) ?? "")
    } catch {
      toast({ title: "No se pudo cargar el correo del cliente", description: "Puedes ingresarlo en el formulario." })
    } finally {
      setLoadingRecipient(false)
    }
  }

  async function handleSendReminder() {
    if (!reminder?.id || sendingReminder) return
    const { error } = parseEmailRecipients(recipients)
    if (error) {
      toast({ title: "Revisa los destinatarios", description: error, variant: "destructive" })
      return
    }
    setSendingReminder(true)
    try {
      const res = await sendCollectionReminder(reminder.id, recipients)
      if (res.success) {
        if (res.failedRecipients.length) setRecipients(res.failedRecipients.join(", "))
        else setReminder(null)
        toast({ title: res.warning ? "Revisa el envío" : "Envío aceptado por el proveedor", description: res.warning || reminder.clientName })
        if (!res.failedRecipients.length) void load()
      } else {
        toast({ title: "No se pudo enviar", description: res.error, variant: "destructive" })
      }
    } catch {
      toast({ title: "No se pudo confirmar el envío", variant: "destructive" })
    } finally {
      setSendingReminder(false)
    }
  }

  if (total === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-green-700 text-base">
            <Bell className="h-5 w-5" />
            Sin Alertas de Cobranza
          </CardTitle>
          <CardDescription>No hay boletas/facturas vencidas ni por vencer en los próximos 3 días</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  const tiers: { key: string; items: IncomeRecord[]; title: string; icon: any; border: string; bg: string; text: string; badgeClass: string }[] = [
    { key: "critical", items: critical, title: `Crítico — más de 30 días de mora (${critical.length})`, icon: AlertTriangle, border: "border-red-500", bg: "bg-red-50/50", text: "text-red-700", badgeClass: "bg-red-600 text-white" },
    { key: "urgent", items: urgent, title: `Urgente — 15 a 30 días de mora (${urgent.length})`, icon: AlertTriangle, border: "border-orange-500", bg: "bg-orange-50/50", text: "text-orange-700", badgeClass: "bg-orange-600 text-white" },
    { key: "recent", items: recent, title: `Vencidas recientemente — 1 a 14 días (${recent.length})`, icon: Clock, border: "border-yellow-500", bg: "bg-yellow-50/50", text: "text-yellow-700", badgeClass: "bg-yellow-100 text-yellow-800" },
    { key: "dueSoon", items: dueSoon, title: `Por vencer — próximos 3 días (${dueSoon.length})`, icon: Calendar, border: "border-blue-500", bg: "bg-blue-50/50", text: "text-blue-700", badgeClass: "bg-blue-100 text-blue-800" },
  ]

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5" />
            Alertas de Cobranza ({total})
          </CardTitle>
          <CardDescription>Boletas/facturas que requieren atención</CardDescription>
        </CardHeader>
      </Card>

      {tiers.filter((t) => t.items.length > 0).map((tier) => (
        <Card key={tier.key} className={`${tier.border} ${tier.bg}`}>
          <CardHeader>
            <CardTitle className={`flex items-center gap-2 text-base ${tier.text}`}>
              <tier.icon className="h-5 w-5" />
              {tier.title}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {tier.items.map((record) => (
              <Alert key={record.id ?? record.serviceId} className="bg-white">
                <AlertDescription>
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold">{record.invoiceNumber || record.clientName}</p>
                        <Badge className={tier.badgeClass}>
                          {tier.key === "dueSoon" ? "Por vencer" : `${record.daysOverdue} días de mora`}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground truncate">{record.clientName} · {record.locationName}</p>
                      <p className={`text-sm font-medium ${tier.text}`}>{formatCurrency(record.amountDue)}</p>
                      {record.reminderCount > 0 && record.lastReminderAt && (
                        <p className="text-xs text-muted-foreground">
                          {record.reminderCount} recordatorio{record.reminderCount !== 1 ? "s" : ""} enviado{record.reminderCount !== 1 ? "s" : ""} · último {format(new Date(record.lastReminderAt), "dd MMM yyyy", { locale: es })}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-col gap-1.5 shrink-0">
                      <Button size="sm" variant="outline" onClick={() => openCollect(record)}>
                        <CircleDollarSign className="h-3.5 w-3.5 mr-1.5" /> Cobrar
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => openReminder(record)} disabled={loadingRecipient || sendingReminder}>
                        <Mail className="h-3.5 w-3.5 mr-1.5" />
                        Recordar
                      </Button>
                    </div>
                  </div>
                </AlertDescription>
              </Alert>
            ))}
          </CardContent>
        </Card>
      ))}

      <Dialog open={!!reminder} onOpenChange={open => {
        if (!open && !sendingReminder && !loadingRecipient) setReminder(null)
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Enviar recordatorio de pago</DialogTitle>
            <DialogDescription>{reminder?.clientName} · {reminder?.invoiceNumber || "Documento pendiente"}</DialogDescription>
          </DialogHeader>
          <EmailRecipientsField label="Correos para el recordatorio" value={recipients} onChange={setRecipients} disabled={loadingRecipient || sendingReminder} />
          <DialogFooter>
            <Button disabled={loadingRecipient || sendingReminder || !recipients.trim()} onClick={handleSendReminder}>
              {sendingReminder ? "Enviando…" : "Enviar correo"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {selected && (
        <CollectPaymentDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          record={selected}
          onSuccess={() => {
            setDialogOpen(false)
            load()
          }}
        />
      )}
    </div>
  )
}
