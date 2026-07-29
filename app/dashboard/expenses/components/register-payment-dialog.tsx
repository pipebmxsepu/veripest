"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { registerExpensePayment, getExpenseById } from "@/actions/expenses"
import { toast } from "sonner"
import { Upload, FileText, X, AlertCircle, CheckCircle2, CreditCard, Building2, Calendar, Receipt, Loader2 } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"

interface RegisterPaymentDialogProps {
  expenseId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

function formatCLP(value: number): string {
  return "$" + Math.round(value).toLocaleString("es-CL")
}

const PAYMENT_METHODS = [
  { value: "efectivo", label: "Efectivo", icon: "💵" },
  { value: "transferencia", label: "Transferencia", icon: "🏦" },
  { value: "tarjeta_credito", label: "Tarjeta Crédito", icon: "💳" },
  { value: "tarjeta_debito", label: "Tarjeta Débito", icon: "💳" },
  { value: "cheque", label: "Cheque", icon: "📄" },
  { value: "otro", label: "Otro", icon: "📌" },
]

export function RegisterPaymentDialog({ expenseId, open, onOpenChange }: RegisterPaymentDialogProps) {
  const [loading, setLoading] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState("")
  const [paymentReceipt, setPaymentReceipt] = useState<File | null>(null)
  const [uploadingFile, setUploadingFile] = useState(false)
  const [success, setSuccess] = useState(false)
  const [expense, setExpense] = useState<any>(null)
  const [dragActive, setDragActive] = useState(false)

  const requiresReceipt = paymentMethod !== "" && paymentMethod !== "efectivo"

  useEffect(() => {
    if (open && expenseId) {
      loadExpense()
      setSuccess(false)
      setPaymentMethod("")
      setPaymentReceipt(null)
    }
  }, [open, expenseId])

  const loadExpense = async () => {
    try {
      const data = await getExpenseById(expenseId)
      setExpense(data)
    } catch (error) {
      console.error("Error loading expense:", error)
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) validateAndSetFile(file)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragActive(false)
    const file = e.dataTransfer.files?.[0]
    if (file) validateAndSetFile(file)
  }

  const validateAndSetFile = (file: File) => {
    const validTypes = ["application/pdf", "image/jpeg", "image/png", "image/webp"]
    if (!validTypes.includes(file.type)) {
      toast.error("Solo se permiten archivos PDF o imágenes (JPG, PNG, WEBP)")
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("El archivo no puede superar los 5MB")
      return
    }
    setPaymentReceipt(file)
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

      if (!response.ok) throw new Error("Error al subir el archivo")
      const data = await response.json()
      return data.url
    } catch (error) {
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

      setSuccess(true)
      toast.success("Pago registrado correctamente")

      setTimeout(() => {
        onOpenChange(false)
        setPaymentMethod("")
        setPaymentReceipt(null)
        setSuccess(false)
      }, 1500)
    } catch (error) {
      toast.error("Error al registrar el pago")
    } finally {
      setLoading(false)
    }
  }

  if (success) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-md">
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center mb-4 animate-in zoom-in-50 duration-300">
              <CheckCircle2 className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
            </div>
            <h3 className="text-lg font-semibold mb-1">Pago Registrado</h3>
            <p className="text-sm text-muted-foreground">El pago ha sido registrado exitosamente</p>
          </div>
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg p-0 max-h-[90vh] overflow-y-auto">
        {/* ── Header with amount ── */}
        <div className="px-6 pt-6 pb-4 bg-emerald-500/[0.04]">
          <DialogHeader className="space-y-3">
            <DialogTitle className="text-lg flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-emerald-600" />
              Registrar Pago
            </DialogTitle>
          </DialogHeader>

