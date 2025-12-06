"use client"

import type React from "react"

import { useState, useEffect } from "react"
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/use-toast"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { PlusIcon, Loader2Icon, FileTextIcon, UploadIcon, AlertTriangleIcon, InfoIcon } from "lucide-react"

interface Company {
  id: string
  name: string
  status: string
  plan?: {
    name: string
    is_active: boolean
  } | null
  canBeInvoiced: boolean
  validationMessage?: string | null
}

interface Subscription {
  id: string
  company_id: string
  company: { name: string }
  monthly_price: number
  isActive: boolean
}

interface CreateInvoiceDialogProps {
  companies: Company[]
  invoiceableCompanies: Company[]
  subscriptions: Subscription[]
  onCreateInvoice: (formData: FormData) => Promise<void>
  isCreating: boolean
}

export function CreateInvoiceDialog({
  companies,
  invoiceableCompanies,
  subscriptions,
  onCreateInvoice,
  isCreating,
}: CreateInvoiceDialogProps) {
  const [open, setOpen] = useState(false)
  const [selectedCompany, setSelectedCompany] = useState<string>("")
  const [selectedSubscription, setSelectedSubscription] = useState<string>("")
  const [amount, setAmount] = useState<string>("")
  const [taxAmount, setTaxAmount] = useState<string>("")
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [validationError, setValidationError] = useState<string>("")
  const { toast } = useToast()

  // Reset form when dialog closes
  useEffect(() => {
    if (!open) {
      setSelectedCompany("")
      setSelectedSubscription("")
      setAmount("")
      setTaxAmount("")
      setSelectedFile(null)
      setValidationError("")
    }
  }, [open])

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()

    if (!selectedCompany || !amount) {
      toast({
        title: "Campos requeridos",
        description: "Empresa y monto son obligatorios.",
        variant: "destructive",
      })
      return
    }

    // Validar empresa seleccionada
    const company = companies.find((c) => c.id === selectedCompany)
    if (company && !company.canBeInvoiced) {
      setValidationError(company.validationMessage || "Esta empresa no puede ser facturada")
      return
    }

    const formData = new FormData(e.currentTarget)

    // Agregar el archivo PDF si existe
    if (selectedFile) {
      formData.append("pdf_file", selectedFile)
    }

    try {
      await onCreateInvoice(formData)
      setOpen(false)
      // Reset form
      setSelectedCompany("")
      setSelectedSubscription("")
      setAmount("")
      setTaxAmount("")
      setSelectedFile(null)
      setValidationError("")
      e.currentTarget.reset()
    } catch (error) {
      console.error("Error creating invoice:", error)
    }
  }

  const handleCompanyChange = (companyId: string) => {
    setSelectedCompany(companyId)
    setSelectedSubscription("")
    setValidationError("")

    // Verificar si la empresa puede ser facturada
    const company = companies.find((c) => c.id === companyId)
    if (company && !company.canBeInvoiced) {
      setValidationError(company.validationMessage || "Esta empresa no puede ser facturada")
      return
    }

    // Auto-fill amount from subscription if available
    const companySubscription = subscriptions.find((sub) => sub.company_id === companyId && sub.isActive)
    if (companySubscription) {
      setAmount(companySubscription.monthly_price.toString())
      setTaxAmount((companySubscription.monthly_price * 0.19).toString()) // 19% IVA
    } else {
      setAmount("")
      setTaxAmount("")
    }
  }

  const filteredSubscriptions = subscriptions.filter((sub) => sub.company_id === selectedCompany && sub.isActive)
  const selectedCompanyData = companies.find((c) => c.id === selectedCompany)

  const calculateTotal = () => {
    const amountNum = Number.parseFloat(amount) || 0
    const taxNum = Number.parseFloat(taxAmount) || 0
    return amountNum + taxNum
  }

  const getCompanyStatusBadge = (company: Company) => {
    if (company.canBeInvoiced) {
      return (
        <Badge variant="default" className="text-xs">
          Facturable
        </Badge>
      )
    }

    if (company.status === "trial") {
      return (
        <Badge variant="secondary" className="text-xs">
          En Prueba
        </Badge>
      )
    }

    if (!company.plan) {
      return (
        <Badge variant="destructive" className="text-xs">
          Sin Plan
        </Badge>
      )
    }

    return (
      <Badge variant="outline" className="text-xs">
        No Facturable
      </Badge>
    )
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 rounded-xl">
          <PlusIcon className="mr-2 h-4 w-4" />
          <span className="hidden sm:inline">Nueva Factura</span>
          <span className="sm:hidden">Nueva</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl bg-background border rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-foreground flex items-center">
            <FileTextIcon className="mr-2 h-5 w-5 text-emerald-600" />
            Crear Nueva Factura
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Crea una nueva factura para una empresa activa con plan vigente. Puedes adjuntar el PDF del SII
            directamente.
          </DialogDescription>
        </DialogHeader>

        {/* Información sobre empresas facturables */}
        <div className="bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-xl p-4">
          <div className="flex items-start gap-3">
            <InfoIcon className="h-5 w-5 text-blue-600 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-blue-900 dark:text-blue-100">Empresas disponibles para facturar</p>
              <p className="text-xs text-blue-700 dark:text-blue-300 mt-1">
                Solo puedes crear facturas para empresas en estado "Activo" que tengan un plan asignado y vigente.
                Empresas en prueba o sin plan no pueden ser facturadas.
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="company_id" className="text-sm font-medium text-foreground">
                Empresa *
              </Label>
              <Select name="company_id" value={selectedCompany} onValueChange={handleCompanyChange} required>
                <SelectTrigger className="rounded-xl border-input bg-background">
                  <SelectValue placeholder="Seleccionar empresa" />
                </SelectTrigger>
                <SelectContent className="rounded-xl bg-background border shadow-lg max-h-60">
                  {/* Empresas facturables primero */}
                  {invoiceableCompanies.length > 0 && (
                    <>
                      <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground bg-muted/50">
                        Empresas Facturables
                      </div>
                      {invoiceableCompanies.map((company) => (
                        <SelectItem key={company.id} value={company.id} className="flex items-center justify-between">
                          <div className="flex items-center justify-between w-full">
                            <span className="truncate">{company.name}</span>
                            {getCompanyStatusBadge(company)}
                          </div>
                        </SelectItem>
                      ))}
                    </>
                  )}

                  {/* Empresas no facturables */}
                  {companies.filter((c) => !c.canBeInvoiced).length > 0 && (
                    <>
                      <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground bg-muted/50 border-t">
                        Empresas No Facturables
                      </div>
                      {companies
                        .filter((c) => !c.canBeInvoiced)
                        .map((company) => (
                          <SelectItem key={company.id} value={company.id} className="opacity-60">
                            <div className="flex items-center justify-between w-full">
                              <span className="truncate">{company.name}</span>
                              {getCompanyStatusBadge(company)}
                            </div>
                          </SelectItem>
                        ))}
                    </>
                  )}
                </SelectContent>
              </Select>

              {/* Mostrar información de la empresa seleccionada */}
              {selectedCompanyData && (
                <div className="text-xs text-muted-foreground">
                  Estado: <span className="font-medium">{selectedCompanyData.status}</span>
                  {selectedCompanyData.plan && (
                    <>
                      {" "}
                      • Plan: <span className="font-medium">{selectedCompanyData.plan.name}</span>
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="subscription_id" className="text-sm font-medium text-foreground">
                Suscripción (opcional)
              </Label>
              <Select name="subscription_id" value={selectedSubscription} onValueChange={setSelectedSubscription}>
                <SelectTrigger className="rounded-xl border-input bg-background">
                  <SelectValue placeholder="Seleccionar suscripción" />
                </SelectTrigger>
                <SelectContent className="rounded-xl bg-background border shadow-lg">
                  {filteredSubscriptions.length > 0 ? (
                    filteredSubscriptions.map((subscription) => (
                      <SelectItem key={subscription.id} value={subscription.id}>
                        ${subscription.monthly_price.toLocaleString()}/mes
                      </SelectItem>
                    ))
                  ) : (
                    <div className="px-2 py-1.5 text-xs text-muted-foreground">
                      {selectedCompany ? "No hay suscripciones activas" : "Selecciona una empresa primero"}
                    </div>
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Error de validación */}
          {validationError && (
            <Alert className="border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/20">
              <AlertTriangleIcon className="h-4 w-4 text-red-600" />
              <AlertDescription className="text-red-800 dark:text-red-200">{validationError}</AlertDescription>
            </Alert>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="invoice_number" className="text-sm font-medium text-foreground">
                Número de Factura
              </Label>
              <Input
                id="invoice_number"
                name="invoice_number"
                placeholder="Ej: 001-001-000123"
                className="rounded-xl border-input bg-background"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="issue_date" className="text-sm font-medium text-foreground">
                Fecha de Emisión *
              </Label>
              <Input
                id="issue_date"
                name="issue_date"
                type="date"
                defaultValue={new Date().toISOString().split("T")[0]}
                className="rounded-xl border-input bg-background"
                required
              />
            </div>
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
                className="rounded-xl border-input bg-background"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="pdf_file" className="text-sm font-medium text-foreground">
              PDF de la Factura (opcional)
            </Label>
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
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes" className="text-sm font-medium text-foreground">
              Notas
            </Label>
            <Textarea
              id="notes"
              name="notes"
              placeholder="Notas adicionales sobre la factura..."
              className="rounded-xl border-input bg-background resize-none"
              rows={3}
            />
          </div>

          <div className="flex gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              className="flex-1 rounded-xl border-input hover:bg-muted"
              disabled={isCreating}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={isCreating || !!validationError}
              className="flex-1 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white rounded-xl"
            >
              {isCreating ? (
                <>
                  <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
                  Creando...
                </>
              ) : (
                <>
                  <FileTextIcon className="mr-2 h-4 w-4" />
                  Crear Factura
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
