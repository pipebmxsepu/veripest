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
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { createServiceInvoice } from "@/actions/service-invoices"
import { toast } from "sonner"
import { FileText, Loader2 } from "lucide-react"

interface CreateInvoiceDialogProps {
  serviceExecutionId: string
  clientName: string
  serviceDate: string
  onSuccess?: () => void
}

export function CreateInvoiceDialog({
  serviceExecutionId,
  clientName,
  serviceDate,
  onSuccess,
}: CreateInvoiceDialogProps) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  // Calcular fecha de vencimiento por defecto (30 días)
  const today = new Date()
  const defaultDueDate = new Date(today)
  defaultDueDate.setDate(defaultDueDate.getDate() + 30)

  const [subtotal, setSubtotal] = useState("")
  const [taxRate, setTaxRate] = useState("19") // IVA por defecto en Chile

  const calculateTax = (subtotalValue: string) => {
    const sub = Number.parseFloat(subtotalValue) || 0
    const rate = Number.parseFloat(taxRate) || 0
    return (sub * rate) / 100
  }

  const calculateTotal = (subtotalValue: string) => {
    const sub = Number.parseFloat(subtotalValue) || 0
    const tax = calculateTax(subtotalValue)
    return sub + tax
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)

    const formData = new FormData(e.currentTarget)
    formData.set("service_execution_id", serviceExecutionId)

    const result = await createServiceInvoice(formData)

    if (result.success) {
      toast.success("Factura creada exitosamente")
      setOpen(false)
      onSuccess?.()
    } else {
      toast.error(result.error || "Error al crear factura")
    }

    setLoading(false)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <FileText className="h-4 w-4 mr-2" />
          Crear Factura
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Crear Factura de Servicio</DialogTitle>
          <DialogDescription>
            Registra la factura para el servicio realizado a {clientName} el{" "}
            {new Date(serviceDate).toLocaleDateString()}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="invoice_number">Folio de Factura *</Label>
              <Input id="invoice_number" name="invoice_number" placeholder="Ej: 001-0001234" required />
            </div>

            <div className="space-y-2">
              <Label htmlFor="currency">Moneda</Label>
              <Select name="currency" defaultValue="CLP">
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CLP">CLP (Pesos Chilenos)</SelectItem>
                  <SelectItem value="UF">UF</SelectItem>
                  <SelectItem value="USD">USD</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="invoice_date">Fecha de Emisión *</Label>
              <Input
                id="invoice_date"
                name="invoice_date"
                type="date"
                defaultValue={today.toISOString().split("T")[0]}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="due_date">Fecha de Vencimiento *</Label>
              <Input
                id="due_date"
                name="due_date"
                type="date"
                defaultValue={defaultDueDate.toISOString().split("T")[0]}
                required
              />
            </div>
          </div>

          <div className="space-y-4 p-4 bg-muted rounded-lg">
            <div className="space-y-2">
              <Label htmlFor="subtotal">Subtotal (antes de IVA) *</Label>
              <Input
                id="subtotal"
                name="subtotal"
                type="number"
                step="0.01"
                placeholder="0.00"
                value={subtotal}
                onChange={(e) => setSubtotal(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="tax_rate">Tasa de IVA (%)</Label>
                <Input
                  id="tax_rate"
                  type="number"
                  step="0.01"
                  value={taxRate}
                  onChange={(e) => setTaxRate(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label>IVA Calculado</Label>
                <Input
                  type="number"
                  name="tax_amount"
                  value={calculateTax(subtotal).toFixed(2)}
                  readOnly
                  className="bg-background"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-lg font-semibold">Total a Pagar</Label>
              <Input
                type="number"
                name="total_amount"
                value={calculateTotal(subtotal).toFixed(2)}
                readOnly
                className="bg-background text-lg font-bold"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notas (visible para el cliente)</Label>
            <Textarea id="notes" name="notes" placeholder="Información adicional visible en la factura..." rows={3} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="internal_notes">Notas Internas (solo para uso interno)</Label>
            <Textarea
              id="internal_notes"
              name="internal_notes"
              placeholder="Notas internas no visibles para el cliente..."
              rows={2}
            />
          </div>

          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Crear Factura
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
