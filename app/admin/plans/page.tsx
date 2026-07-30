"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/components/ui/use-toast"
import {
  CreditCardIcon,
  Building2Icon,
  CheckCircleIcon,
  XCircleIcon,
  Loader2Icon,
  CalendarIcon,
  RefreshCwIcon,
  RocketIcon,
  ShieldCheckIcon,
  PlusIcon,
  EditIcon,
  PauseIcon,
  XIcon,
} from "lucide-react"
import { CreatePlanDialog } from "@/components/plans/create-plan-dialog"
import { EditPlanDialog } from "@/components/plans/edit-plan-dialog"
import { ActivateSubscriptionFromPlans } from "@/components/plans/activate-subscription-from-plans"
import { ManageSubscriptionDialog } from "@/components/plans/manage-subscription-dialog"

// Tipos para esta página
interface Plan {
  id: string
  name: string
  description: string | null
  suggested_price: number | null
  billing_cycle: string
  features: string[]
  limits: { max_admins: number | null; max_technicians: number | null } | null
  is_active: boolean
  created_at: string
  updated_at: string
}

interface Company {
  id: string
  name: string
  contact_email: string
  status: string
  plan_id: string | null
  trial_ends_at: string | null
  created_at: string
  canBeSubscribed: boolean
  statusMessage: string
}

interface CompanyWithSubscription extends Company {
  subscription?: {
    id: string
    plan_id: string
    plan_name: string
    monthly_price: number
    yearly_price: number | null
    discount_percentage: number
    discount_reason: string | null
    next_billing_date: string
    status: string
  }
}

interface SubscriptionStats {
  totalPlans: number
  activePlans: number
  totalCompanies: number
  subscribedCompanies: number
  trialCompanies: number
  readyToSubscribe: number
}

