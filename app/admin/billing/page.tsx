"use client"

import { useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/components/ui/use-toast"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  CreditCardIcon,
  FileTextIcon,
  RefreshCwIcon,
  SearchIcon,
  FilterIcon,
  Loader2Icon,
  AlertCircleIcon,
  XIcon,
  AlertTriangleIcon,
} from "lucide-react"
import {
  getBillingData,
  createCompanySubscription,
  createInvoice,
  updateInvoice,
  markInvoiceAsPaid,
  revertInvoicePayment,
  updateCompanySubscription,
  deleteCompanySubscription,
  deleteInvoice,
} from "@/actions/billing"
import { BillingMetrics } from "@/components/billing/billing-metrics"
import { SubscriptionCard } from "@/components/billing/subscription-card"
import { InvoiceCard } from "@/components/billing/invoice-card"
import { CreateSubscriptionDialog } from "@/components/billing/create-subscription-dialog"
import { CreateInvoiceDialog } from "@/components/billing/create-invoice-dialog"
import { EditInvoiceDialog } from "@/components/billing/edit-invoice-dialog"
import { UploadPDFDialog } from "@/components/upload-pdf-dialog"
import { EditSubscriptionDialog } from "@/components/billing/edit-subscription-dialog"
import type { CompanySubscription, Invoice } from "@/types/billing"

interface BillingPlan {
  id: string
  name: string
  description: string
  suggested_price: number
}

interface BillingCompany {
  id: string
  name: string
  contact_email: string
  status: string
  plan?: { name: string; is_active: boolean } | null
  canBeInvoiced: boolean
  validationMessage?: string | null
}

interface BillingSubscription {
  id: string
  company: { id: string; name: string; contact_email: string; status?: string }
  plan: { name: string }
  monthly_price: number
  yearly_price: number | null
  discount_percentage: number
  discount_reason: string | null
  status: string
  next_billing_date: string
  notes?: string
  isActive: boolean
}

