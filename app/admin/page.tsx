"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useToast } from "@/components/ui/use-toast"
import {
  DollarSignIcon,
  BuildingIcon,
  UsersIcon,
  CalendarIcon,
  CheckCircleIcon,
  ClockIcon,
  XCircleIcon,
  StarIcon,
  RefreshCwIcon,
  Loader2Icon,
  ArrowUpIcon,
  ArrowDownIcon,
  WrenchIcon,
  BarChart3Icon,
  ActivityIcon,
} from "lucide-react"
import { LineChart, Line, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Legend, Tooltip } from "recharts"
import {
  getServicesMetrics,
  getServicesTrend,
  getTopCompaniesByServices,
  getTopTechniciansByPerformance,
} from "@/actions/services-metrics"
import type { ServicesMetrics, ServicesTrend, TopCompany, TopTechnician } from "@/actions/services-metrics"

export default function AdminDashboard() {
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [metrics, setMetrics] = useState<ServicesMetrics | null>(null)
  const [trend, setTrend] = useState<ServicesTrend[]>([])
  const [topCompanies, setTopCompanies] = useState<TopCompany[]>([])
  const [topTechnicians, setTopTechnicians] = useState<TopTechnician[]>([])
  const { toast } = useToast()

  const loadData = async (showToast = false) => {
    if (showToast) setRefreshing(true)
    else setLoading(true)

    try {
      const [metricsResult, trendResult, companiesResult, techniciansResult] = await Promise.all([
        getServicesMetrics(),
        getServicesTrend(),
        getTopCompaniesByServices(),
        getTopTechniciansByPerformance(),
      ])

      if (metricsResult.success && metricsResult.data) {
        setMetrics(metricsResult.data)
      }

      if (trendResult.success && trendResult.data) {
        setTrend(trendResult.data)
      }

      if (companiesResult.success && companiesResult.data) {
        setTopCompanies(companiesResult.data)
      }

      if (techniciansResult.success && techniciansResult.data) {
        setTopTechnicians(techniciansResult.data)
      }

      if (showToast) {
        toast({
          title: "Dashboard actualizado",
          description: "Métricas actualizadas correctamente",
        })
      }
    } catch (error) {
      console.error("Error loading dashboard:", error)
      toast({
        title: "Error",
        description: "No se pudieron cargar las métricas del dashboard",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <Loader2Icon className="h-12 w-12 animate-spin text-[#212121] dark:text-white mx-auto mb-4" />
          <p className="text-slate-600 dark:text-slate-300 font-medium">Cargando dashboard...</p>
        </div>
      </div>
    )
  }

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
              <h1 className="text-2xl font-bold text-[#212121] dark:text-white">Dashboard Global</h1>
              <p className="text-slate-600 dark:text-slate-300">Métricas generales del sistema VeriPest</p>
            </div>
          </div>

          <Button
            onClick={() => loadData(true)}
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

        {/* Métricas Principales */}
        {metrics && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {/* Total de Servicios */}
              <Card className="bg-white dark:bg-[#1a1a1a] border-slate-200 dark:border-slate-700 shadow-lg rounded-2xl">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Total Servicios</p>
                      <p className="text-2xl font-bold text-[#212121] dark:text-white">{metrics.totalServices}</p>
                      <div className="flex items-center mt-1">
                        {metrics.growthRate >= 0 ? (
                          <ArrowUpIcon className="h-4 w-4 text-green-600 mr-1" />
                        ) : (
                          <ArrowDownIcon className="h-4 w-4 text-red-600 mr-1" />
                        )}
                        <span
                          className={`text-sm font-medium ${
                            metrics.growthRate >= 0 ? "text-green-600" : "text-red-600"
                          }`}
                        >
                          {Math.abs(metrics.growthRate).toFixed(1)}%
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 ml-1">vs mes anterior</span>
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-blue-500/20 dark:bg-blue-500/10">
                      <CalendarIcon className="h-6 w-6 text-blue-600" />
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Ingresos Totales */}
              <Card className="bg-white dark:bg-[#1a1a1a] border-slate-200 dark:border-slate-700 shadow-lg rounded-2xl">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Ingresos Totales</p>
                      <p className="text-2xl font-bold text-[#212121] dark:text-white">
                        ${metrics.totalRevenue.toLocaleString("es-CL")}
                      </p>
                      <p className="text-xs text-green-600 mt-1">
                        Promedio: ${metrics.averageServiceValue.toLocaleString("es-CL")}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-green-500/20 dark:bg-green-500/10">
                      <DollarSignIcon className="h-6 w-6 text-green-600" />
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Tasa de Completación */}
              <Card className="bg-white dark:bg-[#1a1a1a] border-slate-200 dark:border-slate-700 shadow-lg rounded-2xl">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Tasa Completación</p>
                      <p className="text-2xl font-bold text-[#212121] dark:text-white">
                        {metrics.completionRate.toFixed(1)}%
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge
                          variant="secondary"
                          className="text-xs rounded-full bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-300"
                        >
                          {metrics.completedServices} completados
                        </Badge>
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-purple-500/20 dark:bg-purple-500/10">
                      <CheckCircleIcon className="h-6 w-6 text-purple-600" />
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Satisfacción Cliente */}
              <Card className="bg-white dark:bg-[#1a1a1a] border-slate-200 dark:border-slate-700 shadow-lg rounded-2xl">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Satisfacción Cliente</p>
                      <div className="flex items-center gap-1">
                        <p className="text-2xl font-bold text-[#212121] dark:text-white">
                          {metrics.clientSatisfaction.toFixed(1)}
                        </p>
                        <StarIcon className="h-5 w-5 text-yellow-500 fill-current" />
                      </div>
                      <p className="text-xs text-orange-600 mt-1">{metrics.activeTechnicians} técnicos activos</p>
                    </div>
                    <div className="p-3 rounded-xl bg-yellow-500/20 dark:bg-yellow-500/10">
                      <StarIcon className="h-6 w-6 text-yellow-600" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Estado de Servicios */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card className="bg-white dark:bg-[#1a1a1a] border-slate-200 dark:border-slate-700 shadow-lg rounded-2xl">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Servicios Completados</p>
                      <p className="text-3xl font-bold text-green-600">{metrics.completedServices}</p>
                    </div>
                    <CheckCircleIcon className="h-8 w-8 text-green-600" />
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-white dark:bg-[#1a1a1a] border-slate-200 dark:border-slate-700 shadow-lg rounded-2xl">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Servicios Pendientes</p>
                      <p className="text-3xl font-bold text-orange-600">{metrics.pendingServices}</p>
                    </div>
                    <ClockIcon className="h-8 w-8 text-orange-600" />
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-white dark:bg-[#1a1a1a] border-slate-200 dark:border-slate-700 shadow-lg rounded-2xl">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Servicios Cancelados</p>
                      <p className="text-3xl font-bold text-red-600">{metrics.cancelledServices}</p>
                    </div>
                    <XCircleIcon className="h-8 w-8 text-red-600" />
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Gráfico de Tendencia */}
            <Card className="bg-white dark:bg-[#1a1a1a] border-slate-200 dark:border-slate-700 shadow-lg rounded-2xl">
              <CardHeader>
                <CardTitle className="text-xl font-bold text-[#212121] dark:text-white flex items-center">
                  <ActivityIcon className="mr-3 h-6 w-6" />
                  Tendencia de Servicios (Últimos 12 meses)
                </CardTitle>
                <CardDescription className="text-slate-600 dark:text-slate-400">
                  Evolución mensual de servicios, ingresos y satisfacción
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[400px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trend} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:stroke-slate-600" />
                      <XAxis dataKey="month" stroke="#64748b" className="dark:stroke-slate-400" fontSize={12} />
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
                          if (name === "revenue") {
                            return [`$${value.toLocaleString()}`, "Ingresos"]
                          }
                          if (name === "satisfaction") {
                            return [`${value.toFixed(1)} ⭐`, "Satisfacción"]
                          }
                          return [value, "Servicios"]
                        }}
                      />
                      <Legend />
                      <Line
                        yAxisId="left"
                        type="monotone"
                        dataKey="revenue"
                        stroke="#10b981"
                        name="Ingresos ($)"
                        strokeWidth={3}
                        dot={{ fill: "#10b981", strokeWidth: 2, r: 4 }}
                        activeDot={{ r: 6, stroke: "#10b981", strokeWidth: 2 }}
                      />
                      <Line
                        yAxisId="right"
                        type="monotone"
                        dataKey="services"
                        stroke="#3b82f6"
                        name="Servicios"
                        strokeWidth={2}
                        dot={{ fill: "#3b82f6", strokeWidth: 2, r: 4 }}
                        activeDot={{ r: 6, stroke: "#3b82f6", strokeWidth: 2 }}
                      />
                      <Line
                        yAxisId="right"
                        type="monotone"
                        dataKey="satisfaction"
                        stroke="#f59e0b"
                        name="Satisfacción"
                        strokeWidth={2}
                        dot={{ fill: "#f59e0b", strokeWidth: 2, r: 4 }}
                        activeDot={{ r: 6, stroke: "#f59e0b", strokeWidth: 2 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </>
        )}

        {/* Rankings */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Top Empresas */}
          <Card className="bg-white dark:bg-[#1a1a1a] border-slate-200 dark:border-slate-700 shadow-lg rounded-2xl">
            <CardHeader>
              <CardTitle className="text-xl font-bold text-[#212121] dark:text-white flex items-center">
                <BuildingIcon className="mr-3 h-6 w-6" />
                Top Empresas por Ingresos
              </CardTitle>
              <CardDescription className="text-slate-600 dark:text-slate-400">
                Empresas con mayor facturación en servicios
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
                        <p className="font-bold text-green-600">${company.totalRevenue.toLocaleString("es-CL")}</p>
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
                Técnicos con mejor rendimiento y satisfacción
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
                        <p className="font-bold text-purple-600">${technician.totalRevenue.toLocaleString("es-CL")}</p>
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
      </div>
    </div>
  )
}
