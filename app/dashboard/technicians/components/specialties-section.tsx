"use client"

import { useState } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Plus, Award, Trash2 } from "lucide-react"
import { AddSpecialtyDialog } from "./add-specialty-dialog"
import { deleteTechnicianSpecialty } from "@/actions/technicians"
import { toast } from "sonner"
import { useRouter } from "next/navigation"

interface SpecialtiesSectionProps {
  technicianId: string
  specialties: any[]
}

const levelColors = {
  basic: "bg-gray-500",
  intermediate: "bg-blue-500",
  advanced: "bg-purple-500",
  expert: "bg-yellow-500",
}

const levelLabels = {
  basic: "Básico",
  intermediate: "Intermedio",
  advanced: "Avanzado",
  expert: "Experto",
}

export function SpecialtiesSection({ technicianId, specialties }: SpecialtiesSectionProps) {
  const router = useRouter()
  const [dialogOpen, setDialogOpen] = useState(false)

  const handleDelete = async (specialtyId: string) => {
    if (!confirm("¿Estás seguro de eliminar esta especialidad?")) return

    const result = await deleteTechnicianSpecialty(specialtyId)
    if (result.success) {
      toast.success("Especialidad eliminada")
      router.refresh()
    } else {
      toast.error(result.error || "Error al eliminar")
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold">Especialidades del Técnico</h3>
        <AddSpecialtyDialog technicianId={technicianId} open={dialogOpen} onOpenChange={setDialogOpen}>
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            Agregar Especialidad
          </Button>
        </AddSpecialtyDialog>
      </div>

      {specialties.length === 0 ? (
        <Card className="p-12 text-center">
          <Award className="mx-auto h-12 w-12 text-muted-foreground opacity-30 mb-4" />
          <p className="text-muted-foreground">No hay especialidades registradas</p>
          <Button variant="outline" className="mt-4 bg-transparent" onClick={() => setDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Agregar Primera Especialidad
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {specialties.map((specialty) => (
            <Card key={specialty.id} className="p-6">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Award className="h-5 w-5 text-primary" />
                  <h4 className="font-semibold">{specialty.specialty_type}</h4>
                </div>
                <Button variant="ghost" size="icon" onClick={() => handleDelete(specialty.id)}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
              <div className="space-y-2">
                <Badge className={levelColors[specialty.level as keyof typeof levelColors]}>
                  {levelLabels[specialty.level as keyof typeof levelLabels]}
                </Badge>
                {specialty.years_experience && (
                  <p className="text-sm text-muted-foreground">{specialty.years_experience} años de experiencia</p>
                )}
                {specialty.notes && <p className="text-sm text-muted-foreground mt-2">{specialty.notes}</p>}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
