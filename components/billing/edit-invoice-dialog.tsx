"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/use-toast"
import { Loader2Icon, EditIcon, UploadIcon } from "lucide-react"

interface Invoice {
  id: string
  company: { id: string; name: string }
  invoice_number: string | null
  amount: number
  tax_amount: number
  total_amount: number
  period_start: string
  period_end: string
  issue_date: string
  due_date: string
  paid_date: string | null
  status: string
  sii_pdf_url: string | null
  sii_pdf_filename: string | null
  notes?: string
  subscription_id?: string
}

interface EditInvoiceDialogProps {
  invoice: Invoice
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  onUpdateInvoice: (formData: FormData) => Promise<void>
  isUpdating: boolean
}

export function EditInvoiceDialog({
  invoice,
  isOpen,
  onOpenChange,
  onUpdateInvoice,
  isUpdating,
}: EditInvoiceDialogProps) {
  const [amount, setAmount] = useState<string>(invoice.amount.toString())
  const [taxAmount, setTaxAmount] = useState<string>(invoice.tax_amount.toString())
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const { toast } = useToast()

  // Reset form when invoice changes
  useEffect(() => {
    setAmount(invoice.amount.toString())
    setTaxAmount(invoice.tax_amount.toString())
    setSelectedFile(null)
  }, [invoice])

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()

    if (!amount) {
      toast({
        title: "Campo requerido",
        description: "El monto es obligatorio.",
        variant: "destructive",
      })
      return
    }

    const formData = new FormData(e.currentTarget)
    formData.append("invoice_id", invoice.id)

    // Agregar el archivo PDF si existe
    if (selectedFile) {
      formData.append("pdf_file", selectedFile)
    }

    try {
      await onUpdateInvoice(formData)
    } catch (error) {
      console.error("Error updating invoice:", error)
    }
  }

  const calculateTotal = () => {
    const amountNum = Number.parseFloat(amount) || 0
    const taxNum = Number.parseFloat(taxAmount) || 0
    return amountNum + taxNum
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "paid":
        return "text-green-600 bg-green-50 dark:bg-green-950/20"
      case "pending":
        return "text-yellow-600 bg-yellow-50 dark:bg-yellow-950/20"
      case "overdue":
        return "text-red-600 bg-red-50 dark:bg-red-950/20"
      default:
        return "text-gray-600 bg-gray-50 dark:bg-gray-950/20"
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl bg-background border rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-foreground flex items-center">
            <EditIcon className="mr-2 h-5 w-5 text-emerald-600" />
            Editar Factura
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Modifica los detalles de la factura de {invoice.company.name}.
            {invoice.invoice_number && ` Número: ${invoice.invoice_number}`}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Información de la empresa (solo lectura) */}
          <div className="bg-muted/50 rounded-xl p-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label className="text-sm font-medium text-foreground">Empresa</Label>
                <p className="text-sm text-muted-foreground mt-1">{invoice.company.name}</p>
              </div>
              <div>
                <Label className="text-sm font-medium text-foreground">Estado Actual</Label>
                <div
                  className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium mt-1 ${getStatusColor(invoice.status)}`}
                >
                  {invoice.status === "paid" && "Pagada"}
                  {invoice.status === "pending" && "Pendiente"}
                  {invoice.status === "overdue" && "Vencida"}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="invoice_number" className="text-sm font-medium text-foreground">
                Número de Factura
              </Label>
              <Input
                id="invoice_number"
                name="invoice_number"
                defaultValue={invoice.invoice_number || ""}
                placeholder="Ej: 001-001-000123"
                className="rounded-xl border-input bg-background"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="status" className="text-sm font-medium text-foreground">
                Estado *
              </Label>
              <Select name="status" defaultValue={invoice.status} required>
                <SelectTrigger className="rounded-xl border-input bg-background">
                  <SelectValue placeholder="Seleccionar estado" />
                </SelectTrigger>
                <SelectContent className="rounded-xl bg-background border shadow-lg">
                  <SelectItem value="pending">Pendiente</SelectItem>
                  <SelectItem value="paid">Pagada</SelectItem>
                  <SelectItem value="overdue">Vencida</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="issue_date" className="text-sm font-medium text-foreground">
              Fecha de Emisión *
            </Label>
            <Input
              id="issue_date"
              name="issue_date"
              type="date"
              defaultValue={invoice.issue_date}
              className="rounded-xl border-input bg-background"
              required
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="amount" className="text-sm font-medium text-foreground">
                Monto Neto *
              </Label>
              <Input
                id="amount"
                name="amount"
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="rounded-xl border-input bg-background"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="tax_amount" className="text-sm font-medium text-foreground">
                IVA (19%)
              </Label>
              <Input
                id="tax_amount"
                name="tax_amount"
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={taxAmount}
                onChange={(e) => setTaxAmount(e.target.value)}
                className="rounded-xl border-input bg-background"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-medium text-foreground">Total</Label>
              <div className="h-10 px-3 py-2 rounded-xl border border-input bg-muted flex items-center">
                <span className="font-semibold text-emerald-600">${calculateTotal().toLocaleString()}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="period_start" className="text-sm font-medium text-foreground">
                Período Desde *
              </Label>
              <Input
                id="period_start"
                name="period_start"
                type="date"
                defaultValue={invoice.period_start}
                className="rounded-xl border-input bg-background"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="period_end" className="text-sm font-medium text-foreground">
                Período Hasta *
              </Label>
              <Input
                id="period_end"
                name="period_end"
                type="date"
                defaultValue={invoice.period_end}
                className="rounded-xl border-input bg-background"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="pdf_file" className="text-sm font-medium text-foreground">
              PDF de la Factura
            </Label>
            <div className="space-y-3">
              {invoice.sii_pdf_url && (
                <div className="flex items-center justify-between p-3 bg-muted/50 rounded-xl">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 bg-red-100 dark:bg-red-950/20 rounded-lg flex items-center justify-center">
                      <span className="text-xs font-bold text-red-600">PDF</span>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">PDF actual</p>
                      <p className="text-xs text-muted-foreground">{invoice.sii_pdf_filename}</p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => window.open(invoice.sii_pdf_url!, "_blank")}
                    className="rounded-lg"
                  >
                    Ver PDF
                  </Button>
                </div>
              )}

              <div className="flex items-center gap-3">
                <Input
                  id="pdf_file"
                  type="file"
                  accept=".pdf"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  className="rounded-xl border-input bg-background"
                />
                {selectedFile && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <UploadIcon className="h-4 w-4" />
                    {selectedFile.name}
                  </div>
                )}
              </div>
              {selectedFile && (
                <p className="text-xs text-muted-foreground">El nuevo archivo reemplazará el PDF actual</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes" className="text-sm font-medium text-foreground">
              Notas
            </Label>
            <Textarea
              id="notes"
              name="notes"
              defaultValue={invoice.notes || ""}
              placeholder="Notas adicionales sobre la factura..."
              className="rounded-xl border-input bg-background resize-none"
              rows={3}
            />
          </div>

          <div className="flex gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="flex-1 rounded-xl border-input hover:bg-muted"
              disabled={isUpdating}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={isUpdating}
              className="flex-1 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white rounded-xl"
            >
              {isUpdating ? (
                <>
                  <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
                  Actualizando...
                </>
              ) : (
                <>
                  <EditIcon className="mr-2 h-4 w-4" />
                  Actualizar Factura
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