interface BillingInvoice {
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

interface BillingMetricsType {
  totalRevenue: number
  monthlyRecurring: number
  totalInvoices: number
  paidInvoices: number
  pendingInvoices: number
  overdueInvoices: number
  activeSubscriptions: number
  pendingAmount: number
  paidAmount: number
  overdueAmount: number
  totalCompanies?: number
  invoiceableCompanies?: number
  trialCompanies?: number
}

export default function BillingPage() {
  const [loading, setLoading] = useState(true)
  const [dataLoading, setDataLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [metrics, setMetrics] = useState<BillingMetricsType | null>(null)
  const [subscriptions, setSubscriptions] = useState<BillingSubscription[]>([])
  const [invoices, setInvoices] = useState<BillingInvoice[]>([])
  const [companies, setCompanies] = useState<BillingCompany[]>([])
  const [invoiceableCompanies, setInvoiceableCompanies] = useState<BillingCompany[]>([])
  const [plans, setPlans] = useState<BillingPlan[]>([])

  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<string>("all")

  const [isCreatingSubscription, setIsCreatingSubscription] = useState(false)
  const [isCreatingInvoice, setIsCreatingInvoice] = useState(false)
  const [optimisticOperations, setOptimisticOperations] = useState<Set<string>>(new Set())

  const [uploadDialogOpen, setUploadDialogOpen] = useState(false)
  const [selectedInvoiceForUpload, setSelectedInvoiceForUpload] = useState<BillingInvoice | null>(null)

  const [editingSubscription, setEditingSubscription] = useState<BillingSubscription | null>(null)
  const [isEditSubscriptionOpen, setIsEditSubscriptionOpen] = useState(false)
  const [isUpdatingSubscription, setIsUpdatingSubscription] = useState(false)

  const [editingInvoice, setEditingInvoice] = useState<BillingInvoice | null>(null)
  const [isEditInvoiceOpen, setIsEditInvoiceOpen] = useState(false)
  const [isUpdatingInvoice, setIsUpdatingInvoice] = useState(false)

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<{ type: "invoice" | "subscription"; data: BillingInvoice | BillingSubscription } | null>(null)

  const { toast } = useToast()

  const fetchBillingData = useCallback(
    async (showToast = false) => {
      setDataLoading(true)
      setError(null)

      try {
        const result = await getBillingData()

        if (!result.success) {
          setError(result.message)
          toast({ title: "Error al cargar datos", description: result.message, variant: "destructive" })
          return
        }

        const { subscriptions: subs, invoices: invs, companies: comps, invoiceableCompanies: invComps, plans: p, metrics: m } = result.data

        setSubscriptions(subs)
        setInvoices(invs)
        setCompanies(comps)
        setInvoiceableCompanies(invComps)
        setPlans(p)
        setMetrics(m)

        if (showToast) {
          toast({ title: "Datos actualizados", description: "Información de facturación actualizada correctamente." })
        }
      } catch (error) {
        setError("No se pudo cargar la información de facturación.")
        toast({ title: "Error al cargar datos", description: "No se pudo cargar la información de facturación.", variant: "destructive" })
      } finally {
        setDataLoading(false)
        setLoading(false)
      }
    },
    [toast],
  )

  useEffect(() => {
    fetchBillingData()
  }, [fetchBillingData])

  const handleCreateSubscription = async (formData: FormData) => {
    setIsCreatingSubscription(true)
    try {
      const result = await createCompanySubscription(formData)
      if (result.success) {
        toast({ title: "Suscripción creada", description: result.message })
        fetchBillingData()
      } else {
        toast({ title: "Error al crear suscripción", description: result.message, variant: "destructive" })
      }
    } catch {
      toast({ title: "Error inesperado", description: "No se pudo crear la suscripción.", variant: "destructive" })
    } finally {
      setIsCreatingSubscription(false)
    }
  }

  const handleCreateInvoice = async (formData: FormData) => {
    setIsCreatingInvoice(true)
    try {
      const result = await createInvoice(formData)
      if (result.success) {
        toast({ title: "Factura creada", description: result.message })
        fetchBillingData()
      } else {
        toast({ title: "Error al crear factura", description: result.message, variant: "destructive" })
      }
    } catch {
      toast({ title: "Error inesperado", description: "No se pudo crear la factura.", variant: "destructive" })
    } finally {
      setIsCreatingInvoice(false)
    }
  }

  const handleUpdateInvoice = async (formData: FormData) => {
    if (!editingInvoice) return
    setIsUpdatingInvoice(true)
    try {
      const result = await updateInvoice(formData)
      if (result.success) {
        setIsEditInvoiceOpen(false)
        setEditingInvoice(null)
        toast({ title: "Factura actualizada", description: result.message })
        fetchBillingData()
      } else {
        toast({ title: "Error al actualizar factura", description: result.message, variant: "destructive" })
      }
    } catch {
      toast({ title: "Error inesperado", description: "No se pudo actualizar la factura.", variant: "destructive" })
    } finally {
      setIsUpdatingInvoice(false)
    }
  }

  const handleMarkAsPaid = async (invoice: BillingInvoice) => {
    setOptimisticOperations((prev) => new Set(prev).add(invoice.id))
    try {
      const formData = new FormData()
      formData.append("invoice_id", invoice.id)
      const result = await markInvoiceAsPaid(formData)
      if (result.success) {
        toast({ title: "Factura marcada como pagada", description: result.message })
        fetchBillingData()
      } else {
        toast({ title: "Error", description: result.message, variant: "destructive" })
      }
    } catch {
      toast({ title: "Error inesperado", description: "No se pudo marcar la factura como pagada.", variant: "destructive" })
    } finally {
      setOptimisticOperations((prev) => { const s = new Set(prev); s.delete(invoice.id); return s })
    }
  }

  const handleRevertPayment = async (invoice: BillingInvoice) => {
    setOptimisticOperations((prev) => new Set(prev).add(invoice.id))
    try {
      const formData = new FormData()
      formData.append("invoice_id", invoice.id)
      const result = await revertInvoicePayment(formData)
      if (result.success) {
        toast({ title: "Pago revertido", description: result.message })
        fetchBillingData()
      } else {
        toast({ title: "Error", description: result.message, variant: "destructive" })
      }
    } catch {
      toast({ title: "Error inesperado", description: "No se pudo revertir el pago.", variant: "destructive" })
    } finally {
      setOptimisticOperations((prev) => { const s = new Set(prev); s.delete(invoice.id); return s })
    }
  }

  const handleUpdateSubscription = async (formData: FormData) => {
    if (!editingSubscription) return
    setIsUpdatingSubscription(true)
    try {
      formData.append("subscription_id", editingSubscription.id)
      const result = await updateCompanySubscription(formData)
      if (result.success) {
        setIsEditSubscriptionOpen(false)
        setEditingSubscription(null)
        toast({ title: "Suscripción actualizada", description: result.message })
        fetchBillingData()
      } else {
        toast({ title: "Error al actualizar suscripción", description: result.message, variant: "destructive" })
      }
    } catch {
      toast({ title: "Error inesperado", description: "No se pudo actualizar la suscripción.", variant: "destructive" })
    } finally {
      setIsUpdatingSubscription(false)
    }
  }

  const confirmDelete = (type: "invoice" | "subscription", data: BillingInvoice | BillingSubscription) => {
    setDeleteTarget({ type, data })
    setDeleteDialogOpen(true)
  }

  const handleConfirmedDelete = async () => {
    if (!deleteTarget) return
    setDeleteDialogOpen(false)

    try {
      const formData = new FormData()
      let result

      if (deleteTarget.type === "invoice") {
        formData.append("invoice_id", deleteTarget.data.id)
        result = await deleteInvoice(formData)
      } else {
        formData.append("subscription_id", deleteTarget.data.id)
        result = await deleteCompanySubscription(formData)
      }

      if (result!.success) {
        toast({ title: deleteTarget.type === "invoice" ? "Factura eliminada" : "Suscripción eliminada", description: result!.message })
        fetchBillingData()
      } else {
        toast({ title: "Error", description: result!.message, variant: "destructive" })
      }
    } catch {
      toast({ title: "Error inesperado", description: "No se pudo completar la eliminación.", variant: "destructive" })
    } finally {
      setDeleteTarget(null)
    }
  }

  const filteredSubscriptions = subscriptions.filter((subscription) => {
    const matchesSearch =
      subscription.company.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      subscription.company.contact_email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      subscription.plan.name.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesStatus = statusFilter === "all" || subscription.status === statusFilter
    return matchesSearch && matchesStatus
  })

  const filteredInvoices = invoices.filter((invoice) => {
    const matchesSearch =
      invoice.company.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (invoice.invoice_number && invoice.invoice_number.toLowerCase().includes(searchTerm.toLowerCase()))
    const matchesStatus = invoiceStatusFilter === "all" || invoice.status === invoiceStatusFilter
    return matchesSearch && matchesStatus
  })

  const overdueInvoices = invoices.filter((inv) => {
    if (inv.status === "paid" || inv.status === "cancelled") return false
    return new Date(inv.due_date) < new Date()
  })

  const clearFilters = () => {
    setSearchTerm("")
    setStatusFilter("all")
    setInvoiceStatusFilter("all")
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <Loader2Icon className="h-12 w-12 animate-spin text-foreground mx-auto mb-4" />
          <p className="text-muted-foreground font-medium">Cargando datos de facturación...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center max-w-md">
          <AlertCircleIcon className="h-16 w-16 text-destructive mx-auto mb-4" />
          <h2 className="text-xl font-bold text-destructive mb-2">Error al cargar datos</h2>
          <p className="text-muted-foreground mb-4">{error}</p>
          <Button onClick={() => fetchBillingData(true)} disabled={dataLoading} className="bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white rounded-xl">
            {dataLoading ? <Loader2Icon className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCwIcon className="mr-2 h-4 w-4" />}
            Reintentar
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full min-h-screen">
      <div className="w-full max-w-none p-3 sm:p-4 lg:p-6 space-y-4 lg:space-y-6">
        {/* Header */}
        <div className="w-full">
          <div className="flex flex-col space-y-3 lg:space-y-0 lg:flex-row lg:items-start lg:justify-between lg:gap-4">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div className="p-2.5 lg:p-3 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 shadow-lg relative flex-shrink-0">
                <CreditCardIcon className="h-5 w-5 lg:h-6 lg:w-6 text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-foreground">
                  <span className="truncate">Gestión de Facturación</span>
                </h1>
                <p className="text-muted-foreground text-sm sm:text-base lg:text-lg mt-1">
                  Administra suscripciones, facturas y pagos de tus clientes
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 lg:gap-3 flex-shrink-0 w-full sm:w-auto">
              <Button onClick={() => fetchBillingData(true)} disabled={dataLoading} variant="outline" className="rounded-xl px-3 py-2 text-sm bg-transparent border-input hover:bg-muted w-full sm:w-auto">
                {dataLoading ? <Loader2Icon className="mr-2 h-3 w-3 animate-spin" /> : <RefreshCwIcon className="mr-2 h-3 w-3" />}
                Actualizar
              </Button>
              <CreateSubscriptionDialog companies={invoiceableCompanies} plans={plans} onCreateSubscription={handleCreateSubscription} isCreating={isCreatingSubscription} />
              <CreateInvoiceDialog companies={companies} invoiceableCompanies={invoiceableCompanies} subscriptions={subscriptions} onCreateInvoice={handleCreateInvoice} isCreating={isCreatingInvoice} />
            </div>
          </div>
        </div>

        {/* Overdue Alert Banner */}
        {overdueInvoices.length > 0 && (
          <Card className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-2xl">
            <CardContent className="p-4 flex items-center gap-4">
              <div className="p-2 bg-red-100 dark:bg-red-900/50 rounded-xl flex-shrink-0">
                <AlertTriangleIcon className="h-5 w-5 text-red-600 dark:text-red-400" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-red-800 dark:text-red-200">
                  {overdueInvoices.length} {overdueInvoices.length === 1 ? "factura vencida" : "facturas vencidas"} sin cobrar
                </p>
                <p className="text-xs text-red-600 dark:text-red-300 mt-0.5">
                  ${overdueInvoices.reduce((sum, inv) => sum + inv.total_amount, 0).toLocaleString()} pendientes de cobro
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setInvoiceStatusFilter("overdue")}
                className="rounded-xl border-red-300 dark:border-red-700 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/50 bg-transparent flex-shrink-0"
              >
                Ver facturas
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Metrics */}
        {metrics && <BillingMetrics metrics={metrics} />}

        {/* Search and Filters */}
        <Card className="bg-card border shadow-lg rounded-2xl">
          <CardContent className="p-4 sm:p-6">
            <div className="flex flex-col gap-4">
              <div className="relative flex-1">
                <SearchIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar suscripciones, facturas, empresas..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 rounded-xl border-input bg-background h-11"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <FilterIcon className="h-4 w-4 text-muted-foreground" />
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-36 rounded-xl border-input bg-background h-9">
                    <SelectValue placeholder="Suscripciones" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl bg-background border shadow-lg">
                    <SelectItem value="all">Todas</SelectItem>
                    <SelectItem value="active">Activas</SelectItem>
                    <SelectItem value="paused">Pausadas</SelectItem>
                    <SelectItem value="cancelled">Canceladas</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={invoiceStatusFilter} onValueChange={setInvoiceStatusFilter}>
                  <SelectTrigger className="w-32 rounded-xl border-input bg-background h-9">
                    <SelectValue placeholder="Facturas" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl bg-background border shadow-lg">
                    <SelectItem value="all">Todas</SelectItem>
                    <SelectItem value="paid">Pagadas</SelectItem>
                    <SelectItem value="pending">Pendientes</SelectItem>
                    <SelectItem value="overdue">Vencidas</SelectItem>
                  </SelectContent>
                </Select>
                {(searchTerm || statusFilter !== "all" || invoiceStatusFilter !== "all") && (
                  <Button onClick={clearFilters} variant="outline" className="rounded-xl border-input hover:bg-muted bg-transparent">
                    <XIcon className="h-4 w-4 mr-1" />
                    Limpiar
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Subscriptions */}
        <Card className="bg-card border shadow-2xl rounded-2xl">
          <CardHeader className="bg-muted/50 border-b border-border p-4 sm:p-6">
            <CardTitle className="text-xl font-bold text-foreground flex items-center">
              <CreditCardIcon className="mr-3 h-6 w-6" />
              Suscripciones
            </CardTitle>
            <CardDescription className="text-base text-muted-foreground">
              {filteredSubscriptions.length} de {subscriptions.length} suscripciones
              {metrics && metrics.monthlyRecurring > 0 && ` • ${metrics.activeSubscriptions} activas generando $${metrics.monthlyRecurring.toLocaleString()}/mes`}
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {filteredSubscriptions.length === 0 ? (
              <div className="text-center py-16 px-4">
                <CreditCardIcon className="mx-auto h-16 w-16 text-muted-foreground/50 mb-4" />
                <p className="text-muted-foreground text-lg">
                  {searchTerm || statusFilter !== "all"
                    ? "No se encontraron suscripciones con los filtros aplicados."
                    : "No hay suscripciones registradas aún."}
                </p>
                <p className="text-muted-foreground/70 text-sm mt-2">
                  {searchTerm || statusFilter !== "all"
                    ? "Intenta cambiar los filtros de búsqueda."
                    : "Crea la primera suscripción para comenzar a generar ingresos recurrentes."}
                </p>
              </div>
            ) : (
              <div className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                  {filteredSubscriptions.map((subscription) => (
                    <SubscriptionCard
                      key={subscription.id}
                      subscription={subscription}
                      onEdit={(sub) => { setEditingSubscription(sub); setIsEditSubscriptionOpen(true) }}
                      onDelete={(sub) => confirmDelete("subscription", sub)}
                    />
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Invoices */}
        <Card className="bg-card border shadow-2xl rounded-2xl">
          <CardHeader className="bg-muted/50 border-b border-border p-4 sm:p-6">
            <CardTitle className="text-xl font-bold text-foreground flex items-center">
              <FileTextIcon className="mr-3 h-6 w-6" />
              Facturas
            </CardTitle>
            <CardDescription className="text-base text-muted-foreground">
              {filteredInvoices.length} de {invoices.length} facturas • {metrics?.paidInvoices} pagadas,{" "}
              {metrics?.pendingInvoices} pendientes, {metrics?.overdueInvoices} vencidas
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {filteredInvoices.length === 0 ? (
              <div className="text-center py-16 px-4">
                <FileTextIcon className="mx-auto h-16 w-16 text-muted-foreground/50 mb-4" />
                <p className="text-muted-foreground text-lg">
                  {searchTerm || invoiceStatusFilter !== "all"
                    ? "No se encontraron facturas con los filtros aplicados."
                    : "No hay facturas registradas aún."}
                </p>
                <p className="text-muted-foreground/70 text-sm mt-2">
                  {searchTerm || invoiceStatusFilter !== "all"
                    ? "Intenta cambiar los filtros de búsqueda."
                    : "Crea la primera factura para comenzar a registrar tus ingresos."}
                </p>
              </div>
            ) : (
              <div className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                  {filteredInvoices.map((invoice) => (
                    <InvoiceCard
                      key={invoice.id}
                      invoice={invoice}
                      onMarkAsPaid={handleMarkAsPaid}
                      onRevertPayment={handleRevertPayment}
                      onEdit={(inv) => { setEditingInvoice(inv); setIsEditInvoiceOpen(true) }}
                      onDelete={(inv) => confirmDelete("invoice", inv)}
                      onUploadPDF={(inv) => { setSelectedInvoiceForUpload(inv); setUploadDialogOpen(true) }}
                    />
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Upload PDF Dialog */}
        {selectedInvoiceForUpload && (
          <UploadPDFDialog
            isOpen={uploadDialogOpen}
            onOpenChange={setUploadDialogOpen}
            invoiceId={selectedInvoiceForUpload.id}
            invoiceNumber={selectedInvoiceForUpload.invoice_number}
            companyName={selectedInvoiceForUpload.company.name}
            onUploadComplete={() => { fetchBillingData(); setSelectedInvoiceForUpload(null) }}
          />
        )}

        {/* Edit Subscription Dialog */}
        {editingSubscription && (
          <EditSubscriptionDialog
            subscription={editingSubscription}
            isOpen={isEditSubscriptionOpen}
            onOpenChange={setIsEditSubscriptionOpen}
            onUpdateSubscription={handleUpdateSubscription}
            isUpdating={isUpdatingSubscription}
          />
        )}

        {/* Edit Invoice Dialog */}
        {editingInvoice && (
          <EditInvoiceDialog
            invoice={editingInvoice}
            isOpen={isEditInvoiceOpen}
            onOpenChange={setIsEditInvoiceOpen}
            onUpdateInvoice={handleUpdateInvoice}
            isUpdating={isUpdatingInvoice}
          />
        )}

        {/* Delete Confirmation Dialog */}
        <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <AlertDialogContent className="rounded-2xl bg-background border">
            <AlertDialogHeader>
              <AlertDialogTitle className="text-foreground">
                {deleteTarget?.type === "invoice" ? "Eliminar factura" : "Eliminar suscripción"}
              </AlertDialogTitle>
              <AlertDialogDescription className="text-muted-foreground">
                {deleteTarget?.type === "invoice"
                  ? `¿Estás seguro de que quieres eliminar la factura ${(deleteTarget?.data as BillingInvoice)?.invoice_number || `#${(deleteTarget?.data as BillingInvoice)?.id.slice(0, 8)}`} de ${(deleteTarget?.data as BillingInvoice)?.company?.name}? Esta acción no se puede deshacer.`
                  : `¿Estás seguro de que quieres eliminar la suscripción de ${(deleteTarget?.data as BillingSubscription)?.company?.name}? Esta acción no se puede deshacer.`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="rounded-xl">Cancelar</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleConfirmedDelete}
                className="rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                Eliminar
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  )
}
