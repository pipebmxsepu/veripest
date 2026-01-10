"use client"

import type React from "react"

import { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { addTechnicianSpecialty } from "@/actions/technicians"
import { toast } from "sonner"
import { useRouter } from "next/navigation"

interface AddSpecialtyDialogProps {
  technicianId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  children: React.ReactNode
}

const specialtyTypes = [
  "Desratización",
  "Desinsectación",
  "Fumigación",
  "Control de Termitas",
  "Desinfección",
  "Higienización",
  "Control de Aves",
  "Sanitización",
]

export function AddSpecialtyDialog({ technicianId, open, onOpenChange, children }: AddSpecialtyDialogProps) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    specialty_type: "",
    level: "intermediate",
    years_experience: "",
    notes: "",
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    const result = await addTechnicianSpecialty({
      technician_id: technicianId,
      specialty_type: formData.specialty_type,
      level: formData.level,
      years_experience: formData.years_experience ? Number.parseInt(formData.years_experience) : undefined,
      notes: formData.notes || undefined,
    })

    setLoading(false)

    if (result.success) {
      toast.success("Especialidad agregada")
      onOpenChange(false)
      setFormData({ specialty_type: "", level: "intermediate", years_experience: "", notes: "" })
      router.refresh()
    } else {
      toast.error(result.error || "Error al agregar especialidad")
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Agregar Especialidad</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label>Tipo de Especialidad</Label>
            <Select
              value={formData.specialty_type}
              onValueChange={(value) => setFormData({ ...formData, specialty_type: value })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Seleccionar especialidad" />
              </SelectTrigger>
              <SelectContent>
                {specialtyTypes.map((type) => (
                  <SelectItem key={type} value={type}>
                    {type}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Nivel</Label>
            <Select value={formData.level} onValueChange={(value) => setFormData({ ...formData, level: value })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="basic">Básico</SelectItem>
                <SelectItem value="intermediate">Intermedio</SelectItem>
                <SelectItem value="advanced">Avanzado</SelectItem>
                <SelectItem value="expert">Experto</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Años de Experiencia (opcional)</Label>
            <Input
              type="number"
              min="0"
              value={formData.years_experience}
              onChange={(e) => setFormData({ ...formData, years_experience: e.target.value })}
              placeholder="Ej: 5"
            />
          </div>

          <div>
            <Label>Notas (opcional)</Label>
            <Textarea
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Información adicional sobre esta especialidad"
            />
          </div>

          <div className="flex gap-2 justify-end">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading || !formData.specialty_type}>
              {loading ? "Guardando..." : "Guardar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
