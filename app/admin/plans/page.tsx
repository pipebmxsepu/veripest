"use client"

import { useState, useEffect, useMemo } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useToast } from "@/components/ui/use-toast"
import {
  CreditCardIcon,
  Building2Icon,
  CheckCircleIcon,
  Loader2Icon,
  RefreshCwIcon,
  RocketIcon,
  PlusIcon,
  EditIcon,
  PauseIcon,
  XIcon,
  SearchIcon,
  MoreVerticalIcon,
  ExternalLinkIcon,
  ArrowRightIcon,
  UsersIcon,
  CrownIcon,
} from "lucide-react"
import { CreatePlanDialog } from "@/components/plans/create-plan-dialog"
import { EditPlanDialog } from "@/components/plans/edit-plan-dialog"
import { ActivateSubscriptionFromPlans } from "@/components/plans/activate-subscription-from-plans"
import { ManageSubscriptionDialog } from "@/components/plans/manage-subscription-dialog"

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
    next_billing_date: string
    status: string
  }
}

function getPlanColor(name: string) {
  const n = name.toLowerCase()
  if (n.includes("inicio") || n.includes("básico") || n.includes("basico") || n.includes("starter"))
    return { bg: "from-blue-50 to-blue-100 dark:from-blue-950/50 dark:to-blue-900/50", border: "border-blue-200 dark:border-blue-800", badge: "bg-blue-500", text: "text-blue-700 dark:text-blue-300" }
  if (n.includes("operacion") || n.includes("operación") || n.includes("professional") || n.includes("profesional"))
    return { bg: "from-purple-50 to-purple-100 dark:from-purple-950/50 dark:to-purple-900/50", border: "border-purple-200 dark:border-purple-800", badge: "bg-purple-500", text: "text-purple-700 dark:text-purple-300" }
  if (n.includes("corporativo") || n.includes("enterprise") || n.includes("empresarial"))
    return { bg: "from-amber-50 to-amber-100 dark:from-amber-950/50 dark:to-amber-900/50", border: "border-amber-200 dark:border-amber-800", badge: "bg-amber-500", text: "text-amber-700 dark:text-amber-300" }
  return { bg: "from-gray-50 to-gray-100 dark:from-gray-950/50 dark:to-gray-900/50", border: "border-gray-200 dark:border-gray-800", badge: "bg-gray-500", text: "text-gray-700 dark:text-gray-300" }
}

