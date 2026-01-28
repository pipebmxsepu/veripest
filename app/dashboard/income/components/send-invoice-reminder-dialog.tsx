"use client"

import type React from "react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { sendPaymentReminder } from "@/actions/service-invoices"
import { toast } from "sonner"
import { Send, Loader2 } from "lucide-react"
import type { ServiceInvoice } from "@/types/service-invoices"

interface SendReminderDialogProps {
  invoice: ServiceInvoice
  reminderType: "preventive" | "due_date" | "overdue_7" | "overdue_15" | "overdue_30" | "manual"
  onSuccess?: () => void
  variant?: "default" | "outline" | "destructive"
}

export function SendReminderDialog({ invoice, reminderType, onSuccess, variant = "outline" }: SendReminderDialogProps) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [channel, setChannel] = useState<string>("email")

  // Generar mensaje predeterminado basado en el tipo de recordatorio
  const getDefaultMessage = () => {
    const clientName = invoice.client?.name || "Estimado cliente"
    const amount = new Intl.NumberFormat("es-CL", {
      style: "currency",
      currency: "CLP",
    }).format(invoice.total_amount)

    switch (reminderType) {
      case "preventive":
        return `${clientName},\n\nLe recordamos que la factura ${invoice.invoice_number} por un monto de ${amount} vence el ${new Date(invoice.due_date).toLocaleDateString()}.\n\nAgradecemos realizar el pago antes de la fecha de vencimiento.\n\nSaludos cordiales.`

      case "due_date":
        return `${clientName},\n\nLa factura ${invoice.invoice_number} por un monto de ${amount} vence hoy.\n\nLe solicitamos realizar el pago a la brevedad posible.\n\nSaludos cordiales.`

      case "overdue_7":
        return `${clientName},\n\nLa factura ${invoice.invoice_number} por un monto de ${amount} se encuentra vencida desde hace ${invoice.days_overdue} días.\n\nLe solicitamos regularizar el pago a la brevedad.\n\nSaludos cordiales.`

      case "overdue_15":
        return `${clientName},\n\nLa factura ${invoice.invoice_number} por un monto de ${amount} lleva ${invoice.days_overdue} días de mora.\n\nEs urgente que regularice esta situación. Por favor, contacte con nosotros para coordinar el pago.\n\nSaludos cordiales.`

      case "overdue_30":
        return `${clientName},\n\nLa factura ${invoice.invoice_number} por un monto de ${amount} tiene ${invoice.days_overdue} días de mora.\n\nEsta es una notificación de cobranza formal. Solicitamos el pago inmediato para evitar acciones legales.\n\nContacte con nosotros urgentemente para resolver esta situación.\n\nSaludos.`

      default:
        return `${clientName},\n\nLe recordamos que tiene pendiente la factura ${invoice.invoice_number} por un monto de ${amount}.\n\nAgradecemos su pronta atención.\n\nSaludos cordiales.`
    }
  }

  const [message, setMessage] = useState(getDefaultMessage())

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)

    const formData = new FormData(e.currentTarget)
    formData.set("invoice_id", invoice.id)
    formData.set("reminder_type", reminderType)
    formData.set("channel", channel)
    formData.set("message_content", message)

    // Determinar destinatario según el canal
    let sentTo = ""
    if (channel === "email") {
      sentTo = invoice.client?.email || ""
    } else if (channel === "whatsapp" || channel === "sms" || channel === "phone") {
      sentTo = invoice.client?.phone || ""
    }

    if (!sentTo) {
      toast.error(channel === "email" ? "Cliente no tiene email registrado" : "Cliente no tiene teléfono registrado")
      setLoading(false)
      return
    }

    formData.set("sent_to", sentTo)

    const result = await sendPaymentReminder(formData)

    if (result.success) {
      toast.success(`Recordatorio enviado por ${channel === "email" ? "correo" : channel}`)
      setOpen(false)
      onSuccess?.()
    } else {
      toast.error(result.error || "Error al enviar recordatorio")
    }

    setLoading(false)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={variant} size="sm">
          <Send className="h-4 w-4 mr-2" />
          Enviar Recordatorio
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Enviar Recordatorio de Pago</DialogTitle>
          <DialogDescription>
            Factura {invoice.invoice_number} - {invoice.client?.name}
            {invoice.days_overdue > 0 && ` - ${invoice.days_overdue} días de mora`}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="channel">Canal de Envío</Label>
            <Select value={channel} onValueChange={setChannel}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="email">Email</SelectItem>
                <SelectItem value="whatsapp">WhatsApp</SelectItem>
                <SelectItem value="sms">SMS</SelectItem>
                <SelectItem value="phone">Llamada Telefónica</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-sm text-muted-foreground">
              {channel === "email"
                ? invoice.client?.email || "Cliente no tiene email registrado"
                : invoice.client?.phone || "Cliente no tiene teléfono registrado"}
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="message">Mensaje</Label>
            <Textarea
              id="message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={8}
              placeholder="Mensaje del recordatorio..."
              required
            />
          </div>

          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Enviar Recordatorio
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
