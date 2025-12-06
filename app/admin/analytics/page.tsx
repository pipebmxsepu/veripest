"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useToast } from "@/components/ui/use-toast"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  TrendingUpIcon,
  TrendingDownIcon,
  DollarSignIcon,
  BuildingIcon,
  UsersIcon,
  BarChart3Icon,
  RefreshCwIcon,
  Loader2Icon,
  ArrowUpIcon,
  ArrowDownIcon,
  CalendarIcon,
  PieChartIcon,
  LineChartIcon,
  InfoIcon,
  WrenchIcon,
  StarIcon,
  CheckCircleIcon,
  ActivityIcon,
} from "lucide-react"
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  Legend,
  Tooltip,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from "recharts"
import { obtenerAnalyticsCompleto, obtenerTendenciaMensual, obtenerRankingEmpresas } from "@/actions/analytics"
import {
  getServicesMetrics,
  getServicesTrend,
  getTopCompaniesByServices,
  getTopTechniciansByPerformance,
} from "@/actions/services-metrics"
import type { AnalyticsCompleto, DatosTendencia, RankingEmpresa } from "@/types/analytics"
import type { ServicesMetrics, ServicesTrend, TopCompany, TopTechnician } from "@/actions/services-metrics"

const COLORS = ["#0088FE", "#00C49F", "#FFBB28", "#FF8042", "#8884D8"]

