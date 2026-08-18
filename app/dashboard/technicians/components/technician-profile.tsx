"use client"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import {
  ArrowLeft,
  Mail,
  Phone,
  Award,
  TrendingUp,
  BarChart3,
  Pencil,
  Clock,
  Calendar,
  Briefcase,
  CheckCircle,
  FileText,
  User,
  MapPin,
  CalendarClock,
  Lock,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { SpecialtiesSection } from "./specialties-section"
import { CertificationsSection } from "./certifications-section"
import { AbsencesSection } from "./absences-section"
import { PerformanceSection } from "./performance-section"
import { AnalyticsTab } from "./analytics-tab"
import { AttendanceSummaryTab } from "./attendance-summary-tab"
import { EditTechnicianDialog } from "./edit-technician-dialog"
import { EditScheduleDialog } from "@/components/technicians/edit-schedule-dialog"
import { UpgradePrompt } from "@/components/upgrade-prompt"

const DAY_LABELS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"]

interface TechnicianProfileProps {
  technician: any
  specialties: any[]
  certifications: any[]
  absences: any[]
  performance: any
  schedule: {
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
  } | null
  attendanceEnabled?: boolean
}

function getInitials(name: string | null): string {
  if (!name) return "??"
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

function formatMinutes(minutes: number | null): string {
  if (!minutes) return "—"
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (m === 0) return `${h}h`
  return `${h}h ${m}m`
}

export function TechnicianProfile({
  technician,
  specialties,
  certifications,
  absences,
  performance,
  schedule,
  attendanceEnabled = false,
}: TechnicianProfileProps) {
  const router = useRouter()
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [scheduleDialogOpen, setScheduleDialogOpen] = useState(false)

  const activeCertifications = certifications.filter((c) => c.status === "active").length
  const expiringCertifications = certifications.filter((c) => c.status === "pending_renewal").length
  const pendingAbsences = absences.filter((a) => a.status === "pending").length
  const completionRate =
    performance && performance.total_services > 0
      ? Math.round((performance.completed_services / performance.total_services) * 100)
      : 0

  const workDays = schedule
    ? [schedule.work_sunday, schedule.work_monday, schedule.work_tuesday, schedule.work_wednesday, schedule.work_thursday, schedule.work_friday, schedule.work_saturday]
    : null
  const workDayCount = workDays ? workDays.filter(Boolean).length : 0

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => router.back()} className="shrink-0">
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold truncate">{technician.full_name}</h1>
          <p className="text-muted-foreground text-sm">Técnico</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setEditDialogOpen(true)} className="rounded-xl">
            <Pencil className="h-4 w-4 mr-2" />
            <span className="hidden sm:inline">Editar</span>
          </Button>
          <Badge
            variant={technician.is_active ? "default" : "secondary"}
            className={`rounded-full px-3 py-1 text-xs ${
              technician.is_active
                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                : ""
            }`}
          >
            {technician.is_active ? "Activo" : "Inactivo"}
          </Badge>
        </div>
      </div>

      {/* Profile Header Card */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden">
        <div className="bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-cyan-500/10 px-6 py-5">
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white text-xl font-bold shadow-lg">
              {getInitials(technician.full_name)}
            </div>
            <div className="flex-1 min-w-0">
              {/* El nombre ya se muestra en el encabezado de la pagina justo
                  arriba -- repetirlo aca era redundante, esta tarjeta solo
                  necesita mostrar los datos de contacto junto al avatar. */}
              <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Mail className="h-3.5 w-3.5" />
                  {technician.email}
                </span>
                {technician.phone && (
                  <span className="flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5" />
                    {technician.phone}
                  </span>
                )}
                {technician.rut && (
                  <span className="flex items-center gap-1">
                    <User className="h-3.5 w-3.5" />
                    {technician.rut}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Quick Stats Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-border">
          <div className="px-4 py-3 text-center">
            <div className="flex items-center justify-center gap-1.5 text-muted-foreground mb-1">
              <Clock className="h-3.5 w-3.5" />
              <span className="text-xs">Jornada</span>
            </div>
            <p className="text-sm font-bold">{formatMinutes(technician.max_daily_minutes)}</p>
          </div>
          <div className="px-4 py-3 text-center">
            <div className="flex items-center justify-center gap-1.5 text-muted-foreground mb-1">
              <Award className="h-3.5 w-3.5" />
              <span className="text-xs">Especialidades</span>
            </div>
            <p className="text-sm font-bold">{specialties.length}</p>
          </div>
          <div className="px-4 py-3 text-center">
            <div className="flex items-center justify-center gap-1.5 text-muted-foreground mb-1">
              <FileText className="h-3.5 w-3.5" />
              <span className="text-xs">Certificaciones</span>
            </div>
            <p className="text-sm font-bold">
              {activeCertifications}
              {expiringCertifications > 0 && (
                <span className="text-xs text-orange-500 ml-1">({expiringCertifications} por vencer)</span>
              )}
            </p>
          </div>
          <div className="px-4 py-3 text-center">
            <div className="flex items-center justify-center gap-1.5 text-muted-foreground mb-1">
              <CalendarClock className="h-3.5 w-3.5" />
              <span className="text-xs">Horario</span>
            </div>
            <p className="text-sm font-bold">
              {schedule ? `${workDayCount} días` : "Sin asignar"}
            </p>
          </div>
        </div>

        {/* Schedule Detail -- editable desde aca, antes solo se podia
            cambiar el horario desde RRHH, no desde la ficha del tecnico. */}
        <Separator />
        <div className="px-6 py-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex items-center gap-2 text-sm text-muted-foreground shrink-0">
              <Calendar className="h-4 w-4" />
              <span className="font-medium">Horario semanal:</span>
            </div>
            {schedule ? (
              <div className="flex items-center gap-3 flex-1 flex-wrap">
                <div className="flex gap-1">
                  {DAY_LABELS.map((label, i) => (
                    <span
                      key={i}
                      className={`w-9 h-9 rounded-lg text-xs font-medium flex items-center justify-center ${
                        workDays?.[i]
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                          : "bg-muted text-muted-foreground/50"
                      }`}
                    >
                      {label}
                    </span>
                  ))}
                </div>
                <Separator orientation="vertical" className="h-6" />
                <div className="text-sm">
                  <span className="font-medium">{schedule.start_time}</span>
                  <span className="text-muted-foreground"> — </span>
                  <span className="font-medium">{schedule.end_time}</span>
                  <span className="text-muted-foreground ml-2">
                    (colación {schedule.lunch_start}–{schedule.lunch_end})
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground flex-1">Sin horario asignado</p>
            )}
            <Button variant="outline" size="sm" onClick={() => setScheduleDialogOpen(true)} className="rounded-lg shrink-0">
              <Pencil className="h-3.5 w-3.5 mr-1.5" />
              Editar Horario
            </Button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="performance" className="space-y-4">
        <TabsList className="grid w-full max-w-3xl grid-cols-6 h-auto p-1 bg-muted/50">
          <TabsTrigger value="performance" className="flex items-center gap-1.5 text-xs py-2">
            <TrendingUp className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Desempeño</span>
          </TabsTrigger>
          <TabsTrigger value="analytics" className="flex items-center gap-1.5 text-xs py-2">
            <BarChart3 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Analytics</span>
          </TabsTrigger>
          <TabsTrigger value="attendance" className="flex items-center gap-1.5 text-xs py-2">
            <Clock className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Horas</span>
            {!attendanceEnabled && <Lock className="h-3 w-3 ml-0.5" />}
          </TabsTrigger>
          <TabsTrigger value="specialties" className="flex items-center gap-1.5 text-xs py-2">
            <Award className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Especialidades</span>
          </TabsTrigger>
          <TabsTrigger value="certifications" className="flex items-center gap-1.5 text-xs py-2">
            <FileText className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Certificados</span>
          </TabsTrigger>
          <TabsTrigger value="absences" className="flex items-center gap-1.5 text-xs py-2">
            <Calendar className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Ausencias</span>
            {pendingAbsences > 0 && (
              <Badge className="ml-1 h-4 w-4 rounded-full p-0 text-[9px] flex items-center justify-center bg-orange-500">
                {pendingAbsences}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="performance">
          <PerformanceSection technicianId={technician.id} performance={performance} />
        </TabsContent>

        <TabsContent value="analytics">
          <AnalyticsTab technicianId={technician.id} />
        </TabsContent>

        <TabsContent value="attendance">
          {attendanceEnabled ? (
            <AttendanceSummaryTab technicianId={technician.id} />
          ) : (
            <UpgradePrompt feature="Horas trabajadas y asistencia" />
          )}
        </TabsContent>

        <TabsContent value="specialties">
          <SpecialtiesSection technicianId={technician.id} specialties={specialties} />
        </TabsContent>

        <TabsContent value="certifications">
          <CertificationsSection technicianId={technician.id} certifications={certifications} />
        </TabsContent>

        <TabsContent value="absences">
          <AbsencesSection technicianId={technician.id} absences={absences} />
        </TabsContent>
      </Tabs>

      <EditTechnicianDialog technician={technician} open={editDialogOpen} onOpenChange={setEditDialogOpen} />

      <EditScheduleDialog
        technicianId={technician.id}
        technicianName={technician.full_name || ""}
        open={scheduleDialogOpen}
        onOpenChange={setScheduleDialogOpen}
        initialSchedule={schedule}
        onSaved={() => router.refresh()}
      />
    </div>
  )
}
