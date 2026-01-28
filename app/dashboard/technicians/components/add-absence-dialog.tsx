"use client"

import type React from "react"

import { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { addTechnicianAbsence } from "@/actions/technicians"
import { toast } from "sonner"
import { useRouter } from "next/navigation"

interface AddAbsenceDialogProps {
  technicianId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  children: React.ReactNode
}

export function AddAbsenceDialog({ technicianId, open, onOpenChange, children }: AddAbsenceDialogProps) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    start_date: "",
    end_date: "",
    reason: "vacation",
    notes: "",
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (new Date(formData.end_date) < new Date(formData.start_date)) {
      toast.error("La fecha de fin debe ser posterior a la fecha de inicio")
      return
    }

    setLoading(true)

    const result = await addTechnicianAbsence({
      technician_id: technicianId,
      start_date: formData.start_date,
      end_date: formData.end_date,
      reason: formData.reason,
      notes: formData.notes || undefined,
    })

    setLoading(false)

    if (result.success) {
      toast.success("Ausencia registrada")
      onOpenChange(false)
      setFormData({ start_date: "", end_date: "", reason: "vacation", notes: "" })
      router.refresh()
    } else {
      toast.error(result.error || "Error al registrar ausencia")
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Registrar Ausencia</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Fecha de Inicio</Label>
              <Input
                required
                type="date"
                value={formData.start_date}
                onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
              />
            </div>

            <div>
              <Label>Fecha de Fin</Label>
              <Input
                required
                type="date"
                value={formData.end_date}
                onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
              />
            </div>
          </div>

          <div>
            <Label>Motivo</Label>
            <Select value={formData.reason} onValueChange={(value) => setFormData({ ...formData, reason: value })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="vacation">Vacaciones</SelectItem>
                <SelectItem value="sick">Enfermedad</SelectItem>
                <SelectItem value="personal">Personal</SelectItem>
                <SelectItem value="training">Capacitación</SelectItem>
                <SelectItem value="other">Otro</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Notas (opcional)</Label>
            <Textarea
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Información adicional sobre esta ausencia"
            />
          </div>

          <div className="flex gap-2 justify-end">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Guardando..." : "Guardar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
