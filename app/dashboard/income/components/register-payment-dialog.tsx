"use client"

import { useState } from "react"
import { useForm } from "react-hook-form"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { registerPayment } from "@/actions/income"
import { Loader2, Upload } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

interface RegisterPaymentDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  execution: any
  onSuccess: () => void
}

export function RegisterPaymentDialog({ open, onOpenChange, execution, onSuccess }: RegisterPaymentDialogProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [proofFile, setProofFile] = useState<File | null>(null)
  const [invoiceFile, setInvoiceFile] = useState<File | null>(null)
  const { toast } = useToast()

  const { register, handleSubmit, watch } = useForm({
    defaultValues: {
      payment_method: "transfer",
      amount: execution.scheduled_services?.total_service_cost || 0,
      payment_date: new Date().toISOString().split("T")[0],
      reference: "",
      notes: "",
    },
  })

  const onSubmit = async (data: any) => {
    setIsSubmitting(true)
    try {
      const formData = new FormData()
      formData.append("execution_id", execution.id)
      formData.append("payment_method", data.payment_method)
      formData.append("amount", data.amount)
      formData.append("payment_date", data.payment_date)
      formData.append("reference", data.reference)
      formData.append("notes", data.notes)

      if (proofFile) {
        formData.append("proof_file", proofFile)
      }
      if (invoiceFile) {
        formData.append("invoice_file", invoiceFile)
      }

      const result = await registerPayment(formData)

      if (result.success) {
        toast({
          title: "Pago registrado",
          description: "El pago se ha registrado correctamente",
        })
        onSuccess()
      } else {
        throw new Error(result.error || "Error al registrar el pago")
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl" aria-describedby="register-payment-description">
        <DialogHeader>
          <DialogTitle>Registrar Pago</DialogTitle>
        </DialogHeader>
        <p id="register-payment-description" className="sr-only">
          Formulario para registrar el pago de un servicio ejecutado
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="payment_date">Fecha de Pago *</Label>
              <Input id="payment_date" type="date" {...register("payment_date")} required />
            </div>

            <div className="space-y-2">
              <Label htmlFor="amount">Monto Pagado *</Label>
              <Input id="amount" type="number" step="0.01" {...register("amount")} required />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="payment_method">Método de Pago *</Label>
            <Select
              defaultValue={watch("payment_method")}
              onValueChange={(value) => register("payment_method").onChange({ target: { value } })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="transfer">Transferencia</SelectItem>
                <SelectItem value="cash">Efectivo</SelectItem>
                <SelectItem value="check">Cheque</SelectItem>
                <SelectItem value="credit_card">Tarjeta de Crédito</SelectItem>
                <SelectItem value="debit_card">Tarjeta de Débito</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="reference">Referencia de Pago</Label>
            <Input id="reference" placeholder="Ej: N° de transferencia, cheque, etc." {...register("reference")} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="proof">Comprobante de Pago</Label>
            <div className="flex items-center gap-2">
              <Input
                id="proof"
                type="file"
                accept="image/*,.pdf"
                autoComplete="off"
                onChange={(e) => setProofFile(e.target.files?.[0] || null)}
              />
              <Upload className="h-4 w-4 text-muted-foreground" />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="invoice">Factura (opcional)</Label>
            <div className="flex items-center gap-2">
              <Input
                id="invoice"
                type="file"
                accept=".pdf"
                autoComplete="off"
                onChange={(e) => setInvoiceFile(e.target.files?.[0] || null)}
              />
              <Upload className="h-4 w-4 text-muted-foreground" />
            </div>
            <p className="text-xs text-muted-foreground">Solo para clientes con RUT (persona jurídica)</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notas Adicionales</Label>
            <Textarea id="notes" placeholder="Observaciones sobre el pago..." {...register("notes")} />
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Registrar Pago
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