export default function PlansPage() {
  const [loading, setLoading] = useState(true)
  const [plans, setPlans] = useState<Plan[]>([])
  const [companies, setCompanies] = useState<Company[]>([])
  const [companiesWithSubscriptions, setCompaniesWithSubscriptions] = useState<CompanyWithSubscription[]>([])
  const [isActivateDialogOpen, setIsActivateDialogOpen] = useState(false)
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [isManageDialogOpen, setIsManageDialogOpen] = useState(false)
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null)
  const [selectedCompany, setSelectedCompany] = useState<CompanyWithSubscription | null>(null)
  const [manageAction, setManageAction] = useState<"pause" | "cancel" | null>(null)
  const [preSelectedCompanyId, setPreSelectedCompanyId] = useState<string | undefined>(undefined)
  const [activateMode, setActivateMode] = useState<"activate" | "change">("activate")
  const [activateCurrentPlan, setActivateCurrentPlan] = useState<string | undefined>(undefined)
  const [companySearch, setCompanySearch] = useState("")
  const { toast } = useToast()

  const fetchData = async () => {
    setLoading(true)
    try {
      const supabaseModule = await import("@/lib/supabase/client")
      const supabase = supabaseModule.createClient()

      const { data: plansData } = await supabase.from("plans").select("*").order("suggested_price", { ascending: true })
      const { data: companiesData } = await supabase.from("companies").select("id, name, contact_email, status, plan_id, trial_ends_at, created_at").order("name")
      const { data: subscriptionsData } = await supabase.from("company_subscriptions").select("id, company_id, plan_id, monthly_price, next_billing_date, status").eq("status", "active")

      const subscribedCompanyIds = new Set(subscriptionsData?.map((s) => s.company_id) || [])
      const plansMap = new Map(plansData?.map((p) => [p.id, p]) || [])

      const enrichedCompanies = companiesData?.map((company) => {
        const hasActiveSubscription = subscribedCompanyIds.has(company.id)
        let canBeSubscribed = false
        let statusMessage = ""
        if (hasActiveSubscription) { statusMessage = "Con suscripción"; canBeSubscribed = false }
        else if (company.status === "active") { statusMessage = "Sin suscripción"; canBeSubscribed = true }
        else if (company.status === "trial") { statusMessage = "En prueba"; canBeSubscribed = true }
        else if (company.status === "inactive") { statusMessage = "Inactiva"; canBeSubscribed = true }
        else { statusMessage = "No disponible"; canBeSubscribed = false }
        return { ...company, canBeSubscribed, statusMessage }
      }) || []

      const companiesWithSubs: CompanyWithSubscription[] = companiesData
        ?.filter((c) => subscribedCompanyIds.has(c.id))
        .map((c) => {
          const sub = subscriptionsData?.find((s) => s.company_id === c.id)
          const plan = sub?.plan_id ? plansMap.get(sub.plan_id) : null
          return {
            ...c, canBeSubscribed: false, statusMessage: "Con suscripción",
            subscription: sub ? { id: sub.id, plan_id: sub.plan_id, plan_name: plan?.name || "Desconocido", monthly_price: sub.monthly_price, next_billing_date: sub.next_billing_date, status: sub.status } : undefined,
          }
        }) || []

      setPlans(plansData || [])
      setCompanies(enrichedCompanies)
      setCompaniesWithSubscriptions(companiesWithSubs)
    } catch {
      toast({ title: "Error", description: "No se pudieron cargar los datos", variant: "destructive" })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchData() }, [])

  const handleManageSubscription = (company: CompanyWithSubscription, action: "pause" | "cancel") => {
    setSelectedCompany(company)
    setManageAction(action)
    setIsManageDialogOpen(true)
  }

  const formatCurrency = (amount: number | null) => {
    if (!amount) return "Personalizado"
    return new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", minimumFractionDigits: 0 }).format(amount)
  }

  const subscribableCompanies = companies.filter((c) => c.canBeSubscribed)
  const filteredSubscribable = useMemo(() => {
    if (!companySearch.trim()) return subscribableCompanies
    const q = companySearch.toLowerCase()
    return subscribableCompanies.filter((c) => c.name.toLowerCase().includes(q) || c.contact_email.toLowerCase().includes(q))
  }, [subscribableCompanies, companySearch])

  const filteredWithSub = useMemo(() => {
    if (!companySearch.trim()) return companiesWithSubscriptions
    const q = companySearch.toLowerCase()
    return companiesWithSubscriptions.filter((c) => c.name.toLowerCase().includes(q) || c.contact_email.toLowerCase().includes(q))
  }, [companiesWithSubscriptions, companySearch])

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <Loader2Icon className="h-8 w-8 animate-spin text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">Cargando planes...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full min-h-screen">
      <div className="w-full max-w-none p-4 lg:p-6 space-y-4 lg:space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold">Planes y Suscripciones</h1>
            <p className="text-sm text-muted-foreground mt-1">Gestiona los planes y suscripciones de tus empresas</p>
          </div>
          <Button onClick={fetchData} variant="outline" size="sm" className="w-fit">
            <RefreshCwIcon className="mr-2 h-3.5 w-3.5" /> Actualizar
          </Button>
        </div>

        <Tabs defaultValue="plans" className="w-full">
          <TabsList className="grid w-full max-w-md grid-cols-2">
            <TabsTrigger value="plans">Planes</TabsTrigger>
            <TabsTrigger value="subscriptions">Suscripciones</TabsTrigger>
          </TabsList>

          {/* TAB: PLANES */}
          <TabsContent value="plans" className="space-y-4 mt-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Badge variant="secondary" className="text-xs">{plans.length} planes</Badge>
                <Badge variant="secondary" className="text-xs">{plans.filter(p => p.is_active).length} activos</Badge>
              </div>
              <Button onClick={() => setIsCreateDialogOpen(true)} size="sm" className="bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white">
                <PlusIcon className="mr-2 h-4 w-4" /> Crear Plan
              </Button>
            </div>

            {plans.length === 0 ? (
              <Card className="p-12 text-center">
                <CreditCardIcon className="mx-auto h-12 w-12 text-muted-foreground/50 mb-3" />
                <p className="text-muted-foreground font-medium">No hay planes creados</p>
                <p className="text-xs text-muted-foreground/70 mt-1 mb-4">Crea tu primer plan para comenzar</p>
                <Button onClick={() => setIsCreateDialogOpen(true)} size="sm"><PlusIcon className="mr-2 h-4 w-4" /> Crear Plan</Button>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {plans.map((plan) => {
                  const color = getPlanColor(plan.name)
                  return (
                    <Card key={plan.id} className={`relative overflow-hidden bg-gradient-to-br ${color.bg} ${color.border} transition-all hover:shadow-lg ${!plan.is_active ? "opacity-60" : ""}`}>
                      <CardHeader className="pb-3">
                        <div className="flex items-start justify-between">
                          <div>
                            <CardTitle className="text-lg font-bold flex items-center gap-2">
                              {plan.name}
                              {plan.is_active
                                ? <Badge className={`${color.badge} text-white text-[10px] px-1.5 py-0`}>Activo</Badge>
                                : <Badge variant="secondary" className="text-[10px] px-1.5 py-0">Inactivo</Badge>
                              }
                            </CardTitle>
                            <p className="text-xs text-muted-foreground mt-1">{plan.description || "Sin descripción"}</p>
                          </div>
                        </div>
                        <div className="mt-3">
                          <span className={`text-3xl font-bold ${color.text}`}>{formatCurrency(plan.suggested_price)}</span>
                          <span className="text-xs text-muted-foreground ml-1">/{plan.billing_cycle === "monthly" ? "mes" : "año"}</span>
                        </div>
                      </CardHeader>
                      <CardContent className="pt-0 space-y-3">
                        {/* Límites */}
                        {plan.limits && (
                          <div className="flex gap-3 text-xs">
                            <span className="flex items-center gap-1"><UsersIcon className="h-3 w-3" /> {plan.limits.max_admins ?? "∞"} admins</span>
                            <span className="flex items-center gap-1"><CrownIcon className="h-3 w-3" /> {plan.limits.max_technicians ?? "∞"} técnicos</span>
                          </div>
                        )}
                        {/* Features preview */}
                        {plan.features?.length > 0 && (
                          <div className="text-xs text-muted-foreground space-y-0.5">
                            {plan.features.slice(0, 3).map((f, i) => <p key={i}>{f}</p>)}
                            {plan.features.length > 3 && <p className="text-muted-foreground/60">+{plan.features.length - 3} más</p>}
                          </div>
                        )}
                        <div className="pt-2 border-t border-border/50">
                          <Button onClick={() => { setSelectedPlan(plan); setIsEditDialogOpen(true) }} size="sm" variant="outline" className="w-full">
                            <EditIcon className="h-3 w-3 mr-2" /> Editar
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            )}
          </TabsContent>

          {/* TAB: SUSCRIPCIONES */}
          <TabsContent value="subscriptions" className="space-y-4 mt-4">
            {/* Métricas */}
            <div className="grid grid-cols-3 gap-3">
              <Card className="p-3">
                <p className="text-xs text-muted-foreground">Con Suscripción</p>
                <p className="text-2xl font-bold text-emerald-600">{companiesWithSubscriptions.length}</p>
              </Card>
              <Card className="p-3">
                <p className="text-xs text-muted-foreground">Sin Suscripción</p>
                <p className="text-2xl font-bold text-orange-600">{subscribableCompanies.length}</p>
              </Card>
              <Card className="p-3">
                <p className="text-xs text-muted-foreground">En Prueba</p>
                <p className="text-2xl font-bold text-blue-600">{companies.filter(c => c.status === "trial").length}</p>
              </Card>
            </div>

            {/* Buscador + acciones */}
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Buscar empresa..." value={companySearch} onChange={(e) => setCompanySearch(e.target.value)} className="pl-9 h-10" />
              </div>
              <Button onClick={() => { setPreSelectedCompanyId(undefined); setActivateMode("activate"); setActivateCurrentPlan(undefined); setIsActivateDialogOpen(true) }} className="bg-gradient-to-r from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700 text-white" disabled={subscribableCompanies.length === 0}>
                <RocketIcon className="mr-2 h-4 w-4" /> Activar Suscripción
              </Button>
            </div>

            {/* Empresas con suscripción */}
            {filteredWithSub.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-muted-foreground">Con Suscripción ({filteredWithSub.length})</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                  {filteredWithSub.map((company) => (
                    <Card key={company.id} className="bg-gradient-to-br from-emerald-50 to-emerald-100 dark:from-emerald-950/50 dark:to-emerald-900/50 border-emerald-200 dark:border-emerald-800">
                      <CardContent className="p-3">
                        <div className="flex items-start justify-between mb-2">
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-sm truncate">{company.name}</p>
                            <p className="text-xs text-muted-foreground truncate">{company.contact_email}</p>
                          </div>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-7 w-7 flex-shrink-0">
                                <MoreVerticalIcon className="h-3.5 w-3.5" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => window.open(`/admin/companies/${company.id}`, "_blank")}>
                                <ExternalLinkIcon className="mr-2 h-3.5 w-3.5" /> Ver Empresa
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => { setPreSelectedCompanyId(company.id); setActivateMode("change"); setActivateCurrentPlan(company.subscription?.plan_name); setIsActivateDialogOpen(true) }}>
                                <ArrowRightIcon className="mr-2 h-3.5 w-3.5" /> Cambiar Plan
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleManageSubscription(company, "pause")}>
                                <PauseIcon className="mr-2 h-3.5 w-3.5" /> Pausar
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleManageSubscription(company, "cancel")} className="text-destructive">
                                <XIcon className="mr-2 h-3.5 w-3.5" /> Cancelar
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                        {company.subscription && (
                          <div className="text-xs text-emerald-700 dark:text-emerald-300 space-y-0.5">
                            <p>{company.subscription.plan_name} · {formatCurrency(company.subscription.monthly_price)}/mes</p>
                            <p>Próx. cobro: {new Date(company.subscription.next_billing_date).toLocaleDateString("es-CL")}</p>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {/* Empresas sin suscripción */}
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-muted-foreground">Sin Suscripción ({filteredSubscribable.length})</h3>
              {filteredSubscribable.length === 0 ? (
                <Card className="p-8 text-center">
                  <CheckCircleIcon className="mx-auto h-10 w-10 text-emerald-500/50 mb-2" />
                  <p className="text-sm font-medium text-muted-foreground">
                    {companySearch ? `No se encontraron empresas con "${companySearch}"` : "Todas las empresas tienen suscripción"}
                  </p>
                  {companySearch && <Button variant="link" size="sm" onClick={() => setCompanySearch("")}>Limpiar búsqueda</Button>}
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                  {filteredSubscribable.map((company) => (
                    <Card key={company.id} className="bg-background border">
                      <CardContent className="p-3">
                        <div className="flex items-start justify-between mb-2">
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-sm truncate">{company.name}</p>
                            <p className="text-xs text-muted-foreground truncate">{company.contact_email}</p>
                          </div>
                          <Badge variant={company.status === "trial" ? "secondary" : company.status === "active" ? "default" : "outline"} className="text-[10px] flex-shrink-0 ml-2">
                            {company.statusMessage}
                          </Badge>
                        </div>
                        <Button onClick={() => { setPreSelectedCompanyId(company.id); setActivateMode("activate"); setActivateCurrentPlan(undefined); setIsActivateDialogOpen(true) }} size="sm" className="w-full bg-gradient-to-r from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700 text-white mt-2">
                          <RocketIcon className="h-3 w-3 mr-2" /> Activar
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Dialogs */}
      <CreatePlanDialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen} onSuccess={fetchData} />
      <EditPlanDialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen} plan={selectedPlan} onSuccess={fetchData} />
      <ActivateSubscriptionFromPlans
        open={isActivateDialogOpen}
        onOpenChange={setIsActivateDialogOpen}
        companies={companies}
        plans={plans}
        onSuccess={fetchData}
        preSelectedCompanyId={preSelectedCompanyId}
        mode={activateMode}
        currentPlanName={activateCurrentPlan}
      />
      <ManageSubscriptionDialog open={isManageDialogOpen} onOpenChange={setIsManageDialogOpen} company={selectedCompany} subscription={selectedCompany?.subscription || null} action={manageAction} onSuccess={fetchData} />
    </div>
  )
}
