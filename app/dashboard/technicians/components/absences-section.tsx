"use client"

import { useState } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Plus, Calendar, CheckCircle, XCircle } from "lucide-react"
import { AddAbsenceDialog } from "./add-absence-dialog"
import { updateAbsenceStatus } from "@/actions/technicians"
import { toast } from "sonner"
import { useRouter } from "next/navigation"

interface AbsencesSectionProps {
  technicianId: string
  absences: any[]
}

const reasonLabels = {
  vacation: "Vacaciones",
  sick: "Enfermedad",
  personal: "Personal",
  training: "Capacitación",
  other: "Otro",
}

export function AbsencesSection({ technicianId, absences }: AbsencesSectionProps) {
  const router = useRouter()
  const [dialogOpen, setDialogOpen] = useState(false)

  const handleStatusChange = async (absenceId: string, status: "approved" | "rejected") => {
    const result = await updateAbsenceStatus(absenceId, status)
    if (result.success) {
      toast.success(`Ausencia ${status === "approved" ? "aprobada" : "rechazada"}`)
      router.refresh()
    } else {
      toast.error(result.error || "Error al actualizar")
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "approved":
        return <Badge className="bg-green-500">Aprobada</Badge>
      case "rejected":
        return <Badge variant="destructive">Rechazada</Badge>
      default:
        return <Badge className="bg-yellow-500">Pendiente</Badge>
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold">Ausencias Programadas</h3>
        <AddAbsenceDialog technicianId={technicianId} open={dialogOpen} onOpenChange={setDialogOpen}>
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            Registrar Ausencia
          </Button>
        </AddAbsenceDialog>
      </div>

      {absences.length === 0 ? (
        <Card className="p-12 text-center">
          <Calendar className="mx-auto h-12 w-12 text-muted-foreground opacity-30 mb-4" />
          <p className="text-muted-foreground">No hay ausencias registradas</p>
          <Button variant="outline" className="mt-4 bg-transparent" onClick={() => setDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Registrar Primera Ausencia
          </Button>
        </Card>
      ) : (
        <div className="space-y-4">
          {absences.map((absence) => (
            <Card key={absence.id} className="p-6">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Calendar className="h-5 w-5 text-primary" />
                  <div>
                    <h4 className="font-semibold">{reasonLabels[absence.reason as keyof typeof reasonLabels]}</h4>
                    <p className="text-sm text-muted-foreground">
                      {new Date(absence.start_date).toLocaleDateString("es-CL")} -{" "}
                      {new Date(absence.end_date).toLocaleDateString("es-CL")}
                    </p>
                  </div>
                </div>
                {getStatusBadge(absence.status)}
              </div>

              {absence.notes && <p className="text-sm text-muted-foreground mb-4">{absence.notes}</p>}

              {absence.status === "pending" && (
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-green-600 border-green-600 hover:bg-green-50 bg-transparent"
                    onClick={() => handleStatusChange(absence.id, "approved")}
                  >
                    <CheckCircle className="h-4 w-4 mr-2" />
                    Aprobar
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-red-600 border-red-600 hover:bg-red-50 bg-transparent"
                    onClick={() => handleStatusChange(absence.id, "rejected")}
                  >
                    <XCircle className="h-4 w-4 mr-2" />
                    Rechazar
                  </Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
