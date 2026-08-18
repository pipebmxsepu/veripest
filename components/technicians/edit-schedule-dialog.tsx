"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { upsertWorkSchedule } from "@/actions/work-schedules"
import { useToast } from "@/components/ui/use-toast"
import { CalendarClock, Loader2, Save } from "lucide-react"

interface ScheduleFormState {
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

const DEFAULT_SCHEDULE: ScheduleFormState = {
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

// Componente compartido de edicion de horario -- antes esta logica solo
// existia inline en RRHH (team-tab.tsx), asi que un tecnico no podia editar
// su horario desde la ficha de detalle (/dashboard/technicians/[id]), solo
// desde RRHH. Se extrajo para usarse en ambos lugares.
export function EditScheduleDialog({
  technicianId,
  technicianName,
  open,
  onOpenChange,
  initialSchedule,
  onSaved,
}: {
  technicianId: string
  technicianName: string
  open: boolean
  onOpenChange: (open: boolean) => void
  initialSchedule: Partial<ScheduleFormState> | null
  onSaved: () => void
}) {
  const { toast } = useToast()
  const [form, setForm] = useState<ScheduleFormState>(DEFAULT_SCHEDULE)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      setForm(initialSchedule ? { ...DEFAULT_SCHEDULE, ...initialSchedule } : DEFAULT_SCHEDULE)
    }
  }, [open, initialSchedule])

  const handleSave = async () => {
    setSaving(true)
    const result = await upsertWorkSchedule({ technician_id: technicianId, ...form })
    setSaving(false)

    if (result.success) {
      toast({ title: "Horario guardado" })
      onOpenChange(false)
      onSaved()
    } else {
      toast({ title: "Error", description: result.error || "No se pudo guardar el horario.", variant: "destructive" })
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg rounded-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5" />
            Horario — {technicianName}
          </DialogTitle>
          <DialogDescription>
            Este horario también se usa para la asignación automática de servicios y la
            optimización de rutas de este técnico, no solo para el módulo de asistencia.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 mt-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Inicio jornada</Label>
              <Input type="time" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Fin jornada</Label>
              <Input type="time" value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Inicio colación</Label>
              <Input type="time" value={form.lunch_start} onChange={(e) => setForm({ ...form, lunch_start: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Fin colación</Label>
              <Input type="time" value={form.lunch_end} onChange={(e) => setForm({ ...form, lunch_end: e.target.value })} />
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-sm font-semibold">Días laborales</Label>
            <div className="flex gap-1">
              {DAY_LABELS.map((label, i) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setForm({ ...form, [DAY_KEYS[i]]: !form[DAY_KEYS[i]] })}
                  className={`w-9 h-9 rounded-lg text-xs font-medium transition-colors ${
                    form[DAY_KEYS[i]] ? "bg-emerald-500 text-white" : "bg-muted text-muted-foreground"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <Button onClick={handleSave} disabled={saving} className="w-full rounded-xl">
            {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
            Guardar Horario
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
