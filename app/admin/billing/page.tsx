"use client"

import { useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/components/ui/use-toast"
import {
  CreditCardIcon,
  FileTextIcon,
  RefreshCwIcon,
  SearchIcon,
  FilterIcon,
  Loader2Icon,
  AlertCircleIcon,
  XIcon,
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

// Tipos específicos para esta página
interface Plan {
  id: string
  name: string
  description: string
  suggested_price: number
}

interface Company {
  id: string
  name: string
  contact_email: string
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
  company: { id: string; name: string; contact_email: string }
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
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([])
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [companies, setCompanies] = useState<Company[]>([])
  const [invoiceableCompanies, setInvoiceableCompanies] = useState<Company[]>([])
  const [plans, setPlans] = useState<Plan[]>([])

  // Estados de filtros y búsqueda
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<string>("all")

  // Estados para operaciones
  const [isCreatingSubscription, setIsCreatingSubscription] = useState(false)
  const [isCreatingInvoice, setIsCreatingInvoice] = useState(false)
  const [optimisticOperations, setOptimisticOperations] = useState<Set<string>>(new Set())

  // Estados para upload PDF
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false)
  const [selectedInvoiceForUpload, setSelectedInvoiceForUpload] = useState<Invoice | null>(null)

  // Estados para editar suscripción
  const [editingSubscription, setEditingSubscription] = useState<Subscription | null>(null)
  const [isEditSubscriptionOpen, setIsEditSubscriptionOpen] = useState(false)
  const [isUpdatingSubscription, setIsUpdatingSubscription] = useState(false)

  // Estados para editar factura
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null)
  const [isEditInvoiceOpen, setIsEditInvoiceOpen] = useState(false)
  const [isUpdatingInvoice, setIsUpdatingInvoice] = useState(false)

  const { toast } = useToast()

  const fetchBillingData = useCallback(
    async (showToast = false) => {
      setDataLoading(true)
      setError(null)

      try {
        const result = await getBillingData()

        if (!result.success) {
          setError(result.message)
          toast({
            title: "Error al cargar datos",
            description: result.message,
            variant: "destructive",
          })
          return
        }

        const { subscriptions, invoices, companies, invoiceableCompanies, plans, metrics } = result.data

        setSubscriptions(subscriptions)
        setInvoices(invoices)
        setCompanies(companies)
        setInvoiceableCompanies(invoiceableCompanies)
        setPlans(plans)
        setMetrics(metrics)

        if (showToast) {
          toast({
            title: "Datos actualizados",
            description: "Información de facturación actualizada correctamente.",
          })
        }
      } catch (error) {
        console.error("Error fetching billing data:", error)
        const errorMessage = "No se pudo cargar la información de facturación."
        setError(errorMessage)
        toast({
          title: "Error al cargar datos",
          description: errorMessage,
          variant: "destructive",
        })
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
        toast({
          title: "✅ Suscripción creada",
          description: result.message,
        })
        fetchBillingData()
      } else {
        toast({
          title: "❌ Error al crear suscripción",
          description: result.message,
          variant: "destructive",
        })
      }
    } catch (error) {
      toast({
        title: "❌ Error inesperado",
        description: "No se pudo crear la suscripción.",
        variant: "destructive",
      })
    } finally {
      setIsCreatingSubscription(false)
    }
  }

  const handleCreateInvoice = async (formData: FormData) => {
    setIsCreatingInvoice(true)
    try {
      const result = await createInvoice(formData)
      if (result.success) {
        toast({
          title: "✅ Factura creada",
          description: result.message,
        })
        fetchBillingData()
      } else {
        toast({
          title: "❌ Error al crear factura",
          description: result.message,
          variant: "destructive",
        })
      }
    } catch (error) {
      toast({
        title: "❌ Error inesperado",
        description: "No se pudo crear la factura.",
        variant: "destructive",
      })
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
        toast({
          title: "✅ Factura actualizada",
          description: result.message,
        })
        fetchBillingData()
      } else {
        toast({
          title: "❌ Error al actualizar factura",
          description: result.message,
          variant: "destructive",
        })
      }
    } catch (error) {
      toast({
        title: "❌ Error inesperado",
        description: "No se pudo actualizar la factura.",
        variant: "destructive",
      })
    } finally {
      setIsUpdatingInvoice(false)
    }
  }

  const handleMarkAsPaid = async (invoice: Invoice) => {
    setOptimisticOperations((prev) => new Set(prev).add(invoice.id))

    toast({
      title: "✅ Factura marcada como pagada",
      description: "Actualizando en el servidor...",
    })

    try {
      const formData = new FormData()
      formData.append("invoice_id", invoice.id)

      const result = await markInvoiceAsPaid(formData)
      if (result.success) {
        fetchBillingData()
      } else {
        toast({
          title: "❌ Error",
          description: result.message,
          variant: "destructive",
        })
      }
    } catch (error) {
      toast({
        title: "❌ Error inesperado",
        description: "No se pudo marcar la factura como pagada.",
        variant: "destructive",
      })
    } finally {
      setOptimisticOperations((prev) => {
        const newSet = new Set(prev)
        newSet.delete(invoice.id)
        return newSet
      })
    }
  }

  const handleRevertPayment = async (invoice: Invoice) => {
    setOptimisticOperations((prev) => new Set(prev).add(invoice.id))

    toast({
      title: "✅ Pago revertido",
      description: "Actualizando en el servidor...",
    })

    try {
      const formData = new FormData()
      formData.append("invoice_id", invoice.id)

      const result = await revertInvoicePayment(formData)
      if (result.success) {
        fetchBillingData()
      } else {
        toast({
          title: "❌ Error",
          description: result.message,
          variant: "destructive",
        })
      }
    } catch (error) {
      toast({
        title: "❌ Error inesperado",
        description: "No se pudo revertir el pago.",
        variant: "destructive",
      })
    } finally {
      setOptimisticOperations((prev) => {
        const newSet = new Set(prev)
        newSet.delete(invoice.id)
        return newSet
      })
    }
  }

  const handleDeleteInvoice = async (invoice: Invoice) => {
    if (
      !confirm(
        `¿Estás seguro de que quieres eliminar la factura ${invoice.invoice_number || `#${invoice.id.slice(0, 8)}`}?`,
      )
    ) {
      return
    }

    try {
      const formData = new FormData()
      formData.append("invoice_id", invoice.id)

      const result = await deleteInvoice(formData)
      if (result.success) {
        toast({
          title: "✅ Factura eliminada",
          description: result.message,
        })
        fetchBillingData()
      } else {
        toast({
          title: "❌ Error",
          description: result.message,
          variant: "destructive",
        })
      }
    } catch (error) {
      toast({
        title: "❌ Error inesperado",
        description: "No se pudo eliminar la factura.",
        variant: "destructive",
      })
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
        toast({
          title: "✅ Suscripción actualizada",
          description: result.message,
        })
        fetchBillingData()
      } else {
        toast({
          title: "❌ Error al actualizar suscripción",
          description: result.message,
          variant: "destructive",
        })
      }
    } catch (error) {
      toast({
        title: "❌ Error inesperado",
        description: "No se pudo actualizar la suscripción.",
        variant: "destructive",
      })
    } finally {
      setIsUpdatingSubscription(false)
    }
  }

  const handleDeleteSubscription = async (subscription: Subscription) => {
    if (!confirm(`¿Estás seguro de que quieres eliminar la suscripción de ${subscription.company.name}?`)) {
      return
    }

    try {
      const formData = new FormData()
      formData.append("subscription_id", subscription.id)

      const result = await deleteCompanySubscription(formData)
      if (result.success) {
        toast({
          title: "✅ Suscripción eliminada",
          description: result.message,
        })
        fetchBillingData()
      } else {
        toast({
          title: "❌ Error",
          description: result.message,
          variant: "destructive",
        })
      }
    } catch (error) {
      toast({
        title: "❌ Error inesperado",
        description: "No se pudo eliminar la suscripción.",
        variant: "destructive",
      })
    }
  }

  // Filtros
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
          <p className="text-muted-foreground text-sm mt-1">Esto puede tomar unos segundos</p>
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
          <Button
            onClick={() => fetchBillingData(true)}
            disabled={dataLoading}
            className="bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 rounded-xl"
          >
            {dataLoading ? (
              <>
                <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
                Reintentando...
              </>
            ) : (
              <>
                <RefreshCwIcon className="mr-2 h-4 w-4" />
                Reintentar
              </>
            )}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full min-h-screen">
      <div className="w-full max-w-none p-3 sm:p-4 lg:p-6 space-y-4 lg:space-y-6">
        {/* Header - EXACTAMENTE igual que Empresas y Planes */}
        <div className="w-full">
          <div className="flex flex-col space-y-3 lg:space-y-0 lg:flex-row lg:items-start lg:justify-between lg:gap-4">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div className="p-2.5 lg:p-3 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 shadow-lg relative flex-shrink-0">
                <CreditCardIcon className="h-5 w-5 lg:h-6 lg:w-6 text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-foreground flex items-center gap-2 lg:gap-3">
                  <span className="truncate">Gestión de Facturación</span>
                </h1>
                <p className="text-muted-foreground text-sm sm:text-base lg:text-lg mt-1">
                  Administra suscripciones, facturas y pagos de tus clientes
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 lg:gap-3 flex-shrink-0 w-full sm:w-auto">
              <Button
                onClick={() => fetchBillingData(true)}
                disabled={dataLoading}
                variant="outline"
                className="rounded-xl px-3 py-2 text-sm bg-transparent border-input hover:bg-muted w-full sm:w-auto"
              >
                {dataLoading ? (
                  <Loader2Icon className="mr-2 h-3 w-3 animate-spin" />
                ) : (
                  <RefreshCwIcon className="mr-2 h-3 w-3" />
                )}
                <span className="hidden sm:inline">Actualizar</span>
                <span className="sm:hidden">Actualizar</span>
              </Button>

              <CreateSubscriptionDialog
                companies={invoiceableCompanies}
                plans={plans}
                onCreateSubscription={handleCreateSubscription}
                isCreating={isCreatingSubscription}
              />

              <CreateInvoiceDialog
                companies={companies}
                invoiceableCompanies={invoiceableCompanies}
                subscriptions={subscriptions}
                onCreateInvoice={handleCreateInvoice}
                isCreating={isCreatingInvoice}
              />
            </div>
          </div>
        </div>

        {/* Dashboard Metrics - EXACTAMENTE igual que Empresas y Planes */}
        {metrics && <BillingMetrics metrics={metrics} />}

        {/* Search and Filters - EXACTAMENTE igual que Empresas y Planes */}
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
                  <SelectTrigger className="w-32 rounded-xl border-input bg-background h-9">
                    <SelectValue placeholder="Estado" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl bg-background border shadow-lg">
                    <SelectItem value="all">Todos</SelectItem>
                    <SelectItem value="active">Activas</SelectItem>
                    <SelectItem value="inactive">Inactivas</SelectItem>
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

                <Button
                  onClick={clearFilters}
                  variant="outline"
                  className="rounded-xl border-input hover:bg-muted bg-transparent"
                >
                  <XIcon className="h-4 w-4 mr-2" />
                  Limpiar
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Suscripciones Activas - EXACTAMENTE igual que Empresas y Planes */}
        <Card className="bg-card border shadow-2xl rounded-2xl">
          <CardHeader className="bg-muted/50 border-b border-border p-4 sm:p-6">
            <CardTitle className="text-xl font-bold text-foreground flex items-center">
              <CreditCardIcon className="mr-3 h-6 w-6" />
              Suscripciones Activas
            </CardTitle>
            <CardDescription className="text-base text-muted-foreground">
              {filteredSubscriptions.length} de {subscriptions.length} suscripciones • Generando $
              {metrics?.monthlyRecurring.toLocaleString()}/mes
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {filteredSubscriptions.length === 0 ? (
              <div className="text-center py-16 px-4">
                <CreditCardIcon className="mx-auto h-16 w-16 text-muted-foreground/50 mb-4" />
                <p className="text-muted-foreground text-lg">
                  {searchTerm || statusFilter !== "all"
                    ? "No se encontraron suscripciones con los filtros aplicados."
                    : "No hay suscripciones activas aún."}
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
                      onEdit={(subscription) => {
                        setEditingSubscription(subscription)
                        setIsEditSubscriptionOpen(true)
                      }}
                      onDelete={handleDeleteSubscription}
                    />
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Facturas - EXACTAMENTE igual que Empresas y Planes */}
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
                      onEdit={(invoice) => {
                        setEditingInvoice(invoice)
                        setIsEditInvoiceOpen(true)
                      }}
                      onDelete={handleDeleteInvoice}
                      onUploadPDF={(invoice) => {
                        setSelectedInvoiceForUpload(invoice)
                        setUploadDialogOpen(true)
                      }}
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
            onUploadComplete={() => {
              fetchBillingData()
              setSelectedInvoiceForUpload(null)
            }}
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
      </div>
    </div>
  )
}
