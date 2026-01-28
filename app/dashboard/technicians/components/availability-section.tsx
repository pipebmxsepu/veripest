"use client"

import { useState } from "react"
import { Card } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { updateTechnicianAvailability } from "@/actions/technicians"
import { toast } from "sonner"
import { useRouter } from "next/navigation"
import { Clock } from "lucide-react"

interface AvailabilitySectionProps {
  technicianId: string
  availability: any[]
}

const daysOfWeek = [
  { value: 1, label: "Lunes" },
  { value: 2, label: "Martes" },
  { value: 3, label: "Miércoles" },
  { value: 4, label: "Jueves" },
  { value: 5, label: "Viernes" },
  { value: 6, label: "Sábado" },
  { value: 0, label: "Domingo" },
]

export function AvailabilitySection({ technicianId, availability }: AvailabilitySectionProps) {
  const router = useRouter()
  const [loading, setLoading] = useState<number | null>(null)
  const [availabilities, setAvailabilities] = useState(() =>
    daysOfWeek.map((day) => ({
      dayOfWeek: day.value,
      isAvailable: availability.find((a) => a.day_of_week === day.value)?.is_available ?? true,
      startTime: availability.find((a) => a.day_of_week === day.value)?.start_time || "09:00",
      endTime: availability.find((a) => a.day_of_week === day.value)?.end_time || "18:00",
    })),
  )

  const handleUpdate = async (
    dayOfWeek: number,
    isAvailable: boolean,
    startTime?: string,
    endTime?: string,
    notes?: string,
  ) => {
    setLoading(dayOfWeek)

    const result = await updateTechnicianAvailability({
      technician_id: technicianId,
      day_of_week: dayOfWeek,
      is_available: isAvailable,
      start_time: startTime,
      end_time: endTime,
      notes: notes,
    })

    setLoading(null)

    if (result.success) {
      toast.success("Disponibilidad actualizada")
      router.refresh()
    } else {
      toast.error(result.error || "Error al actualizar")
    }
  }

  const handleAvailabilityChange = (dayOfWeek: number, isAvailable: boolean) => {
    setAvailabilities((prevAvailabilities) =>
      prevAvailabilities.map((a) => (a.dayOfWeek === dayOfWeek ? { ...a, isAvailable } : a)),
    )
    handleUpdate(dayOfWeek, isAvailable)
  }

  const handleTimeChange = (dayOfWeek: number, field: "startTime" | "endTime", value: string) => {
    setAvailabilities((prevAvailabilities) =>
      prevAvailabilities.map((a) => (a.dayOfWeek === dayOfWeek ? { ...a, [field]: value } : a)),
    )
  }

  const handleBlur = (dayOfWeek: number) => {
    const dayAvailability = availabilities.find((a) => a.dayOfWeek === dayOfWeek)
    if (dayAvailability) {
      handleUpdate(dayOfWeek, dayAvailability.isAvailable, dayAvailability.startTime, dayAvailability.endTime)
    }
  }

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold">Disponibilidad Semanal</h3>

      <div className="space-y-3">
        {daysOfWeek.map((day) => {
          const dayAvailability = availabilities.find((a) => a.dayOfWeek === day.value)
          const isAvailable = dayAvailability?.isAvailable ?? true
          const startTime = dayAvailability?.startTime || "09:00"
          const endTime = dayAvailability?.endTime || "18:00"

          return (
            <Card key={day.value} className="p-4">
              <div className="flex items-center gap-4">
                <div className="w-32">
                  <Label className="font-semibold">{day.label}</Label>
                </div>

                <Switch
                  checked={isAvailable}
                  onCheckedChange={(checked) => handleAvailabilityChange(day.value, checked)}
                  disabled={loading === day.value}
                />

                {isAvailable && (
                  <div className="flex items-center gap-2 flex-1">
                    <Clock className="h-4 w-4 text-muted-foreground" />
                    <Input
                      type="time"
                      value={startTime}
                      onChange={(e) => handleTimeChange(day.value, "startTime", e.target.value)}
                      onBlur={() => handleBlur(day.value)}
                      className="w-32"
                      disabled={loading === day.value}
                    />
                    <span className="text-muted-foreground">a</span>
                    <Input
                      type="time"
                      value={endTime}
                      onChange={(e) => handleTimeChange(day.value, "endTime", e.target.value)}
                      onBlur={() => handleBlur(day.value)}
                      className="w-32"
                      disabled={loading === day.value}
                    />
                  </div>
                )}

                {!isAvailable && <span className="text-muted-foreground text-sm flex-1">No disponible</span>}
              </div>
            </Card>
          )
        })}
      </div>

      <div className="mt-6 p-4 bg-muted/50 rounded-lg">
        <p className="text-sm text-muted-foreground">
          La disponibilidad semanal se usa para la auto-asignación inteligente de servicios. El sistema priorizará
          técnicos disponibles en los días programados.
        </p>
      </div>
    </div>
  )
}