export default function AnalyticsPage() {
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  // Estados para analytics generales
  const [analytics, setAnalytics] = useState<AnalyticsCompleto | null>(null)
  const [tendencia, setTendencia] = useState<DatosTendencia[]>([])
  const [ranking, setRanking] = useState<RankingEmpresa[]>([])

  // Estados para métricas de servicios
  const [servicesMetrics, setServicesMetrics] = useState<ServicesMetrics | null>(null)
  const [servicesTrend, setServicesTrend] = useState<ServicesTrend[]>([])
  const [topCompanies, setTopCompanies] = useState<TopCompany[]>([])
  const [topTechnicians, setTopTechnicians] = useState<TopTechnician[]>([])

  const { toast } = useToast()

  const cargarDatos = async (mostrarToast = false) => {
    if (mostrarToast) setRefreshing(true)
    else setLoading(true)

    try {
      // Cargar datos en paralelo
      const [
        analyticsResult,
        tendenciaResult,
        rankingResult,
        servicesMetricsResult,
        servicesTrendResult,
        topCompaniesResult,
        topTechniciansResult,
      ] = await Promise.all([
        obtenerAnalyticsCompleto(),
        obtenerTendenciaMensual(),
        obtenerRankingEmpresas(),
        getServicesMetrics(),
        getServicesTrend(),
        getTopCompaniesByServices(),
        getTopTechniciansByPerformance(),
      ])

      // Analytics generales
      if (analyticsResult.success && analyticsResult.data) {
        setAnalytics(analyticsResult.data)
      }

      if (tendenciaResult.success && tendenciaResult.data) {
        setTendencia(tendenciaResult.data)
      }

      if (rankingResult.success && rankingResult.data) {
        setRanking(rankingResult.data)
      }

      // Métricas de servicios
      if (servicesMetricsResult.success && servicesMetricsResult.data) {
        setServicesMetrics(servicesMetricsResult.data)
      }

      if (servicesTrendResult.success && servicesTrendResult.data) {
        setServicesTrend(servicesTrendResult.data)
      }

      if (topCompaniesResult.success && topCompaniesResult.data) {
        setTopCompanies(topCompaniesResult.data)
      }

      if (topTechniciansResult.success && topTechniciansResult.data) {
        setTopTechnicians(topTechniciansResult.data)
      }

      if (mostrarToast) {
        toast({
          title: "Analytics actualizado",
          description: "Todos los datos han sido actualizados correctamente",
        })
      }
    } catch (error) {
      console.error("Error cargando analytics:", error)
      toast({
        title: "Error",
        description: "No se pudieron cargar los datos de analytics",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    cargarDatos()
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <Loader2Icon className="h-12 w-12 animate-spin text-[#212121] dark:text-white mx-auto mb-4" />
          <p className="text-slate-600 dark:text-slate-300 font-medium">Cargando analytics avanzados...</p>
        </div>
      </div>
    )
  }

  // Preparar datos para gráfico de distribución de servicios
  const servicesDistribution = servicesMetrics
    ? [
        { name: "Completados", value: servicesMetrics.completedServices, color: "#10b981" },
        { name: "Pendientes", value: servicesMetrics.pendingServices, color: "#f59e0b" },
        { name: "Cancelados", value: servicesMetrics.cancelledServices, color: "#ef4444" },
      ]
    : []

  return (
    <div className="min-h-screen bg-background">
      <div className="p-6 space-y-6 max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-xl bg-gradient-to-br from-[#212121] to-[#2c2c2c] dark:from-[#1a1a1a] dark:to-[#212121] shadow-lg">
              <BarChart3Icon className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-[#212121] dark:text-white">Analytics Avanzados</h1>
              <p className="text-slate-600 dark:text-slate-300">Análisis completo del negocio y servicios</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-sm text-slate-500 dark:text-slate-400">
              Última actualización: {analytics ? new Date(analytics.ultimaActualizacion).toLocaleString("es-CL") : ""}
            </div>
            <Button
              onClick={() => cargarDatos(true)}
              disabled={refreshing}
              className="bg-[#212121] hover:bg-[#2c2c2c] dark:bg-[#1a1a1a] dark:hover:bg-[#212121] text-white rounded-xl px-4 py-2 shadow-lg hover:shadow-xl transition-all"
            >
              {refreshing ? (
                <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <RefreshCwIcon className="mr-2 h-4 w-4" />
              )}
              Actualizar
            </Button>
          </div>
        </div>

        {/* Tabs para diferentes vistas */}
        <Tabs defaultValue="general" className="space-y-6">
          <TabsList className="grid w-full grid-cols-3 lg:w-[400px]">
            <TabsTrigger value="general">General</TabsTrigger>
            <TabsTrigger value="servicios">Servicios</TabsTrigger>
            <TabsTrigger value="comparativo">Comparativo</TabsTrigger>
          </TabsList>

          {/* Tab General - Analytics de Suscripciones */}
          <TabsContent value="general" className="space-y-6">
            {analytics && (
              <>
                {/* Métricas Principales Financieras */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  <Card className="bg-white dark:bg-[#1a1a1a] border-slate-200 dark:border-slate-700 shadow-lg rounded-2xl">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Ingresos Este Mes</p>
                            <InfoIcon
                              className="h-4 w-4 text-slate-600 dark:text-slate-400 cursor-help"
                              title="Ingresos por suscripciones"
                            />
                          </div>
                          <p className="text-2xl font-bold text-[#212121] dark:text-white">
                            ${analytics.finanzas.ingresosMensuales.actual.toLocaleString("es-CL")}
                          </p>
                          <div className="flex items-center mt-1">
                            {analytics.finanzas.ingresosMensuales.crecimiento >= 0 ? (
                              <ArrowUpIcon className="h-4 w-4 text-green-600 mr-1" />
                            ) : (
                              <ArrowDownIcon className="h-4 w-4 text-red-600 mr-1" />
                            )}
                            <span
                              className={`text-sm font-medium ${analytics.finanzas.ingresosMensuales.crecimiento >= 0 ? "text-green-600" : "text-red-600"}`}
                            >
                              {Math.abs(analytics.finanzas.ingresosMensuales.crecimiento).toFixed(1)}%
                            </span>
                          </div>
                        </div>
                        <div className="p-3 rounded-xl bg-green-500/20 dark:bg-green-500/10">
                          <DollarSignIcon className="h-6 w-6 text-green-600" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="bg-white dark:bg-[#1a1a1a] border-slate-200 dark:border-slate-700 shadow-lg rounded-2xl">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Ingresos Recurrentes</p>
                          <p className="text-2xl font-bold text-[#212121] dark:text-white">
                            ${analytics.finanzas.valorPromedioMensual.toLocaleString("es-CL")}
                          </p>
                          <p className="text-xs text-blue-600 mt-1">MRR Garantizado</p>
                        </div>
                        <div className="p-3 rounded-xl bg-blue-500/20 dark:bg-blue-500/10">
                          <TrendingUpIcon className="h-6 w-6 text-blue-600" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="bg-white dark:bg-[#1a1a1a] border-slate-200 dark:border-slate-700 shadow-lg rounded-2xl">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Empresas Activas</p>
                          <p className="text-2xl font-bold text-[#212121] dark:text-white">
                            {analytics.empresas.activas}
                          </p>
                          <div className="flex items-center gap-2 mt-1">
                            <Badge variant="secondary" className="text-xs rounded-full">
                              {analytics.empresas.prueba} en prueba
                            </Badge>
                          </div>
                        </div>
                        <div className="p-3 rounded-xl bg-purple-500/20 dark:bg-purple-500/10">
                          <BuildingIcon className="h-6 w-6 text-purple-600" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="bg-white dark:bg-[#1a1a1a] border-slate-200 dark:border-slate-700 shadow-lg rounded-2xl">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Tasa de Cancelación</p>
                          <p className="text-2xl font-bold text-[#212121] dark:text-white">
                            {analytics.empresas.tasaCancelacion.toFixed(1)}%
                          </p>
                          <p className="text-xs text-orange-600 mt-1">
                            {analytics.empresas.canceladasEsteMes} este mes
                          </p>
                        </div>
                        <div className="p-3 rounded-xl bg-orange-500/20 dark:bg-orange-500/10">
                          <TrendingDownIcon className="h-6 w-6 text-orange-600" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Gráfico de Tendencia Financiera */}
                <Card className="bg-white dark:bg-[#1a1a1a] border-slate-200 dark:border-slate-700 shadow-lg rounded-2xl">
                  <CardHeader>
                    <CardTitle className="text-xl font-bold text-[#212121] dark:text-white flex items-center">
                      <LineChartIcon className="mr-3 h-6 w-6" />
                      Tendencia Financiera (Últimos 12 meses)
                    </CardTitle>
                    <CardDescription className="text-slate-600 dark:text-slate-400">
                      Evolución de ingresos por suscripciones y empresas activas
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="h-[400px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={tendencia} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:stroke-slate-600" />
                          <XAxis dataKey="mes" stroke="#64748b" className="dark:stroke-slate-400" fontSize={12} />
                          <YAxis
                            yAxisId="left"
                            stroke="#64748b"
                            className="dark:stroke-slate-400"
                            fontSize={12}
                            tickFormatter={(value) => `$${value.toLocaleString()}`}
                          />
                          <YAxis
                            yAxisId="right"
                            orientation="right"
                            stroke="#64748b"
                            className="dark:stroke-slate-400"
                            fontSize={12}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: "var(--background)",
                              border: "1px solid var(--border)",
                              borderRadius: "8px",
                              boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                              color: "var(--foreground)",
                            }}
                            formatter={(value: any, name: string) => {
                              if (name === "ingresos") {
                                return [`$${value.toLocaleString()}`, "Ingresos"]
                              }
                              return [value, "Empresas Activas"]
                            }}
                          />
                          <Legend />
                          <Line
                            yAxisId="left"
                            type="monotone"
                            dataKey="ingresos"
                            stroke="#10b981"
                            name="Ingresos ($)"
                            strokeWidth={3}
                            dot={{ fill: "#10b981", strokeWidth: 2, r: 4 }}
                            activeDot={{ r: 6, stroke: "#10b981", strokeWidth: 2 }}
                          />
                          <Line
                            yAxisId="right"
                            type="monotone"
                            dataKey="empresasActivas"
                            stroke="#3b82f6"
                            name="Empresas Activas"
                            strokeWidth={2}
                            dot={{ fill: "#3b82f6", strokeWidth: 2, r: 4 }}
                            activeDot={{ r: 6, stroke: "#3b82f6", strokeWidth: 2 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>
              </>
            )}
          </TabsContent>

          {/* Tab Servicios - Analytics de Servicios */}
          <TabsContent value="servicios" className="space-y-6">
            {servicesMetrics && (
              <>
                {/* Métricas Principales de Servicios */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  <Card className="bg-white dark:bg-[#1a1a1a] border-slate-200 dark:border-slate-700 shadow-lg rounded-2xl">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Total Servicios</p>
                          <p className="text-2xl font-bold text-[#212121] dark:text-white">
                            {servicesMetrics.totalServices}
                          </p>
                          <div className="flex items-center mt-1">
                            {servicesMetrics.growthRate >= 0 ? (
                              <ArrowUpIcon className="h-4 w-4 text-green-600 mr-1" />
                            ) : (
                              <ArrowDownIcon className="h-4 w-4 text-red-600 mr-1" />
                            )}
                            <span
                              className={`text-sm font-medium ${servicesMetrics.growthRate >= 0 ? "text-green-600" : "text-red-600"}`}
                            >
                              {Math.abs(servicesMetrics.growthRate).toFixed(1)}%
                            </span>
                          </div>
                        </div>
                        <div className="p-3 rounded-xl bg-blue-500/20 dark:bg-blue-500/10">
                          <CalendarIcon className="h-6 w-6 text-blue-600" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="bg-white dark:bg-[#1a1a1a] border-slate-200 dark:border-slate-700 shadow-lg rounded-2xl">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                            Ingresos por Servicios
                          </p>
                          <p className="text-2xl font-bold text-[#212121] dark:text-white">
                            ${servicesMetrics.totalRevenue.toLocaleString("es-CL")}
                          </p>
                          <p className="text-xs text-green-600 mt-1">
                            Promedio: ${servicesMetrics.averageServiceValue.toLocaleString("es-CL")}
                          </p>
                        </div>
                        <div className="p-3 rounded-xl bg-green-500/20 dark:bg-green-500/10">
                          <DollarSignIcon className="h-6 w-6 text-green-600" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="bg-white dark:bg-[#1a1a1a] border-slate-200 dark:border-slate-700 shadow-lg rounded-2xl">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Tasa Completación</p>
                          <p className="text-2xl font-bold text-[#212121] dark:text-white">
                            {servicesMetrics.completionRate.toFixed(1)}%
                          </p>
                          <p className="text-xs text-purple-600 mt-1">
                            {servicesMetrics.completedServices} completados
                          </p>
                        </div>
                        <div className="p-3 rounded-xl bg-purple-500/20 dark:bg-purple-500/10">
                          <CheckCircleIcon className="h-6 w-6 text-purple-600" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="bg-white dark:bg-[#1a1a1a] border-slate-200 dark:border-slate-700 shadow-lg rounded-2xl">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Satisfacción Cliente</p>
                          <div className="flex items-center gap-1">
                            <p className="text-2xl font-bold text-[#212121] dark:text-white">
                              {servicesMetrics.clientSatisfaction.toFixed(1)}
                            </p>
                            <StarIcon className="h-5 w-5 text-yellow-500 fill-current" />
                          </div>
                          <p className="text-xs text-orange-600 mt-1">{servicesMetrics.activeTechnicians} técnicos</p>
                        </div>
                        <div className="p-3 rounded-xl bg-yellow-500/20 dark:bg-yellow-500/10">
                          <StarIcon className="h-6 w-6 text-yellow-600" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Gráficos de Servicios */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Distribución de Servicios */}
                  <Card className="bg-white dark:bg-[#1a1a1a] border-slate-200 dark:border-slate-700 shadow-lg rounded-2xl">
                    <CardHeader>
                      <CardTitle className="text-xl font-bold text-[#212121] dark:text-white flex items-center">
                        <PieChartIcon className="mr-3 h-6 w-6" />
                        Distribución de Servicios
                      </CardTitle>
                      <CardDescription className="text-slate-600 dark:text-slate-400">
                        Estado actual de todos los servicios
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="h-[300px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={servicesDistribution}
                              cx="50%"
                              cy="50%"
                              labelLine={false}
                              label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                              outerRadius={80}
                              fill="#8884d8"
                              dataKey="value"
                            >
                              {servicesDistribution.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={entry.color} />
                              ))}
                            </Pie>
                            <Tooltip />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Tendencia de Servicios */}
                  <Card className="bg-white dark:bg-[#1a1a1a] border-slate-200 dark:border-slate-700 shadow-lg rounded-2xl">
                    <CardHeader>
                      <CardTitle className="text-xl font-bold text-[#212121] dark:text-white flex items-center">
                        <ActivityIcon className="mr-3 h-6 w-6" />
                        Tendencia de Servicios
                      </CardTitle>
                      <CardDescription className="text-slate-600 dark:text-slate-400">
                        Evolución mensual de servicios y satisfacción
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="h-[300px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={servicesTrend} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:stroke-slate-600" />
                            <XAxis dataKey="month" stroke="#64748b" className="dark:stroke-slate-400" fontSize={12} />
                            <YAxis stroke="#64748b" className="dark:stroke-slate-400" fontSize={12} />
                            <Tooltip
                              contentStyle={{
                                backgroundColor: "var(--background)",
                                border: "1px solid var(--border)",
                                borderRadius: "8px",
                                boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                                color: "var(--foreground)",
                              }}
                            />
                            <Legend />
                            <Bar dataKey="services" fill="#3b82f6" name="Servicios" />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Rankings de Servicios */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Top Empresas por Servicios */}
                  <Card className="bg-white dark:bg-[#1a1a1a] border-slate-200 dark:border-slate-700 shadow-lg rounded-2xl">
                    <CardHeader>
                      <CardTitle className="text-xl font-bold text-[#212121] dark:text-white flex items-center">
                        <BuildingIcon className="mr-3 h-6 w-6" />
                        Top Empresas por Servicios
                      </CardTitle>
                      <CardDescription className="text-slate-600 dark:text-slate-400">
                        Empresas con mayor volumen de servicios
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      {topCompanies.length === 0 ? (
                        <div className="text-center py-8">
                          <BuildingIcon className="mx-auto h-16 w-16 text-slate-300 dark:text-slate-600 mb-4" />
                          <p className="text-slate-500 dark:text-slate-400">No hay datos de empresas</p>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {topCompanies.slice(0, 5).map((company, index) => (
                            <div
                              key={company.id}
                              className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            >
                              <div className="flex items-center gap-3">
                                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-gradient-to-br from-[#212121] to-[#2c2c2c] text-white text-sm font-bold">
                                  {index + 1}
                                </div>
                                <div>
                                  <p className="font-medium text-[#212121] dark:text-white">{company.name}</p>
                                  <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                                    <span>{company.totalServices} servicios</span>
                                    <span>•</span>
                                    <span>{company.averageSatisfaction.toFixed(1)} ⭐</span>
                                  </div>
                                </div>
                              </div>
                              <div className="text-right">
                                <p className="font-bold text-green-600">
                                  ${company.totalRevenue.toLocaleString("es-CL")}
                                </p>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                  {company.activeTechnicians} técnicos
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* Top Técnicos */}
                  <Card className="bg-white dark:bg-[#1a1a1a] border-slate-200 dark:border-slate-700 shadow-lg rounded-2xl">
                    <CardHeader>
                      <CardTitle className="text-xl font-bold text-[#212121] dark:text-white flex items-center">
                        <WrenchIcon className="mr-3 h-6 w-6" />
                        Top Técnicos por Performance
                      </CardTitle>
                      <CardDescription className="text-slate-600 dark:text-slate-400">
                        Técnicos con mejor rendimiento
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      {topTechnicians.length === 0 ? (
                        <div className="text-center py-8">
                          <UsersIcon className="mx-auto h-16 w-16 text-slate-300 dark:text-slate-600 mb-4" />
                          <p className="text-slate-500 dark:text-slate-400">No hay datos de técnicos</p>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {topTechnicians.slice(0, 5).map((technician, index) => (
                            <div
                              key={technician.id}
                              className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            >
                              <div className="flex items-center gap-3">
                                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-purple-600 text-white text-sm font-bold">
                                  {index + 1}
                                </div>
                                <div>
                                  <p className="font-medium text-[#212121] dark:text-white">{technician.name}</p>
                                  <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                                    <span>{technician.completedServices} servicios</span>
                                    <span>•</span>
                                    <span>{technician.averageSatisfaction.toFixed(1)} ⭐</span>
                                  </div>
                                </div>
                              </div>
                              <div className="text-right">
                                <p className="font-bold text-purple-600">
                                  ${technician.totalRevenue.toLocaleString("es-CL")}
                                </p>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                  {technician.efficiency.toFixed(1)} serv/h
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              </>
            )}
          </TabsContent>

          {/* Tab Comparativo */}
          <TabsContent value="comparativo" className="space-y-6">
            {analytics && servicesMetrics && (
              <>
                {/* Comparación de Ingresos */}
                <Card className="bg-white dark:bg-[#1a1a1a] border-slate-200 dark:border-slate-700 shadow-lg rounded-2xl">
                  <CardHeader>
                    <CardTitle className="text-xl font-bold text-[#212121] dark:text-white flex items-center">
                      <BarChart3Icon className="mr-3 h-6 w-6" />
                      Comparación de Ingresos: Suscripciones vs Servicios
                    </CardTitle>
                    <CardDescription className="text-slate-600 dark:text-slate-400">
                      Análisis comparativo de las dos fuentes principales de ingresos
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-4">
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                              Ingresos por Suscripciones
                            </span>
                            <span className="text-lg font-bold text-blue-600">
                              ${analytics.finanzas.ingresosMensuales.actual.toLocaleString("es-CL")}
                            </span>
                          </div>
                          <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-4">
                            <div
                              className="bg-blue-500 h-4 rounded-full transition-all duration-1000"
                              style={{
                                width: `${Math.max(10, (analytics.finanzas.ingresosMensuales.actual / Math.max(analytics.finanzas.ingresosMensuales.actual, servicesMetrics.totalRevenue)) * 100)}%`,
                              }}
                            ></div>
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                              Ingresos por Servicios
                            </span>
                            <span className="text-lg font-bold text-green-600">
                              ${servicesMetrics.totalRevenue.toLocaleString("es-CL")}
                            </span>
                          </div>
                          <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-4">
                            <div
                              className="bg-green-500 h-4 rounded-full transition-all duration-1000"
                              style={{
                                width: `${Math.max(10, (servicesMetrics.totalRevenue / Math.max(analytics.finanzas.ingresosMensuales.actual, servicesMetrics.totalRevenue)) * 100)}%`,
                              }}
                            ></div>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-center">
                        <div className="text-center">
                          <div className="text-4xl font-bold mb-2 text-[#212121] dark:text-white">
                            $
                            {(
                              analytics.finanzas.ingresosMensuales.actual + servicesMetrics.totalRevenue
                            ).toLocaleString("es-CL")}
                          </div>
                          <p className="text-slate-600 dark:text-slate-400 font-medium">Ingresos Totales</p>
                          <div className="flex items-center justify-center gap-4 mt-4">
                            <div className="text-center">
                              <div className="text-sm font-medium text-blue-600">
                                {(
                                  (analytics.finanzas.ingresosMensuales.actual /
                                    (analytics.finanzas.ingresosMensuales.actual + servicesMetrics.totalRevenue)) *
                                  100
                                ).toFixed(1)}
                                %
                              </div>
                              <div className="text-xs text-slate-500">Suscripciones</div>
                            </div>
                            <div className="text-center">
                              <div className="text-sm font-medium text-green-600">
                                {(
                                  (servicesMetrics.totalRevenue /
                                    (analytics.finanzas.ingresosMensuales.actual + servicesMetrics.totalRevenue)) *
                                  100
                                ).toFixed(1)}
                                %
                              </div>
                              <div className="text-xs text-slate-500">Servicios</div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Métricas Comparativas */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <Card className="bg-white dark:bg-[#1a1a1a] border-slate-200 dark:border-slate-700 shadow-lg rounded-2xl">
                    <CardContent className="p-4">
                      <div className="text-center">
                        <p className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Empresas Activas</p>
                        <p className="text-3xl font-bold text-purple-600">{analytics.empresas.activas}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          Generando ingresos recurrentes
                        </p>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="bg-white dark:bg-[#1a1a1a] border-slate-200 dark:border-slate-700 shadow-lg rounded-2xl">
                    <CardContent className="p-4">
                      <div className="text-center">
                        <p className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                          Servicios Completados
                        </p>
                        <p className="text-3xl font-bold text-green-600">{servicesMetrics.completedServices}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          Generando ingresos por servicios
                        </p>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="bg-white dark:bg-[#1a1a1a] border-slate-200 dark:border-slate-700 shadow-lg rounded-2xl">
                    <CardContent className="p-4">
                      <div className="text-center">
                        <p className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Técnicos Activos</p>
                        <p className="text-3xl font-bold text-orange-600">{servicesMetrics.activeTechnicians}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Ejecutando servicios</p>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
