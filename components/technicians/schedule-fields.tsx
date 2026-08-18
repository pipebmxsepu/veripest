"use client"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export interface ScheduleFormState {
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
}

export const DEFAULT_SCHEDULE: ScheduleFormState = {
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
}

const DAY_KEYS = ["work_monday", "work_tuesday", "work_wednesday", "work_thursday", "work_friday", "work_saturday", "work_sunday"] as const
const DAY_LABELS = ["L", "M", "X", "J", "V", "S", "D"]

// Minutos de jornada real (fin - inicio - colacion), para que el sistema de
// asignacion automatica de servicios y optimizacion de rutas (que usa
// max_daily_minutes) no dependa de un numero que el admin escribe a mano por
// separado -- antes existia un campo "Jornada Maxima" en el formulario de
// editar tecnico, desconectado del horario real que se define aca, lo que
// generaba confusion (dos lugares distintos para "cuanto trabaja por dia").
export function calculateDailyMinutes(schedule: ScheduleFormState): number {
  const toMinutes = (t: string) => {
    const [h, m] = t.split(":").map(Number)
    return h * 60 + m
  }
  const workMinutes = toMinutes(schedule.end_time) - toMinutes(schedule.start_time)
  const lunchMinutes = toMinutes(schedule.lunch_end) - toMinutes(schedule.lunch_start)
  const total = workMinutes - Math.max(lunchMinutes, 0)
  return total > 0 ? total : 0
}

// Campos puros del formulario de horario (sin dialog ni boton de guardar)
// -- se embeben directamente en EditTechnicianDialog para que editar los
// datos del tecnico y su horario sea un solo formulario, en vez de dos
// dialogos separados.
export function ScheduleFields({
  value,
  onChange,
}: {
  value: ScheduleFormState
  onChange: (next: ScheduleFormState) => void
}) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label className="text-xs text-muted-foreground">Inicio jornada</Label>
          <Input type="time" value={value.start_time} onChange={(e) => onChange({ ...value, start_time: e.target.value })} />
        </div>
        <div className="space-y-2">
          <Label className="text-xs text-muted-foreground">Fin jornada</Label>
          <Input type="time" value={value.end_time} onChange={(e) => onChange({ ...value, end_time: e.target.value })} />
        </div>
        <div className="space-y-2">
          <Label className="text-xs text-muted-foreground">Inicio colación</Label>
          <Input type="time" value={value.lunch_start} onChange={(e) => onChange({ ...value, lunch_start: e.target.value })} />
        </div>
        <div className="space-y-2">
          <Label className="text-xs text-muted-foreground">Fin colación</Label>
          <Input type="time" value={value.lunch_end} onChange={(e) => onChange({ ...value, lunch_end: e.target.value })} />
        </div>
      </div>

      <div className="space-y-2">
        <Label className="text-xs text-muted-foreground">Días laborales</Label>
        <div className="flex gap-1">
          {DAY_LABELS.map((label, i) => (
            <button
              key={label}
              type="button"
              onClick={() => onChange({ ...value, [DAY_KEYS[i]]: !value[DAY_KEYS[i]] })}
              className={`w-9 h-9 rounded-lg text-xs font-medium transition-colors ${
                value[DAY_KEYS[i]] ? "bg-emerald-500 text-white" : "bg-muted text-muted-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        Jornada neta: {Math.floor(calculateDailyMinutes(value) / 60)}h {calculateDailyMinutes(value) % 60}m por día
        laboral. Se usa para la asignación automática de servicios y la optimización de rutas.
      </p>
    </div>
  )
}
