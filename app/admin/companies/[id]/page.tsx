"use client"

import { useState, useEffect, use } from "react"
import { useRouter } from "next/navigation"
import { getCompanyDetails, toggleCompanyStatus } from "@/actions/company-details"
import { updateCompany } from "@/actions/company"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Separator } from "@/components/ui/separator"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/hooks/use-toast"
import {
  Building2Icon,
  ArrowLeftIcon,
  EditIcon,
  PowerIcon,
  CreditCardIcon,
  FileTextIcon,
  UsersIcon,
  AwardIcon,
  ActivityIcon,
  CalendarIcon,
  DollarSignIcon,
  CheckCircleIcon,
  ClockIcon,
  AlertCircleIcon,
  BarChart3Icon,
  TrendingUpIcon,
  MapPinIcon,
  PhoneIcon,
  MailIcon,
  Loader2Icon,
  PlusIcon,
  PackageIcon,
  RefreshCwIcon,
  SettingsIcon,
} from "lucide-react"
import type { Company } from "@/types/company"
import type { Invoice } from "@/types/billing"
import { RutInput } from "@/components/ui/rut-input"

interface Plan {
  id: string
  name: string
  description?: string
  max_users?: number
  max_technicians?: number
  max_clients?: number
  features?: string
  suggested_price?: number
  billing_cycle?: string
}

interface Subscription {
  id: string
  company_id: string
  plan_id: string
  monthly_price: number
  yearly_price?: number
  discount_percentage: number
  discount_reason?: string
  status: string
  start_date?: string
  end_date?: string
  next_billing_date: string
  created_at: string
  notes?: string
  plan: Plan
}

interface CompanyDetailsData {
  company: Company
  subscription: Subscription | null
  invoices: Invoice[]
  operationalStats: {
    total_technicians: number
    active_technicians: number
    total_certificates: number
    total_services: number
  }
}

// Función helper para parsear JSON de forma segura
function safeParseJSON(jsonString: string | undefined | null): string[] {
  if (!jsonString) return []

  try {
    const parsed = JSON.parse(jsonString)
    return Array.isArray(parsed) ? parsed : []
  } catch (error) {
    console.error("Error parsing JSON:", error)
    return []
  }
}

