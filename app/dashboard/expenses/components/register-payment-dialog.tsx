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
import { Upload, FileText, X, AlertCircle } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"

interface RegisterPaymentDialogProps {
  expenseId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function RegisterPaymentDialog({ expenseId, open, onOpenChange }: RegisterPaymentDialogProps) {
  const [loading, setLoading] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState("")
  const [paymentReceipt, setPaymentReceipt] = useState<File | null>(null)
  const [uploadingFile, setUploadingFile] = useState(false)

  const requiresReceipt = paymentMethod !== "" && paymentMethod !== "efectivo"

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      // Validar tipo de archivo (PDF, imagen)
      const validTypes = ["application/pdf", "image/jpeg", "image/png", "image/webp"]
      if (!validTypes.includes(file.type)) {
        toast.error("Solo se permiten archivos PDF o imágenes (JPG, PNG, WEBP)")
        return
      }
      // Validar tamaño (máximo 5MB)
      if (file.size > 5 * 1024 * 1024) {
        toast.error("El archivo no puede superar los 5MB")
        return
      }
      setPaymentReceipt(file)
    }
  }

  const removeFile = () => {
    setPaymentReceipt(null)
  }

  const uploadFile = async (file: File): Promise<string | null> => {
    try {
      setUploadingFile(true)
      const formData = new FormData()
      formData.append("file", file)
      formData.append("folder", "payment-receipts")

      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      })

      if (!response.ok) {
        throw new Error("Error al subir el archivo")
      }

      const data = await response.json()
      return data.url
    } catch (error) {
      console.error("Error uploading file:", error)
      toast.error("Error al subir el comprobante")
      return null
    } finally {
      setUploadingFile(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()

    if (requiresReceipt && !paymentReceipt) {
      toast.error("Debe adjuntar el comprobante de pago")
      return
    }

    setLoading(true)

    try {
      let receiptUrl: string | null = null

      // Subir comprobante si existe
      if (paymentReceipt) {
        receiptUrl = await uploadFile(paymentReceipt)
        if (!receiptUrl && requiresReceipt) {
          setLoading(false)
          return
        }
      }

      const formData = new FormData(e.currentTarget)

      await registerExpensePayment(expenseId, {
        payment_method: paymentMethod,
        payment_date: formData.get("payment_date") as string,
        payment_reference: formData.get("payment_reference") as string,
        payment_receipt_url: receiptUrl,
      })

      toast.success("Pago registrado correctamente")
      onOpenChange(false)
      // Reset form
      setPaymentMethod("")
      setPaymentReceipt(null)
    } catch (error) {
      console.error("Error registering payment:", error)
      toast.error("Error al registrar el pago")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Registrar Pago</DialogTitle>
          <DialogDescription>Registra el pago del gasto</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="payment_date">Fecha de Pago *</Label>
            <Input
              id="payment_date"
              name="payment_date"
              type="date"
              required
              defaultValue={new Date().toISOString().split("T")[0]}
            />
          </div>

          <div>
            <Label htmlFor="payment_method">Método de Pago *</Label>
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
            <Label htmlFor="payment_reference">
              Referencia de Pago {paymentMethod !== "efectivo" ? "*" : "(opcional)"}
            </Label>
            <Input
              id="payment_reference"
              name="payment_reference"
              placeholder="Ej: N° de transferencia, cheque, etc."
              required={paymentMethod !== "efectivo" && paymentMethod !== ""}
            />
          </div>

          <div>
            <Label>Comprobante de Pago {requiresReceipt ? "*" : "(opcional)"}</Label>

            {requiresReceipt && !paymentReceipt && (
              <Alert variant="default" className="mt-2 mb-2 border-amber-500/50 bg-amber-500/10">
                <AlertCircle className="h-4 w-4 text-amber-500" />
                <AlertDescription className="text-amber-500 text-sm">
                  El comprobante es obligatorio para pagos con {paymentMethod}
                </AlertDescription>
              </Alert>
            )}

            {!paymentReceipt ? (
              <div className="mt-2">
                <label
                  htmlFor="payment_receipt"
                  className="flex flex-col items-center justify-center w-full h-24 border-2 border-dashed rounded-lg cursor-pointer hover:bg-muted/50 transition-colors border-muted-foreground/25"
                >
                  <div className="flex flex-col items-center justify-center pt-2 pb-2">
                    <Upload className="w-6 h-6 mb-1 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">Click para subir comprobante</p>
                    <p className="text-xs text-muted-foreground/70">PDF, JPG, PNG (máx. 5MB)</p>
                  </div>
                  <input
                    id="payment_receipt"
                    type="file"
                    className="hidden"
                    accept=".pdf,.jpg,.jpeg,.png,.webp"
                    onChange={handleFileChange}
                  />
                </label>
              </div>
            ) : (
              <div className="mt-2 flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                <div className="flex items-center gap-2">
                  <FileText className="w-5 h-5 text-primary" />
                  <div>
                    <p className="text-sm font-medium truncate max-w-[200px]">{paymentReceipt.name}</p>
                    <p className="text-xs text-muted-foreground">{(paymentReceipt.size / 1024).toFixed(1)} KB</p>
                  </div>
                </div>
                <Button type="button" variant="ghost" size="icon" onClick={removeFile} className="h-8 w-8">
                  <X className="w-4 h-4" />
                </Button>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading || !paymentMethod || uploadingFile}>
              {uploadingFile ? "Subiendo..." : loading ? "Registrando..." : "Registrar Pago"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
