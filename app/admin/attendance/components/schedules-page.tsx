"use client"

import { useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  CalendarClock,
  Save,
  Loader2,
} from "lucide-react"
import { toast } from "sonner"
import { getCompanySchedules, upsertWorkSchedule } from "@/actions/work-schedules"

interface SchedulesPageProps {
  companyId: string
}

interface ScheduleData {
  technician: { id: string; full_name: string }
  schedule: {
    id: string
    start_time: string
    end_time: string
    lunch_start: string
    lunch_end: string
    work_monday: boolean
    work_tuesday: boolean
    work_wednesday: boolean
    work_thursday: boolean
    work_friday: boolean
    work_saturday: boolean
    work_sunday: boolean
  } | null
}

export function SchedulesPage({ companyId }: SchedulesPageProps) {
  const [data, setData] = useState<ScheduleData[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [editingTech, setEditingTech] = useState<ScheduleData | null>(null)
  const [form, setForm] = useState({
    start_time: "08:00",
    end_time: "17:00",
    lunch_start: "12:00",
    lunch_end: "13:00",
    work_monday: true,
    work_tuesday: true,
    work_wednesday: true,
    work_thursday: true,
    work_friday: true,
    work_saturday: false,
    work_sunday: false,
  })
  const [isSaving, setIsSaving] = useState(false)

  const fetchData = useCallback(async () => {
    setIsLoading(true)
    const result = await getCompanySchedules()
    if (result.success && result.data) {
      setData(result.data)
    }
    setIsLoading(false)
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const openEditor = (item: ScheduleData) => {
    setEditingTech(item)
    if (item.schedule) {
      setForm({
        start_time: item.schedule.start_time,
        end_time: item.schedule.end_time,
        lunch_start: item.schedule.lunch_start,
        lunch_end: item.schedule.lunch_end,
        work_monday: item.schedule.work_monday,
        work_tuesday: item.schedule.work_tuesday,
        work_wednesday: item.schedule.work_wednesday,
        work_thursday: item.schedule.work_thursday,
        work_friday: item.schedule.work_friday,
        work_saturday: item.schedule.work_saturday,
        work_sunday: item.schedule.work_sunday,
      })
    }
  }

  const handleSave = async () => {
    if (!editingTech) return

    setIsSaving(true)
    const result = await upsertWorkSchedule({
      technician_id: editingTech.technician.id,
      ...form,
    })
    setIsSaving(false)

    if (result.success) {
      toast.success("Horario guardado")
      setEditingTech(null)
      fetchData()
    } else {
      toast.error(result.error || "Error al guardar")
    }
  }

  const dayLabels = ["L", "M", "X", "J", "V", "S", "D"]
  const dayKeys = ["work_monday", "work_tuesday", "work_wednesday", "work_thursday", "work_friday", "work_saturday", "work_sunday"] as const

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <CalendarClock className="h-4 w-4" />
            Horarios Laborales
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : data.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No hay técnicos registrados
            </div>
          ) : (
            <div className="space-y-2">
              {data.map((item) => (
                <div
                  key={item.technician.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-muted/30 hover:bg-muted/50 transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold">{item.technician.full_name}</p>
                    {item.schedule ? (
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs text-muted-foreground">
                          {item.schedule.start_time} - {item.schedule.end_time}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          Col: {item.schedule.lunch_start} - {item.schedule.lunch_end}
                        </span>
                        <div className="flex gap-0.5">
                          {dayLabels.map((label, i) => (
                            <span
                              key={label}
                              className={`w-5 h-5 rounded text-[9px] flex items-center justify-center ${
                                item.schedule![dayKeys[i]]
                                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-200"
                                  : "bg-gray-100 text-gray-400 dark:bg-gray-800 dark:text-gray-600"
                              }`}
                            >
                              {label}
                            </span>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground mt-1">Sin horario asignado</p>
                    )}
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-xl"
                    onClick={() => openEditor(item)}
                  >
                    {item.schedule ? "Editar" : "Asignar"}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit dialog */}
      <Dialog open={!!editingTech} onOpenChange={() => setEditingTech(null)}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarClock className="h-5 w-5" />
              Horario — {editingTech?.technician.full_name}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Inicio jornada</Label>
                <Input
                  type="time"
                  value={form.start_time}
                  onChange={(e) => setForm({ ...form, start_time: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Fin jornada</Label>
                <Input
                  type="time"
                  value={form.end_time}
                  onChange={(e) => setForm({ ...form, end_time: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Inicio colación</Label>
                <Input
                  type="time"
                  value={form.lunch_start}
                  onChange={(e) => setForm({ ...form, lunch_start: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Fin colación</Label>
                <Input
                  type="time"
                  value={form.lunch_end}
                  onChange={(e) => setForm({ ...form, lunch_end: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Días laborales</Label>
              <div className="flex gap-1">
                {dayLabels.map((label, i) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setForm({ ...form, [dayKeys[i]]: !form[dayKeys[i]] })}
                    className={`w-9 h-9 rounded-lg text-xs font-medium transition-colors ${
                      form[dayKeys[i]]
                        ? "bg-emerald-500 text-white"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <Button
              onClick={handleSave}
              disabled={isSaving}
              className="w-full rounded-xl"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <Save className="h-4 w-4 mr-2" />
              )}
              Guardar Horario
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
