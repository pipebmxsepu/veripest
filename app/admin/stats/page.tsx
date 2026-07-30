"use client"

import { useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useToast } from "@/components/ui/use-toast"
import {
  PieChartIcon,
  Building2Icon,
  WrenchIcon,
  UsersIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  SearchIcon,
  Loader2Icon,
  RefreshCwIcon,
  AlertCircleIcon,
} from "lucide-react"
import { getAdvancedMetrics, getCompanyUsageStats } from "@/actions/admin-metrics"

function formatCLP(amount: number) {
  return `$${Math.round(amount).toLocaleString("es-CL")}`
}

interface AdvancedMetrics {
  revenue: {
    thisMonth: number
    lastMonth: number
    thisYear: number
    lastYear: number
    growth: { monthly: number; yearly: number }
  }
  companies: {
    total: number
    active: number
    trial: number
    inactive: number
    newThisMonth: number
    churnThisMonth: number
    churnRate: number
  }
  subscriptions: {
    active: number
    paused: number
    cancelled: number
    mrr: number
    arr: number
    averageRevenue: number
  }
  usage: {
    totalTechnicians: number
    totalServices: number
    averageServicesPerCompany: number
    mostActiveCompany: { name: string; services: number }
  }
}

interface CompanyUsage {
  company_id: string
  company_name: string
  technicians_count: number
  services_count: number
  subscription_status: string
  monthly_revenue: number
}

const statusConfig: Record<string, { label: string; className: string }> = {
  active: { label: "Activa", className: "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800" },
  trial: { label: "Prueba", className: "bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-200 border-blue-200 dark:border-blue-800" },
  inactive: { label: "Inactiva", className: "bg-gray-100 dark:bg-gray-900/30 text-gray-800 dark:text-gray-200 border-gray-200 dark:border-gray-800" },
  none: { label: "Sin plan", className: "bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-200 border-red-200 dark:border-red-800" },
}

