"use client"

import { useState } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Plus, Calendar, CheckCircle, XCircle, Clock, AlertTriangle } from "lucide-react"
import { AddAbsenceDialog } from "./add-absence-dialog"
import { updateAbsenceStatus } from "@/actions/technicians"
import { toast } from "sonner"
import { useRouter } from "next/navigation"

interface AbsencesSectionProps {
  technicianId: string
  absences: any[]
}

const reasonConfig: Record<string, { label: string; color: string }> = {
  vacation: { label: "Vacaciones", color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300" },
  sick: { label: "Enfermedad", color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300" },
  personal: { label: "Personal", color: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300" },
  training: { label: "Capacitación", color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300" },
  other: { label: "Otro", color: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300" },
}

const statusConfig: Record<string, { label: string; icon: typeof CheckCircle; color: string }> = {
  approved: { label: "Aprobada", icon: CheckCircle, color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300" },
  rejected: { label: "Rechazada", icon: XCircle, color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300" },
  pending: { label: "Pendiente", icon: Clock, color: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300" },
}

export function AbsencesSection({ technicianId, absences }: AbsencesSectionProps) {
  const router = useRouter()
  const [dialogOpen, setDialogOpen] = useState(false)

  const pendingAbsences = absences.filter((a) => a.status === "pending")
  const approvedAbsences = absences.filter((a) => a.status === "approved")
  const rejectedAbsences = absences.filter((a) => a.status === "rejected")

  const handleStatusChange = async (absenceId: string, status: "approved" | "rejected") => {
    const result = await updateAbsenceStatus(absenceId, status)
    if (result.success) {
      toast.success(`Ausencia ${status === "approved" ? "aprobada" : "rechazada"}`)
      router.refresh()
    } else {
      toast.error(result.error || "Error al actualizar")
    }
  }

  const getDurationDays = (start: string, end: string) => {
    const startDate = new Date(start)
    const endDate = new Date(end)
    const diffMs = endDate.getTime() - startDate.getTime()
    return Math.ceil(diffMs / (1000 * 60 * 60 * 24)) + 1
  }

  const isCurrentlyActive = (start: string, end: string) => {
    const now = new Date()
    const startDate = new Date(start)
    const endDate = new Date(end)
    return now >= startDate && now <= endDate
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="text-lg font-semibold">Ausencias</h3>
          {absences.length > 0 && (
            <Badge variant="outline" className="rounded-full text-xs">
              {absences.length}
            </Badge>
          )}
        </div>
        <AddAbsenceDialog technicianId={technicianId} open={dialogOpen} onOpenChange={setDialogOpen}>
          <Button size="sm" className="rounded-xl">
            <Plus className="h-4 w-4 mr-1" />
            Registrar
          </Button>
        </AddAbsenceDialog>
      </div>

      {/* Summary */}
      {absences.length > 0 && (
        <div className="flex gap-2">
          {pendingAbsences.length > 0 && (
            <Badge className="rounded-full bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300">
              <Clock className="h-3 w-3 mr-1" />
              {pendingAbsences.length} pendientes
            </Badge>
          )}
          {approvedAbsences.length > 0 && (
            <Badge className="rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
              <CheckCircle className="h-3 w-3 mr-1" />
              {approvedAbsences.length} aprobadas
            </Badge>
          )}
          {rejectedAbsences.length > 0 && (
            <Badge className="rounded-full bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300">
              <XCircle className="h-3 w-3 mr-1" />
              {rejectedAbsences.length} rechazadas
            </Badge>
          )}
        </div>
      )}

      {absences.length === 0 ? (
        <div className="rounded-2xl border border-border p-12 text-center">
          <Calendar className="mx-auto h-12 w-12 text-muted-foreground/30 mb-3" />
          <p className="text-sm font-medium text-muted-foreground">No hay ausencias registradas</p>
          <p className="text-xs text-muted-foreground/70 mt-1">Registra la primera ausencia para comenzar</p>
          <Button variant="outline" className="mt-4 rounded-xl" onClick={() => setDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Registrar Ausencia
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {absences.map((absence) => {
            const reason = reasonConfig[absence.reason] || reasonConfig.other
            const status = statusConfig[absence.status] || statusConfig.pending
            const StatusIcon = status.icon
            const duration = getDurationDays(absence.start_date, absence.end_date)
            const currentlyActive = isCurrentlyActive(absence.start_date, absence.end_date)

            return (
              <Card key={absence.id} className="p-4 hover:shadow-sm transition-shadow">
                <div className="flex items-start gap-3">
                  <div className={`p-2 rounded-lg ${status.color}`}>
                    <StatusIcon className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-semibold">{reason.label}</h4>
                      <Badge className={`rounded-full text-[10px] ${status.color}`}>
                        {status.label}
                      </Badge>
                      {currentlyActive && (
                        <Badge className="rounded-full text-[10px] bg-blue-100 text-blue-700">
                          En curso
                        </Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {new Date(absence.start_date).toLocaleDateString("es-CL", { day: "numeric", month: "short" })}
                        {" — "}
                        {new Date(absence.end_date).toLocaleDateString("es-CL", { day: "numeric", month: "short" })}
                      </span>
                      <span className="text-muted-foreground/70">
                        {duration} {duration === 1 ? "día" : "días"}
                      </span>
                    </div>

                    {absence.notes && (
                      <p className="text-xs text-muted-foreground mt-2 line-clamp-2">{absence.notes}</p>
                    )}
                  </div>

                  {absence.status === "pending" && (
                    <div className="flex gap-1.5 shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 rounded-xl text-emerald-600 border-emerald-200 hover:bg-emerald-50 dark:border-emerald-800 dark:hover:bg-emerald-950/30"
                        onClick={() => handleStatusChange(absence.id, "approved")}
                      >
                        <CheckCircle className="h-3.5 w-3.5 mr-1" />
                        Aprobar
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 rounded-xl text-red-600 border-red-200 hover:bg-red-50 dark:border-red-800 dark:hover:bg-red-950/30"
                        onClick={() => handleStatusChange(absence.id, "rejected")}
                      >
                        <XCircle className="h-3.5 w-3.5 mr-1" />
                        Rechazar
                      </Button>
                    </div>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
