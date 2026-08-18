"use client"

import { useState, useCallback, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  BarChart3,
  Loader2,
  FileText,
  FileSpreadsheet,
} from "lucide-react"
import { toast } from "sonner"
import { getTechnicianAttendance } from "@/actions/attendance"
import { getCompanySchedules } from "@/actions/work-schedules"
import { exportAttendanceToExcel } from "@/lib/export-attendance"
import { format, subDays, startOfWeek, endOfWeek, startOfMonth, endOfMonth } from "date-fns"

interface ReportsPageProps {
  companyId: string
}

export function ReportsPage({ companyId }: ReportsPageProps) {
  const [reportType, setReportType] = useState("daily")
  const [startDate, setStartDate] = useState(format(new Date(), "yyyy-MM-dd"))
  const [endDate, setEndDate] = useState(format(new Date(), "yyyy-MM-dd"))
  const [selectedTech, setSelectedTech] = useState("all")
  const [technicians, setTechnicians] = useState<{ id: string; full_name: string }[]>([])
  const [isLoading, setIsLoading] = useState(false)

  const fetchTechnicians = useCallback(async () => {
    const result = await getCompanySchedules()
    if (result.success && result.data) {
      setTechnicians(result.data.map((item: any) => item.technician))
    }
  }, [])

  useEffect(() => { fetchTechnicians() }, [fetchTechnicians])

  const handleReportTypeChange = (type: string) => {
    setReportType(type)
    const today = new Date()

    switch (type) {
      case "daily":
        setStartDate(format(today, "yyyy-MM-dd"))
        setEndDate(format(today, "yyyy-MM-dd"))
        break
      case "weekly":
        setStartDate(format(startOfWeek(today, { weekStartsOn: 1 }), "yyyy-MM-dd"))
        setEndDate(format(endOfWeek(today, { weekStartsOn: 1 }), "yyyy-MM-dd"))
        break
      case "monthly":
        setStartDate(format(startOfMonth(today), "yyyy-MM-dd"))
        setEndDate(format(endOfMonth(today), "yyyy-MM-dd"))
        break
    }
  }

  const fetchData = async () => {
    setIsLoading(true)
    try {
      let data: { technician: any; summary: any }[] = []

      if (selectedTech === "all") {
        // getAllTechniciansAttendance solo trae un dia puntual (pensada
        // para la vista "hoy" del dashboard) -- para reportes semanales,
        // mensuales o de rango personalizado hay que traer el rango
        // completo por tecnico, igual que en la rama de un solo tecnico.
        for (const tech of technicians) {
          const result = await getTechnicianAttendance(tech.id, startDate, endDate)
          if (result.success && result.data) {
            data.push(...result.data.map((summary) => ({ technician: tech, summary })))
          }
        }
      } else {
        const result = await getTechnicianAttendance(selectedTech, startDate, endDate)
        if (result.success && result.data) {
          const tech = technicians.find((t) => t.id === selectedTech)
          data = result.data.map((summary) => ({
            technician: tech || { id: selectedTech, full_name: "Técnico" },
            summary,
          }))
        }
      }

      return data
    } catch {
      toast.error("Error al obtener datos")
      return []
    } finally {
      setIsLoading(false)
    }
  }

  const handleExportExcel = async () => {
    const data = await fetchData()
    if (data.length === 0) {
      toast.error("No hay datos para exportar")
      return
    }
    const filename = `asistencia_${startDate}${startDate !== endDate ? `_hasta_${endDate}` : ""}`
    await exportAttendanceToExcel(data, filename)
    toast.success("Excel exportado correctamente")
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <BarChart3 className="h-4 w-4" />
            Reportes de Asistencia
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="space-y-2">
              <Label>Tipo de reporte</Label>
              <Select value={reportType} onValueChange={handleReportTypeChange}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Diario</SelectItem>
                  <SelectItem value="weekly">Semanal</SelectItem>
                  <SelectItem value="monthly">Mensual</SelectItem>
                  <SelectItem value="custom">Rango personalizado</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Fecha inicio</Label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>

            {reportType === "custom" && (
              <div className="space-y-2">
                <Label>Fecha término</Label>
                <Input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            )}

            <div className="space-y-2">
              <Label>Técnico</Label>
              <Select value={selectedTech} onValueChange={setSelectedTech}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  {technicians.map((tech) => (
                    <SelectItem key={tech.id} value={tech.id}>
                      {tech.full_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex gap-2">
            <Button
              variant="outline"
              className="rounded-xl gap-2"
              onClick={handleExportExcel}
              disabled={isLoading}
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileSpreadsheet className="h-4 w-4" />
              )}
              Exportar Excel
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
