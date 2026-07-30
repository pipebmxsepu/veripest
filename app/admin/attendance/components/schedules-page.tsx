"use client"

import { useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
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
  Clock,
  ChevronDown,
  ChevronUp,
} from "lucide-react"
import { toast } from "sonner"
import { getCompanySchedules, upsertWorkSchedule } from "@/actions/work-schedules"

interface SchedulesPageProps {
  companyId: string
}

interface DayConfig {
  enabled: boolean
  start: string
  end: string
  lunch_start: string
  lunch_end: string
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
    monday_start: string | null
    monday_end: string | null
    monday_lunch_start: string | null
    monday_lunch_end: string | null
    tuesday_start: string | null
    tuesday_end: string | null
    tuesday_lunch_start: string | null
    tuesday_lunch_end: string | null
    wednesday_start: string | null
    wednesday_end: string | null
    wednesday_lunch_start: string | null
    wednesday_lunch_end: string | null
    thursday_start: string | null
    thursday_end: string | null
    thursday_lunch_start: string | null
    thursday_lunch_end: string | null
    friday_start: string | null
    friday_end: string | null
    friday_lunch_start: string | null
    friday_lunch_end: string | null
    saturday_start: string | null
    saturday_end: string | null
    saturday_lunch_start: string | null
    saturday_lunch_end: string | null
    sunday_start: string | null
    sunday_end: string | null
    sunday_lunch_start: string | null
    sunday_lunch_end: string | null
  } | null
}

const DAYS = [
  { key: "monday", label: "Lunes", num: 1 },
  { key: "tuesday", label: "Martes", num: 2 },
  { key: "wednesday", label: "Miércoles", num: 3 },
  { key: "thursday", label: "Jueves", num: 4 },
  { key: "friday", label: "Viernes", num: 5 },
  { key: "saturday", label: "Sábado", num: 6 },
  { key: "sunday", label: "Domingo", num: 0 },
] as const

const dayKeys = ["work_monday", "work_tuesday", "work_wednesday", "work_thursday", "work_friday", "work_saturday", "work_sunday"] as const
const dayShortLabels = ["D", "L", "M", "X", "J", "V", "S"]