export default function PlansPage() {
  const [loading, setLoading] = useState(true)
  const [plans, setPlans] = useState<Plan[]>([])
  const [companies, setCompanies] = useState<Company[]>([])
  const [companiesWithSubscriptions, setCompaniesWithSubscriptions] = useState<CompanyWithSubscription[]>([])
  const [stats, setStats] = useState<SubscriptionStats | null>(null)
  const [isActivateDialogOpen, setIsActivateDialogOpen] = useState(false)
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [isManageDialogOpen, setIsManageDialogOpen] = useState(false)
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null)
  const [selectedCompany, setSelectedCompany] = useState<CompanyWithSubscription | null>(null)
  const [manageAction, setManageAction] = useState<"pause" | "cancel" | null>(null)
  const [preSelectedCompanyId, setPreSelectedCompanyId] = useState<string | undefined>(undefined)
  const { toast } = useToast()

  const fetchData = async () => {
    setLoading(true)
    try {
      const supabaseModule = await import("@/lib/supabase/client")
      const supabase = supabaseModule.createClient()

      // Obtener planes
      const { data: plansData, error: plansError } = await supabase
        .from("plans")
        .select("*")
        .order("suggested_price", { ascending: true })

      if (plansError) throw plansError

      // Obtener empresas con información de suscripción
      const { data: companiesData, error: companiesError } = await supabase
        .from("companies")
        .select(`
          id,
          name,
          contact_email,
          status,
          plan_id,
          trial_ends_at,
          created_at
        `)
        .order("name")

      if (companiesError) throw companiesError

      // Obtener suscripciones activas con TODOS los campos necesarios
      const { data: subscriptionsData } = await supabase
        .from("company_subscriptions")
        .select(`
          id,
          company_id,
          plan_id,
          monthly_price,
          yearly_price,
          discount_percentage,
          discount_reason,
          next_billing_date,
          status
        `)
        .eq("status", "active")

      const subscribedCompanyIds = new Set(subscriptionsData?.map((s) => s.company_id) || [])

      // Crear mapa de planes
      const plansMap = new Map(plansData?.map((p) => [p.id, p]) || [])

      // Enriquecer empresas con información de suscripción
      const enrichedCompanies =
        companiesData?.map((company) => {
          const hasActiveSubscription = subscribedCompanyIds.has(company.id)
          const isTrialExpired = company.trial_ends_at ? new Date(company.trial_ends_at) < new Date() : false

          let canBeSubscribed = false
          let statusMessage = ""

          if (hasActiveSubscription) {
            statusMessage = "✅ Ya tiene suscripción activa"
            canBeSubscribed = false
          } else if (company.status === "active") {
            statusMessage = "⚠️ Activa pero sin suscripción (inconsistente)"
            canBeSubscribed = true
          } else if (company.status === "trial" && !isTrialExpired) {
            statusMessage = "🔄 En periodo de prueba - Lista para suscribir"
            canBeSubscribed = true
          } else if (company.status === "trial" && isTrialExpired) {
            statusMessage = "⏰ Prueba vencida - Necesita suscripción"
            canBeSubscribed = true
          } else if (company.status === "inactive") {
            statusMessage = "💤 Inactiva - Puede reactivarse con suscripción"
            canBeSubscribed = true
          } else {
            statusMessage = "❌ No disponible para suscripción"
            canBeSubscribed = false
          }

          return {
            ...company,
            canBeSubscribed,
            statusMessage,
          }
        }) || []

      // Empresas con suscripciones activas - INCLUIR TODOS LOS CAMPOS
      const companiesWithSubs: CompanyWithSubscription[] =
        companiesData
          ?.filter((company) => subscribedCompanyIds.has(company.id))
          .map((company) => {
            const subscription = subscriptionsData?.find((s) => s.company_id === company.id)
            const plan = subscription?.plan_id ? plansMap.get(subscription.plan_id) : null

            return {
              ...company,
              canBeSubscribed: false,
              statusMessage: "✅ Ya tiene suscripción activa",
              subscription: subscription
                ? {
                    id: subscription.id,
                    plan_id: subscription.plan_id,
                    plan_name: plan?.name || "Plan desconocido",
                    monthly_price: subscription.monthly_price,
                    yearly_price: subscription.yearly_price,
                    discount_percentage: subscription.discount_percentage || 0,
                    discount_reason: subscription.discount_reason,
                    next_billing_date: subscription.next_billing_date,
                    status: subscription.status,
                  }
                : undefined,
            }
          }) || []

      // Calcular estadísticas
      const stats: SubscriptionStats = {
        totalPlans: plansData?.length || 0,
        activePlans: plansData?.filter((p) => p.is_active).length || 0,
        totalCompanies: enrichedCompanies.length,
        subscribedCompanies: enrichedCompanies.filter((c) => c.statusMessage.includes("Ya tiene suscripción")).length,
        trialCompanies: enrichedCompanies.filter((c) => c.status === "trial").length,
        readyToSubscribe: enrichedCompanies.filter((c) => c.canBeSubscribed).length,
      }

      setPlans(plansData || [])
      setCompanies(enrichedCompanies)
      setCompaniesWithSubscriptions(companiesWithSubs)
      setStats(stats)
    } catch (error) {
      console.error("Error fetching data:", error)
      toast({
        title: "Error al cargar datos",
        description: "No se pudieron cargar los planes y empresas.",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  const handleManageSubscription = (company: CompanyWithSubscription, action: "pause" | "cancel") => {
    setSelectedCompany(company)
    setManageAction(action)
    setIsManageDialogOpen(true)
  }

  const formatCurrency = (amount: number | null) => {
    if (!amount) return "Precio personalizado"
    return new Intl.NumberFormat("es-CL", {
      style: "currency",
      currency: "CLP",
      minimumFractionDigits: 0,
    }).format(amount)
  }

  const formatDate = (dateString: string | null) => {
    if (!dateString) return "N/A"
    return new Date(dateString).toLocaleDateString("es-CL")
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <Loader2Icon className="h-12 w-12 animate-spin text-foreground mx-auto mb-4" />
          <p className="text-muted-foreground font-medium">Cargando planes y empresas...</p>
        </div>
      </div>
    )
  }

  const subscribableCompanies = companies.filter((c) => c.canBeSubscribed)

  return (
    <div className="w-full min-h-screen">
      <div className="w-full max-w-none p-3 sm:p-4 lg:p-6 space-y-4 lg:space-y-6">
        {/* Header */}
        <div className="w-full">
          <div className="flex flex-col space-y-3 lg:space-y-0 lg:flex-row lg:items-start lg:justify-between lg:gap-4">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div className="p-2.5 lg:p-3 rounded-xl bg-gradient-to-br from-purple-500 to-purple-600 shadow-lg relative flex-shrink-0">
                <CreditCardIcon className="h-5 w-5 lg:h-6 lg:w-6 text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-foreground flex items-center gap-2 lg:gap-3">
                  <span className="truncate">Planes y Suscripciones</span>
                </h1>
                <p className="text-muted-foreground text-sm sm:text-base lg:text-lg mt-1">
                  Centro de activación de suscripciones para empresas
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 lg:gap-3 flex-shrink-0 w-full sm:w-auto">
              <Button
                onClick={fetchData}
                variant="outline"
                className="rounded-xl px-3 py-2 text-sm bg-transparent border-input hover:bg-muted w-full sm:w-auto"
              >
                <RefreshCwIcon className="mr-2 h-3 w-3" />
                Actualizar
              </Button>

              <Button
                onClick={() => setIsCreateDialogOpen(true)}
                className="bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 rounded-xl px-4 py-2 text-sm w-full sm:w-auto"
              >
                <PlusIcon className="mr-2 h-4 w-4" />
                <span className="hidden sm:inline">Crear Plan</span>
                <span className="sm:hidden">Crear</span>
              </Button>

              <Button
                onClick={() => {
                  setPreSelectedCompanyId(undefined)
                  setIsActivateDialogOpen(true)
                }}
                className="bg-gradient-to-r from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 rounded-xl px-4 py-2 text-sm w-full sm:w-auto"
                disabled={subscribableCompanies.length === 0}
              >
                <RocketIcon className="mr-2 h-4 w-4" />
                <span className="hidden sm:inline">Activar Suscripción</span>
                <span className="sm:hidden">Activar</span>
              </Button>
            </div>
          </div>
        </div>

        {/* Dashboard Metrics */}
        {stats && (
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-2 sm:gap-3 lg:gap-4">
            <Card className="bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-950/50 dark:to-purple-900/50 border border-purple-200 dark:border-purple-800 shadow-lg rounded-2xl">
              <CardContent className="p-2.5 sm:p-3 lg:p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] sm:text-xs lg:text-sm font-medium text-purple-700 dark:text-purple-200 leading-tight">
                      Planes Totales
                    </p>
                    <p className="text-sm sm:text-base lg:text-xl xl:text-2xl font-bold text-purple-900 dark:text-purple-100 leading-tight">
                      {stats.totalPlans}
                    </p>
                  </div>
                  <div className="p-1.5 sm:p-2 rounded-xl bg-purple-500/20 flex-shrink-0">
                    <CreditCardIcon className="h-3 w-3 sm:h-4 sm:w-4 lg:h-5 lg:w-5 text-purple-600 dark:text-purple-300" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-green-50 to-green-100 dark:from-green-950/50 dark:to-green-900/50 border border-green-200 dark:border-green-800 shadow-lg rounded-2xl">
              <CardContent className="p-2.5 sm:p-3 lg:p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] sm:text-xs lg:text-sm font-medium text-green-700 dark:text-green-200 leading-tight">
                      Planes Activos
                    </p>
                    <p className="text-sm sm:text-base lg:text-xl xl:text-2xl font-bold text-green-900 dark:text-green-100 leading-tight">
                      {stats.activePlans}
                    </p>
                  </div>
                  <div className="p-1.5 sm:p-2 rounded-xl bg-green-500/20 flex-shrink-0">
                    <CheckCircleIcon className="h-3 w-3 sm:h-4 sm:w-4 lg:h-5 lg:w-5 text-green-600 dark:text-green-300" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950/50 dark:to-blue-900/50 border border-blue-200 dark:border-blue-800 shadow-lg rounded-2xl">
              <CardContent className="p-2.5 sm:p-3 lg:p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] sm:text-xs lg:text-sm font-medium text-blue-700 dark:text-blue-200 leading-tight">
                      Empresas Totales
                    </p>
                    <p className="text-sm sm:text-base lg:text-xl xl:text-2xl font-bold text-blue-900 dark:text-blue-100 leading-tight">
                      {stats.totalCompanies}
                    </p>
                  </div>
                  <div className="p-1.5 sm:p-2 rounded-xl bg-blue-500/20 flex-shrink-0">
                    <Building2Icon className="h-3 w-3 sm:h-4 sm:w-4 lg:h-5 lg:w-5 text-blue-600 dark:text-blue-300" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-emerald-50 to-emerald-100 dark:from-emerald-950/50 dark:to-emerald-900/50 border border-emerald-200 dark:border-emerald-800 shadow-lg rounded-2xl">
              <CardContent className="p-2.5 sm:p-3 lg:p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] sm:text-xs lg:text-sm font-medium text-emerald-700 dark:text-emerald-200 leading-tight">
                      Con Suscripción
                    </p>
                    <p className="text-sm sm:text-base lg:text-xl xl:text-2xl font-bold text-emerald-900 dark:text-emerald-100 leading-tight">
                      {stats.subscribedCompanies}
                    </p>
                  </div>
                  <div className="p-1.5 sm:p-2 rounded-xl bg-emerald-500/20 flex-shrink-0">
                    <ShieldCheckIcon className="h-3 w-3 sm:h-4 sm:w-4 lg:h-5 lg:w-5 text-emerald-600 dark:text-emerald-300" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-orange-50 to-orange-100 dark:from-orange-950/50 dark:to-orange-900/50 border border-orange-200 dark:border-orange-800 shadow-lg rounded-2xl">
              <CardContent className="p-2.5 sm:p-3 lg:p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] sm:text-xs lg:text-sm font-medium text-orange-700 dark:text-orange-200 leading-tight">
                      En Prueba
                    </p>
                    <p className="text-sm sm:text-base lg:text-xl xl:text-2xl font-bold text-orange-900 dark:text-orange-100 leading-tight">
                      {stats.trialCompanies}
                    </p>
                  </div>
                  <div className="p-1.5 sm:p-2 rounded-xl bg-orange-500/20 flex-shrink-0">
                    <CalendarIcon className="h-3 w-3 sm:h-4 sm:w-4 lg:h-5 lg:w-5 text-orange-600 dark:text-orange-300" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-indigo-50 to-indigo-100 dark:from-indigo-950/50 dark:to-indigo-900/50 border border-indigo-200 dark:border-indigo-800 shadow-lg rounded-2xl">
              <CardContent className="p-2.5 sm:p-3 lg:p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] sm:text-xs lg:text-sm font-medium text-indigo-700 dark:text-indigo-200 leading-tight">
                      Listas p/ Suscribir
                    </p>
                    <p className="text-sm sm:text-base lg:text-xl xl:text-2xl font-bold text-indigo-900 dark:text-indigo-100 leading-tight">
                      {stats.readyToSubscribe}
                    </p>
                  </div>
                  <div className="p-1.5 sm:p-2 rounded-xl bg-indigo-500/20 flex-shrink-0">
                    <RocketIcon className="h-3 w-3 sm:h-4 sm:w-4 lg:h-5 lg:w-5 text-indigo-600 dark:text-indigo-300" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Planes Disponibles */}
        <Card className="bg-card border shadow-2xl rounded-2xl">
          <CardHeader className="bg-muted/50 border-b border-border p-4 sm:p-6">
            <CardTitle className="text-xl font-bold text-foreground flex items-center">
              <CreditCardIcon className="mr-3 h-6 w-6" />
              Planes Disponibles
            </CardTitle>
            <CardDescription className="text-base text-muted-foreground">
              {plans.filter((p) => p.is_active).length} planes activos disponibles para suscripción
            </CardDescription>
          </CardHeader>
          <CardContent className="p-6">
            {plans.length === 0 ? (
              <div className="text-center py-16 px-4">
                <CreditCardIcon className="mx-auto h-16 w-16 text-muted-foreground/50 mb-4" />
                <p className="text-muted-foreground text-lg">No hay planes configurados aún.</p>
                <p className="text-muted-foreground/70 text-sm mt-2">
                  Crea el primer plan para comenzar a ofrecer suscripciones.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {plans.map((plan) => (
                  <Card
                    key={plan.id}
                    className={`relative overflow-hidden transition-all duration-300 hover:shadow-lg ${
                      plan.is_active
                        ? "bg-gradient-to-br from-background to-muted/20 border-2 border-primary/20"
                        : "bg-muted/50 border border-muted"
                    }`}
                  >
                    <CardHeader className="pb-4">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <CardTitle className="text-lg font-bold text-foreground flex items-center gap-2">
                            {plan.name}
                            {plan.is_active ? (
                              <Badge variant="default" className="text-xs">
                                Activo
                              </Badge>
                            ) : (
                              <Badge variant="secondary" className="text-xs">
                                Inactivo
                              </Badge>
                            )}
                          </CardTitle>
                          <CardDescription className="text-sm mt-2">
                            {plan.description || "Sin descripción"}
                          </CardDescription>
                        </div>
                      </div>

                      <div className="mt-4">
                        <div className="flex items-baseline gap-2">
                          <span className="text-2xl font-bold text-foreground">
                            {formatCurrency(plan.suggested_price)}
                          </span>
                          <span className="text-sm text-muted-foreground">
                            /{plan.billing_cycle === "monthly" ? "mes" : "año"}
                          </span>
                        </div>
                      </div>
                    </CardHeader>

                    <CardContent className="pt-0">
                      {plan.features && plan.features.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="text-sm font-medium text-foreground">Características:</h4>
                          <ul className="space-y-1">
                            {plan.features.slice(0, 4).map((feature, index) => (
                              <li key={index} className="flex items-center text-sm text-muted-foreground">
                                <CheckCircleIcon className="h-4 w-4 text-green-500 mr-2 flex-shrink-0" />
                                <span className="truncate">{feature}</span>
                              </li>
                            ))}
                            {plan.features.length > 4 && (
                              <li className="text-xs text-muted-foreground/70">
                                +{plan.features.length - 4} características más
                              </li>
                            )}
                          </ul>
                        </div>
                      )}

                      {plan.limits && (
                        <div className="mt-3 pt-3 border-t border-border">
                          <h4 className="text-sm font-medium text-foreground mb-2">Límites:</h4>
                          <div className="flex gap-3 text-xs text-muted-foreground">
                            <span>
                              Admins: <span className="font-medium text-foreground">{plan.limits.max_admins ?? "∞"}</span>
                            </span>
                            <span>
                              Técnicos: <span className="font-medium text-foreground">{plan.limits.max_technicians ?? "∞"}</span>
                            </span>
                          </div>
                        </div>
                      )}

                      <div className="mt-4 pt-4 border-t border-border">
                        <div className="flex items-center justify-between text-xs text-muted-foreground mb-3">
                          <span>Creado: {formatDate(plan.created_at)}</span>
                          <span>Actualizado: {formatDate(plan.updated_at)}</span>
                        </div>

                        {plan.is_active && (
                          <div className="flex gap-2">
                            <Button
                              onClick={() => {
                                setSelectedPlan(plan)
                                setIsEditDialogOpen(true)
                              }}
                              size="sm"
                              variant="outline"
                              className="flex-1 rounded-lg"
                            >
                              <EditIcon className="h-3 w-3 mr-2" />
                              Editar
                            </Button>
                          </div>
                        )}
                      </div>
                    </CardContent>

                    {!plan.is_active && (
                      <div className="absolute inset-0 bg-muted/80 flex items-center justify-center">
                        <div className="text-center">
                          <XCircleIcon className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                          <p className="text-sm font-medium text-muted-foreground">Plan Inactivo</p>
                        </div>
                      </div>
                    )}
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Empresas Listas para Suscribir */}
        <Card className="bg-card border shadow-2xl rounded-2xl">
          <CardHeader className="bg-muted/50 border-b border-border p-4 sm:p-6">
            <CardTitle className="text-xl font-bold text-foreground flex items-center">
              <Building2Icon className="mr-3 h-6 w-6" />
              Empresas Listas para Suscribir
            </CardTitle>
            <CardDescription className="text-base text-muted-foreground">
              {subscribableCompanies.length} empresas pueden ser suscritas a un plan
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {subscribableCompanies.length === 0 ? (
              <div className="text-center py-16 px-4">
                <Building2Icon className="mx-auto h-16 w-16 text-muted-foreground/50 mb-4" />
                <p className="text-muted-foreground text-lg">Todas las empresas ya tienen suscripción activa.</p>
                <p className="text-muted-foreground/70 text-sm mt-2">
                  ¡Excelente! No hay empresas pendientes de suscripción.
                </p>
              </div>
            ) : (
              <div className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {subscribableCompanies.map((company) => (
                    <Card
                      key={company.id}
                      className="bg-background border rounded-xl hover:shadow-md transition-all duration-300"
                    >
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex-1 min-w-0">
                            <h3 className="font-semibold text-foreground text-base truncate">{company.name}</h3>
                            <p className="text-sm text-muted-foreground truncate">{company.contact_email}</p>
                          </div>
                          <Badge
                            variant={
                              company.status === "trial"
                                ? "secondary"
                                : company.status === "active"
                                  ? "default"
                                  : "outline"
                            }
                            className="text-xs flex-shrink-0 ml-2"
                          >
                            {company.status}
                          </Badge>
                        </div>

                        <div className="space-y-2">
                          <p className="text-xs text-muted-foreground">{company.statusMessage}</p>

                          {company.trial_ends_at && (
                            <p className="text-xs text-muted-foreground">
                              <CalendarIcon className="h-3 w-3 inline mr-1" />
                              Prueba hasta: {formatDate(company.trial_ends_at)}
                            </p>
                          )}
                        </div>

                        <div className="mt-4 pt-3 border-t border-border">
                          <Button
                            onClick={() => {
                              setPreSelectedCompanyId(company.id)
                              setIsActivateDialogOpen(true)
                            }}
                            size="sm"
                            className="w-full bg-gradient-to-r from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700 text-white rounded-lg"
                          >
                            <RocketIcon className="h-3 w-3 mr-2" />
                            Activar Suscripción
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Empresas con Suscripción Activa */}
        {companiesWithSubscriptions.length > 0 && (
          <Card className="bg-card border shadow-2xl rounded-2xl">
            <CardHeader className="bg-muted/50 border-b border-border p-4 sm:p-6">
              <CardTitle className="text-xl font-bold text-foreground flex items-center">
                <ShieldCheckIcon className="mr-3 h-6 w-6" />
                Empresas con Suscripción Activa
              </CardTitle>
              <CardDescription className="text-base text-muted-foreground">
                {companiesWithSubscriptions.length} empresas con suscripción activa - Puedes pausar o cancelar sus
                suscripciones
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {companiesWithSubscriptions.map((company) => (
                  <Card
                    key={company.id}
                    className="bg-gradient-to-br from-green-50 to-green-100 dark:from-green-950/50 dark:to-green-900/50 border border-green-200 dark:border-green-800 rounded-xl"
                  >
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-green-900 dark:text-green-100 text-base truncate">
                            {company.name}
                          </h3>
                          <p className="text-sm text-green-700 dark:text-green-300 truncate">{company.contact_email}</p>
                        </div>
                        <Badge variant="default" className="text-xs flex-shrink-0 ml-2 bg-green-600">
                          Activa
                        </Badge>
                      </div>

                      {company.subscription && (
                        <div className="space-y-2 mb-4">
                          <div className="flex justify-between text-sm">
                            <span className="text-green-700 dark:text-green-300">Plan:</span>
                            <span className="font-medium text-green-900 dark:text-green-100">
                              {company.subscription.plan_name}
                            </span>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span className="text-green-700 dark:text-green-300">Precio:</span>
                            <span className="font-medium text-green-900 dark:text-green-100">
                              {formatCurrency(company.subscription.monthly_price)}/mes
                            </span>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span className="text-green-700 dark:text-green-300">Próximo cobro:</span>
                            <span className="font-medium text-green-900 dark:text-green-100">
                              {formatDate(company.subscription.next_billing_date)}
                            </span>
                          </div>
                        </div>
                      )}

                      <div className="flex gap-2 pt-3 border-t border-green-300 dark:border-green-700">
                        <Button
                          onClick={() => {
                            setPreSelectedCompanyId(company.id)
                            setIsActivateDialogOpen(true)
                          }}
                          size="sm"
                          className="flex-1 rounded-lg bg-gradient-to-r from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700 text-white"
                        >
                          <RocketIcon className="h-3 w-3 mr-1" />
                          Cambiar Plan
                        </Button>
                        <Button
                          onClick={() => handleManageSubscription(company, "pause")}
                          size="sm"
                          variant="outline"
                          className="rounded-lg border-orange-300 dark:border-orange-700 text-orange-700 dark:text-orange-300 hover:bg-orange-50 dark:hover:bg-orange-950/30"
                        >
                          <PauseIcon className="h-3 w-3" />
                        </Button>
                        <Button
                          onClick={() => handleManageSubscription(company, "cancel")}
                          size="sm"
                          variant="outline"
                          className="rounded-lg border-red-300 dark:border-red-700 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/30"
                        >
                          <XIcon className="h-3 w-3" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Diálogos */}
      <CreatePlanDialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen} onSuccess={fetchData} />

      <EditPlanDialog
        open={isEditDialogOpen}
        onOpenChange={setIsEditDialogOpen}
        plan={selectedPlan}
        onSuccess={fetchData}
      />

      <ActivateSubscriptionFromPlans
        open={isActivateDialogOpen}
        onOpenChange={setIsActivateDialogOpen}
        companies={companies}
        plans={plans}
        onSuccess={fetchData}
        preSelectedCompanyId={preSelectedCompanyId}
      />

      <ManageSubscriptionDialog
        open={isManageDialogOpen}
        onOpenChange={setIsManageDialogOpen}
        company={selectedCompany}
        subscription={selectedCompany?.subscription || null}
        action={manageAction}
        onSuccess={fetchData}
      />
    </div>
  )
}
