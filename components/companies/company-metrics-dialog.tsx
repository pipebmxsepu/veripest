"use client"

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Card, CardContent } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { DollarSignIcon, ActivityIcon, StarIcon, UsersIcon, TrendingUpIcon, CheckCircleIcon } from "lucide-react"
import type { CompanyMetrics } from "@/actions/company-metrics"

interface CompanyMetricsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  metrics: CompanyMetrics | null
  loading: boolean
}

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", minimumFractionDigits: 0 }).format(amount)

export function CompanyMetricsDialog({ open, onOpenChange, metrics, loading }: CompanyMetricsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader className="pb-4 border-b border-border px-6 pt-6">
          <DialogTitle className="text-xl font-bold flex items-center gap-2">
            <ActivityIcon className="h-5 w-5" /> Métricas — {metrics?.company_name || "..."}
          </DialogTitle>
          <DialogDescription>Rendimiento financiero y operacional</DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {loading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">Cargando métricas...</p>
            </div>
          ) : !metrics ? (
            <p className="text-center text-sm text-muted-foreground py-12">No hay datos disponibles</p>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <Card className="bg-gradient-to-br from-emerald-50 to-emerald-100 dark:from-emerald-950/50 dark:to-emerald-900/50 border-emerald-200 dark:border-emerald-800">
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-xs font-medium text-emerald-700 dark:text-emerald-200">Ingresos Totales</p>
                      <DollarSignIcon className="h-4 w-4 text-emerald-600" />
                    </div>
                    <p className="text-lg font-bold text-emerald-900 dark:text-emerald-100">{formatCurrency(metrics.total_revenue)}</p>
                  </CardContent>
                </Card>
                <Card className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950/50 dark:to-blue-900/50 border-blue-200 dark:border-blue-800">
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-xs font-medium text-blue-700 dark:text-blue-200">Servicios</p>
                      <ActivityIcon className="h-4 w-4 text-blue-600" />
                    </div>
                    <p className="text-lg font-bold text-blue-900 dark:text-blue-100">{metrics.total_services}</p>
                  </CardContent>
                </Card>
                <Card className="bg-gradient-to-br from-yellow-50 to-yellow-100 dark:from-yellow-950/50 dark:to-yellow-900/50 border-yellow-200 dark:border-yellow-800">
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-xs font-medium text-yellow-700 dark:text-yellow-200">Satisfacción</p>
                      <StarIcon className="h-4 w-4 text-yellow-600" />
                    </div>
                    <p className="text-lg font-bold text-yellow-900 dark:text-yellow-100">
                      {metrics.average_rating > 0 ? metrics.average_rating.toFixed(1) : "N/A"}
                    </p>
                  </CardContent>
                </Card>
                <Card className="bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-950/50 dark:to-purple-900/50 border-purple-200 dark:border-purple-800">
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-xs font-medium text-purple-700 dark:text-purple-200">Técnicos</p>
                      <UsersIcon className="h-4 w-4 text-purple-600" />
                    </div>
                    <p className="text-lg font-bold text-purple-900 dark:text-purple-100">{metrics.active_technicians}</p>
                  </CardContent>
                </Card>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Progreso de servicios</span>
                  <span>{metrics.completed_services}/{metrics.total_services}</span>
                </div>
                <Progress value={metrics.completion_rate} className="h-2" />
              </div>

              {metrics.monthly_trends.length > 0 && (
                <Card>
                  <CardContent className="p-4">
                    <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                      <TrendingUpIcon className="h-4 w-4" /> Tendencia Mensual
                    </h4>
                    <div className="space-y-2">
                      {metrics.monthly_trends.map((trend) => (
                        <div key={trend.month} className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground capitalize">{trend.month}</span>
                          <div className="flex items-center gap-4">
                            <span>{trend.services} servicios</span>
                            <span className="font-medium">{formatCurrency(trend.revenue)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {metrics.top_technicians.length > 0 && (
                <Card>
                  <CardContent className="p-4">
                    <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                      <UsersIcon className="h-4 w-4" /> Mejores Técnicos
                    </h4>
                    <div className="space-y-2">
                      {metrics.top_technicians.map((tech) => (
                        <div key={tech.technician_name} className="flex items-center justify-between text-xs">
                          <span className="font-medium">{tech.technician_name}</span>
                          <div className="flex items-center gap-3 text-muted-foreground">
                            <span>{tech.services_completed} servicios</span>
                            <span className="flex items-center gap-1">
                              <StarIcon className="h-3 w-3 text-yellow-500" />
                              {tech.average_rating > 0 ? tech.average_rating.toFixed(1) : "N/A"}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
