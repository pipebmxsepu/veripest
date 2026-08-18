"use client"

import { useState, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { useToast } from "@/components/ui/use-toast"
import {
  Users,
  RefreshCw,
  Search,
  Loader2,
  AlertCircle,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Mail,
  Phone,
  Eye,
  Edit,
  CalendarClock,
  Save,
  Briefcase,
} from "lucide-react"
import Link from "next/link"
import { getCompanyStaff } from "@/actions/users"
import { getCompanySchedules, upsertWorkSchedule } from "@/actions/work-schedules"
import { EditUserDialog } from "@/components/users/edit-user-dialog"
import { AddTeamMemberDialog } from "./add-team-member-dialog"
import { updateUser, toggleUserStatus } from "@/actions/users"
import type { UserWithDetails } from "@/types/users"
import { getRoleLabel, getRoleColor } from "@/types/users"

interface TeamTabProps {
  companyId: string
}

interface ScheduleInfo {
  technician_id: string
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
}

const DAY_LABELS = ["D", "L", "M", "X", "J", "V", "S"]
const DAYS = [
  { key: "monday", label: "Lunes" },
  { key: "tuesday", label: "Martes" },
  { key: "wednesday", label: "Miércoles" },
  { key: "thursday", label: "Jueves" },
  { key: "friday", label: "Viernes" },
  { key: "saturday", label: "Sábado" },
  { key: "sunday", label: "Domingo" },
] as const

const PAGE_SIZE = 20

export function TeamTab({ companyId }: TeamTabProps) {
  const [loading, setLoading] = useState(true)
  const [dataLoading, setDataLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [technicians, setTechnicians] = useState<UserWithDetails[]>([])
  const [schedules, setSchedules] = useState<Map<string, ScheduleInfo>>(new Map())

  const [searchTerm, setSearchTerm] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [roleFilter, setRoleFilter] = useState("all")

  const [currentPage, setCurrentPage] = useState(1)

  const [editingUser, setEditingUser] = useState<UserWithDetails | null>(null)
  const [isEditUserOpen, setIsEditUserOpen] = useState(false)
  const [isUpdatingUser, setIsUpdatingUser] = useState(false)

  // Schedule editor state
  const [editingSchedule, setEditingSchedule] = useState<UserWithDetails | null>(null)
  const [scheduleForm, setScheduleForm] = useState({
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
  })
  const [expandedDays, setExpandedDays] = useState<Set<string>>(new Set())
  const [isSavingSchedule, setIsSavingSchedule] = useState(false)

  const { toast } = useToast()

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchTerm), 300)
    return () => clearTimeout(timer)
  }, [searchTerm])

  const fetchData = useCallback(async () => {
    setDataLoading(true)
    setError(null)
    try {
      const [techResult, schedulesResult] = await Promise.all([
        getCompanyStaff(),
        getCompanySchedules(),
      ])

      if (techResult.success) {
        let filtered = techResult.data || []
        if (debouncedSearch) {
          const search = debouncedSearch.toLowerCase()
          filtered = filtered.filter(
            (t) =>
              t.full_name?.toLowerCase().includes(search) ||
              t.email?.toLowerCase().includes(search)
          )
        }
        if (statusFilter === "active") filtered = filtered.filter((t) => t.is_active)
        if (statusFilter === "inactive") filtered = filtered.filter((t) => !t.is_active)
        if (roleFilter === "admin") filtered = filtered.filter((t) => t.role !== "technician")
        if (roleFilter === "technician") filtered = filtered.filter((t) => t.role === "technician")

        // Agrupados: administrativos primero, tecnicos despues -- antes
        // quedaban mezclados en el orden que devolvia la consulta, dificil
        // de escanear visualmente cuando el equipo tiene ambos tipos.
        filtered = [...filtered].sort((a, b) => {
          const aIsTech = a.role === "technician" ? 1 : 0
          const bIsTech = b.role === "technician" ? 1 : 0
          if (aIsTech !== bIsTech) return aIsTech - bIsTech
          return (a.full_name || "").localeCompare(b.full_name || "")
        })

        setTechnicians(filtered)
      }

      if (schedulesResult.success && schedulesResult.data) {
        const scheduleMap = new Map<string, ScheduleInfo>()
        for (const item of schedulesResult.data) {
          scheduleMap.set(item.technician.id, {
            technician_id: item.technician.id,
            schedule: item.schedule,
          })
        }
        setSchedules(scheduleMap)
      }
    } catch {
      setError("No se pudo cargar la información.")
    } finally {
      setDataLoading(false)
      setLoading(false)
    }
  }, [debouncedSearch, statusFilter, roleFilter])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  useEffect(() => {
    setCurrentPage(1)
  }, [debouncedSearch, statusFilter, roleFilter])

  const paginatedTechnicians = technicians.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  )
  const totalPages = Math.ceil(technicians.length / PAGE_SIZE)

  const handleUpdateUser = async (formData: FormData) => {
    if (!editingUser) return
    setIsUpdatingUser(true)
    try {
      const result = await updateUser(formData)
      if (result.success) {
        setIsEditUserOpen(false)
        setEditingUser(null)
        toast({ title: "Técnico actualizado", description: result.message })
        fetchData()
      } else {
        toast({ title: "Error", description: result.message, variant: "destructive" })
      }
    } catch {
      toast({ title: "Error", description: "No se pudo actualizar.", variant: "destructive" })
    } finally {
      setIsUpdatingUser(false)
    }
  }

  const handleToggleStatus = async (user: UserWithDetails) => {
    try {
      const formData = new FormData()
      formData.append("user_id", user.id)
      formData.append("current_status", user.is_active.toString())
      const result = await toggleUserStatus(formData)
      if (result.success) {
        toast({ title: "Estado actualizado", description: result.message })
        fetchData()
      } else {
        toast({ title: "Error", description: result.message, variant: "destructive" })
      }
    } catch {
      toast({ title: "Error", description: "No se pudo cambiar el estado.", variant: "destructive" })
    }
  }

  const openScheduleEditor = (tech: UserWithDetails) => {
    setEditingSchedule(tech)
    setExpandedDays(new Set())
    const existing = schedules.get(tech.id)
    if (existing?.schedule) {
      const s = existing.schedule
      setScheduleForm({
        start_time: s.start_time,
        end_time: s.end_time,
        lunch_start: s.lunch_start,
        lunch_end: s.lunch_end,
        work_monday: s.work_monday,
        work_tuesday: s.work_tuesday,
        work_wednesday: s.work_wednesday,
        work_thursday: s.work_thursday,
        work_friday: s.work_friday,
        work_saturday: s.work_saturday,
        work_sunday: s.work_sunday,
      })
    } else {
      setScheduleForm({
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
      })
    }
  }

  const handleSaveSchedule = async () => {
    if (!editingSchedule) return
    setIsSavingSchedule(true)
    const result = await upsertWorkSchedule({
      technician_id: editingSchedule.id,
      ...scheduleForm,
    })
    setIsSavingSchedule(false)

    if (result.success) {
      toast.success("Horario guardado")
      setEditingSchedule(null)
      fetchData()
    } else {
      toast.error(result.error || "Error al guardar")
    }
  }

  const toggleDayExpand = (dayKey: string) => {
    setExpandedDays((prev) => {
      const next = new Set(prev)
      if (next.has(dayKey)) next.delete(dayKey)
      else next.add(dayKey)
      return next
    })
  }

  const getScheduleSummary = (techId: string) => {
    const info = schedules.get(techId)
    if (!info?.schedule) return null
    const s = info.schedule
    const workDays = [s.work_monday, s.work_tuesday, s.work_wednesday, s.work_thursday, s.work_friday, s.work_saturday, s.work_sunday]
    const dayCount = workDays.filter(Boolean).length
    return `${dayCount} días · ${s.start_time}-${s.end_time}`
  }

  const getDayLabels = (techId: string) => {
    const info = schedules.get(techId)
    if (!info?.schedule) return null
    const s = info.schedule
    return [s.work_sunday, s.work_monday, s.work_tuesday, s.work_wednesday, s.work_thursday, s.work_friday, s.work_saturday]
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">Cargando equipo...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center max-w-md">
          <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-3" />
          <p className="font-medium mb-2">Error al cargar datos</p>
          <p className="text-sm text-muted-foreground mb-4">{error}</p>
          <Button onClick={fetchData} size="sm">
            <RefreshCw className="h-4 w-4 mr-2" /> Reintentar
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
        <div className="rounded-xl border border-border bg-card p-3">
          <div className="flex items-center justify-between mb-1">
            <p className="text-xs font-medium text-muted-foreground">Total</p>
            <Users className="h-4 w-4 text-muted-foreground" />
          </div>
          <p className="text-xl font-bold">{technicians.length}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-3">
          <div className="flex items-center justify-between mb-1">
            <p className="text-xs font-medium text-muted-foreground">Activos</p>
            <Briefcase className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="text-xl font-bold text-emerald-600">{technicians.filter((t) => t.is_active).length}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-3">
          <div className="flex items-center justify-between mb-1">
            <p className="text-xs font-medium text-muted-foreground">Técnicos con horario</p>
            <CalendarClock className="h-4 w-4 text-blue-500" />
          </div>
          <p className="text-xl font-bold text-blue-600">
            {technicians.filter((t) => t.role === "technician" && schedules.get(t.id)?.schedule).length}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-3">
          <div className="flex items-center justify-between mb-1">
            <p className="text-xs font-medium text-muted-foreground">Técnicos sin horario</p>
            <CalendarClock className="h-4 w-4 text-orange-500" />
          </div>
          <p className="text-xl font-bold text-orange-600">
            {technicians.filter((t) => t.role === "technician" && !schedules.get(t.id)?.schedule).length}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por nombre o email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 h-10"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Select value={roleFilter} onValueChange={setRoleFilter}>
            <SelectTrigger className="w-[150px] h-9"><SelectValue placeholder="Rol" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los roles</SelectItem>
              <SelectItem value="admin">Administrativos</SelectItem>
              <SelectItem value="technician">Técnicos</SelectItem>
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[130px] h-9"><SelectValue placeholder="Estado" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="active">Activos</SelectItem>
              <SelectItem value="inactive">Inactivos</SelectItem>
            </SelectContent>
          </Select>
          <Button onClick={fetchData} variant="outline" size="sm" className="h-9" disabled={dataLoading}>
            {dataLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          </Button>
          <AddTeamMemberDialog onCreated={fetchData} />
        </div>
      </div>

      {/* Results count */}
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          {debouncedSearch || statusFilter !== "all"
            ? `${technicians.length} resultados`
            : `${technicians.length} miembros del equipo`}
        </p>
      </div>

      {/* Technician List */}
      {technicians.length === 0 ? (
        <div className="rounded-xl border border-border p-12 text-center">
          <Users className="mx-auto h-12 w-12 text-muted-foreground/40 mb-3" />
          <p className="text-sm font-medium text-muted-foreground">
            {debouncedSearch || statusFilter !== "all"
              ? "No se encontraron miembros del equipo con los filtros aplicados"
              : "No hay miembros del equipo registrados"}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {paginatedTechnicians.map((tech, i) => {
            const scheduleSummary = getScheduleSummary(tech.id)
            const dayLabels = getDayLabels(tech.id)
            const isTechnician = tech.role === "technician"
            // Encabezado de seccion solo cuando el rol cambia respecto al
            // anterior -- con la lista ya ordenada (administrativos primero),
            // esto separa el listado en 2 grupos visuales sin romper la
            // paginacion existente.
            const prevIsTechnician = i > 0 ? paginatedTechnicians[i - 1].role === "technician" : null
            const showSectionHeader = prevIsTechnician === null || prevIsTechnician !== isTechnician

            return (
              <div key={tech.id}>
                {showSectionHeader && (
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide px-1 pt-2 pb-1 first:pt-0">
                    {isTechnician ? "Técnicos" : "Administrativos"}
                  </p>
                )}
                <div
                  className="rounded-xl border border-border bg-card hover:bg-muted/30 transition-colors overflow-hidden"
                >
                <div className="flex items-center gap-4 p-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold truncate">{tech.full_name}</p>
                      <Badge
                        variant={tech.is_active ? "default" : "secondary"}
                        className="rounded-full text-[10px] px-2 py-0"
                      >
                        {tech.is_active ? "Activo" : "Inactivo"}
                      </Badge>
                      <Badge variant="outline" className={`rounded-full text-[10px] px-2 py-0 ${getRoleColor(tech.role)}`}>
                        {getRoleLabel(tech.role)}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Mail className="h-3 w-3" />
                        {tech.email}
                      </span>
                      {tech.phone && (
                        <span className="flex items-center gap-1">
                          <Phone className="h-3 w-3" />
                          {tech.phone}
                        </span>
                      )}
                    </div>
                    {/* Schedule summary -- solo aplica a tecnicos, el horario
                        laboral se usa para asignacion de servicios y rutas */}
                    {tech.role === "technician" && (
                      <div className="flex items-center gap-2 mt-2">
                        {scheduleSummary ? (
                          <>
                            <span className="text-xs text-muted-foreground flex items-center gap-1">
                              <CalendarClock className="h-3 w-3" />
                              {scheduleSummary}
                            </span>
                            <div className="flex gap-0.5">
                              {dayLabels?.map((active, i) => (
                                <span
                                  key={i}
                                  className={`w-4 h-4 rounded text-[8px] flex items-center justify-center ${
                                    active
                                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                                      : "bg-gray-100 text-gray-400 dark:bg-gray-800 dark:text-gray-600"
                                  }`}
                                >
                                  {DAY_LABELS[i]}
                                </span>
                              ))}
                            </div>
                          </>
                        ) : (
                          <span className="text-xs text-orange-500 flex items-center gap-1">
                            <CalendarClock className="h-3 w-3" />
                            Sin horario asignado
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    {tech.role === "technician" && (
                      <>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => openScheduleEditor(tech)}
                          title="Editar horario"
                        >
                          <CalendarClock className="h-4 w-4" />
                        </Button>
                        <Link href={`/dashboard/technicians/${tech.id}`}>
                          <Button variant="ghost" size="icon" className="h-8 w-8" title="Ver ficha">
                            <Eye className="h-4 w-4" />
                          </Button>
                        </Link>
                      </>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => { setEditingUser(tech); setIsEditUserOpen(true) }}
                      title="Editar datos"
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <p className="text-xs text-muted-foreground">
            Mostrando {((currentPage - 1) * PAGE_SIZE) + 1}-{Math.min(currentPage * PAGE_SIZE, technicians.length)} de {technicians.length}
          </p>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon" className="h-8 w-8" disabled={currentPage === 1} onClick={() => setCurrentPage((p) => p - 1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
              let page: number
              if (totalPages <= 5) page = i + 1
              else if (currentPage <= 3) page = i + 1
              else if (currentPage >= totalPages - 2) page = totalPages - 4 + i
              else page = currentPage - 2 + i
              return (
                <Button key={page} variant={page === currentPage ? "default" : "outline"} size="icon" className="h-8 w-8 text-xs" onClick={() => setCurrentPage(page)}>
                  {page}
                </Button>
              )
            })}
            <Button variant="outline" size="icon" className="h-8 w-8" disabled={currentPage === totalPages} onClick={() => setCurrentPage((p) => p + 1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Edit User Dialog */}
      {editingUser && (
        <EditUserDialog
          user={editingUser}
          companies={[]}
          isOpen={isEditUserOpen}
          onOpenChange={setIsEditUserOpen}
          onUpdateUser={handleUpdateUser}
          isUpdating={isUpdatingUser}
        />
      )}

      {/* Schedule Editor Dialog */}
      <Dialog open={!!editingSchedule} onOpenChange={() => setEditingSchedule(null)}>
        <DialogContent className="sm:max-w-lg rounded-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarClock className="h-5 w-5" />
              Horario — {editingSchedule?.full_name}
            </DialogTitle>
            <DialogDescription>
              Este horario también se usa para la asignación automática de servicios y la
              optimización de rutas de este técnico, no solo para el módulo de asistencia.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 mt-4">
            {/* Global schedule */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Inicio jornada</Label>
                <Input
                  type="time"
                  value={scheduleForm.start_time}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, start_time: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Fin jornada</Label>
                <Input
                  type="time"
                  value={scheduleForm.end_time}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, end_time: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Inicio colación</Label>
                <Input
                  type="time"
                  value={scheduleForm.lunch_start}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, lunch_start: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Fin colación</Label>
                <Input
                  type="time"
                  value={scheduleForm.lunch_end}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, lunch_end: e.target.value })}
                />
              </div>
            </div>

            {/* Day toggles */}
            <div className="space-y-2">
              <Label className="text-sm font-semibold">Días laborales</Label>
              <div className="flex gap-1">
                {["L", "M", "X", "J", "V", "S", "D"].map((label, i) => {
                  const dayKeys = ["work_monday", "work_tuesday", "work_wednesday", "work_thursday", "work_friday", "work_saturday", "work_sunday"] as const
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setScheduleForm({ ...scheduleForm, [dayKeys[i]]: !scheduleForm[dayKeys[i]] })}
                      className={`w-9 h-9 rounded-lg text-xs font-medium transition-colors ${
                        scheduleForm[dayKeys[i]]
                          ? "bg-emerald-500 text-white"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {label}
                    </button>
                  )
                })}
              </div>
            </div>

            <Button
              onClick={handleSaveSchedule}
              disabled={isSavingSchedule}
              className="w-full rounded-xl"
            >
              {isSavingSchedule ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <Save className="h-4 w-4 mr-2" />
              )}
              Guardar Horario
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
