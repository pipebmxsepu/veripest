"use client"

import type React from "react"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { registerExpensePayment } from "@/actions/expenses"
import { toast } from "sonner"

interface RegisterPaymentDialogProps {
  expense: any
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function RegisterPaymentDialog({ expense, open, onOpenChange }: RegisterPaymentDialogProps) {
  const [loading, setLoading] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState("")
  const [amountPaid, setAmountPaid] = useState(expense?.total_amount || 0)

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setLoading(true)

    try {
      const formData = new FormData(e.currentTarget)

      await registerExpensePayment(expense.id, {
        payment_method: paymentMethod,
        amount_paid: amountPaid,
        payment_date: formData.get("payment_date") as string,
        payment_reference: formData.get("payment_reference") as string,
      })

      toast.success("Pago registrado correctamente")
      onOpenChange(false)
    } catch (error) {
      console.error("Error registering payment:", error)
      toast.error("Error al registrar el pago")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Registrar Pago</DialogTitle>
          <DialogDescription>Registra el pago del gasto #{expense?.id?.slice(0, 8)}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="payment_date">Fecha de Pago</Label>
            <Input
              id="payment_date"
              name="payment_date"
              type="date"
              required
              defaultValue={new Date().toISOString().split("T")[0]}
            />
          </div>

          <div>
            <Label htmlFor="payment_method">Método de Pago</Label>
            <Select value={paymentMethod} onValueChange={setPaymentMethod} required>
              <SelectTrigger>
                <SelectValue placeholder="Seleccionar método" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="efectivo">Efectivo</SelectItem>
                <SelectItem value="transferencia">Transferencia</SelectItem>
                <SelectItem value="cheque">Cheque</SelectItem>
                <SelectItem value="tarjeta">Tarjeta</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="amount_paid">Monto Pagado</Label>
            <Input
              id="amount_paid"
              type="number"
              step="0.01"
              value={amountPaid}
              onChange={(e) => setAmountPaid(Number.parseFloat(e.target.value))}
              required
            />
          </div>

          <div>
            <Label htmlFor="payment_reference">Referencia de Pago</Label>
            <Input
              id="payment_reference"
              name="payment_reference"
              placeholder="Ej: N° de transferencia, cheque, etc."
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Registrando..." : "Registrar Pago"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