          {/* Expense summary */}
          {expense && (
            <div className="mt-4 rounded-xl border bg-background/80 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Building2 className="h-3 w-3" />
                    <span className="truncate">{expense.suppliers?.supplier_name || "Proveedor"}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Receipt className="h-3 w-3" />
                    <span>Factura N° {expense.invoice_number || "-"}</span>
                  </div>
                  {expense.due_date && (
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Calendar className="h-3 w-3" />
                      <span>Vence: {new Date(expense.due_date).toLocaleDateString("es-CL")}</span>
                    </div>
                  )}
                </div>
                <div className="text-right shrink-0">
                  <p className="text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {formatCLP(Number(expense.total_amount || 0))}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="px-6 pb-6 space-y-4">
          {/* Payment method */}
          <div>
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Método de Pago *</Label>
            <div className="grid grid-cols-3 gap-1.5 mt-2">
              {PAYMENT_METHODS.map((method) => (
                <button
                  key={method.value}
                  type="button"
                  onClick={() => setPaymentMethod(method.value)}
                  className={`flex flex-col items-center gap-0.5 p-2 rounded-lg border-2 transition-all text-center ${
                    paymentMethod === method.value
                      ? "border-emerald-500 bg-emerald-500/5"
                      : "border-muted hover:border-muted-foreground/30"
                  }`}
                >
                  <span className="text-base">{method.icon}</span>
                  <span className="text-[10px] font-medium leading-tight">{method.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Date */}
          <div className="space-y-1.5">
            <Label htmlFor="payment_date" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Fecha de Pago *
            </Label>
            <Input
              id="payment_date"
              name="payment_date"
              type="date"
              required
              defaultValue={new Date().toISOString().split("T")[0]}
              className="h-10"
            />
          </div>

          {/* Reference */}
          <div className="space-y-1.5">
            <Label htmlFor="payment_reference" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Referencia de Pago {paymentMethod && paymentMethod !== "efectivo" ? "*" : "(opcional)"}
            </Label>
            <Input
              id="payment_reference"
              name="payment_reference"
              placeholder={paymentMethod === "transferencia" ? "N° de transferencia" : paymentMethod === "cheque" ? "N° de cheque" : "Referencia"}
              required={paymentMethod !== "efectivo" && paymentMethod !== ""}
              className="h-10"
            />
            {paymentMethod === "transferencia" && (
              <p className="text-[10px] text-muted-foreground">Número de transferencia o comprobante bancario</p>
            )}
          </div>

          {/* Receipt upload */}
          <div>
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Comprobante {requiresReceipt ? "*" : "(opcional)"}
            </Label>

            {requiresReceipt && !paymentReceipt && (
              <Alert variant="default" className="mt-2 mb-2 border-amber-500/50 bg-amber-500/10">
                <AlertCircle className="h-4 w-4 text-amber-500" />
                <AlertDescription className="text-amber-600 text-xs">
                  El comprobante es obligatorio para pagos con {PAYMENT_METHODS.find((m) => m.value === paymentMethod)?.label}
                </AlertDescription>
              </Alert>
            )}

            {!paymentReceipt ? (
              <div
                className={`mt-2 relative border-2 border-dashed rounded-xl p-4 text-center transition-colors cursor-pointer ${
                  dragActive ? "border-emerald-500 bg-emerald-500/5" : "border-muted-foreground/25 hover:border-muted-foreground/40 hover:bg-muted/30"
                }`}
                onDragOver={(e) => { e.preventDefault(); setDragActive(true) }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                onClick={() => document.getElementById("payment_receipt")?.click()}
              >
                <Upload className="h-6 w-6 mx-auto mb-1.5 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">Arrastra o haz clic para subir</p>
                <p className="text-[10px] text-muted-foreground/70 mt-0.5">PDF, JPG, PNG (máx. 5MB)</p>
                <input
                  id="payment_receipt"
                  type="file"
                  className="hidden"
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  onChange={handleFileChange}
                />
              </div>
            ) : (
              <div className="mt-2 flex items-center justify-between p-3 bg-emerald-500/5 border border-emerald-500/20 rounded-xl">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center">
                    <FileText className="h-5 w-5 text-emerald-600" />
                  </div>
                  <div>
                    <p className="text-sm font-medium truncate max-w-[200px]">{paymentReceipt.name}</p>
                    <p className="text-xs text-muted-foreground">{(paymentReceipt.size / 1024).toFixed(1)} KB</p>
                  </div>
                </div>
                <Button type="button" variant="ghost" size="icon" onClick={removeFile} className="h-8 w-8 text-muted-foreground hover:text-destructive">
                  <X className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={loading || !paymentMethod || uploadingFile}
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              {uploadingFile ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Subiendo...
                </>
              ) : loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Registrando...
                </>
              ) : (
                <>
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  Registrar Pago
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
