"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  FileTextIcon,
  PlusIcon,
  SearchIcon,
  ClockIcon,
  BarChart3Icon,
  TrendingUpIcon,
  UsersIcon,
  DollarSignIcon,
  PlayIcon,
  EditIcon,
  TrashIcon,
  MailIcon,
  SettingsIcon,
  EyeIcon,
  RefreshCwIcon,
  FilterIcon,
} from "lucide-react"
import { useToast } from "@/components/ui/use-toast"
import {
  obtenerMetricasReportes,
  obtenerReportesPersonalizados,
  obtenerReportesProgramados,
  obtenerHistorialReportes,
  crearReportePersonalizado,
  eliminarReportePersonalizado,
  crearReporteProgramado,
  eliminarReporteProgramado,
  ejecutarReporte,
} from "@/actions/reports"
import type {
  CustomReport,
  ScheduledReport,
  ReportHistory,
  ReportMetrics,
  CreateReportData,
  CreateScheduledReportData,
} from "@/types/reports"

export default function ReportsPage() {
  const [metrics, setMetrics] = useState<ReportMetrics>({
    totalReports: 0,
    scheduledReports: 0,
    sentToday: 0,
    avgExecutionTime: 0,
  })
  const [customReports, setCustomReports] = useState<CustomReport[]>([])
  const [scheduledReports, setScheduledReports] = useState<ScheduledReport[]>([])
  const [reportHistory, setReportHistory] = useState<ReportHistory[]>([])
  const [loading, setLoading] = useState(true)

  // Estados de filtros y búsqueda
  const [searchTerm, setSearchTerm] = useState("")
  const [reportTypeFilter, setReportTypeFilter] = useState("all")
  const [statusFilter, setStatusFilter] = useState("all")

  const [isCreateReportOpen, setIsCreateReportOpen] = useState(false)
  const [isCreateScheduleOpen, setIsCreateScheduleOpen] = useState(false)
  const [editingReport, setEditingReport] = useState<CustomReport | null>(null)
  const [createScheduleOpen, setCreateScheduleOpen] = useState(false)
  const [createReportOpen, setCreateReportOpen] = useState(false)
  const [executionResult, setExecutionResult] = useState<any>(null)
  const [isExecutionOpen, setIsExecutionOpen] = useState(false)

  // Estados de formularios
  const [newReport, setNewReport] = useState<CreateReportData>({
    name: "",
    description: "",
    report_type: "financial",
    query_config: {
      tables: [],
      metrics: [],
      groupBy: "month",
      dateRange: "last_30_days",
    },
    chart_config: {
      type: "line",
      title: "",
      colors: ["#3b82f6", "#10b981", "#f59e0b"],
    },
    is_public: false,
  })

  const [newSchedule, setNewSchedule] = useState<CreateScheduledReportData>({
    report_id: "",
    name: "",
    schedule_type: "weekly",
    schedule_config: {
      day_of_week: 1,
      hour: 9,
      timezone: "America/Santiago",
    },
    recipients: [],
  })

  const { toast } = useToast()

  // Cargar datos iniciales
  useEffect(() => {
    cargarDatos()
  }, [])

  const cargarDatos = async () => {
    setLoading(true)
    try {
      const [metricsData, reportsData, scheduledData, historyData] = await Promise.all([
        obtenerMetricasReportes(),
        obtenerReportesPersonalizados(),
        obtenerReportesProgramados(),
        obtenerHistorialReportes(20),
      ])

      setMetrics(metricsData)
      setCustomReports(reportsData)
      setScheduledReports(scheduledData)
      setReportHistory(historyData)
    } catch (error) {
      console.error("Error cargando datos:", error)
      toast({
        title: "Error",
        description: "Error al cargar los datos de reportes",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  // Filtrar reportes
  const filteredReports = customReports.filter((report) => {
    const matchesSearch =
      report.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      report.description?.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesType = reportTypeFilter === "all" || report.report_type === reportTypeFilter
    return matchesSearch && matchesType
  })

  // Crear reporte
  const handleCreateReport = async () => {
    try {
      const result = await crearReportePersonalizado(newReport)
      if (result.success) {
        toast({
          title: "Éxito",
          description: "Reporte creado exitosamente",
        })
        setCreateReportOpen(false)
        setNewReport({
          name: "",
          description: "",
          report_type: "financial",
          query_config: {
            tables: [],
            metrics: [],
            groupBy: "month",
            dateRange: "last_30_days",
          },
          chart_config: {
            type: "line",
            title: "",
            colors: ["#3b82f6", "#10b981", "#f59e0b"],
          },
          is_public: false,
        })
        cargarDatos()
      } else {
        toast({
          title: "Error",
          description: result.error || "Error al crear reporte",
          variant: "destructive",
        })
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Error al crear reporte",
        variant: "destructive",
      })
    }
  }

  // Eliminar reporte
  const handleDeleteReport = async (id: string) => {
    try {
      const result = await eliminarReportePersonalizado(id)
      if (result.success) {
        toast({
          title: "Éxito",
          description: "Reporte eliminado exitosamente",
        })
        cargarDatos()
      } else {
        toast({
          title: "Error",
          description: result.error || "Error al eliminar reporte",
          variant: "destructive",
        })
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Error al eliminar reporte",
        variant: "destructive",
      })
    }
  }

  // Ejecutar reporte
  const handleExecuteReport = async (reportId: string) => {
    try {
      const result = await ejecutarReporte(reportId)
      if (result.success) {
        setExecutionResult(result.data)
        setIsExecutionOpen(true)
        toast({
          title: "Éxito",
          description: "Reporte ejecutado exitosamente",
        })
      } else {
        toast({
          title: "Error",
          description: result.error || "Error al ejecutar reporte",
          variant: "destructive",
        })
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Error al ejecutar reporte",
        variant: "destructive",
      })
    }
  }

  // Crear programación
  const handleCreateSchedule = async () => {
    try {
      const result = await crearReporteProgramado(newSchedule)
      if (result.success) {
        toast({
          title: "Éxito",
          description: "Programación creada exitosamente",
        })
        setCreateScheduleOpen(false)
        setNewSchedule({
          report_id: "",
          name: "",
          schedule_type: "weekly",
          schedule_config: {
            day_of_week: 1,
            hour: 9,
            timezone: "America/Santiago",
          },
          recipients: [],
        })
        cargarDatos()
      } else {
        toast({
          title: "Error",
          description: result.error || "Error al crear programación",
          variant: "destructive",
        })
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Error al crear programación",
        variant: "destructive",
      })
    }
  }

  const getReportTypeIcon = (type: string) => {
    switch (type) {
      case "financial":
        return <DollarSignIcon className="h-4 w-4" />
      case "operational":
        return <BarChart3Icon className="h-4 w-4" />
      case "user_activity":
        return <UsersIcon className="h-4 w-4" />
      case "support":
        return <FileTextIcon className="h-4 w-4" />
      default:
        return <FileTextIcon className="h-4 w-4" />
    }
  }

  const getReportTypeBadge = (type: string) => {
    const colors = {
      financial: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300",
      operational: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
      user_activity: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300",
      support: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300",
      custom: "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300",
    }
    return colors[type as keyof typeof colors] || colors.custom
  }

  const getScheduleTypeBadge = (type: string) => {
    const colors = {
      daily: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
      weekly: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
      monthly: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300",
      quarterly: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300",
    }
    return colors[type as keyof typeof colors] || "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300"
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "sent":
        return (
          <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800">
            Enviado
          </Badge>
        )
      case "failed":
        return (
          <Badge className="bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300 border-red-200 dark:border-red-800">
            Fallido
          </Badge>
        )
      case "pending":
        return (
          <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 border-amber-200 dark:border-amber-800">
            Pendiente
          </Badge>
        )
      default:
        return (
          <Badge variant="secondary" className="dark:bg-slate-800 dark:text-slate-300">
            {status}
          </Badge>
        )
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="relative">
            <div className="w-12 h-12 border-4 border-border border-t-foreground rounded-full animate-spin mx-auto"></div>
          </div>
          <div className="space-y-2">
            <h3 className="text-lg font-medium text-foreground">Cargando reportes...</h3>
            <p className="text-sm text-muted-foreground">Obteniendo información del sistema</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header con gradiente */}
      <div className="relative bg-gradient-to-br from-foreground via-muted to-card text-white">
        <div className="absolute inset-0 bg-gradient-to-r from-blue-600/10 via-purple-600/10 to-emerald-600/10" />
        <div className="relative px-6 py-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-gradient-to-br from-foreground to-muted shadow-lg">
                <BarChart3Icon className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-white">Reportes y Analytics</h1>
                <p className="text-slate-300">Generación y análisis de reportes avanzados del sistema</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                onClick={cargarDatos}
                className="bg-white/10 border-white/20 text-white hover:bg-white/20 backdrop-blur-sm"
              >
                <RefreshCwIcon className="mr-2 h-4 w-4" />
                Actualizar
              </Button>

              <Dialog open={createScheduleOpen} onOpenChange={setCreateScheduleOpen}>
                <DialogTrigger asChild>
                  <Button
                    variant="outline"
                    className="bg-white/10 border-white/20 text-white hover:bg-white/20 backdrop-blur-sm"
                  >
                    <ClockIcon className="mr-2 h-4 w-4" />
                    Programar
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-md bg-card border-border">
                  <DialogHeader>
                    <DialogTitle className="text-foreground">Programar Reporte</DialogTitle>
                    <DialogDescription className="text-muted-foreground">
                      Configura el envío automático de reportes
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor="schedule-report" className="text-foreground">
                        Reporte
                      </Label>
                      <Select
                        value={newSchedule.report_id}
                        onValueChange={(value) => setNewSchedule({ ...newSchedule, report_id: value })}
                      >
                        <SelectTrigger className="bg-background border-border">
                          <SelectValue placeholder="Seleccionar reporte" />
                        </SelectTrigger>
                        <SelectContent className="bg-card border-border">
                          {customReports.map((report) => (
                            <SelectItem
                              key={report.id}
                              value={report.id}
                              className="text-foreground hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              {report.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="schedule-name" className="text-foreground">
                        Nombre de la programación
                      </Label>
                      <Input
                        id="schedule-name"
                        value={newSchedule.name}
                        onChange={(e) => setNewSchedule({ ...newSchedule, name: e.target.value })}
                        placeholder="Ej: Reporte semanal de ingresos"
                        className="bg-background border-border text-foreground"
                      />
                    </div>
                    <div>
                      <Label htmlFor="schedule-type" className="text-foreground">
                        Frecuencia
                      </Label>
                      <Select
                        value={newSchedule.schedule_type}
                        onValueChange={(value: any) => setNewSchedule({ ...newSchedule, schedule_type: value })}
                      >
                        <SelectTrigger className="bg-background border-border">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-card border-border">
                          <SelectItem
                            value="daily"
                            className="text-foreground hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            Diario
                          </SelectItem>
                          <SelectItem
                            value="weekly"
                            className="text-foreground hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            Semanal
                          </SelectItem>
                          <SelectItem
                            value="monthly"
                            className="text-foreground hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            Mensual
                          </SelectItem>
                          <SelectItem
                            value="quarterly"
                            className="text-foreground hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            Trimestral
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="recipients" className="text-foreground">
                        Destinatarios (separados por coma)
                      </Label>
                      <Input
                        id="recipients"
                        value={newSchedule.recipients.join(", ")}
                        onChange={(e) =>
                          setNewSchedule({
                            ...newSchedule,
                            recipients: e.target.value
                              .split(",")
                              .map((email) => email.trim())
                              .filter(Boolean),
                          })
                        }
                        placeholder="email1@ejemplo.com, email2@ejemplo.com"
                        className="bg-background border-border text-foreground"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="outline"
                        onClick={() => setCreateScheduleOpen(false)}
                        className="border-border text-foreground hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Cancelar
                      </Button>
                      <Button
                        onClick={handleCreateSchedule}
                        disabled={!newSchedule.report_id || !newSchedule.name}
                        className="bg-primary text-primary-foreground hover:bg-primary/90"
                      >
                        Crear Programación
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>

              <Dialog open={createReportOpen} onOpenChange={setCreateReportOpen}>
                <DialogTrigger asChild>
                  <Button className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold shadow-lg hover:shadow-xl transition-all duration-300">
                    <PlusIcon className="mr-2 h-4 w-4" />
                    Nuevo Reporte
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl bg-card border-border">
                  <DialogHeader>
                    <DialogTitle className="text-foreground">Crear Nuevo Reporte</DialogTitle>
                    <DialogDescription className="text-muted-foreground">
                      Configura un nuevo reporte personalizado
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="report-name" className="text-foreground">
                          Nombre del reporte
                        </Label>
                        <Input
                          id="report-name"
                          value={newReport.name}
                          onChange={(e) => setNewReport({ ...newReport, name: e.target.value })}
                          placeholder="Ej: Análisis de ingresos mensuales"
                          className="bg-background border-border text-foreground"
                        />
                      </div>
                      <div>
                        <Label htmlFor="report-type" className="text-foreground">
                          Tipo de reporte
                        </Label>
                        <Select
                          value={newReport.report_type}
                          onValueChange={(value: any) => setNewReport({ ...newReport, report_type: value })}
                        >
                          <SelectTrigger className="bg-background border-border">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="bg-card border-border">
                            <SelectItem
                              value="financial"
                              className="text-foreground hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              Financiero
                            </SelectItem>
                            <SelectItem
                              value="operational"
                              className="text-foreground hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              Operacional
                            </SelectItem>
                            <SelectItem
                              value="user_activity"
                              className="text-foreground hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              Actividad de Usuarios
                            </SelectItem>
                            <SelectItem
                              value="support"
                              className="text-foreground hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              Soporte
                            </SelectItem>
                            <SelectItem
                              value="custom"
                              className="text-foreground hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              Personalizado
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div>
                      <Label htmlFor="report-description" className="text-foreground">
                        Descripción
                      </Label>
                      <Input
                        id="report-description"
                        value={newReport.description}
                        onChange={(e) => setNewReport({ ...newReport, description: e.target.value })}
                        placeholder="Descripción del reporte..."
                        className="bg-background border-border text-foreground"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="chart-type" className="text-foreground">
                          Tipo de gráfico
                        </Label>
                        <Select
                          value={newReport.chart_config?.type}
                          onValueChange={(value: any) =>
                            setNewReport({
                              ...newReport,
                              chart_config: { ...newReport.chart_config!, type: value },
                            })
                          }
                        >
                          <SelectTrigger className="bg-background border-border">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="bg-card border-border">
                            <SelectItem
                              value="line"
                              className="text-foreground hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              Líneas
                            </SelectItem>
                            <SelectItem
                              value="bar"
                              className="text-foreground hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              Barras
                            </SelectItem>
                            <SelectItem
                              value="pie"
                              className="text-foreground hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              Circular
                            </SelectItem>
                            <SelectItem
                              value="area"
                              className="text-foreground hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              Área
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor="date-range" className="text-foreground">
                          Período
                        </Label>
                        <Select
                          value={newReport.query_config.dateRange}
                          onValueChange={(value) =>
                            setNewReport({
                              ...newReport,
                              query_config: { ...newReport.query_config, dateRange: value },
                            })
                          }
                        >
                          <SelectTrigger className="bg-background border-border">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="bg-card border-border">
                            <SelectItem
                              value="last_7_days"
                              className="text-foreground hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              Últimos 7 días
                            </SelectItem>
                            <SelectItem
                              value="last_30_days"
                              className="text-foreground hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              Últimos 30 días
                            </SelectItem>
                            <SelectItem
                              value="last_90_days"
                              className="text-foreground hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              Últimos 90 días
                            </SelectItem>
                            <SelectItem
                              value="last_year"
                              className="text-foreground hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              Último año
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="outline"
                        onClick={() => setCreateReportOpen(false)}
                        className="border-border text-foreground hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Cancelar
                      </Button>
                      <Button
                        onClick={handleCreateReport}
                        disabled={!newReport.name}
                        className="bg-primary text-primary-foreground hover:bg-primary/90"
                      >
                        Crear Reporte
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-6 space-y-8">
          {/* Métricas */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <Card className="bg-card border-border hover:shadow-lg transition-all duration-200">
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Total Reportes</p>
                    <p className="text-xl font-bold text-foreground">{metrics.totalReports}</p>
                  </div>
                  <div className="p-2 rounded-xl bg-blue-500/20 flex-shrink-0">
                    <FileTextIcon className="h-4 w-4 text-blue-600 dark:text-blue-300" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-card border-border hover:shadow-lg transition-all duration-200">
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Programados</p>
                    <p className="text-xl font-bold text-foreground">{metrics.scheduledReports}</p>
                  </div>
                  <div className="p-2 rounded-xl bg-emerald-500/20 flex-shrink-0">
                    <ClockIcon className="h-4 w-4 text-emerald-600 dark:text-emerald-300" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-card border-border hover:shadow-lg transition-all duration-200">
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Enviados Hoy</p>
                    <p className="text-xl font-bold text-foreground">{metrics.sentToday}</p>
                  </div>
                  <div className="p-2 rounded-xl bg-purple-500/20 flex-shrink-0">
                    <MailIcon className="h-4 w-4 text-purple-600 dark:text-purple-300" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-card border-border hover:shadow-lg transition-all duration-200">
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Tiempo Promedio</p>
                    <p className="text-xl font-bold text-foreground">{metrics.avgExecutionTime}s</p>
                  </div>
                  <div className="p-2 rounded-xl bg-orange-500/20 flex-shrink-0">
                    <TrendingUpIcon className="h-4 w-4 text-orange-600 dark:text-orange-300" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Contenido Principal */}
          <Tabs defaultValue="reports" className="space-y-6">
            <TabsList className="grid w-full grid-cols-3 bg-card border border-border">
              <TabsTrigger
                value="reports"
                className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-foreground"
              >
                Reportes Personalizados
              </TabsTrigger>
              <TabsTrigger
                value="scheduled"
                className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-foreground"
              >
                Reportes Programados
              </TabsTrigger>
              <TabsTrigger
                value="history"
                className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-foreground"
              >
                Historial
              </TabsTrigger>
            </TabsList>

            {/* Tab: Reportes Personalizados */}
            <TabsContent value="reports" className="space-y-6">
              {/* Filtros */}
              <Card className="bg-card border-border">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-medium text-foreground flex items-center">
                    <FilterIcon className="mr-2 h-4 w-4" />
                    Filtros y Búsqueda
                  </CardTitle>
                  <CardDescription className="text-sm text-muted-foreground">
                    Filtra y busca reportes personalizados
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="relative flex-1">
                      <SearchIcon className="absolute left-2.5 top-1/2 transform -translate-y-1/2 text-muted-foreground h-3.5 w-3.5" />
                      <Input
                        placeholder="Buscar..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-8 pr-3 py-1.5 h-8 rounded-md bg-background border-input text-sm w-full"
                      />
                    </div>

                    <Select value={reportTypeFilter} onValueChange={setReportTypeFilter}>
                      <SelectTrigger className="rounded-md bg-background border-input h-8 text-sm w-full sm:w-32">
                        <FilterIcon className="h-3.5 w-3.5 mr-1.5" />
                        <SelectValue placeholder="Tipo" />
                      </SelectTrigger>
                      <SelectContent className="rounded-md bg-background border shadow-md">
                        <SelectItem value="all">Todos</SelectItem>
                        <SelectItem value="financial">Financiero</SelectItem>
                        <SelectItem value="operational">Operacional</SelectItem>
                        <SelectItem value="user_activity">Actividad de Usuarios</SelectItem>
                        <SelectItem value="support">Soporte</SelectItem>
                        <SelectItem value="custom">Personalizado</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </CardContent>
              </Card>

              {/* Lista de Reportes */}
              <Card className="bg-card border-border">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-medium text-foreground">Reportes Personalizados</CardTitle>
                  <CardDescription className="text-sm text-muted-foreground">
                    Gestiona y ejecuta tus reportes personalizados
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-0">
                  {filteredReports.length === 0 ? (
                    <div className="text-center py-8">
                      <FileTextIcon className="mx-auto h-12 w-12 text-muted-foreground mb-3" />
                      <h3 className="text-base font-semibold text-foreground mb-2">No hay reportes</h3>
                      <p className="text-sm text-muted-foreground">
                        {searchTerm || reportTypeFilter !== "all"
                          ? "No se encontraron reportes con los filtros aplicados."
                          : "Crea tu primer reporte personalizado para comenzar."}
                      </p>
                      {!searchTerm && reportTypeFilter === "all" && (
                        <Button
                          onClick={() => setCreateReportOpen(true)}
                          className="bg-primary text-primary-foreground hover:bg-primary/90"
                        >
                          <PlusIcon className="mr-2 h-4 w-4" />
                          Crear Primer Reporte
                        </Button>
                      )}
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow className="border-b border-border">
                          <TableHead className="text-foreground font-semibold px-3 py-2">Reporte</TableHead>
                          <TableHead className="text-foreground font-semibold px-3 py-2">Tipo</TableHead>
                          <TableHead className="text-foreground font-semibold px-3 py-2">Descripción</TableHead>
                          <TableHead className="text-foreground font-semibold px-3 py-2">Visibilidad</TableHead>
                          <TableHead className="text-foreground font-semibold px-3 py-2">Creado</TableHead>
                          <TableHead className="text-right text-foreground font-semibold px-3 py-2">Acciones</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredReports.map((report) => (
                          <TableRow
                            key={report.id}
                            className="border-b border-slate-100 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                          >
                            <TableCell className="px-3 py-2">
                              <div className="flex items-center gap-2">
                                {getReportTypeIcon(report.report_type)}
                                {report.name}
                              </div>
                            </TableCell>
                            <TableCell className="px-3 py-2">
                              <Badge className={`rounded-full ${getReportTypeBadge(report.report_type)}`}>
                                {report.report_type === "financial"
                                  ? "Financiero"
                                  : report.report_type === "operational"
                                    ? "Operacional"
                                    : report.report_type === "user_activity"
                                      ? "Usuarios"
                                      : report.report_type === "support"
                                        ? "Soporte"
                                        : "Personalizado"}
                              </Badge>
                            </TableCell>
                            <TableCell className="max-w-[200px] truncate text-muted-foreground px-3 py-2">
                              {report.description}
                            </TableCell>
                            <TableCell className="px-3 py-2">
                              <Badge
                                variant={report.is_public ? "default" : "secondary"}
                                className="dark:bg-slate-800 dark:text-slate-300"
                              >
                                {report.is_public ? "Público" : "Privado"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-muted-foreground px-3 py-2">
                              {new Date(report.created_at).toLocaleDateString("es-CL")}
                            </TableCell>
                            <TableCell className="text-right px-3 py-2">
                              <div className="flex items-center justify-end gap-2">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleExecuteReport(report.id)}
                                  className="h-8 w-8 p-0 hover:bg-emerald-100 dark:hover:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400"
                                >
                                  <PlayIcon className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setEditingReport(report)}
                                  className="h-8 w-8 p-0 hover:bg-blue-100 dark:hover:bg-blue-900/30 text-blue-600 dark:text-blue-400"
                                >
                                  <EditIcon className="h-4 w-4" />
                                </Button>
                                <AlertDialog>
                                  <AlertDialogTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="h-8 w-8 p-0 hover:bg-red-100 dark:hover:bg-red-900/30 text-red-600 dark:text-red-400"
                                    >
                                      <TrashIcon className="h-4 w-4" />
                                    </Button>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent className="bg-card border-border">
                                    <AlertDialogHeader>
                                      <AlertDialogTitle className="text-foreground">
                                        ¿Eliminar reporte?
                                      </AlertDialogTitle>
                                      <AlertDialogDescription className="text-muted-foreground">
                                        Esta acción no se puede deshacer. El reporte "{report.name}" será eliminado
                                        permanentemente.
                                      </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                      <AlertDialogCancel className="border-border text-foreground hover:bg-slate-100 dark:hover:bg-slate-800">
                                        Cancelar
                                      </AlertDialogCancel>
                                      <AlertDialogAction
                                        onClick={() => handleDeleteReport(report.id)}
                                        className="bg-red-600 hover:bg-red-700 text-white"
                                      >
                                        Eliminar
                                      </AlertDialogAction>
                                    </AlertDialogFooter>
                                  </AlertDialogContent>
                                </AlertDialog>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Tab: Reportes Programados */}
            <TabsContent value="scheduled" className="space-y-6">
              <Card className="bg-card border-border">
                <CardHeader>
                  <CardTitle className="text-foreground">Reportes Programados</CardTitle>
                  <CardDescription className="text-muted-foreground">
                    Reportes configurados para envío automático
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {scheduledReports.length === 0 ? (
                    <div className="text-center py-8">
                      <ClockIcon className="mx-auto h-16 w-16 text-muted-foreground mb-4" />
                      <h3 className="text-lg font-medium text-foreground mb-2">No hay reportes programados</h3>
                      <p className="text-muted-foreground mb-4">Programa reportes para envío automático por email</p>
                      <Button
                        onClick={() => setCreateScheduleOpen(true)}
                        className="bg-primary text-primary-foreground hover:bg-primary/90"
                      >
                        <PlusIcon className="mr-2 h-4 w-4" />
                        Programar Primer Reporte
                      </Button>
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow className="border-border hover:bg-slate-50 dark:hover:bg-slate-800/50">
                          <TableHead className="text-foreground">Nombre</TableHead>
                          <TableHead className="text-foreground">Reporte</TableHead>
                          <TableHead className="text-foreground">Frecuencia</TableHead>
                          <TableHead className="text-foreground">Próximo Envío</TableHead>
                          <TableHead className="text-foreground">Estado</TableHead>
                          <TableHead className="text-right text-foreground">Acciones</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {scheduledReports.map((schedule) => (
                          <TableRow
                            key={schedule.id}
                            className="border-border hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                          >
                            <TableCell className="font-medium text-foreground">{schedule.name}</TableCell>
                            <TableCell className="text-muted-foreground">
                              {schedule.report?.name || "Reporte eliminado"}
                            </TableCell>
                            <TableCell>
                              <Badge className={getScheduleTypeBadge(schedule.schedule_type)}>
                                {schedule.schedule_type === "daily"
                                  ? "Diario"
                                  : schedule.schedule_type === "weekly"
                                    ? "Semanal"
                                    : schedule.schedule_type === "monthly"
                                      ? "Mensual"
                                      : "Trimestral"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {schedule.next_send_at
                                ? new Date(schedule.next_send_at).toLocaleDateString("es-CL")
                                : "No programado"}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={schedule.is_active ? "default" : "secondary"}
                                className="dark:bg-slate-800 dark:text-slate-300"
                              >
                                {schedule.is_active ? "Activo" : "Inactivo"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex items-center justify-end gap-2">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-8 w-8 p-0 hover:bg-blue-100 dark:hover:bg-blue-900/30 text-blue-600 dark:text-blue-400"
                                >
                                  <SettingsIcon className="h-4 w-4" />
                                </Button>
                                <AlertDialog>
                                  <AlertDialogTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="h-8 w-8 p-0 hover:bg-red-100 dark:hover:bg-red-900/30 text-red-600 dark:text-red-400"
                                    >
                                      <TrashIcon className="h-4 w-4" />
                                    </Button>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent className="bg-card border-border">
                                    <AlertDialogHeader>
                                      <AlertDialogTitle className="text-foreground">
                                        ¿Eliminar programación?
                                      </AlertDialogTitle>
                                      <AlertDialogDescription className="text-muted-foreground">
                                        Esta acción no se puede deshacer. La programación "{schedule.name}" será
                                        eliminada permanentemente.
                                      </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                      <AlertDialogCancel className="border-border text-foreground hover:bg-slate-100 dark:hover:bg-slate-800">
                                        Cancelar
                                      </AlertDialogCancel>
                                      <AlertDialogAction
                                        onClick={() => eliminarReporteProgramado(schedule.id)}
                                        className="bg-red-600 hover:bg-red-700 text-white"
                                      >
                                        Eliminar
                                      </AlertDialogAction>
                                    </AlertDialogFooter>
                                  </AlertDialogContent>
                                </AlertDialog>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Tab: Historial */}
            <TabsContent value="history" className="space-y-6">
              <Card className="bg-card border-border">
                <CardHeader>
                  <CardTitle className="text-foreground">Historial de Reportes</CardTitle>
                  <CardDescription className="text-muted-foreground">
                    Registro de reportes enviados y ejecutados
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {reportHistory.length === 0 ? (
                    <div className="text-center py-8">
                      <FileTextIcon className="mx-auto h-16 w-16 text-muted-foreground mb-4" />
                      <h3 className="text-lg font-medium text-foreground mb-2">No hay historial</h3>
                      <p className="text-muted-foreground">El historial de reportes enviados aparecerá aquí</p>
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow className="border-border hover:bg-slate-50 dark:hover:bg-slate-800/50">
                          <TableHead className="text-foreground">Reporte</TableHead>
                          <TableHead className="text-foreground">Destinatarios</TableHead>
                          <TableHead className="text-foreground">Estado</TableHead>
                          <TableHead className="text-foreground">Fecha de Envío</TableHead>
                          <TableHead className="text-right text-foreground">Acciones</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {reportHistory.map((history) => (
                          <TableRow
                            key={history.id}
                            className="border-border hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                          >
                            <TableCell className="font-medium text-foreground">
                              {history.report?.name || "Reporte eliminado"}
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap gap-1">
                                {history.sent_to.slice(0, 2).map((email, index) => (
                                  <Badge
                                    key={index}
                                    variant="outline"
                                    className="text-xs border-border text-muted-foreground"
                                  >
                                    {email}
                                  </Badge>
                                ))}
                                {history.sent_to.length > 2 && (
                                  <Badge
                                    variant="outline"
                                    className="text-xs border-border text-muted-foreground"
                                  >
                                    +{history.sent_to.length - 2} más
                                  </Badge>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>{getStatusBadge(history.status)}</TableCell>
                            <TableCell className="text-muted-foreground">
                              {new Date(history.sent_at).toLocaleString("es-CL")}
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0 hover:bg-blue-100 dark:hover:bg-blue-900/30 text-blue-600 dark:text-blue-400"
                              >
                                <EyeIcon className="h-4 w-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      <Dialog open={isExecutionOpen} onOpenChange={setIsExecutionOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{executionResult?.reportName || "Resultado del reporte"}</DialogTitle>
            <DialogDescription>
              Ejecutado el{" "}
              {executionResult?.executedAt
                ? new Date(executionResult.executedAt).toLocaleString("es-CL")
                : ""}
              {executionResult?.summary?.executionTime && ` · ${executionResult.summary.executionTime}`}
            </DialogDescription>
          </DialogHeader>

          {executionResult && (
            <Table>
              <TableBody>
                {(executionResult.data as Array<Record<string, any>>).map((row, idx) => {
                  const entries = Object.entries(row).filter(([key]) => key !== "tipo")
                  const [label, value] = entries
                  const isCurrency = row.tipo === "ingreso" || row.tipo === "gasto" || row.tipo === "positivo" || row.tipo === "negativo"
                  return (
                    <TableRow key={idx}>
                      <TableCell className="text-muted-foreground">{String(label?.[1])}</TableCell>
                      <TableCell className="text-right font-medium">
                        {typeof value?.[1] === "number"
                          ? isCurrency
                            ? value[1].toLocaleString("es-CL", { style: "currency", currency: "CLP" })
                            : value[1].toLocaleString("es-CL")
                          : String(value?.[1])}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
