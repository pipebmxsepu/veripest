"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { AlertTriangle, CheckCircle2, Clock, TrendingUp, MapPin, Camera, QrCode, Activity } from "lucide-react"
import { getAllAnomalies } from "@/actions/verification"
import { AnomalyReviewDialog } from "./anomaly-review-dialog"

const severityColors = {
  low: "bg-blue-500/10 text-blue-500 border-blue-500/50",
  medium: "bg-yellow-500/10 text-yellow-500 border-yellow-500/50",
  high: "bg-orange-500/10 text-orange-500 border-orange-500/50",
  critical: "bg-red-500/10 text-red-500 border-red-500/50",
}

const anomalyTypeLabels = {
  no_gps_movement: "Sin movimiento GPS",
  too_fast_inspection: "Inspección muy rápida",
  missing_photos: "Fotos faltantes",
  out_of_radius: "Fuera del radio",
  invalid_qr: "QR inválido",
  suspicious_pattern: "Patrón sospechoso",
  low_gps_accuracy: "Baja precisión GPS",
  inspection_sequence_anomaly: "Secuencia anómala",
}

const anomalyTypeIcons = {
  no_gps_movement: MapPin,
  too_fast_inspection: Clock,
  missing_photos: Camera,
  out_of_radius: MapPin,
  invalid_qr: QrCode,
  suspicious_pattern: AlertTriangle,
  low_gps_accuracy: Activity,
  inspection_sequence_anomaly: TrendingUp,
}

export function AnomaliesDashboard() {
  const [anomalies, setAnomalies] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState("pending")
  const [severityFilter, setSeverityFilter] = useState("all")
  const [selectedAnomaly, setSelectedAnomaly] = useState<any>(null)
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false)

  useEffect(() => {
    loadAnomalies()
  }, [statusFilter, severityFilter])

  async function loadAnomalies() {
    setLoading(true)
    const result = await getAllAnomalies({
      status: statusFilter === "all" ? undefined : statusFilter,
      severity: severityFilter === "all" ? undefined : severityFilter,
    })

    if (result.success && result.data) {
      setAnomalies(result.data)
    }
    setLoading(false)
  }

  const handleReview = (anomaly: any) => {
    setSelectedAnomaly(anomaly)
    setReviewDialogOpen(true)
  }

  const stats = {
    total: anomalies.length,
    critical: anomalies.filter((a) => a.severity === "critical").length,
    pending: anomalies.filter((a) => a.status === "pending").length,
    resolved: anomalies.filter((a) => a.status === "resolved").length,
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Anomalías</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
          </CardContent>
        </Card>

        <Card className="border-red-500/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-red-500">Críticas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-500">{stats.critical}</div>
          </CardContent>
        </Card>

        <Card className="border-amber-500/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-amber-500">Pendientes</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-500">{stats.pending}</div>
          </CardContent>
        </Card>

        <Card className="border-emerald-500/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-emerald-500">Resueltas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-500">{stats.resolved}</div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-[180px]">
                <SelectValue placeholder="Estado" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los estados</SelectItem>
                <SelectItem value="pending">Pendientes</SelectItem>
                <SelectItem value="reviewed">Revisadas</SelectItem>
                <SelectItem value="resolved">Resueltas</SelectItem>
                <SelectItem value="false_positive">Falso positivo</SelectItem>
              </SelectContent>
            </Select>

            <Select value={severityFilter} onValueChange={setSeverityFilter}>
              <SelectTrigger className="w-full sm:w-[180px]">
                <SelectValue placeholder="Severidad" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas las severidades</SelectItem>
                <SelectItem value="critical">Crítica</SelectItem>
                <SelectItem value="high">Alta</SelectItem>
                <SelectItem value="medium">Media</SelectItem>
                <SelectItem value="low">Baja</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Anomalies List */}
      <div className="space-y-3">
        {loading ? (
          <div className="text-center py-8">Cargando anomalías...</div>
        ) : anomalies.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <CheckCircle2 className="h-12 w-12 text-emerald-500 mb-4" />
              <h3 className="text-lg font-semibold mb-2">Sin anomalías</h3>
              <p className="text-muted-foreground">No se encontraron anomalías con los filtros seleccionados</p>
            </CardContent>
          </Card>
        ) : (
          anomalies.map((anomaly) => {
            const Icon = anomalyTypeIcons[anomaly.anomaly_type as keyof typeof anomalyTypeIcons] || AlertTriangle
            const serviceData = anomaly.service_executions?.scheduled_services

            return (
              <Card key={anomaly.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-4">
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                    <div className="flex items-start gap-3 flex-1">
                      <div className="p-2 bg-muted rounded-lg">
                        <Icon className="h-5 w-5 text-muted-foreground" />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <Badge className={severityColors[anomaly.severity as keyof typeof severityColors]}>
                            {anomaly.severity}
                          </Badge>
                          <Badge variant="outline">{anomaly.status}</Badge>
                          <span className="text-sm text-muted-foreground">
                            {anomalyTypeLabels[anomaly.anomaly_type as keyof typeof anomalyTypeLabels]}
                          </span>
                        </div>

                        <p className="text-sm mb-2">{anomaly.description}</p>

                        <div className="flex flex-col gap-1 text-xs text-muted-foreground">
                          <div>Técnico: {anomaly.technician?.full_name || "N/A"}</div>
                          {serviceData && (
                            <>
                              <div>Cliente: {serviceData.clients?.client_name || "N/A"}</div>
                              <div>Ubicación: {serviceData.client_locations?.location_name || "N/A"}</div>
                            </>
                          )}
                          {anomaly.device_inspections && (
                            <div>
                              Dispositivo: #{anomaly.device_inspections.device_number} -{" "}
                              {anomaly.device_inspections.device_type}
                            </div>
                          )}
                          <div>Detectado: {new Date(anomaly.detected_at).toLocaleString("es-CL")}</div>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      {anomaly.status === "pending" && (
                        <Button size="sm" onClick={() => handleReview(anomaly)}>
                          Revisar
                        </Button>
                      )}
                      {anomaly.reviewed_at && (
                        <div className="text-xs text-muted-foreground">
                          Revisado: {new Date(anomaly.reviewed_at).toLocaleDateString("es-CL")}
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })
        )}
      </div>

      {/* Review Dialog */}
      {selectedAnomaly && (
        <AnomalyReviewDialog
          open={reviewDialogOpen}
          onOpenChange={setReviewDialogOpen}
          anomaly={selectedAnomaly}
          onReviewed={() => {
            setReviewDialogOpen(false)
            loadAnomalies()
          }}
        />
      )}
    </div>
  )
}