export default function StatsPage() {
  const [loading, setLoading] = useState(true)
  const [metrics, setMetrics] = useState<AdvancedMetrics | null>(null)
  const [companyStats, setCompanyStats] = useState<CompanyUsage[]>([])
  const [searchTerm, setSearchTerm] = useState("")
  const [dataLoading, setDataLoading] = useState(false)
  const { toast } = useToast()

  const fetchData = useCallback(
    async (showToast = false) => {
      setDataLoading(true)
      try {
        const [metricsResult, statsResult] = await Promise.all([
          getAdvancedMetrics(),
          getCompanyUsageStats(),
        ])

        if (metricsResult.success && metricsResult.data) {
          setMetrics(metricsResult.data)
        }
        if (statsResult.success && statsResult.data) {
          setCompanyStats(statsResult.data)
        }

        if (showToast) {
          toast({ title: "Datos actualizados", description: "Estadísticas globales actualizadas." })
        }
      } catch {
        toast({ title: "Error", description: "No se pudieron cargar las estadísticas.", variant: "destructive" })
      } finally {
        setDataLoading(false)
        setLoading(false)
      }
    },
    [toast],
  )

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const filteredCompanies = companyStats.filter((c) =>
    c.company_name.toLowerCase().includes(searchTerm.toLowerCase()),
  )

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <Loader2Icon className="h-12 w-12 animate-spin text-foreground mx-auto mb-4" />
          <p className="text-muted-foreground font-medium">Cargando estadísticas...</p>
        </div>
      </div>
    )
  }

  if (!metrics) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center max-w-md">
          <AlertCircleIcon className="h-16 w-16 text-destructive mx-auto mb-4" />
          <h2 className="text-xl font-bold text-destructive mb-2">Error al cargar</h2>
          <p className="text-muted-foreground mb-4">No se pudieron cargar las estadísticas globales.</p>
          <button onClick={() => fetchData(true)} className="bg-gradient-to-r from-fuchsia-500 to-fuchsia-600 text-white px-4 py-2 rounded-xl">
            Reintentar
          </button>
        </div>
      </div>
    )
  }

  const statCards = [
    {
      title: "Empresas Activas",
      value: metrics.companies.active,
      subtitle: `de ${metrics.companies.total} total`,
      trend: metrics.companies.newThisMonth,
      trendLabel: "nuevas este mes",
      icon: Building2Icon,
      gradient: "from-blue-500 to-blue-600",
      bg: "from-blue-50 to-blue-100 dark:from-blue-950/50 dark:to-blue-900/50",
      border: "border-blue-200 dark:border-blue-800",
      iconBg: "bg-blue-500/20",
      iconColor: "text-blue-600 dark:text-blue-300",
      valueColor: "text-blue-900 dark:text-blue-100",
      labelColor: "text-blue-700 dark:text-blue-200",
      subColor: "text-blue-600 dark:text-blue-300",
    },
    {
      title: "Servicios Totales",
      value: metrics.usage.totalServices.toLocaleString(),
      subtitle: `~${Math.round(metrics.usage.averageServicesPerCompany)} por empresa`,
      icon: WrenchIcon,
      gradient: "from-emerald-500 to-emerald-600",
      bg: "from-emerald-50 to-emerald-100 dark:from-emerald-950/50 dark:to-emerald-900/50",
      border: "border-emerald-200 dark:border-emerald-800",
      iconBg: "bg-emerald-500/20",
      iconColor: "text-emerald-600 dark:text-emerald-300",
      valueColor: "text-emerald-900 dark:text-emerald-100",
      labelColor: "text-emerald-700 dark:text-emerald-200",
      subColor: "text-emerald-600 dark:text-emerald-300",
    },
    {
      title: "Técnicos Globales",
      value: metrics.usage.totalTechnicians,
      subtitle: `en ${metrics.companies.active} empresas`,
      icon: UsersIcon,
      gradient: "from-violet-500 to-violet-600",
      bg: "from-violet-50 to-violet-100 dark:from-violet-950/50 dark:to-violet-900/50",
      border: "border-violet-200 dark:border-violet-800",
      iconBg: "bg-violet-500/20",
      iconColor: "text-violet-600 dark:text-violet-300",
      valueColor: "text-violet-900 dark:text-violet-100",
      labelColor: "text-violet-700 dark:text-violet-200",
      subColor: "text-violet-600 dark:text-violet-300",
    },
    {
      title: "Ingresos Mensuales",
      value: formatCLP(metrics.subscriptions.mrr),
      subtitle: `${formatCLP(metrics.subscriptions.arr)} anual`,
      trend: metrics.revenue.growth.monthly,
      trendLabel: "vs mes anterior",
      isPercentage: true,
      icon: TrendingUpIcon,
      gradient: "from-amber-500 to-amber-600",
      bg: "from-amber-50 to-amber-100 dark:from-amber-950/50 dark:to-amber-900/50",
      border: "border-amber-200 dark:border-amber-800",
      iconBg: "bg-amber-500/20",
      iconColor: "text-amber-600 dark:text-amber-300",
      valueColor: "text-amber-900 dark:text-amber-100",
      labelColor: "text-amber-700 dark:text-amber-200",
      subColor: "text-amber-600 dark:text-amber-300",
    },
  ]

  const totalMonthlyRevenue = companyStats.reduce((sum, c) => sum + c.monthly_revenue, 0)
  const totalTechnicians = companyStats.reduce((sum, c) => sum + c.technicians_count, 0)
  const totalServices = companyStats.reduce((sum, c) => sum + c.services_count, 0)

  return (
    <div className="w-full min-h-screen">
      <div className="w-full max-w-none p-3 sm:p-4 lg:p-6 space-y-4 lg:space-y-6">
        {/* Header */}
        <div className="w-full">
          <div className="flex flex-col space-y-3 lg:space-y-0 lg:flex-row lg:items-start lg:justify-between lg:gap-4">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div className="p-2.5 lg:p-3 rounded-xl bg-gradient-to-br from-fuchsia-500 to-fuchsia-600 shadow-lg relative flex-shrink-0">
                <PieChartIcon className="h-5 w-5 lg:h-6 lg:w-6 text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-foreground">
                  <span className="truncate">Estadísticas Globales</span>
                </h1>
                <p className="text-muted-foreground text-sm sm:text-base lg:text-lg mt-1">
                  Vista rápida del estado de toda la plataforma
                </p>
              </div>
            </div>
            <Button onClick={() => fetchData(true)} disabled={dataLoading} variant="outline" className="rounded-xl px-3 py-2 text-sm bg-transparent border-input hover:bg-muted flex-shrink-0 w-full sm:w-auto">
              {dataLoading ? <Loader2Icon className="mr-2 h-3 w-3 animate-spin" /> : <RefreshCwIcon className="mr-2 h-3 w-3" />}
              Actualizar
            </Button>
          </div>
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
          {statCards.map((card) => (
            <Card key={card.title} className={`bg-gradient-to-br ${card.bg} ${card.border} shadow-lg rounded-2xl`}>
              <CardContent className="p-3 sm:p-4 lg:p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className={`text-xs font-medium ${card.labelColor} leading-tight`}>{card.title}</p>
                    <p className={`text-lg sm:text-xl lg:text-2xl font-bold ${card.valueColor} leading-tight mt-1`}>{card.value}</p>
                    <div className="flex items-center gap-1 mt-0.5">
                      {card.trend !== undefined && !card.isPercentage && (
                        <>
                          <TrendingUpIcon className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                          <p className={`text-[10px] ${card.subColor}`}>+{card.trend} {card.trendLabel}</p>
                        </>
                      )}
                      {card.trend !== undefined && card.isPercentage && (
                        <>
                          {card.trend >= 0 ? (
                            <TrendingUpIcon className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <TrendingDownIcon className="h-3 w-3 text-red-600 dark:text-red-400" />
                          )}
                          <p className={`text-[10px] ${card.trend >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>
                            {card.trend >= 0 ? "+" : ""}{card.trend.toFixed(1)}% {card.trendLabel}
                          </p>
                        </>
                      )}
                      {card.trend === undefined && (
                        <p className={`text-[10px] ${card.subColor}`}>{card.subtitle}</p>
                      )}
                    </div>
                  </div>
                  <div className={`p-2 lg:p-3 rounded-xl ${card.iconBg} flex-shrink-0`}>
                    <card.icon className={`h-5 w-5 lg:h-6 lg:w-6 ${card.iconColor}`} />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Plan Distribution */}
        <Card className="bg-card border shadow-lg rounded-2xl">
          <CardHeader className="bg-muted/50 border-b border-border p-4 sm:p-5">
            <CardTitle className="text-lg font-bold text-foreground flex items-center gap-2">
              Distribución por Plan
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 sm:p-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {/* Active subscriptions breakdown */}
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
                <p className="text-xs font-medium text-emerald-700 dark:text-emerald-200">Activas</p>
                <p className="text-2xl font-bold text-emerald-900 dark:text-emerald-100 mt-1">{metrics.subscriptions.active}</p>
                <p className="text-xs text-emerald-600 dark:text-emerald-300 mt-0.5">{formatCLP(metrics.subscriptions.mrr)}/mes</p>
              </div>
              <div className="p-4 rounded-xl bg-yellow-50 dark:bg-yellow-950/30 border border-yellow-200 dark:border-yellow-800">
                <p className="text-xs font-medium text-yellow-700 dark:text-yellow-200">Pausadas</p>
                <p className="text-2xl font-bold text-yellow-900 dark:text-yellow-100 mt-1">{metrics.subscriptions.paused}</p>
                <p className="text-xs text-yellow-600 dark:text-yellow-300 mt-0.5">Ingresos suspendidos</p>
              </div>
              <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800">
                <p className="text-xs font-medium text-red-700 dark:text-red-200">Canceladas</p>
                <p className="text-2xl font-bold text-red-900 dark:text-red-100 mt-1">{metrics.subscriptions.cancelled}</p>
                <p className="text-xs text-red-600 dark:text-red-300 mt-0.5">Churn: {metrics.companies.churnRate.toFixed(1)}%</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Company Comparison Table */}
        <Card className="bg-card border shadow-2xl rounded-2xl">
          <CardHeader className="bg-muted/50 border-b border-border p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <CardTitle className="text-lg font-bold text-foreground flex items-center gap-2">
                Comparación de Empresas
                <Badge className="rounded-full bg-muted text-muted-foreground text-xs">{companyStats.length}</Badge>
              </CardTitle>
              <div className="relative">
                <SearchIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar empresa..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 rounded-xl border-input bg-background h-9 w-full sm:w-64"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {filteredCompanies.length === 0 ? (
              <div className="text-center py-12">
                <Building2Icon className="mx-auto h-12 w-12 text-muted-foreground/50 mb-3" />
                <p className="text-muted-foreground">No se encontraron empresas</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/30">
                      <th className="text-left py-3 px-4 font-medium text-muted-foreground">Empresa</th>
                      <th className="text-left py-3 px-4 font-medium text-muted-foreground">Estado</th>
                      <th className="text-right py-3 px-4 font-medium text-muted-foreground">Técnicos</th>
                      <th className="text-right py-3 px-4 font-medium text-muted-foreground">Servicios</th>
                      <th className="text-right py-3 px-4 font-medium text-muted-foreground">Ingreso/mes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCompanies.map((company) => {
                      const status = statusConfig[company.subscription_status] || statusConfig.none
                      return (
                        <tr key={company.company_id} className="border-b border-border/50 hover:bg-muted/30 transition-colors">
                          <td className="py-3 px-4">
                            <span className="font-medium text-foreground">{company.company_name}</span>
                          </td>
                          <td className="py-3 px-4">
                            <Badge className={`rounded-full text-xs ${status.className}`}>{status.label}</Badge>
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-foreground">{company.technicians_count}</td>
                          <td className="py-3 px-4 text-right font-mono text-foreground">{company.services_count}</td>
                          <td className="py-3 px-4 text-right font-mono font-medium text-foreground">
                            {company.monthly_revenue > 0 ? formatCLP(company.monthly_revenue) : "-"}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="bg-muted/50 font-medium">
                      <td className="py-3 px-4 text-foreground">Total</td>
                      <td className="py-3 px-4"></td>
                      <td className="py-3 px-4 text-right font-mono text-foreground">{totalTechnicians}</td>
                      <td className="py-3 px-4 text-right font-mono text-foreground">{totalServices}</td>
                      <td className="py-3 px-4 text-right font-mono text-foreground">{formatCLP(totalMonthlyRevenue)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
