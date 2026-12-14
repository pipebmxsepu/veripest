"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Loader2, FileText, CreditCard, Receipt, Upload, X } from "lucide-react"
import { createServiceIncome, updateServiceIncome, getPaymentMethods } from "@/actions/financial-incomes"
import { toast } from "sonner"
import { format } from "date-fns"

interface RegisterPaymentModalProps {
  open: boolean
  onClose: () => void
  onSuccess: () => void
  service: {
    id: string
    client_id: string
    service_price?: number
    client?: { billing_email?: string; contact_email?: string }
    certificate_number?: string
  }
  existingIncome?: {
    id: string
    document_type?: string | null
    tax_exempt?: boolean | null
    invoice_number?: string | null
    amount?: number | null
    amount_paid?: number | null
    issued_on?: string | null
    due_date?: string | null
    payment_status?: string | null
    payment_method?: string | null
    payment_date?: string | null
    payment_reference?: string | null
  } | null
}

const IVA_RATE = 0.19

const DOC_TYPES = [
  { value: "factura", label: "Factura" },
  { value: "boleta", label: "Boleta" },
  { value: "none",   label: "Sin documento por ahora" },
]

export function RegisterPaymentModal({ open, onClose, onSuccess, service, existingIncome }: RegisterPaymentModalProps) {
  const [step, setStep] = useState<"document" | "payment">("document")

  // Document section
  const [docType,       setDocType]       = useState<"factura" | "boleta" | "none">("factura")
  const [taxExempt,     setTaxExempt]     = useState(false)
  const [folioNumber,   setFolioNumber]   = useState("")
  const [issueDate,     setIssueDate]     = useState(format(new Date(), "yyyy-MM-dd"))
  const [dueDate,       setDueDate]       = useState("")
  const [amount,        setAmount]        = useState(service.service_price?.toString() ?? "")
  const [invoiceFile,   setInvoiceFile]   = useState<File | null>(null)

  // Payment section
  const [payStatus,     setPayStatus]     = useState<"pending" | "paid" | "partial">("pending")
  const [amountPaid,    setAmountPaid]    = useState("")
  const [payMethods,    setPayMethods]    = useState<{ id: string; name: string; code: string }[]>([])
  const [payMethod,     setPayMethod]     = useState("")
  const [payDate,       setPayDate]       = useState(format(new Date(), "yyyy-MM-dd"))
  const [payReference,  setPayReference]  = useState("")
  const [receiptFile,   setReceiptFile]   = useState<File | null>(null)

  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      getPaymentMethods().then((r) => { if (r.success) setPayMethods(r.data) })

      if (existingIncome) {
        setDocType((existingIncome.document_type as "factura" | "boleta" | "none") || "factura")
        setTaxExempt(!!existingIncome.tax_exempt)
        setFolioNumber(existingIncome.invoice_number ?? "")
        setAmount(existingIncome.amount?.toString() ?? service.service_price?.toString() ?? "")
        setIssueDate(existingIncome.issued_on ?? "")
        setDueDate(existingIncome.due_date ?? "")
        setPayStatus((existingIncome.payment_status as "pending" | "paid" | "partial") || "pending")
        setAmountPaid(existingIncome.amount_paid ? existingIncome.amount_paid.toString() : "")
        setPayMethod(existingIncome.payment_method ?? "")
        setPayDate(existingIncome.payment_date ?? format(new Date(), "yyyy-MM-dd"))
        setPayReference(existingIncome.payment_reference ?? "")
      } else {
        setDocType("factura")
        setTaxExempt(false)
        setFolioNumber("")
        setAmount(service.service_price?.toString() ?? "")
        setIssueDate(format(new Date(), "yyyy-MM-dd"))
        setDueDate("")
        setPayStatus("pending")
        setAmountPaid("")
        setPayMethod("")
        setPayDate(format(new Date(), "yyyy-MM-dd"))
        setPayReference("")
      }
      setStep("document")
      setInvoiceFile(null)
      setReceiptFile(null)
    }
  }, [open, service.service_price, existingIncome])

  // Sin documento tributario todavia no hay ingreso confirmado -- el estado
  // de pago queda fijo en "Pendiente" hasta que se elija factura o boleta.
  useEffect(() => {
    if (docType === "none") setPayStatus("pending")
  }, [docType])

  const amountNum = Number(amount) || 0
  const netAmount = taxExempt ? amountNum : Math.round(amountNum / (1 + IVA_RATE))
  const ivaAmount = taxExempt ? 0 : amountNum - netAmount

  const needsReference = ["transferencia", "cheque", "tarjeta", "transfer", "card", "check"].some(
    (k) => payMethod.toLowerCase().includes(k)
  )

  async function handleSave() {
    console.log("[v0] handleSave called — client_id:", service.client_id, "amount:", amount)
    if (!amount || isNaN(Number(amount))) {
      toast.error("Ingresa un monto válido")
      return
    }

    if (docType !== "none" && (!issueDate || (dueDate && dueDate < issueDate))) {
      toast.error("Revisa las fechas de emisión y vencimiento del documento")
      setStep("document")
      return
    }

    if (!service.client_id) {
      toast.error("No se encontró el ID del cliente para registrar el pago")
      return
    }

    if (payStatus === "partial" && (!amountPaid || isNaN(Number(amountPaid)) || Number(amountPaid) <= 0)) {
      toast.error("Ingresa el monto abonado")
      return
    }
    if (payStatus === "partial" && Number(amountPaid) >= Number(amount)) {
      toast.error("El monto abonado debe ser menor al monto total. Si ya pagó todo, usa \"Pagado al registrar\"")
      return
    }

    setSaving(true)

    const resolvedAmountPaid = payStatus === "paid" ? Number(amount) : payStatus === "partial" ? Number(amountPaid) : 0

    let res: { success: boolean; error?: string }

    if (existingIncome) {
      res = await updateServiceIncome(
        existingIncome.id,
        {
          amount: Number(amount),
          amount_paid: resolvedAmountPaid,
          document_type: docType,
          tax_exempt: taxExempt,
          invoice_number: folioNumber || undefined,
          issued_on: docType === "none" ? null : issueDate,
          due_date: dueDate || undefined,
          payment_status: payStatus,
          payment_method: payMethod || undefined,
          payment_date: payStatus !== "pending" ? payDate : undefined,
          payment_reference: payReference || undefined,
        },
        { invoiceFile, receiptFile },
      )
    } else {
      // Build FormData so File objects are serialized correctly to the server action
      const fd = new FormData()
      fd.append("work_order_id",    service.id)
      fd.append("client_id",        service.client_id)
      fd.append("amount",           amount)
      fd.append("document_type",    docType)
      fd.append("tax_exempt",       String(taxExempt))
      fd.append("payment_status",   payStatus)
      if (folioNumber)   fd.append("invoice_number",    folioNumber)
      if (docType !== "none") fd.append("issued_on", issueDate)
      if (dueDate)       fd.append("due_date",           dueDate)
      if (payMethod)     fd.append("payment_method",     payMethod)
      if (payStatus !== "pending") fd.append("payment_date", payDate)
      if (payStatus === "partial") fd.append("amount_paid", amountPaid)
      if (payReference)  fd.append("payment_reference",  payReference)
      if (invoiceFile)   fd.append("invoiceFile",        invoiceFile)
      if (receiptFile)   fd.append("receiptFile",        receiptFile)

      res = await createServiceIncome(fd)
    }

    setSaving(false)

    if (!res.success) {
      toast.error(res.error ?? "Error al registrar")
      return
    }

    toast.success(existingIncome ? "Registro actualizado correctamente" : "Pago registrado correctamente")
    onSuccess()
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-lg max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Receipt className="h-5 w-5 text-[#2c3e50]" />
            {existingIncome ? "Editar Registro" : "Registrar Pago"}
          </DialogTitle>
        </DialogHeader>

        {/* Step tabs */}
        <div className="flex gap-1 p-1 bg-muted rounded-lg mb-2">
          {(["document", "payment"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStep(s)}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                step === s ? "bg-white shadow text-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {s === "document" ? "Documento tributario" : "Estado de pago"}
            </button>
          ))}
        </div>

        {/* ── Section A: Document ── */}
        {step === "document" && (
          <div className="space-y-4">
            <div>
              <Label className="text-xs text-muted-foreground mb-2 block">Tipo de documento</Label>
              <div className="grid grid-cols-3 gap-2">
                {DOC_TYPES.map((d) => (
                  <button
                    key={d.value}
                    type="button"
                    onClick={() => setDocType(d.value as "factura" | "boleta" | "none")}
                    className={`border rounded-lg p-3 text-sm font-medium text-center transition-all ${
                      docType === d.value
                        ? "border-[#2c3e50] bg-[#2c3e50]/5 text-[#2c3e50]"
                        : "border-border hover:border-muted-foreground"
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            {docType !== "none" && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs text-muted-foreground">N° Folio / Documento *</Label>
                    <Input
                      value={folioNumber}
                      onChange={(e) => setFolioNumber(e.target.value)}
                      placeholder="Ej: 15423"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Monto *</Label>
                    <Input
                      type="number"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="0"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Fecha de emisión *</Label>
                    <Input
                      type="date"
                      value={issueDate}
                      onChange={(e) => setIssueDate(e.target.value)}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Fecha de vencimiento</Label>
                    <Input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="mt-1"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 border rounded-lg p-3 bg-muted/30">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="tax-exempt"
                      checked={taxExempt}
                      onChange={(e) => setTaxExempt(e.target.checked)}
                      className="rounded border-gray-300"
                    />
                    <Label htmlFor="tax-exempt" className="text-sm cursor-pointer">Exenta de IVA</Label>
                  </div>
                  {!taxExempt && amountNum > 0 && (
                    <div className="text-xs text-muted-foreground text-right">
                      <p>Neto: ${netAmount.toLocaleString("es-CL")}</p>
                      <p>IVA (19%): ${ivaAmount.toLocaleString("es-CL")}</p>
                    </div>
                  )}
                </div>

                <div>
                  <Label className="text-xs text-muted-foreground flex items-center gap-1.5 mb-1.5">
                    <FileText className="h-3.5 w-3.5" />
                    PDF del documento (opcional)
                  </Label>
                  {invoiceFile ? (
                    <div className="flex items-center gap-2 border rounded-lg px-3 py-2 bg-muted/50">
                      <FileText className="h-4 w-4 text-[#2c3e50] shrink-0" />
                      <span className="text-xs truncate flex-1">{invoiceFile.name}</span>
                      <button type="button" onClick={() => setInvoiceFile(null)} className="text-muted-foreground hover:text-destructive">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <label className="flex items-center gap-2 border border-dashed rounded-lg px-3 py-2.5 cursor-pointer hover:bg-muted/50 transition-colors">
                      <Upload className="h-4 w-4 text-muted-foreground" />
                      <span className="text-xs text-muted-foreground">Adjuntar PDF del documento...</span>
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        className="sr-only"
                        onChange={(e) => setInvoiceFile(e.target.files?.[0] ?? null)}
                      />
                    </label>
                  )}
                  <p className="text-xs text-muted-foreground mt-1">Puedes adjuntarlo después si no lo tienes ahora.</p>
                </div>
              </>
            )}

            {docType === "none" && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-800">
                Se registrará sin documento tributario, con estado de pago <strong>Pendiente</strong>. Puedes asociar un documento y marcarlo pagado después editando este registro.
              </div>
            )}

            <div className="flex justify-end">
              <Button size="sm" onClick={() => setStep("payment")} className="bg-[#2c3e50] hover:bg-[#1e293b] text-white">
                Continuar →
              </Button>
            </div>
          </div>
        )}

        {/* ── Section B: Payment ── */}
        {step === "payment" && (
          <div className="space-y-4">
            <div>
              <Label className="text-xs text-muted-foreground mb-2 block">Estado del pago</Label>
              {docType === "none" ? (
                <p className="text-sm bg-amber-50 border border-amber-200 rounded-lg p-3 text-amber-800">
                  Sin documento tributario el estado queda fijo en <strong>Pendiente</strong>. Elige factura o boleta para poder marcarlo pagado.
                </p>
              ) : (
                <RadioGroup value={payStatus} onValueChange={(v) => setPayStatus(v as "pending" | "paid" | "partial")} className="grid grid-cols-3 gap-2">
                  {[
                    { value: "pending", label: "Pendiente" },
                    { value: "partial", label: "Abono parcial" },
                    { value: "paid",    label: "Pagado" },
                  ].map((opt) => (
                    <Label
                      key={opt.value}
                      htmlFor={`pay-${opt.value}`}
                      className={`flex items-center gap-2 border rounded-lg p-3 cursor-pointer transition-all ${
                        payStatus === opt.value
                          ? "border-[#2c3e50] bg-[#2c3e50]/5"
                          : "border-border hover:border-muted-foreground"
                      }`}
                    >
                      <RadioGroupItem value={opt.value} id={`pay-${opt.value}`} />
                      <span className="text-sm font-medium">{opt.label}</span>
                    </Label>
                  ))}
                </RadioGroup>
              )}
            </div>

            {payStatus === "partial" && (
              <div>
                <Label className="text-xs text-muted-foreground">Monto abonado ahora *</Label>
                <Input
                  type="number"
                  value={amountPaid}
                  onChange={(e) => setAmountPaid(e.target.value)}
                  placeholder="0"
                  className="mt-1"
                />
                {amount && amountPaid && !isNaN(Number(amountPaid)) && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Saldo pendiente: ${(Number(amount) - Number(amountPaid)).toLocaleString("es-CL")}
                  </p>
                )}
              </div>
            )}

            {(payStatus === "paid" || payStatus === "partial") && (
              <>
                <Separator />
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs text-muted-foreground">Fecha de pago *</Label>
                    <Input
                      type="date"
                      value={payDate}
                      onChange={(e) => setPayDate(e.target.value)}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Método de pago *</Label>
                    {payMethods.length > 0 ? (
                      <Select value={payMethod} onValueChange={setPayMethod}>
                        <SelectTrigger className="mt-1 text-sm">
                          <SelectValue placeholder="Seleccionar..." />
                        </SelectTrigger>
                        <SelectContent>
                          {payMethods.map((m) => (
                            <SelectItem key={m.id} value={m.code || m.name}>
                              {m.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input
                        value={payMethod}
                        onChange={(e) => setPayMethod(e.target.value)}
                        placeholder="Ej: Transferencia"
                        className="mt-1"
                      />
                    )}
                  </div>
                </div>

                {needsReference && (
                  <div>
                    <Label className="text-xs text-muted-foreground">N° Transacción / Referencia</Label>
                    <Input
                      value={payReference}
                      onChange={(e) => setPayReference(e.target.value)}
                      placeholder="Ej: 000123456789"
                      className="mt-1"
                    />
                  </div>
                )}

                <div>
                  <Label className="text-xs text-muted-foreground flex items-center gap-1.5 mb-1.5">
                    <CreditCard className="h-3.5 w-3.5" />
                    Comprobante de pago (opcional)
                  </Label>
                  {receiptFile ? (
                    <div className="flex items-center gap-2 border rounded-lg px-3 py-2 bg-muted/50">
                      <FileText className="h-4 w-4 text-[#2c3e50] shrink-0" />
                      <span className="text-xs truncate flex-1">{receiptFile.name}</span>
                      <button type="button" onClick={() => setReceiptFile(null)} className="text-muted-foreground hover:text-destructive">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <label className="flex items-center gap-2 border border-dashed rounded-lg px-3 py-2.5 cursor-pointer hover:bg-muted/50 transition-colors">
                      <Upload className="h-4 w-4 text-muted-foreground" />
                      <span className="text-xs text-muted-foreground">Adjuntar comprobante PDF o imagen...</span>
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        className="sr-only"
                        onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
                      />
                    </label>
                  )}
                </div>
              </>
            )}

            {/* Summary before saving */}
            <div className="bg-muted/50 rounded-lg p-3 space-y-1 text-sm">
              <p className="font-medium text-xs text-muted-foreground uppercase mb-2">Resumen</p>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Documento</span>
                <Badge variant="outline" className="capitalize">{DOC_TYPES.find(d => d.value === docType)?.label}</Badge>
              </div>
              {folioNumber && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Folio</span>
                  <span className="font-mono font-medium">{folioNumber}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted-foreground">Monto</span>
                <span className="font-semibold">${Number(amount || 0).toLocaleString("es-CL")}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Estado pago</span>
                <Badge className={
                  payStatus === "paid" ? "bg-green-100 text-green-800"
                  : payStatus === "partial" ? "bg-blue-100 text-blue-800"
                  : "bg-amber-100 text-amber-800"
                }>
                  {payStatus === "paid" ? "Pagado" : payStatus === "partial" ? "Abono parcial" : "Pendiente"}
                </Badge>
              </div>
            </div>
          </div>
        )}

        <DialogFooter className="gap-2 pt-2">
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancelar</Button>
          {step === "payment" && (
            <Button onClick={handleSave} disabled={saving} className="bg-[#2c3e50] hover:bg-[#1e293b] text-white">
              {saving ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Guardando...</> : "Guardar registro"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