export default function CompanyDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params)
  const companyId = resolvedParams.id
  const router = useRouter()
  const { toast } = useToast()

  const [data, setData] = useState<CompanyDetailsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [isUpdating, setIsUpdating] = useState(false)
  const [isToggling, setIsToggling] = useState(false)

  useEffect(() => {
    fetchCompanyDetails()
  }, [companyId])

  const fetchCompanyDetails = async () => {
    setLoading(true)
    try {
      const result = await getCompanyDetails(companyId)
      if (result.success && result.data) {
        setData(result.data)
      } else {
        toast({
          title: "Error",
          description: result.message || "No se pudieron cargar los detalles de la empresa.",
          variant: "destructive",
        })
        router.push("/admin/companies")
      }
    } catch (error) {
      console.error("Error fetching company details:", error)
      toast({
        title: "Error de conexión",
        description: "No se pudo conectar con el servidor.",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleToggleStatus = async () => {
    if (!data) return

    setIsToggling(true)
    try {
      const result = await toggleCompanyStatus(companyId, data.company.status)
      if (result.success) {
        toast({
          title: "Estado actualizado",
          description: result.message,
        })
        fetchCompanyDetails()
      } else {
        toast({
          title: "Error",
          description: result.message || "No se pudo actualizar el estado.",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error toggling status:", error)
      toast({
        title: "Error de conexión",
        description: "No se pudo conectar con el servidor.",
        variant: "destructive",
      })
    } finally {
      setIsToggling(false)
    }
  }

  const handleUpdateCompany = async (formData: FormData) => {
    setIsUpdating(true)
    try {
      formData.append("id", companyId)
      const result = await updateCompany(formData)
      if (result.success) {
        setIsEditDialogOpen(false)
        toast({
          title: "Empresa actualizada",
          description: "Los cambios se guardaron correctamente.",
        })
        fetchCompanyDetails()
      } else {
        toast({
          title: "Error al actualizar",
          description: result.message || "No se pudieron guardar los cambios.",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error updating company:", error)
      toast({
        title: "Error de conexión",
        description: "No se pudo conectar con el servidor.",
        variant: "destructive",
      })
    } finally {
      setIsUpdating(false)
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return (
          <Badge className="rounded-full bg-emerald-100 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800">
            <CheckCircleIcon className="h-3 w-3 mr-1" />
            Activa
          </Badge>
        )
      case "trial":
        return (
          <Badge className="rounded-full bg-orange-100 dark:bg-orange-900/30 text-orange-800 dark:text-orange-200 border-orange-200 dark:border-orange-800">
            <ClockIcon className="h-3 w-3 mr-1" />
            En Prueba
          </Badge>
        )
      case "inactive":
        return (
          <Badge className="rounded-full bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-200 border-red-200 dark:border-red-800">
            <AlertCircleIcon className="h-3 w-3 mr-1" />
            Inactiva
          </Badge>
        )
      case "suspended":
        return (
          <Badge className="rounded-full bg-gray-100 dark:bg-gray-900/30 text-gray-800 dark:text-gray-200 border-gray-200 dark:border-gray-800">
            <AlertCircleIcon className="h-3 w-3 mr-1" />
            Suspendida
          </Badge>
        )
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  const getInvoiceStatusBadge = (status: string) => {
    switch (status) {
      case "paid":
        return (
          <Badge className="rounded-full bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200 border-green-200 dark:border-green-800">
            Pagada
          </Badge>
        )
      case "pending":
        return (
          <Badge className="rounded-full bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-200 border-yellow-200 dark:border-yellow-800">
            Pendiente
          </Badge>
        )
      case "overdue":
        return (
          <Badge className="rounded-full bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-200 border-red-200 dark:border-red-800">
            Vencida
          </Badge>
        )
      case "cancelled":
        return (
          <Badge className="rounded-full bg-gray-100 dark:bg-gray-900/30 text-gray-800 dark:text-gray-200 border-gray-200 dark:border-gray-800">
            Cancelada
          </Badge>
        )
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("es-CL", {
      style: "currency",
      currency: "CLP",
      minimumFractionDigits: 0,
    }).format(amount)
  }

  if (loading) {
    return (
      <div className="w-full min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2Icon className="h-12 w-12 animate-spin text-emerald-500 mx-auto mb-4" />
          <p className="text-muted-foreground">Cargando detalles de la empresa...</p>
        </div>
      </div>
    )
  }

  if (!data) {
    return null
  }

  const { company, subscription, invoices, operationalStats } = data

  // Calcular estadísticas de facturas
  const totalInvoices = invoices.length
  const paidInvoices = invoices.filter((inv) => inv.status === "paid").length
  const pendingInvoices = invoices.filter((inv) => inv.status === "pending").length
  const overdueInvoices = invoices.filter((inv) => inv.status === "overdue").length
  const totalRevenue = invoices.filter((inv) => inv.status === "paid").reduce((sum, inv) => sum + inv.total_amount, 0)

  // Variable para verificar si hay plan
  const hasPlan = subscription !== null && subscription.plan !== null

  // Parsear las características del plan de forma segura
  const planFeatures = hasPlan && subscription ? safeParseJSON(subscription.plan.features) : []

  return (
    <div className="w-full min-h-screen">
      <div className="w-full max-w-none p-3 sm:p-4 lg:p-6 space-y-4 lg:space-y-6">
        {/* Header con información básica */}
        <div className="w-full">
          <div className="flex flex-col space-y-3 lg:space-y-0 lg:flex-row lg:items-start lg:justify-between lg:gap-4">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => router.push("/admin/companies")}
                className="rounded-xl flex-shrink-0"
              >
                <ArrowLeftIcon className="h-5 w-5" />
              </Button>
              <div className="p-2.5 lg:p-3 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 shadow-lg relative flex-shrink-0">
                <Building2Icon className="h-5 w-5 lg:h-6 lg:w-6 text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 lg:gap-3 flex-wrap">
                  <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-foreground">{company.name}</h1>
                  {getStatusBadge(company.status)}
                </div>
                <p className="text-muted-foreground text-sm sm:text-base lg:text-lg mt-1">{company.razon_social}</p>
                <p className="text-muted-foreground text-xs sm:text-sm mt-1 font-mono">{company.rut}</p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 lg:gap-3 flex-shrink-0 w-full sm:w-auto">
              <Button
                onClick={() => setIsEditDialogOpen(true)}
                variant="outline"
                className="rounded-xl border-input bg-background hover:bg-muted w-full sm:w-auto"
              >
                <EditIcon className="mr-2 h-4 w-4" />
                Editar Información
              </Button>
              <Button
                onClick={handleToggleStatus}
                disabled={isToggling}
                className={`rounded-xl w-full sm:w-auto ${
                  company.status === "active"
                    ? "bg-red-600 hover:bg-red-700 text-white"
                    : "bg-emerald-600 hover:bg-emerald-700 text-white"
                }`}
              >
                {isToggling ? (
                  <>
                    <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
                    Procesando...
                  </>
                ) : (
                  <>
                    <PowerIcon className="mr-2 h-4 w-4" />
                    {company.status === "active" ? "Desactivar" : "Activar"} Empresa
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>

        {/* Métricas rápidas */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 lg:gap-6">
          <Card className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950/50 dark:to-blue-900/50 border border-blue-200 dark:border-blue-800 shadow-lg rounded-2xl">
            <CardContent className="p-2.5 sm:p-3 lg:p-6">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] sm:text-xs lg:text-sm font-medium text-blue-700 dark:text-blue-200 leading-tight">
                    Facturas
                  </p>
                  <p className="text-sm sm:text-base lg:text-2xl xl:text-3xl font-bold text-blue-900 dark:text-blue-100 leading-tight">
                    {totalInvoices}
                  </p>
                  <p className="text-[9px] sm:text-xs text-blue-600 dark:text-blue-300 leading-tight">
                    {paidInvoices} pagadas
                  </p>
                </div>
                <div className="p-1.5 sm:p-2 lg:p-3 rounded-xl bg-blue-500/20 flex-shrink-0">
                  <FileTextIcon className="h-3 w-3 sm:h-4 sm:w-4 lg:h-6 lg:w-6 text-blue-600 dark:text-blue-300" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-emerald-50 to-emerald-100 dark:from-emerald-950/50 dark:to-emerald-900/50 border border-emerald-200 dark:border-emerald-800 shadow-lg rounded-2xl">
            <CardContent className="p-2.5 sm:p-3 lg:p-6">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] sm:text-xs lg:text-sm font-medium text-emerald-700 dark:text-emerald-200 leading-tight">
                    Ingresos
                  </p>
                  <p className="text-xs sm:text-sm lg:text-xl xl:text-2xl font-bold text-emerald-900 dark:text-emerald-100 leading-tight break-all">
                    {formatCurrency(totalRevenue)}
                  </p>
                  <p className="text-[9px] sm:text-xs text-emerald-600 dark:text-emerald-300 leading-tight">Total</p>
                </div>
                <div className="p-1.5 sm:p-2 lg:p-3 rounded-xl bg-emerald-500/20 flex-shrink-0">
                  <DollarSignIcon className="h-3 w-3 sm:h-4 sm:w-4 lg:h-6 lg:w-6 text-emerald-600 dark:text-emerald-300" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-950/50 dark:to-purple-900/50 border border-purple-200 dark:border-purple-800 shadow-lg rounded-2xl">
            <CardContent className="p-2.5 sm:p-3 lg:p-6">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] sm:text-xs lg:text-sm font-medium text-purple-700 dark:text-purple-200 leading-tight">
                    Técnicos
                  </p>
                  <p className="text-sm sm:text-base lg:text-2xl xl:text-3xl font-bold text-purple-900 dark:text-purple-100 leading-tight">
                    {operationalStats.total_technicians}
                  </p>
                  <p className="text-[9px] sm:text-xs text-purple-600 dark:text-purple-300 leading-tight">Activos</p>
                </div>
                <div className="p-1.5 sm:p-2 lg:p-3 rounded-xl bg-purple-500/20 flex-shrink-0">
                  <UsersIcon className="h-3 w-3 sm:h-4 sm:w-4 lg:h-6 lg:w-6 text-purple-600 dark:text-purple-300" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-amber-50 to-amber-100 dark:from-amber-950/50 dark:to-amber-900/50 border border-amber-200 dark:border-amber-800 shadow-lg rounded-2xl">
            <CardContent className="p-2.5 sm:p-3 lg:p-6">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] sm:text-xs lg:text-sm font-medium text-amber-700 dark:text-amber-200 leading-tight">
                    Certificados
                  </p>
                  <p className="text-sm sm:text-base lg:text-2xl xl:text-3xl font-bold text-amber-900 dark:text-amber-100 leading-tight">
                    {operationalStats.total_certificates}
                  </p>
                  <p className="text-[9px] sm:text-xs text-amber-600 dark:text-amber-300 leading-tight">Emitidos</p>
                </div>
                <div className="p-1.5 sm:p-2 lg:p-3 rounded-xl bg-amber-500/20 flex-shrink-0">
                  <AwardIcon className="h-3 w-3 sm:h-4 sm:w-4 lg:h-6 lg:w-6 text-amber-600 dark:text-amber-300" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Contenido principal con tabs */}
        <Tabs defaultValue="info" className="w-full">
          <TabsList className="grid w-full grid-cols-4 bg-muted/50 rounded-xl p-1">
            <TabsTrigger value="info" className="rounded-lg data-[state=active]:bg-background">
              <Building2Icon className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">Información</span>
              <span className="sm:hidden">Info</span>
            </TabsTrigger>
            <TabsTrigger value="plan" className="rounded-lg data-[state=active]:bg-background">
              <PackageIcon className="h-4 w-4 mr-2" />
              Plan
            </TabsTrigger>
            <TabsTrigger value="invoices" className="rounded-lg data-[state=active]:bg-background">
              <FileTextIcon className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">Facturas</span>
              <span className="sm:hidden">Fact.</span>
            </TabsTrigger>
            <TabsTrigger value="operations" className="rounded-lg data-[state=active]:bg-background">
              <BarChart3Icon className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">Operaciones</span>
              <span className="sm:hidden">Ops.</span>
            </TabsTrigger>
          </TabsList>

          {/* Tab: Información Básica */}
          <TabsContent value="info" className="space-y-4 mt-4">
            <Card className="bg-card border shadow-lg rounded-2xl">
              <CardHeader className="bg-muted/50 border-b border-border">
                <CardTitle className="text-xl font-bold flex items-center">
                  <Building2Icon className="mr-3 h-6 w-6" />
                  Información de la Empresa
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6 space-y-6">
                {/* Información Básica */}
                <div>
                  <h3 className="text-lg font-semibold mb-4 flex items-center">
                    <div className="p-2 rounded-lg bg-emerald-500/10 mr-2">
                      <Building2Icon className="h-5 w-5 text-emerald-600" />
                    </div>
                    Datos Básicos
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <p className="text-sm text-muted-foreground">Nombre Comercial</p>
                      <p className="font-medium">{company.name}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm text-muted-foreground">RUT Empresa</p>
                      <p className="font-mono font-medium">{company.rut || "No registrado"}</p>
                    </div>
                    <div className="space-y-1 md:col-span-2">
                      <p className="text-sm text-muted-foreground">Razón Social</p>
                      <p className="font-medium">{company.razon_social || "No registrada"}</p>
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Información de Contacto */}
                <div>
                  <h3 className="text-lg font-semibold mb-4 flex items-center">
                    <div className="p-2 rounded-lg bg-blue-500/10 mr-2">
                      <MailIcon className="h-5 w-5 text-blue-600" />
                    </div>
                    Contacto
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <p className="text-sm text-muted-foreground">Persona de Contacto</p>
                      <p className="font-medium">{company.contact_name}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm text-muted-foreground">Teléfono</p>
                      <p className="font-medium flex items-center">
                        <PhoneIcon className="h-4 w-4 mr-2 text-muted-foreground" />
                        {company.contact_phone}
                      </p>
                    </div>
                    <div className="space-y-1 md:col-span-2">
                      <p className="text-sm text-muted-foreground">Email de Contacto</p>
                      <p className="font-medium flex items-center">
                        <MailIcon className="h-4 w-4 mr-2 text-muted-foreground" />
                        {company.contact_email || "No registrado"}
                      </p>
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Ubicación */}
                <div>
                  <h3 className="text-lg font-semibold mb-4 flex items-center">
                    <div className="p-2 rounded-lg bg-purple-500/10 mr-2">
                      <MapPinIcon className="h-5 w-5 text-purple-600" />
                    </div>
                    Ubicación
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <p className="text-sm text-muted-foreground">Región</p>
                      <p className="font-medium">{company.region}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm text-muted-foreground">Ciudad</p>
                      <p className="font-medium">{company.city}</p>
                    </div>
                    <div className="space-y-1 md:col-span-2">
                      <p className="text-sm text-muted-foreground">Dirección</p>
                      <p className="font-medium">{company.address || "No registrada"}</p>
                    </div>
                  </div>
                </div>

                {company.notes && (
                  <>
                    <Separator />
                    <div>
                      <h3 className="text-lg font-semibold mb-2">Notas y Observaciones</h3>
                      <p className="text-sm text-muted-foreground bg-muted/50 p-4 rounded-xl">{company.notes}</p>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tab: Plan Contratado */}
          <TabsContent value="plan" className="space-y-4 mt-4">
            <Card className="bg-card border shadow-lg rounded-2xl">
              <CardHeader className="bg-muted/50 border-b border-border">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-xl font-bold flex items-center">
                    <PackageIcon className="mr-3 h-6 w-6" />
                    Plan Contratado
                  </CardTitle>
                  {hasPlan && (
                    <Badge className="bg-emerald-100 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800">
                      <CheckCircleIcon className="h-3 w-3 mr-1" />
                      Suscripción Activa
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent className="p-6">
                {hasPlan && subscription ? (
                  <div className="space-y-6">
                    {/* Información del Plan */}
                    <div className="flex items-center justify-between p-6 bg-gradient-to-r from-blue-50 to-blue-100 dark:from-blue-950/50 dark:to-blue-900/50 rounded-xl border border-blue-200 dark:border-blue-800">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <div className="p-2.5 rounded-lg bg-blue-500">
                            <PackageIcon className="h-6 w-6 text-white" />
                          </div>
                          <div>
                            <h3 className="text-2xl font-bold text-blue-900 dark:text-blue-100">
                              {subscription.plan.name}
                            </h3>
                            <p className="text-sm text-blue-600 dark:text-blue-300">
                              Suscripción activa desde{" "}
                              {subscription.start_date
                                ? new Date(subscription.start_date).toLocaleDateString("es-CL")
                                : new Date(subscription.created_at).toLocaleDateString("es-CL")}
                            </p>
                          </div>
                        </div>
                        {subscription.plan.description && (
                          <p className="text-sm text-blue-700 dark:text-blue-300 mt-2 ml-14">
                            {subscription.plan.description}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Información de Precios */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Card className="bg-gradient-to-br from-emerald-50 to-emerald-100 dark:from-emerald-950/30 dark:to-emerald-900/30 border border-emerald-200 dark:border-emerald-800">
                        <CardContent className="p-5">
                          <div className="flex items-center justify-between mb-2">
                            <p className="text-sm font-medium text-emerald-700 dark:text-emerald-200">Precio Mensual</p>
                            <DollarSignIcon className="h-5 w-5 text-emerald-600" />
                          </div>
                          <p className="text-3xl font-bold text-emerald-900 dark:text-emerald-100">
                            {formatCurrency(subscription.monthly_price)}
                          </p>
                          {subscription.plan.suggested_price &&
                            subscription.monthly_price !== subscription.plan.suggested_price && (
                              <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">
                                Precio sugerido: {formatCurrency(subscription.plan.suggested_price)}
                              </p>
                            )}
                        </CardContent>
                      </Card>

                      <Card className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950/30 dark:to-blue-900/30 border border-blue-200 dark:border-blue-800">
                        <CardContent className="p-5">
                          <div className="flex items-center justify-between mb-2">
                            <p className="text-sm font-medium text-blue-700 dark:text-blue-200">Próxima Facturación</p>
                            <CalendarIcon className="h-5 w-5 text-blue-600" />
                          </div>
                          <p className="text-2xl font-bold text-blue-900 dark:text-blue-100">
                            {new Date(subscription.next_billing_date).toLocaleDateString("es-CL", {
                              day: "numeric",
                              month: "long",
                              year: "numeric",
                            })}
                          </p>
                        </CardContent>
                      </Card>

                      {subscription.yearly_price && subscription.yearly_price > 0 && (
                        <Card className="bg-muted/50 border">
                          <CardContent className="p-5">
                            <p className="text-sm text-muted-foreground mb-2">Precio Anual</p>
                            <p className="text-2xl font-bold text-foreground">
                              {formatCurrency(subscription.yearly_price)}
                            </p>
                          </CardContent>
                        </Card>
                      )}

                      {subscription.discount_percentage > 0 && (
                        <Card className="bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800">
                          <CardContent className="p-5">
                            <p className="text-sm text-orange-600 dark:text-orange-300 mb-2">Descuento Aplicado</p>
                            <p className="text-3xl font-bold text-orange-900 dark:text-orange-100">
                              {subscription.discount_percentage}%
                            </p>
                            {subscription.discount_reason && (
                              <p className="text-xs text-orange-600 dark:text-orange-400 mt-1">
                                {subscription.discount_reason}
                              </p>
                            )}
                          </CardContent>
                        </Card>
                      )}
                    </div>

                    {/* Características del Plan */}
                    <Card className="bg-muted/30 border">
                      <CardContent className="p-6">
                        <h4 className="font-semibold text-lg mb-4 flex items-center">
                          <CheckCircleIcon className="h-5 w-5 mr-2 text-emerald-600" />
                          Características del Plan
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div className="p-4 bg-background rounded-lg border">
                            <p className="text-sm text-muted-foreground mb-1">Usuarios máximos</p>
                            <p className="text-2xl font-bold text-foreground">{subscription.plan.max_users || "∞"}</p>
                          </div>
                          <div className="p-4 bg-background rounded-lg border">
                            <p className="text-sm text-muted-foreground mb-1">Técnicos máximos</p>
                            <p className="text-2xl font-bold text-foreground">
                              {subscription.plan.max_technicians || "∞"}
                            </p>
                          </div>
                          {subscription.plan.max_clients && (
                            <div className="p-4 bg-background rounded-lg border">
                              <p className="text-sm text-muted-foreground mb-1">Clientes máximos</p>
                              <p className="text-2xl font-bold text-foreground">{subscription.plan.max_clients}</p>
                            </div>
                          )}
                        </div>

                        {planFeatures.length > 0 && (
                          <div className="mt-6">
                            <p className="text-sm font-medium text-muted-foreground mb-3">Funcionalidades incluidas:</p>
                            <div className="flex flex-wrap gap-2">
                              {planFeatures.map((feature, index) => (
                                <Badge
                                  key={index}
                                  variant="outline"
                                  className="text-xs bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800"
                                >
                                  <CheckCircleIcon className="h-3 w-3 mr-1 text-emerald-600" />
                                  {feature}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>

                    {/* Notas de la suscripción */}
                    {subscription.notes && (
                      <Card className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800">
                        <CardContent className="p-5">
                          <h4 className="font-semibold text-sm text-blue-900 dark:text-blue-100 mb-2 flex items-center">
                            <AlertCircleIcon className="h-4 w-4 mr-2" />
                            Notas de la Suscripción
                          </h4>
                          <p className="text-sm text-blue-700 dark:text-blue-300">{subscription.notes}</p>
                        </CardContent>
                      </Card>
                    )}

                    {/* Botones de acción */}
                    <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t">
                      <Button
                        onClick={() => router.push("/admin/billing")}
                        variant="outline"
                        className="rounded-xl flex-1"
                      >
                        <CreditCardIcon className="mr-2 h-4 w-4" />
                        Ver Facturación
                      </Button>
                      <Button onClick={() => router.push("/admin/plans")} className="rounded-xl flex-1">
                        <SettingsIcon className="mr-2 h-4 w-4" />
                        Gestionar Suscripción
                      </Button>
                    </div>
                  </div>
                ) : (
                  // Sin plan asignado
                  <div className="text-center py-16">
                    <div className="p-4 rounded-full bg-muted/50 w-20 h-20 mx-auto mb-6 flex items-center justify-center">
                      <PackageIcon className="h-10 w-10 text-muted-foreground/50" />
                    </div>
                    <h3 className="text-xl font-semibold text-foreground mb-2">
                      Esta empresa no tiene un plan asignado
                    </h3>
                    <p className="text-sm text-muted-foreground mb-8 max-w-md mx-auto">
                      Para que esta empresa pueda utilizar el sistema, primero debe tener asignado un plan de
                      suscripción.
                    </p>
                    <div className="flex flex-col sm:flex-row gap-3 justify-center">
                      <Button
                        onClick={() => router.push("/admin/plans")}
                        className="bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white rounded-xl shadow-lg"
                      >
                        <PlusIcon className="mr-2 h-4 w-4" />
                        Asignar Plan
                      </Button>
                      <Button onClick={fetchCompanyDetails} variant="outline" className="rounded-xl bg-transparent">
                        <RefreshCwIcon className="mr-2 h-4 w-4" />
                        Actualizar
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tab: Facturas */}
          <TabsContent value="invoices" className="space-y-4 mt-4">
            <Card className="bg-card border shadow-lg rounded-2xl">
              <CardHeader className="bg-muted/50 border-b border-border">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-xl font-bold flex items-center">
                    <FileTextIcon className="mr-3 h-6 w-6" />
                    Historial de Facturas
                  </CardTitle>
                  <Button
                    onClick={() => router.push("/admin/billing")}
                    className="bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white rounded-xl"
                  >
                    <PlusIcon className="mr-2 h-4 w-4" />
                    Nueva Factura
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-6">
                {invoices.length > 0 ? (
                  <>
                    {/* Resumen de facturas */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                      <Card className="bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800">
                        <CardContent className="p-4">
                          <p className="text-sm text-green-600 dark:text-green-300 mb-1">Pagadas</p>
                          <p className="text-2xl font-bold text-green-900 dark:text-green-100">{paidInvoices}</p>
                        </CardContent>
                      </Card>
                      <Card className="bg-yellow-50 dark:bg-yellow-950/30 border border-yellow-200 dark:border-yellow-800">
                        <CardContent className="p-4">
                          <p className="text-sm text-yellow-600 dark:text-yellow-300 mb-1">Pendientes</p>
                          <p className="text-2xl font-bold text-yellow-900 dark:text-yellow-100">{pendingInvoices}</p>
                        </CardContent>
                      </Card>
                      <Card className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800">
                        <CardContent className="p-4">
                          <p className="text-sm text-red-600 dark:text-red-300 mb-1">Vencidas</p>
                          <p className="text-2xl font-bold text-red-900 dark:text-red-100">{overdueInvoices}</p>
                        </CardContent>
                      </Card>
                      <Card className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
                        <CardContent className="p-4">
                          <p className="text-sm text-emerald-600 dark:text-emerald-300 mb-1">Total Pagado</p>
                          <p className="text-lg font-bold text-emerald-900 dark:text-emerald-100">
                            {formatCurrency(totalRevenue)}
                          </p>
                        </CardContent>
                      </Card>
                    </div>

                    {/* Lista de facturas */}
                    <ScrollArea className="h-[500px]">
                      <div className="space-y-3">
                        {invoices.map((invoice) => (
                          <Card
                            key={invoice.id}
                            className="bg-background border hover:shadow-lg transition-all duration-200"
                          >
                            <CardContent className="p-4">
                              <div className="flex items-start justify-between mb-3">
                                <div>
                                  <h3 className="font-semibold text-lg">
                                    {invoice.invoice_number || `Factura #${invoice.id.slice(0, 8)}`}
                                  </h3>
                                  <p className="text-sm text-muted-foreground">
                                    Período: {new Date(invoice.period_start).toLocaleDateString()} -{" "}
                                    {new Date(invoice.period_end).toLocaleDateString()}
                                  </p>
                                </div>
                                {getInvoiceStatusBadge(invoice.status)}
                              </div>

                              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                                <div>
                                  <p className="text-muted-foreground">Emisión</p>
                                  <p className="font-medium">{new Date(invoice.issue_date).toLocaleDateString()}</p>
                                </div>
                                <div>
                                  <p className="text-muted-foreground">Vencimiento</p>
                                  <p className="font-medium">{new Date(invoice.due_date).toLocaleDateString()}</p>
                                </div>
                                {invoice.paid_date && (
                                  <div>
                                    <p className="text-muted-foreground">Pagada</p>
                                    <p className="font-medium">{new Date(invoice.paid_date).toLocaleDateString()}</p>
                                  </div>
                                )}
                                <div>
                                  <p className="text-muted-foreground">Monto</p>
                                  <p className="font-bold text-emerald-600">{formatCurrency(invoice.total_amount)}</p>
                                </div>
                              </div>

                              {invoice.notes && (
                                <div className="mt-3 p-3 bg-muted/50 rounded-lg">
                                  <p className="text-xs text-muted-foreground">{invoice.notes}</p>
                                </div>
                              )}
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    </ScrollArea>
                  </>
                ) : (
                  <div className="text-center py-12">
                    <FileTextIcon className="h-16 w-16 text-muted-foreground/50 mx-auto mb-4" />
                    <p className="text-muted-foreground text-lg mb-4">No hay facturas registradas para esta empresa</p>
                    <Button
                      onClick={() => router.push("/admin/billing")}
                      className="bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white rounded-xl"
                    >
                      <PlusIcon className="mr-2 h-4 w-4" />
                      Crear Primera Factura
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tab: Operaciones */}
          <TabsContent value="operations" className="space-y-4 mt-4">
            <Card className="bg-card border shadow-lg rounded-2xl">
              <CardHeader className="bg-muted/50 border-b border-border">
                <CardTitle className="text-xl font-bold flex items-center">
                  <BarChart3Icon className="mr-3 h-6 w-6" />
                  Estadísticas Operativas
                </CardTitle>
                <CardDescription>Información sobre la actividad operacional de la empresa</CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <Card className="bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-950/50 dark:to-purple-900/50 border border-purple-200 dark:border-purple-800">
                    <CardContent className="p-6">
                      <div className="flex items-center justify-between mb-3">
                        <p className="text-sm font-medium text-purple-700 dark:text-purple-200">Total Técnicos</p>
                        <UsersIcon className="h-6 w-6 text-purple-600" />
                      </div>
                      <p className="text-3xl font-bold text-purple-900 dark:text-purple-100">
                        {operationalStats.total_technicians}
                      </p>
                      <p className="text-xs text-purple-600 dark:text-purple-300 mt-1">
                        {operationalStats.active_technicians} activos
                      </p>
                    </CardContent>
                  </Card>

                  <Card className="bg-gradient-to-br from-amber-50 to-amber-100 dark:from-amber-950/50 dark:to-amber-900/50 border border-amber-200 dark:border-amber-800">
                    <CardContent className="p-6">
                      <div className="flex items-center justify-between mb-3">
                        <p className="text-sm font-medium text-amber-700 dark:text-amber-200">Certificados</p>
                        <AwardIcon className="h-6 w-6 text-amber-600" />
                      </div>
                      <p className="text-3xl font-bold text-amber-900 dark:text-amber-100">
                        {operationalStats.total_certificates}
                      </p>
                      <p className="text-xs text-amber-600 dark:text-amber-300 mt-1">Emitidos totales</p>
                    </CardContent>
                  </Card>

                  <Card className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950/50 dark:to-blue-900/50 border border-blue-200 dark:border-blue-800">
                    <CardContent className="p-6">
                      <div className="flex items-center justify-between mb-3">
                        <p className="text-sm font-medium text-blue-700 dark:text-blue-200">Servicios</p>
                        <ActivityIcon className="h-6 w-6 text-blue-600" />
                      </div>
                      <p className="text-3xl font-bold text-blue-900 dark:text-blue-100">
                        {operationalStats.total_services}
                      </p>
                      <p className="text-xs text-blue-600 dark:text-blue-300 mt-1">Total realizados</p>
                    </CardContent>
                  </Card>

                  <Card className="bg-gradient-to-br from-green-50 to-green-100 dark:from-green-950/50 dark:to-green-900/50 border border-green-200 dark:border-green-800">
                    <CardContent className="p-6">
                      <div className="flex items-center justify-between mb-3">
                        <p className="text-sm font-medium text-green-700 dark:text-green-200">Tasa de Éxito</p>
                        <TrendingUpIcon className="h-6 w-6 text-green-600" />
                      </div>
                      <p className="text-3xl font-bold text-green-900 dark:text-green-100">
                        {operationalStats.total_services > 0
                          ? Math.round((operationalStats.total_certificates / operationalStats.total_services) * 100)
                          : 0}
                        %
                      </p>
                      <p className="text-xs text-green-600 dark:text-green-300 mt-1">Servicios completados</p>
                    </CardContent>
                  </Card>
                </div>

                <div className="mt-6 p-6 bg-muted/50 rounded-xl border border-border">
                  <div className="flex items-center mb-4">
                    <div className="p-2 rounded-lg bg-blue-500/10 mr-3">
                      <ActivityIcon className="h-5 w-5 text-blue-600" />
                    </div>
                    <h3 className="text-lg font-semibold">Resumen de Actividad</h3>
                  </div>
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground">Servicios por técnico:</span>
                      <span className="font-medium">
                        {operationalStats.total_services > 0 && operationalStats.total_technicians > 0
                          ? (operationalStats.total_services / operationalStats.total_technicians).toFixed(1)
                          : "0"}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground">Certificados por técnico:</span>
                      <span className="font-medium">
                        {operationalStats.total_technicians > 0
                          ? (operationalStats.total_certificates / operationalStats.total_technicians).toFixed(1)
                          : "0"}
                      </span>
                    </div>
                  </div>
                </div>

                {operationalStats.total_services === 0 && (
                  <div className="mt-6 text-center py-8">
                    <ActivityIcon className="h-12 w-12 text-muted-foreground/50 mx-auto mb-3" />
                    <p className="text-muted-foreground">Esta empresa aún no tiene actividad operativa registrada</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      Los datos aparecerán cuando se registren servicios y técnicos
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Edit Company Dialog */}
        {data && (
          <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
            <DialogContent className="w-[95vw] max-w-2xl max-h-[90vh] bg-background border shadow-2xl rounded-2xl overflow-hidden">
              <div className="max-h-[85vh] overflow-y-auto">
                <DialogHeader className="pb-6 px-6 pt-6 border-b border-border">
                  <DialogTitle className="text-2xl font-bold text-foreground flex items-center">
                    <EditIcon className="mr-3 h-6 w-6" />
                    Editar Información de Empresa
                  </DialogTitle>
                  <DialogDescription className="text-base text-muted-foreground">
                    Modifica los datos básicos de la empresa.
                  </DialogDescription>
                </DialogHeader>
                <div className="px-6 pb-6">
                  <form action={handleUpdateCompany} className="space-y-6 mt-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <Label htmlFor="edit-name" className="text-foreground font-medium">
                          Nombre Comercial *
                        </Label>
                        <Input
                          id="edit-name"
                          name="name"
                          defaultValue={company.name}
                          className="rounded-xl border-input bg-background h-11"
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="edit-rut" className="text-foreground font-medium">
                          RUT Empresa
                        </Label>
                        <RutInput
                          id="edit-rut"
                          name="rut"
                          value={company.rut || ""}
                          className="rounded-xl border-input bg-background h-11"
                        />
                      </div>
                      <div className="space-y-2 md:col-span-2">
                        <Label htmlFor="edit-razon_social" className="text-foreground font-medium">
                          Razón Social
                        </Label>
                        <Input
                          id="edit-razon_social"
                          name="razon_social"
                          defaultValue={company.razon_social || ""}
                          className="rounded-xl border-input bg-background h-11"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="edit-contact_email" className="text-foreground font-medium">
                          Email de Contacto
                        </Label>
                        <Input
                          id="edit-contact_email"
                          name="contact_email"
                          type="email"
                          defaultValue={company.contact_email || ""}
                          className="rounded-xl border-input bg-background h-11"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="edit-address" className="text-foreground font-medium">
                          Dirección
                        </Label>
                        <Input
                          id="edit-address"
                          name="address"
                          defaultValue={company.address || ""}
                          className="rounded-xl border-input bg-background h-11"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="edit-status" className="text-foreground font-medium">
                          Estado
                        </Label>
                        <Select name="status" defaultValue={company.status}>
                          <SelectTrigger className="rounded-xl border-input bg-background h-11">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="rounded-xl bg-background border shadow-lg z-[60]">
                            <SelectItem value="active">Activa</SelectItem>
                            <SelectItem value="trial">En Prueba</SelectItem>
                            <SelectItem value="suspended">Suspendida</SelectItem>
                            <SelectItem value="inactive">Inactiva</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="pt-6 border-t border-border">
                      <Button
                        type="submit"
                        className="w-full bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 rounded-xl py-3 text-lg font-medium"
                        disabled={isUpdating}
                      >
                        {isUpdating ? (
                          <>
                            <Loader2Icon className="mr-2 h-5 w-5 animate-spin" />
                            Guardando...
                          </>
                        ) : (
                          <>
                            <CheckCircleIcon className="mr-2 h-5 w-5" />
                            Guardar Cambios
                          </>
                        )}
                      </Button>
                    </div>
                  </form>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>
    </div>
  )
}
