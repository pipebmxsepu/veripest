"use client"

import { useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Clock,
  Users,
  Coffee,
  FileCheck,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  MapPin,
} from "lucide-react"
import { getAllTechniciansAttendance } from "@/actions/attendance"
import { format, parseISO } from "date-fns"
import { es } from "date-fns/locale"

interface AttendanceDashboardProps {
  companyId: string
  date: string
}

interface TechAttendance {
  technician: { id: string; full_name: string }
  summary: {
    status: string
    work_start: string | null
    work_end: string | null
    lunch_start: string | null
    lunch_end: string | null
    total_hours: number
    work_hours: number
    overtime_hours: number
    late_minutes: number
    permission_type: string | null
  }
}

export function AttendanceDashboard({ companyId, date: initialDate }: AttendanceDashboardProps) {
  const [date, setDate] = useState(initialDate)
  const [data, setData] = useState<TechAttendance[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const fetchData = useCallback(async () => {
    setIsLoading(true)
    const result = await getAllTechniciansAttendance(date)
    if (result.success && result.data) {
      setData(result.data)
    }
    setIsLoading(false)
  }, [date])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const navigateDate = (days: number) => {
    // parseISO/format en vez de new Date()+toISOString(): un string de solo
    // fecha ("2026-08-13") es interpretado como medianoche UTC por new Date(),
    // asi que formatearlo en una zona horaria detras de UTC (ej. Chile) lo
    // mostraba como el dia anterior.
    const current = parseISO(date)
    current.setDate(current.getDate() + days)
    setDate(format(current, "yyyy-MM-dd"))
  }

  const metrics = {
    total: data.length,
    present: data.filter((d) => d.summary.status === "present").length,
    absent: data.filter((d) => d.summary.status === "absent").length,
    onPermission: data.filter((d) => d.summary.status === "permission").length,
    totalHours: data.reduce((sum, d) => sum + d.summary.total_hours, 0),
    totalOvertime: data.reduce((sum, d) => sum + d.summary.overtime_hours, 0),
  }

  const statusColors: Record<string, string> = {
    present: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-200",
    absent: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-200",
    permission: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-200",
  }

  const statusLabels: Record<string, string> = {
    present: "Presente",
    absent: "Ausente",
    permission: "Permiso",
  }

  return (
    <div className="space-y-4">
      {/* Date selector */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <Button variant="outline" size="icon" onClick={() => navigateDate(-1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <div className="text-center">
              <p className="text-sm font-semibold capitalize">
                {format(parseISO(date), "EEEE d 'de' MMMM yyyy", { locale: es })}
              </p>
            </div>
            <Button variant="outline" size="icon" onClick={() => navigateDate(1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Card className="bg-card border-border">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-muted-foreground text-xs">Técnicos</p>
                <p className="text-2xl font-bold text-foreground">{metrics.total}</p>
              </div>
              <Users className="h-8 w-8 text-blue-600 dark:text-blue-400" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-muted-foreground text-xs">Presentes</p>
                <p className="text-2xl font-bold text-foreground">{metrics.present}</p>
              </div>
              <Clock className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-muted-foreground text-xs">Ausentes</p>
                <p className="text-2xl font-bold text-foreground">{metrics.absent}</p>
              </div>
              <AlertTriangle className="h-8 w-8 text-red-600 dark:text-red-400" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-muted-foreground text-xs">Horas totales</p>
                <p className="text-2xl font-bold text-foreground">{metrics.totalHours.toFixed(1)}</p>
              </div>
              <Coffee className="h-8 w-8 text-amber-600 dark:text-amber-400" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-muted-foreground text-xs">Extras</p>
                <p className="text-2xl font-bold text-foreground">{metrics.totalOvertime.toFixed(1)}</p>
              </div>
              <FileCheck className="h-8 w-8 text-purple-600 dark:text-purple-400" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Timeline */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Clock className="h-4 w-4" />
            Timeline del día
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Clock className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : data.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No hay técnicos registrados
            </div>
          ) : (
            <div className="space-y-3">
              {data.map((item) => (
                <div
                  key={item.technician.id}
                  className="flex items-center gap-4 p-3 rounded-xl bg-muted/30 hover:bg-muted/50 transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold truncate">
                        {item.technician.full_name}
                      </p>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${statusColors[item.summary.status] || ""}`}>
                        {statusLabels[item.summary.status] || item.summary.status}
                      </span>
                    </div>

                    {item.summary.status !== "permission" && item.summary.work_start && (
                      <div className="flex items-center gap-4 mt-1 text-xs text-muted-foreground">
                        <span>
                          Entrada: {new Date(item.summary.work_start).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })}
                        </span>
                        {item.summary.work_end && (
                          <span>
                            Salida: {new Date(item.summary.work_end).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })}
                          </span>
                        )}
                        <span>{item.summary.total_hours.toFixed(1)}h</span>
                        {item.summary.overtime_hours > 0 && (
                          <span className="text-amber-600">+{item.summary.overtime_hours.toFixed(1)}h extra</span>
                        )}
                        {item.summary.late_minutes > 0 && (
                          <span className="text-red-600">{item.summary.late_minutes}min retraso</span>
                        )}
                      </div>
                    )}

                    {item.summary.status === "permission" && (
                      <p className="text-xs text-blue-600 mt-1">
                        Permiso {item.summary.permission_type === "half_day" ? "medio día" : item.summary.permission_type === "full_day" ? "día completo" : "vacaciones"}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