export function SchedulesPage({ companyId }: SchedulesPageProps) {
  const [data, setData] = useState<ScheduleData[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [editingTech, setEditingTech] = useState<ScheduleData | null>(null)
  const [expandedDays, setExpandedDays] = useState<Set<string>>(new Set())
  const [isSaving, setIsSaving] = useState(false)

  const [globalSchedule, setGlobalSchedule] = useState({
    start_time: "08:00",
    end_time: "17:00",
    lunch_start: "12:00",
    lunch_end: "13:00",
  })

  const [perDay, setPerDay] = useState<Record<string, DayConfig>>({
    monday: { enabled: true, start: "08:00", end: "17:00", lunch_start: "12:00", lunch_end: "13:00" },
    tuesday: { enabled: true, start: "08:00", end: "17:00", lunch_start: "12:00", lunch_end: "13:00" },
    wednesday: { enabled: true, start: "08:00", end: "17:00", lunch_start: "12:00", lunch_end: "13:00" },
    thursday: { enabled: true, start: "08:00", end: "17:00", lunch_start: "12:00", lunch_end: "13:00" },
    friday: { enabled: true, start: "08:00", end: "17:00", lunch_start: "12:00", lunch_end: "13:00" },
    saturday: { enabled: false, start: "08:00", end: "17:00", lunch_start: "12:00", lunch_end: "13:00" },
    sunday: { enabled: false, start: "08:00", end: "17:00", lunch_start: "12:00", lunch_end: "13:00" },
  })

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
    setExpandedDays(new Set())

    if (item.schedule) {
      setGlobalSchedule({
        start_time: item.schedule.start_time,
        end_time: item.schedule.end_time,
        lunch_start: item.schedule.lunch_start,
        lunch_end: item.schedule.lunch_end,
      })

      const newPerDay: Record<string, DayConfig> = {}
      DAYS.forEach((day) => {
        const dayEnabled = item.schedule![`work_${day.key}` as keyof typeof item.schedule] as boolean
        const dayStart = item.schedule![`${day.key}_start` as keyof typeof item.schedule] as string | null
        const dayEnd = item.schedule![`${day.key}_end` as keyof typeof item.schedule] as string | null
        const dayLunchStart = item.schedule![`${day.key}_lunch_start` as keyof typeof item.schedule] as string | null
        const dayLunchEnd = item.schedule![`${day.key}_lunch_end` as keyof typeof item.schedule] as string | null

        newPerDay[day.key] = {
          enabled: dayEnabled,
          start: dayStart || item.schedule!.start_time,
          end: dayEnd || item.schedule!.end_time,
          lunch_start: dayLunchStart || item.schedule!.lunch_start,
          lunch_end: dayLunchEnd || item.schedule!.lunch_end,
        }
      })
      setPerDay(newPerDay)
    } else {
      setGlobalSchedule({ start_time: "08:00", end_time: "17:00", lunch_start: "12:00", lunch_end: "13:00" })
      setPerDay({
        monday: { enabled: true, start: "08:00", end: "17:00", lunch_start: "12:00", lunch_end: "13:00" },
        tuesday: { enabled: true, start: "08:00", end: "17:00", lunch_start: "12:00", lunch_end: "13:00" },
        wednesday: { enabled: true, start: "08:00", end: "17:00", lunch_start: "12:00", lunch_end: "13:00" },
        thursday: { enabled: true, start: "08:00", end: "17:00", lunch_start: "12:00", lunch_end: "13:00" },
        friday: { enabled: true, start: "08:00", end: "17:00", lunch_start: "12:00", lunch_end: "13:00" },
        saturday: { enabled: false, start: "08:00", end: "17:00", lunch_start: "12:00", lunch_end: "13:00" },
        sunday: { enabled: false, start: "08:00", end: "17:00", lunch_start: "12:00", lunch_end: "13:00" },
      })
    }
  }

  const applyGlobalToAll = () => {
    setPerDay((prev) => {
      const updated = { ...prev }
      for (const day of Object.keys(updated)) {
        updated[day] = {
          ...updated[day],
          start: globalSchedule.start_time,
          end: globalSchedule.end_time,
          lunch_start: globalSchedule.lunch_start,
          lunch_end: globalSchedule.lunch_end,
        }
      }
      return updated
    })
    toast.success("Horario global aplicado a todos los días")
  }

  const toggleDayExpand = (dayKey: string) => {
    setExpandedDays((prev) => {
      const next = new Set(prev)
      if (next.has(dayKey)) next.delete(dayKey)
      else next.add(dayKey)
      return next
    })
  }

  const handleSave = async () => {
    if (!editingTech) return

    setIsSaving(true)
    const result = await upsertWorkSchedule({
      technician_id: editingTech.technician.id,
      start_time: globalSchedule.start_time,
      end_time: globalSchedule.end_time,
      lunch_start: globalSchedule.lunch_start,
      lunch_end: globalSchedule.lunch_end,
      work_monday: perDay.monday.enabled,
      work_tuesday: perDay.tuesday.enabled,
      work_wednesday: perDay.wednesday.enabled,
      work_thursday: perDay.thursday.enabled,
      work_friday: perDay.friday.enabled,
      work_saturday: perDay.saturday.enabled,
      work_sunday: perDay.sunday.enabled,
      monday_start: perDay.monday.start,
      monday_end: perDay.monday.end,
      monday_lunch_start: perDay.monday.lunch_start,
      monday_lunch_end: perDay.monday.lunch_end,
      tuesday_start: perDay.tuesday.start,
      tuesday_end: perDay.tuesday.end,
      tuesday_lunch_start: perDay.tuesday.lunch_start,
      tuesday_lunch_end: perDay.tuesday.lunch_end,
      wednesday_start: perDay.wednesday.start,
      wednesday_end: perDay.wednesday.end,
      wednesday_lunch_start: perDay.wednesday.lunch_start,
      wednesday_lunch_end: perDay.wednesday.lunch_end,
      thursday_start: perDay.thursday.start,
      thursday_end: perDay.thursday.end,
      thursday_lunch_start: perDay.thursday.lunch_start,
      thursday_lunch_end: perDay.thursday.lunch_end,
      friday_start: perDay.friday.start,
      friday_end: perDay.friday.end,
      friday_lunch_start: perDay.friday.lunch_start,
      friday_lunch_end: perDay.friday.lunch_end,
      saturday_start: perDay.saturday.start,
      saturday_end: perDay.saturday.end,
      saturday_lunch_start: perDay.saturday.lunch_start,
      saturday_lunch_end: perDay.saturday.lunch_end,
      sunday_start: perDay.sunday.start,
      sunday_end: perDay.sunday.end,
      sunday_lunch_start: perDay.sunday.lunch_start,
      sunday_lunch_end: perDay.sunday.lunch_end,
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
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <span className="text-xs text-muted-foreground">
                          {item.schedule.start_time} - {item.schedule.end_time}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          Col: {item.schedule.lunch_start} - {item.schedule.lunch_end}
                        </span>
                        <div className="flex gap-0.5">
                          {dayShortLabels.map((label, i) => (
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
        <DialogContent className="sm:max-w-lg rounded-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarClock className="h-5 w-5" />
              Horario — {editingTech?.technician.full_name}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-5 mt-4">
            {/* Global schedule */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-semibold">Horario General</Label>
                <Button variant="ghost" size="sm" onClick={applyGlobalToAll} className="h-7 text-xs">
                  Aplicar a todos los días
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Inicio jornada</Label>
                  <Input
                    type="time"
                    value={globalSchedule.start_time}
                    onChange={(e) => setGlobalSchedule({ ...globalSchedule, start_time: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Fin jornada</Label>
                  <Input
                    type="time"
                    value={globalSchedule.end_time}
                    onChange={(e) => setGlobalSchedule({ ...globalSchedule, end_time: e.target.value })}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Inicio colación</Label>
                  <Input
                    type="time"
                    value={globalSchedule.lunch_start}
                    onChange={(e) => setGlobalSchedule({ ...globalSchedule, lunch_start: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Fin colación</Label>
                  <Input
                    type="time"
                    value={globalSchedule.lunch_end}
                    onChange={(e) => setGlobalSchedule({ ...globalSchedule, lunch_end: e.target.value })}
                  />
                </div>
              </div>
            </div>

            {/* Per-day overrides */}
            <div className="space-y-2">
              <Label className="text-sm font-semibold">Horario por Día</Label>
              <p className="text-xs text-muted-foreground">
                Configura horarios individuales por día. Los días deshabilitados no se cuentan en asistencia.
              </p>

              {DAYS.map((day, i) => {
                const config = perDay[day.key]
                const isExpanded = expandedDays.has(day.key)
                const hasCustomTimes = config.start !== globalSchedule.start_time ||
                  config.end !== globalSchedule.end_time ||
                  config.lunch_start !== globalSchedule.lunch_start ||
                  config.lunch_end !== globalSchedule.lunch_end

                return (
                  <div key={day.key} className="border border-border rounded-xl overflow-hidden">
                    <div className="flex items-center gap-3 p-3 bg-muted/30">
                      <Switch
                        checked={config.enabled}
                        onCheckedChange={(checked) =>
                          setPerDay((prev) => ({
                            ...prev,
                            [day.key]: { ...prev[day.key], enabled: checked },
                          }))
                        }
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">{day.label}</span>
                          {!config.enabled && (
                            <span className="text-xs text-muted-foreground">(No laboral)</span>
                          )}
                          {config.enabled && hasCustomTimes && (
                            <span className="text-xs text-blue-600 dark:text-blue-400 font-medium">
                              {config.start} - {config.end}
                            </span>
                          )}
                          {config.enabled && !hasCustomTimes && (
                            <span className="text-xs text-muted-foreground">
                              {globalSchedule.start_time} - {globalSchedule.end_time}
                            </span>
                          )}
                        </div>
                      </div>
                      {config.enabled && (
                        <button
                          onClick={() => toggleDayExpand(day.key)}
                          className="p-1 hover:bg-muted rounded-md transition-colors"
                        >
                          {isExpanded ? (
                            <ChevronUp className="h-4 w-4 text-muted-foreground" />
                          ) : (
                            <ChevronDown className="h-4 w-4 text-muted-foreground" />
                          )}
                        </button>
                      )}
                    </div>

                    {config.enabled && isExpanded && (
                      <div className="p-3 pt-0 space-y-3 bg-muted/10">
                        <div className="grid grid-cols-2 gap-3 pt-2">
                          <div className="space-y-1">
                            <Label className="text-xs text-muted-foreground">Inicio</Label>
                            <Input
                              type="time"
                              value={config.start}
                              onChange={(e) =>
                                setPerDay((prev) => ({
                                  ...prev,
                                  [day.key]: { ...prev[day.key], start: e.target.value },
                                }))
                              }
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs text-muted-foreground">Fin</Label>
                            <Input
                              type="time"
                              value={config.end}
                              onChange={(e) =>
                                setPerDay((prev) => ({
                                  ...prev,
                                  [day.key]: { ...prev[day.key], end: e.target.value },
                                }))
                              }
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <Label className="text-xs text-muted-foreground">Colación inicio</Label>
                            <Input
                              type="time"
                              value={config.lunch_start}
                              onChange={(e) =>
                                setPerDay((prev) => ({
                                  ...prev,
                                  [day.key]: { ...prev[day.key], lunch_start: e.target.value },
                                }))
                              }
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs text-muted-foreground">Colación fin</Label>
                            <Input
                              type="time"
                              value={config.lunch_end}
                              onChange={(e) =>
                                setPerDay((prev) => ({
                                  ...prev,
                                  [day.key]: { ...prev[day.key], lunch_end: e.target.value },
                                }))
                              }
                            />
                          </div>
                        </div>
                        {hasCustomTimes && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-xs w-full"
                            onClick={() =>
                              setPerDay((prev) => ({
                                ...prev,
                                [day.key]: {
                                  ...prev[day.key],
                                  start: globalSchedule.start_time,
                                  end: globalSchedule.end_time,
                                  lunch_start: globalSchedule.lunch_start,
                                  lunch_end: globalSchedule.lunch_end,
                                },
                              }))
                            }
                          >
                            Restablecer horario global
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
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
