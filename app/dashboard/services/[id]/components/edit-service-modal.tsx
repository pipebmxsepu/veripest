"use client"

import { useState, useEffect } from "react"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Loader2, PencilLine, User, Calendar, Clock } from "lucide-react"
import { updateServiceAdmin } from "@/actions/services"
import { getTechnicians } from "@/actions/users"
import { toast } from "sonner"

interface EditServiceModalProps {
  open: boolean
  onClose: () => void
  onSuccess: () => void
  service: {
    id: string
    execution_id?: string
    technician_id?: string
    technician_name?: string
    observations?: string
    recommendations?: string
    special_instructions?: string
    status?: string
    scheduled_date?: string
    scheduled_time?: string
    estimated_duration?: number
  }
}

export function EditServiceModal({ open, onClose, onSuccess, service }: EditServiceModalProps) {
  const [technicians, setTechnicians]             = useState<any[]>([])
  const [technicianId, setTechnicianId]           = useState(service.technician_id ?? "")
  const [observations, setObservations]           = useState(service.observations ?? "")
  const [recommendations, setRecommendations]     = useState(service.recommendations ?? "")
  const [specialInstructions, setSpecialInstructions] = useState(service.special_instructions ?? "")
  const [scheduledDate, setScheduledDate]         = useState(service.scheduled_date ?? "")
  const [scheduledTime, setScheduledTime]         = useState(service.scheduled_time?.slice(0, 5) ?? "")
  const [estimatedDuration, setEstimatedDuration] = useState(service.estimated_duration?.toString() ?? "")
  const [saving, setSaving]                       = useState(false)
  const [loadingTechs, setLoadingTechs]           = useState(true)

  const isScheduled = service.status === "scheduled"

  useEffect(() => {
    if (!open) return
    setTechnicianId(service.technician_id ?? "")
    setObservations(service.observations ?? "")
    setRecommendations(service.recommendations ?? "")
    setSpecialInstructions(service.special_instructions ?? "")
    setScheduledDate(service.scheduled_date ?? "")
    setScheduledTime(service.scheduled_time?.slice(0, 5) ?? "")
    setEstimatedDuration(service.estimated_duration?.toString() ?? "")
    getTechnicians().then((res) => {
      setTechnicians(Array.isArray(res) ? res : res.data ?? [])
      setLoadingTechs(false)
    })
  }, [open, service])

  async function handleSave() {
    setSaving(true)
    const res = await updateServiceAdmin(service.id, service.execution_id ?? null, {
      technician_id: technicianId || undefined,
      observations,
      recommendations,
      special_instructions: specialInstructions,
      ...(isScheduled && scheduledDate ? { scheduled_date: scheduledDate } : {}),
      ...(isScheduled && scheduledTime ? { scheduled_time: scheduledTime } : {}),
      ...(isScheduled && estimatedDuration ? { estimated_duration: Number(estimatedDuration) } : {}),
    })
    setSaving(false)

    if (!res.success) {
      toast.error(res.error ?? "Error al guardar cambios")
      return
    }
    toast.success("Servicio actualizado")
    onSuccess()
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PencilLine className="h-5 w-5 text-[#2d6a4f]" />
            Editar Servicio
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-5">

          {/* Technician reassignment */}
          <div>
            <Label className="text-xs text-muted-foreground flex items-center gap-1.5 mb-1.5">
              <User className="h-3.5 w-3.5" />
              Técnico asignado
            </Label>
            {loadingTechs ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Cargando técnicos...
              </div>
            ) : (
              <Select value={technicianId} onValueChange={setTechnicianId}>
                <SelectTrigger className="text-sm">
                  <SelectValue placeholder="Seleccionar técnico..." />
                </SelectTrigger>
                <SelectContent>
                  {technicians.map((t: any) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.full_name ?? t.name ?? t.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <p className="text-xs text-muted-foreground mt-1">
              Cambia el técnico responsable de este servicio.
            </p>
          </div>

          {/* Date/time reschedule — only for scheduled services */}
          {isScheduled && (
            <>
              <Separator />
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Reprogramar</p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs text-muted-foreground flex items-center gap-1.5 mb-1.5">
                    <Calendar className="h-3.5 w-3.5" />
                    Fecha
                  </Label>
                  <Input
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="text-sm"
                  />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground flex items-center gap-1.5 mb-1.5">
                    <Clock className="h-3.5 w-3.5" />
                    Hora
                  </Label>
                  <Input
                    type="time"
                    value={scheduledTime}
                    onChange={(e) => setScheduledTime(e.target.value)}
                    className="text-sm"
                  />
                </div>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1.5 block">Duración estimada (minutos)</Label>
                <Input
                  type="number"
                  min={15}
                  step={15}
                  value={estimatedDuration}
                  onChange={(e) => setEstimatedDuration(e.target.value)}
                  placeholder="60"
                  className="text-sm"
                />
              </div>
            </>
          )}

          <Separator />

          {/* Instructions */}
          <div>
            <Label className="text-xs text-muted-foreground mb-1.5 block">Instrucciones especiales</Label>
            <Textarea
              value={specialInstructions}
              onChange={(e) => setSpecialInstructions(e.target.value)}
              placeholder="Instrucciones para el técnico..."
              className="text-sm resize-none h-20"
            />
          </div>

          {/* Execution notes — only if service has been executed */}
          {service.execution_id && (
            <>
              <Separator />
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
                Notas del registro de ejecución
              </p>
              <div>
                <Label className="text-xs text-muted-foreground mb-1.5 block">Observaciones del técnico</Label>
                <Textarea
                  value={observations}
                  onChange={(e) => setObservations(e.target.value)}
                  placeholder="Observaciones del trabajo realizado..."
                  className="text-sm resize-none h-24"
                />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1.5 block">Recomendaciones</Label>
                <Textarea
                  value={recommendations}
                  onChange={(e) => setRecommendations(e.target.value)}
                  placeholder="Recomendaciones para el cliente..."
                  className="text-sm resize-none h-24"
                />
              </div>
            </>
          )}

        </div>

        <DialogFooter className="gap-2 pt-4">
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button onClick={handleSave} disabled={saving} className="bg-[#2d6a4f] hover:bg-[#1b4332] text-white">
            {saving ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Guardando...</> : "Guardar cambios"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
