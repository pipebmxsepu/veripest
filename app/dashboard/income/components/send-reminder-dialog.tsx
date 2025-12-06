"use client"

import { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { sendPaymentReminder } from "@/actions/income"
import { Loader2, Mail } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

interface SendReminderDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  execution: any
  onSuccess: () => void
}

export function SendReminderDialog({ open, onOpenChange, execution, onSuccess }: SendReminderDialogProps) {
  const [isSending, setIsSending] = useState(false)
  const [message, setMessage] = useState(
    `Estimado/a cliente,\n\nNos permitimos recordarle que tiene un pago pendiente por el servicio realizado en ${execution.scheduled_services?.client_locations?.location_name}.\n\nMonto: $${Number(execution.scheduled_services?.total_service_cost || 0).toLocaleString("es-CL")}\n\nAgradecemos su pronta atención.\n\nSaludos cordiales.`,
  )
  const { toast } = useToast()

  const handleSend = async () => {
    setIsSending(true)
    try {
      const result = await sendPaymentReminder({
        execution_id: execution.id,
        client_email: execution.scheduled_services?.clients?.contact_email,
        message,
      })

      if (result.success) {
        toast({
          title: "Recordatorio enviado",
          description: "El correo ha sido enviado correctamente",
        })
        onSuccess()
      } else {
        throw new Error(result.error || "Error al enviar el recordatorio")
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      })
    } finally {
      setIsSending(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5" />
            Enviar Recordatorio de Pago
          </DialogTitle>
          <DialogDescription>
            Se enviará un correo a: <strong>{execution.scheduled_services?.clients?.contact_email}</strong>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="message">Mensaje</Label>
            <Textarea
              id="message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={8}
              placeholder="Escriba el mensaje del recordatorio..."
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSending}>
              Cancelar
            </Button>
            <Button onClick={handleSend} disabled={isSending}>
              {isSending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Enviar Recordatorio
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
