"use client"

import { useEffect, useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Loader2, Clock, CalendarCheck, CalendarX, AlertTriangle } from "lucide-react"
import { getTechnicianAttendance } from "@/actions/attendance"
import { format, subDays } from "date-fns"
import { es } from "date-fns/locale"

const STATUS_LABEL: Record<string, { label: string; className: string }> = {
  present: { label: "Presente", className: "bg-green-100 text-green-800" },
  absent: { label: "Ausente", className: "bg-red-100 text-red-800" },
  permission: { label: "Permiso", className: "bg-blue-100 text-blue-800" },
  partial: { label: "Parcial", className: "bg-amber-100 text-amber-800" },
}

export function AttendanceSummaryTab({ technicianId }: { technicianId: string }) {
  const [loading, setLoading] = useState(true)
  const [days, setDays] = useState<any[]>([])

  useEffect(() => {
    const endDate = format(new Date(), "yyyy-MM-dd")
    const startDate = format(subDays(new Date(), 29), "yyyy-MM-dd")
    getTechnicianAttendance(technicianId, startDate, endDate).then((res) => {
      if (res.success && res.data) setDays(res.data)
      setLoading(false)
    })
  }, [technicianId])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  const totalHours = days.reduce((sum, d) => sum + (d.work_hours || 0), 0)
  const presentDays = days.filter((d) => d.status === "present" || d.status === "partial").length
  const absentDays = days.filter((d) => d.status === "absent").length
  const lateDays = days.filter((d) => d.late_minutes > 0).length

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0">
              <Clock className="h-4.5 w-4.5 text-blue-600" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Horas trabajadas (30d)</p>
              <p className="text-lg font-bold">{totalHours.toFixed(1)} h</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-green-500/10 flex items-center justify-center shrink-0">
              <CalendarCheck className="h-4.5 w-4.5 text-green-600" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Días presente</p>
              <p className="text-lg font-bold">{presentDays}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-red-500/10 flex items-center justify-center shrink-0">
              <CalendarX className="h-4.5 w-4.5 text-red-600" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Días ausente</p>
              <p className="text-lg font-bold">{absentDays}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-amber-500/10 flex items-center justify-center shrink-0">
              <AlertTriangle className="h-4.5 w-4.5 text-amber-600" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Días con atraso</p>
              <p className="text-lg font-bold">{lateDays}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="max-h-96 overflow-y-auto divide-y">
            {days
              .filter((d) => d.status !== "absent" || d.has_permission)
              .slice()
              .reverse()
              .map((d) => {
                const cfg = STATUS_LABEL[d.status] || STATUS_LABEL.absent
                return (
                  <div key={d.date} className="flex items-center justify-between px-4 py-2.5 text-sm">
                    <span className="capitalize">{format(new Date(d.date), "EEE d MMM", { locale: es })}</span>
                    <div className="flex items-center gap-3">
                      {d.work_hours > 0 && <span className="text-muted-foreground font-mono">{d.work_hours.toFixed(1)} h</span>}
                      <Badge className={cfg.className}>{cfg.label}</Badge>
                    </div>
                  </div>
                )
              })}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
