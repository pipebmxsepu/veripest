"use client"

import { useState, useEffect, use } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { getCompanyDetails, toggleCompanyStatus } from "@/actions/company-details"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Separator } from "@/components/ui/separator"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Building2Icon, ArrowLeftIcon, EditIcon, PowerIcon, CreditCardIcon, FileTextIcon, UsersIcon, AwardIcon, ActivityIcon, CalendarIcon, DollarSignIcon, CheckCircleIcon, ClockIcon, MapPinIcon, PhoneIcon, MailIcon, Loader2Icon, PlusIcon, PackageIcon, RefreshCwIcon, BarChart3Icon, ExternalLinkIcon } from "lucide-react"
import { CompanyStatusBadge } from "@/components/companies/company-status-badge"
import { EditCompanyDialog } from "@/components/companies/edit-company-dialog"
import type { Company } from "@/types/company"
import type { Invoice } from "@/types/billing"
import { useToast } from "@/components/ui/use-toast"

interface Plan { id: string; name: string; description?: string; max_users?: number; max_technicians?: number; max_clients?: number; features?: string; suggested_price?: number; billing_cycle?: string }

const colorMap: Record<string, { bg: string; text: string; textSub: string; border: string; icon: string; iconSub: string; sectionBg: string; sectionIcon: string }> = {
  blue: { bg: "bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950/50 dark:to-blue-900/50", text: "text-blue-700 dark:text-blue-200", textSub: "text-blue-900 dark:text-blue-100", border: "border-blue-200 dark:border-blue-800", icon: "text-blue-600", iconSub: "text-blue-400", sectionBg: "bg-blue-500/10", sectionIcon: "text-blue-600" },
  emerald: { bg: "bg-gradient-to-br from-emerald-50 to-emerald-100 dark:from-emerald-950/50 dark:to-emerald-900/50", text: "text-emerald-700 dark:text-emerald-200", textSub: "text-emerald-900 dark:text-emerald-100", border: "border-emerald-200 dark:border-emerald-800", icon: "text-emerald-600", iconSub: "text-emerald-400", sectionBg: "bg-emerald-500/10", sectionIcon: "text-emerald-600" },
  purple: { bg: "bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-950/50 dark:to-purple-900/50", text: "text-purple-700 dark:text-purple-200", textSub: "text-purple-900 dark:text-purple-100", border: "border-purple-200 dark:border-purple-800", icon: "text-purple-600", iconSub: "text-purple-400", sectionBg: "bg-purple-500/10", sectionIcon: "text-purple-600" },
  amber: { bg: "bg-gradient-to-br from-amber-50 to-amber-100 dark:from-amber-950/50 dark:to-amber-900/50", text: "text-amber-700 dark:text-amber-200", textSub: "text-amber-900 dark:text-amber-100", border: "border-amber-200 dark:border-amber-800", icon: "text-amber-600", iconSub: "text-amber-400", sectionBg: "bg-amber-500/10", sectionIcon: "text-amber-600" },
  green: { bg: "bg-gradient-to-br from-green-50 to-green-100 dark:from-green-950/50 dark:to-green-900/50", text: "text-green-700 dark:text-green-200", textSub: "text-green-900 dark:text-green-100", border: "border-green-200 dark:border-green-800", icon: "text-green-600", iconSub: "text-green-400", sectionBg: "bg-green-500/10", sectionIcon: "text-green-600" },
}
interface Subscription { id: string; company_id: string; plan_id: string; monthly_price: number; yearly_price?: number; discount_percentage: number; discount_reason?: string; status: string; start_date?: string; end_date?: string; next_billing_date: string; created_at: string; notes?: string; plan: Plan }
interface CompanyDetailsData { company: Company; subscription: Subscription | null; invoices: Invoice[]; operationalStats: { total_technicians: number; active_technicians: number; total_certificates: number; total_services: number } }

function safeParseJSON(jsonString: string | undefined | null): string[] {
  if (!jsonString) return []
  try { const p = JSON.parse(jsonString); return Array.isArray(p) ? p : [] } catch { return [] }
}

const formatCurrency = (amount: number) => new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", minimumFractionDigits: 0 }).format(amount)

const getInvoiceBadge = (status: string) => {
  const map: Record<string, { className: string; label: string }> = {
    paid: { className: "bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200 border-green-200 dark:border-green-800", label: "Pagada" },
    pending: { className: "bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-200 border-yellow-200 dark:border-yellow-800", label: "Pendiente" },
    overdue: { className: "bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-200 border-red-200 dark:border-red-800", label: "Vencida" },
    cancelled: { className: "bg-gray-100 dark:bg-gray-900/30 text-gray-800 dark:text-gray-200 border-gray-200 dark:border-gray-800", label: "Cancelada" },
  }
  const config = map[status] || { className: "", label: status }
  return <Badge className={`rounded-full text-xs ${config.className}`}>{config.label}</Badge>
}

