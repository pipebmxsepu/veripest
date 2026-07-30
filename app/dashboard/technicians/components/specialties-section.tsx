"use client"

import { useState } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Plus, Award, Trash2, Star, Clock } from "lucide-react"
import { AddSpecialtyDialog } from "./add-specialty-dialog"
import { deleteTechnicianSpecialty } from "@/actions/technicians"
import { toast } from "sonner"
import { useRouter } from "next/navigation"

interface SpecialtiesSectionProps {
  technicianId: string
  specialties: any[]
}

const levelConfig = {
  basic: { label: "Básico", color: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300", bars: 1 },
  intermediate: { label: "Intermedio", color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300", bars: 2 },
  advanced: { label: "Avanzado", color: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300", bars: 3 },
  expert: { label: "Experto", color: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300", bars: 4 },
}

export function SpecialtiesSection({ technicianId, specialties }: SpecialtiesSectionProps) {
  const router = useRouter()
  const [dialogOpen, setDialogOpen] = useState(false)

  const handleDelete = async (specialtyId: string, name: string) => {
    if (!confirm(`¿Eliminar especialidad "${name}"?`)) return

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
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="text-lg font-semibold">Especialidades</h3>
          {specialties.length > 0 && (
            <Badge variant="outline" className="rounded-full text-xs">
              {specialties.length}
            </Badge>
          )}
        </div>
        <AddSpecialtyDialog technicianId={technicianId} open={dialogOpen} onOpenChange={setDialogOpen}>
          <Button size="sm" className="rounded-xl">
            <Plus className="h-4 w-4 mr-1" />
            Agregar
          </Button>
        </AddSpecialtyDialog>
      </div>

      {specialties.length === 0 ? (
        <div className="rounded-2xl border border-border p-12 text-center">
          <Award className="mx-auto h-12 w-12 text-muted-foreground/30 mb-3" />
          <p className="text-sm font-medium text-muted-foreground">No hay especialidades registradas</p>
          <p className="text-xs text-muted-foreground/70 mt-1">Agrega la primera especialidad para comenzar</p>
          <Button variant="outline" className="mt-4 rounded-xl" onClick={() => setDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Agregar Especialidad
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {specialties.map((specialty) => {
            const level = levelConfig[specialty.level as keyof typeof levelConfig] || levelConfig.intermediate

            return (
              <Card key={specialty.id} className="p-4 hover:shadow-sm transition-shadow">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600">
                      <Award className="h-3.5 w-3.5 text-white" />
                    </div>
                    <div>
                      <h4 className="text-sm font-semibold">{specialty.specialty_type}</h4>
                      <Badge className={`mt-1 rounded-full text-[10px] ${level.color}`}>
                        {level.label}
                      </Badge>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 opacity-50 hover:opacity-100"
                    onClick={() => handleDelete(specialty.id, specialty.specialty_type)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </div>

                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  {specialty.years_experience && (
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {specialty.years_experience} {specialty.years_experience === 1 ? "año" : "años"}
                    </span>
                  )}
                  {/* Level bars */}
                  <div className="flex gap-0.5 ml-auto">
                    {[1, 2, 3, 4].map((bar) => (
                      <div
                        key={bar}
                        className={`w-4 h-1.5 rounded-full ${
                          bar <= level.bars ? "bg-emerald-500" : "bg-muted"
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {specialty.notes && (
                  <p className="text-xs text-muted-foreground mt-2 line-clamp-2">{specialty.notes}</p>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