export default function CompanyDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params)
  const companyId = resolvedParams.id
  const router = useRouter()
  const { toast } = useToast()
  const [data, setData] = useState<CompanyDetailsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [isToggling, setIsToggling] = useState(false)

  useEffect(() => { fetchData() }, [companyId])

  const fetchData = async () => {
    setLoading(true)
    try {
      const result = await getCompanyDetails(companyId)
      if (result.success && result.data) setData(result.data)
      else { toast({ title: "Error", description: result.message || "Empresa no encontrada.", variant: "destructive" }); router.push("/admin/companies") }
    } catch { toast({ title: "Error", description: "No se pudo conectar.", variant: "destructive" }) }
    finally { setLoading(false) }
  }

  const handleToggle = async () => {
    if (!data) return
    setIsToggling(true)
    try {
      const result = await toggleCompanyStatus(companyId, data.company.status)
      if (result.success) { toast({ title: "Estado actualizado", description: result.message }); fetchData() }
      else toast({ title: "Error", description: result.message, variant: "destructive" })
    } catch { toast({ title: "Error", description: "No se pudo conectar.", variant: "destructive" }) }
    finally { setIsToggling(false) }
  }

  if (loading) return <div className="flex items-center justify-center min-h-[400px]"><Loader2Icon className="h-8 w-8 animate-spin text-emerald-500" /></div>
  if (!data) return null

  const { company, subscription, invoices, operationalStats } = data
  const hasPlan = subscription !== null && subscription.plan !== null
  const planFeatures = hasPlan && subscription ? safeParseJSON(subscription.plan.features) : []
  const paidInvoices = invoices.filter((i) => i.status === "paid").length
  const totalRevenue = invoices.filter((i) => i.status === "paid").reduce((s, i) => s + i.total_amount, 0)

  return (
    <div className="w-full min-h-screen">
      <div className="w-full max-w-none p-4 lg:p-6 space-y-4 lg:space-y-6">
        {/* Hero Header */}
        <div className="bg-gradient-to-br from-emerald-50 to-emerald-100 dark:from-emerald-950/50 dark:to-emerald-900/50 rounded-2xl border border-emerald-200 dark:border-emerald-800 p-4 lg:p-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex items-start gap-3">
              <Button variant="ghost" size="icon" onClick={() => router.push("/admin/companies")} className="rounded-xl flex-shrink-0 mt-0.5">
                <ArrowLeftIcon className="h-5 w-5" />
              </Button>
              <div className="p-2.5 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 shadow-lg flex-shrink-0">
                <Building2Icon className="h-5 w-5 text-white" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-xl lg:text-2xl font-bold">{company.name}</h1>
                  <CompanyStatusBadge status={company.status} />
                </div>
                <p className="text-sm text-muted-foreground mt-0.5">{company.razon_social}</p>
                <p className="text-xs text-muted-foreground font-mono mt-0.5">{company.rut}</p>
              </div>
            </div>
            <div className="flex gap-2 flex-shrink-0">
              <Button onClick={() => setIsEditOpen(true)} variant="outline" size="sm" className="bg-white/50 dark:bg-background/50">
                <EditIcon className="h-4 w-4 mr-2" /> Editar
              </Button>
              <Button onClick={handleToggle} disabled={isToggling} size="sm" variant={company.status === "active" ? "destructive" : "default"}>
                {isToggling ? <Loader2Icon className="h-4 w-4 mr-2 animate-spin" /> : <PowerIcon className="h-4 w-4 mr-2" />}
                {company.status === "active" ? "Desactivar" : "Activar"}
              </Button>
            </div>
          </div>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: "Facturas", value: invoices.length, sub: `${paidInvoices} pagadas`, icon: FileTextIcon, color: "blue", href: undefined },
            { label: "Ingresos", value: formatCurrency(totalRevenue), sub: "Total", icon: DollarSignIcon, color: "emerald", href: undefined },
            { label: "Técnicos", value: operationalStats.total_technicians, sub: `${operationalStats.active_technicians} activos`, icon: UsersIcon, color: "purple", href: `/admin/users?company=${companyId}` },
            { label: "Servicios", value: operationalStats.total_services, sub: `${operationalStats.total_certificates} completados`, icon: ActivityIcon, color: "amber", href: undefined },
          ].map((stat) => {
            const Icon = stat.icon
            const c = colorMap[stat.color]
            const content = (
              <Card key={stat.label} className={`${c.bg} ${c.border} ${stat.href ? "cursor-pointer hover:shadow-md transition-shadow" : ""}`}>
                <CardContent className="p-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className={`text-xs font-medium ${c.text}`}>{stat.label}</p>
                      <p className={`text-lg font-bold ${c.textSub}`}>{stat.value}</p>
                      <p className={`text-[10px] ${c.icon}`}>{stat.sub}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Icon className={`h-5 w-5 ${c.icon}`} />
                      {stat.href && <ExternalLinkIcon className={`h-3 w-3 ${c.iconSub}`} />}
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
            return stat.href ? (
              <Link key={stat.label} href={stat.href} className="block">{content}</Link>
            ) : content
          })}
        </div>

        {/* Tabs */}
        <Tabs defaultValue="info">
          <TabsList className="grid w-full max-w-lg grid-cols-4">
            <TabsTrigger value="info" className="text-xs"><Building2Icon className="h-3.5 w-3.5 mr-1" /> Info</TabsTrigger>
            <TabsTrigger value="plan" className="text-xs"><PackageIcon className="h-3.5 w-3.5 mr-1" /> Plan</TabsTrigger>
            <TabsTrigger value="invoices" className="text-xs"><FileTextIcon className="h-3.5 w-3.5 mr-1" /> Facturas</TabsTrigger>
            <TabsTrigger value="ops" className="text-xs"><BarChart3Icon className="h-3.5 w-3.5 mr-1" /> Ops.</TabsTrigger>
          </TabsList>

          {/* Tab: Info */}
          <TabsContent value="info" className="mt-4">
            <Card>
              <CardContent className="p-6 space-y-6">
                {[
                  { title: "Datos Básicos", icon: Building2Icon, color: "emerald", items: [
                    { label: "Nombre Comercial", value: company.name },
                    { label: "RUT", value: company.rut || "No registrado", mono: true },
                    { label: "Razón Social", value: company.razon_social || "No registrada" },
                  ]},
                  { title: "Contacto", icon: MailIcon, color: "blue", items: [
                    { label: "Persona de Contacto", value: company.contact_name },
                    { label: "Teléfono", value: company.contact_phone, icon: PhoneIcon },
                    { label: "Email", value: company.contact_email || "No registrado", icon: MailIcon },
                  ]},
                  { title: "Ubicación", icon: MapPinIcon, color: "purple", items: [
                    { label: "Región", value: company.region },
                    { label: "Ciudad", value: company.city },
                    { label: "Dirección", value: company.address || "No registrada" },
                  ]},
                ].map((section, si) => {
                  const Icon = section.icon
                  const c = colorMap[section.color]
                  return (
                    <div key={si}>
                      {si > 0 && <Separator className="mb-6" />}
                      <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                        <div className={`p-1.5 rounded-md ${c.sectionBg}`}><Icon className={`h-4 w-4 ${c.sectionIcon}`} /></div>
                        {section.title}
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {section.items.map((item, ii) => (
                          <div key={ii} className={item.label === "Dirección" || item.label === "Razón Social" ? "md:col-span-2" : ""}>
                            <p className="text-xs text-muted-foreground">{item.label}</p>
                            <p className={`text-sm font-medium ${item.mono ? "font-mono" : ""} flex items-center gap-1.5`}>
                              {item.icon && <item.icon className="h-3 w-3 text-muted-foreground" />}
                              {item.value}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                })}
                {company.notes && (
                  <>
                    <Separator />
                    <div>
                      <h3 className="text-sm font-semibold mb-2">Notas</h3>
                      <p className="text-xs text-muted-foreground bg-muted/50 p-3 rounded-lg">{company.notes}</p>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tab: Plan */}
          <TabsContent value="plan" className="mt-4">
            <Card>
              <CardContent className="p-6">
                {hasPlan && subscription ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-blue-500"><PackageIcon className="h-5 w-5 text-white" /></div>
                        <div>
                          <p className="font-bold text-lg">{subscription.plan.name}</p>
                          <p className="text-xs text-muted-foreground">Desde {subscription.start_date ? new Date(subscription.start_date).toLocaleDateString("es-CL") : new Date(subscription.created_at).toLocaleDateString("es-CL")}</p>
                        </div>
                      </div>
                      <Badge className="bg-emerald-100 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800">
                        <CheckCircleIcon className="h-3 w-3 mr-1" /> Activa
                      </Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <Card className="bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800">
                        <CardContent className="p-3">
                          <p className="text-xs text-emerald-700 dark:text-emerald-200 mb-1">Precio Mensual</p>
                          <p className="text-xl font-bold text-emerald-900 dark:text-emerald-100">{formatCurrency(subscription.monthly_price)}</p>
                        </CardContent>
                      </Card>
                      <Card className="bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800">
                        <CardContent className="p-3">
                          <p className="text-xs text-blue-700 dark:text-blue-200 mb-1">Próxima Facturación</p>
                          <p className="text-sm font-bold text-blue-900 dark:text-blue-100">
                            {new Date(subscription.next_billing_date).toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric" })}
                          </p>
                        </CardContent>
                      </Card>
                    </div>
                    {planFeatures.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {planFeatures.map((f, i) => (
                          <Badge key={i} variant="outline" className="text-xs bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800">
                            <CheckCircleIcon className="h-3 w-3 mr-1 text-emerald-600" /> {f}
                          </Badge>
                        ))}
                      </div>
                    )}
                    <div className="flex gap-2 pt-2">
                      <Button onClick={() => router.push("/admin/billing")} variant="outline" size="sm" className="flex-1"><CreditCardIcon className="h-4 w-4 mr-2" /> Facturación</Button>
                      <Button onClick={() => router.push("/admin/plans")} size="sm" className="flex-1"><PackageIcon className="h-4 w-4 mr-2" /> Gestionar</Button>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-10">
                    <PackageIcon className="mx-auto h-10 w-10 text-muted-foreground/40 mb-3" />
                    <p className="text-sm font-medium mb-1">Sin plan asignado</p>
                    <p className="text-xs text-muted-foreground mb-4">Asigna un plan para que esta empresa pueda operar</p>
                    <Button onClick={() => router.push("/admin/plans")} size="sm" className="bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white">
                      <PlusIcon className="h-4 w-4 mr-2" /> Asignar Plan
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tab: Facturas */}
          <TabsContent value="invoices" className="mt-4">
            <Card>
              <CardContent className="p-6">
                {invoices.length > 0 ? (
                  <ScrollArea className="h-[400px]">
                    <div className="space-y-2">
                      {invoices.map((inv) => (
                        <Card key={inv.id} className="hover:shadow-md transition-shadow">
                          <CardContent className="p-3">
                            <div className="flex items-center justify-between mb-2">
                              <div>
                                <p className="font-medium text-sm">{inv.invoice_number || `Factura #${inv.id.slice(0, 8)}`}</p>
                                <p className="text-xs text-muted-foreground">
                                  {new Date(inv.period_start).toLocaleDateString()} — {new Date(inv.period_end).toLocaleDateString()}
                                </p>
                              </div>
                              {getInvoiceBadge(inv.status)}
                            </div>
                            <div className="flex items-center justify-between text-xs">
                              <div className="flex gap-4 text-muted-foreground">
                                <span>Emisión: {new Date(inv.issue_date).toLocaleDateString()}</span>
                                <span>Vence: {new Date(inv.due_date).toLocaleDateString()}</span>
                              </div>
                              <p className="font-bold text-emerald-600">{formatCurrency(inv.total_amount)}</p>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </ScrollArea>
                ) : (
                  <div className="text-center py-10">
                    <FileTextIcon className="mx-auto h-10 w-10 text-muted-foreground/40 mb-3" />
                    <p className="text-sm text-muted-foreground">No hay facturas registradas</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tab: Operaciones */}
          <TabsContent value="ops" className="mt-4">
            <Card>
              <CardContent className="p-6">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {[
                    { label: "Técnicos", value: operationalStats.total_technicians, sub: `${operationalStats.active_technicians} activos`, icon: UsersIcon, color: "purple" },
                    { label: "Certificados", value: operationalStats.total_certificates, sub: "Emitidos", icon: AwardIcon, color: "amber" },
                    { label: "Servicios", value: operationalStats.total_services, sub: "Realizados", icon: ActivityIcon, color: "blue" },
                    { label: "Tasa de Éxito", value: `${operationalStats.total_services > 0 ? Math.round((operationalStats.total_certificates / operationalStats.total_services) * 100) : 0}%`, sub: "Completados", icon: CheckCircleIcon, color: "green" },
                  ].map((stat) => {
                    const Icon = stat.icon
                    const c = colorMap[stat.color]
                    return (
                      <div key={stat.label} className={`p-3 rounded-xl ${c.bg} border ${c.border}`}>
                        <div className="flex items-center justify-between mb-1">
                          <p className={`text-xs font-medium ${c.text}`}>{stat.label}</p>
                          <Icon className={`h-4 w-4 ${c.icon}`} />
                        </div>
                        <p className={`text-xl font-bold ${c.textSub}`}>{stat.value}</p>
                        <p className={`text-[10px] ${c.icon}`}>{stat.sub}</p>
                      </div>
                    )
                  })}
                </div>
                {operationalStats.total_services > 0 && (
                  <div className="mt-4 p-4 bg-muted/50 rounded-xl text-xs space-y-1.5">
                    <div className="flex justify-between"><span className="text-muted-foreground">Servicios por técnico:</span><span className="font-medium">{(operationalStats.total_services / operationalStats.total_technicians).toFixed(1)}</span></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">Certificados por técnico:</span><span className="font-medium">{(operationalStats.total_certificates / operationalStats.total_technicians).toFixed(1)}</span></div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      <EditCompanyDialog open={isEditOpen} onOpenChange={setIsEditOpen} company={company} onSuccess={fetchData} />
    </div>
  )
}


