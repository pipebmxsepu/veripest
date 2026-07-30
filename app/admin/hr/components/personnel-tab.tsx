"use client"

import { useState, useEffect, useCallback, useMemo } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useToast } from "@/components/ui/use-toast"
import {
  Users,
  RefreshCw,
  Search,
  Filter,
  Loader2,
  AlertCircle,
  X,
  Shield,
  UserX,
  Clock,
  Building,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  ChevronDown,
  Phone,
  Mail,
  Calendar,
  Award,
  TrendingUp,
  Eye,
  Edit,
  Trash2,
  KeyRound,
  UserCheck,
  Briefcase,
  CalendarClock,
  Save,
} from "lucide-react"
import {
  getAllUsers,
  getUserStats,
  getActiveCompanies,
  createUser,
  updateUser,
  toggleUserStatus,
  resetUserPassword,
  deleteUser,
  getTechnicianById,
} from "@/actions/users"
import { getCompanySchedules, upsertWorkSchedule } from "@/actions/work-schedules"
import { UserRow } from "@/components/users/user-row"
import { CreateUserDialog } from "@/components/users/create-user-dialog"
import { EditUserDialog } from "@/components/users/edit-user-dialog"
import { DeleteUserDialog } from "@/components/users/delete-user-dialog"
import { ResetPasswordDialog } from "@/components/users/reset-password-dialog"
import type { UserWithDetails, UserStats, UserFilters } from "@/types/users"

interface PersonnelTabProps {
  companyId: string
}

interface Company { id: string; name: string; status: string }

const PAGE_SIZE = 20

export function PersonnelTab({ companyId }: PersonnelTabProps) {
  const [loading, setLoading] = useState(true)
  const [dataLoading, setDataLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [allUsers, setAllUsers] = useState<UserWithDetails[]>([])
  const [stats, setStats] = useState<UserStats | null>(null)
  const [companies, setCompanies] = useState<Company[]>([])

  const [searchTerm, setSearchTerm] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [roleFilter, setRoleFilter] = useState("all")
  const [statusFilter, setStatusFilter] = useState("all")

  const [currentPage, setCurrentPage] = useState(1)
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set())

  const [isCreatingUser, setIsCreatingUser] = useState(false)
  const [editingUser, setEditingUser] = useState<UserWithDetails | null>(null)
  const [isEditUserOpen, setIsEditUserOpen] = useState(false)
  const [isUpdatingUser, setIsUpdatingUser] = useState(false)
  const [deletingUser, setDeletingUser] = useState<UserWithDetails | null>(null)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [resetPasswordUser, setResetPasswordUser] = useState<UserWithDetails | null>(null)
  const [isResetOpen, setIsResetOpen] = useState(false)

  // Schedule state
  const [schedules, setSchedules] = useState<Map<string, { start_time: string; end_time: string; lunch_start: string; lunch_end: string; work_monday: boolean; work_tuesday: boolean; work_wednesday: boolean; work_thursday: boolean; work_friday: boolean; work_saturday: boolean; work_sunday: boolean }>>(new Map())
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
  const [isSavingSchedule, setIsSavingSchedule] = useState(false)

  const { toast } = useToast()

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchTerm), 300)
    return () => clearTimeout(timer)
  }, [searchTerm])

  const fetchCompanies = async () => {
    try {
      const data = await getActiveCompanies()
      setCompanies(data)
    } catch {}
  }

  const fetchUsersData = useCallback(
    async (showToast = false) => {
      setDataLoading(true)
      setError(null)
      try {
        const filters: UserFilters = {
          search: debouncedSearch,
          role: roleFilter,
          status: statusFilter,
          activity: "all",
          company: companyId || "all",
        }
        const [usersData, statsData, schedulesResult] = await Promise.all([
          getAllUsers(filters),
          getUserStats(),
          getCompanySchedules(),
        ])
        setAllUsers(usersData)
        setStats(statsData)
        if (schedulesResult.success && schedulesResult.data) {
          const scheduleMap = new Map()
          for (const item of schedulesResult.data) {
            if (item.schedule) scheduleMap.set(item.technician.id, item.schedule)
          }
          setSchedules(scheduleMap)
        }
        if (showToast) toast({ title: "Datos actualizados", description: "Información de personal actualizada." })
      } catch {
        setError("No se pudo cargar la información de personal.")
        toast({ title: "Error", description: "No se pudo cargar la información.", variant: "destructive" })
      } finally {
        setDataLoading(false)
        setLoading(false)
      }
    },
    [debouncedSearch, roleFilter, statusFilter, companyId, toast],
  )

  useEffect(() => { fetchCompanies() }, [])
  useEffect(() => { fetchUsersData() }, [fetchUsersData])
  useEffect(() => { setCurrentPage(1) }, [debouncedSearch, roleFilter, statusFilter])

  const groupedUsers = useMemo(() => {
    const admins: UserWithDetails[] = []
    const techs: UserWithDetails[] = []

    for (const user of allUsers) {
      if (user.role === "company_admin" || user.role === "global_admin") {
        admins.push(user)
      } else {
        techs.push(user)
      }
    }

    return { admins, techs }
  }, [allUsers])

  const paginatedUsers = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE
    return allUsers.slice(start, start + PAGE_SIZE)
  }, [allUsers, currentPage])

  const totalPages = Math.ceil(allUsers.length / PAGE_SIZE)

  const computedStats = useMemo(() => {
    if (!stats) return null
    return {
      total: allUsers.length,
      admins: allUsers.filter((u) => u.role === "company_admin" || u.role === "global_admin").length,
      technicians: allUsers.filter((u) => u.role === "technician").length,
      active: allUsers.filter((u) => u.is_active).length,
      inactive: allUsers.filter((u) => !u.is_active).length,
    }
  }, [stats, allUsers])

  const handleCreateUser = async (formData: FormData) => {
    setIsCreatingUser(true)
    try {
      const result = await createUser(formData)
      if (result.success) { toast({ title: "Usuario creado", description: result.message }); fetchUsersData() }
      else toast({ title: "Error", description: result.message, variant: "destructive" })
    } catch { toast({ title: "Error", description: "No se pudo crear el usuario.", variant: "destructive" }) }
    finally { setIsCreatingUser(false) }
  }

  const handleUpdateUser = async (formData: FormData) => {
    if (!editingUser) return
    setIsUpdatingUser(true)
    try {
      const result = await updateUser(formData)
      if (result.success) { setIsEditUserOpen(false); setEditingUser(null); toast({ title: "Usuario actualizado", description: result.message }); fetchUsersData() }
      else toast({ title: "Error", description: result.message, variant: "destructive" })
    } catch { toast({ title: "Error", description: "No se pudo actualizar.", variant: "destructive" }) }
    finally { setIsUpdatingUser(false) }
  }

  const handleToggleStatus = async (user: UserWithDetails) => {
    try {
      const formData = new FormData()
      formData.append("user_id", user.id)
      formData.append("current_status", user.is_active.toString())
      const result = await toggleUserStatus(formData)
      if (result.success) { toast({ title: "Estado actualizado", description: result.message }); fetchUsersData() }
      else toast({ title: "Error", description: result.message, variant: "destructive" })
    } catch { toast({ title: "Error", description: "No se pudo cambiar el estado.", variant: "destructive" }) }
  }

  const handleResetPassword = async (user: UserWithDetails) => {
    try {
      const formData = new FormData()
      formData.append("user_id", user.id)
      const result = await resetUserPassword(formData)
      if (result.success) toast({ title: "Email enviado", description: result.message })
      else toast({ title: "Error", description: result.message, variant: "destructive" })
    } catch { toast({ title: "Error", description: "No se pudo resetear la contraseña.", variant: "destructive" }) }
  }

  const handleDeleteUser = async (user: UserWithDetails) => {
    try {
      const formData = new FormData()
      formData.append("user_id", user.id)
      const result = await deleteUser(formData)
      if (result.success) { toast({ title: "Usuario eliminado", description: result.message }); fetchUsersData() }
      else toast({ title: "Error", description: result.message, variant: "destructive" })
    } catch { toast({ title: "Error", description: "No se pudo eliminar.", variant: "destructive" }) }
  }

  const clearFilters = () => { setSearchTerm(""); setRoleFilter("all"); setStatusFilter("all") }
  const hasFilters = debouncedSearch || roleFilter !== "all" || statusFilter !== "all"

  // Schedule editor functions
  const openScheduleEditor = (user: UserWithDetails) => {
    setEditingSchedule(user)
    const existing = schedules.get(user.id)
    if (existing) {
      setScheduleForm({
        start_time: existing.start_time,
        end_time: existing.end_time,
        lunch_start: existing.lunch_start,
        lunch_end: existing.lunch_end,
        work_monday: existing.work_monday,
        work_tuesday: existing.work_tuesday,
        work_wednesday: existing.work_wednesday,
        work_thursday: existing.work_thursday,
        work_friday: existing.work_friday,
        work_saturday: existing.work_saturday,
        work_sunday: existing.work_sunday,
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
      toast({ title: "Horario guardado", description: `Horario de ${editingSchedule.full_name} actualizado.` })
      setEditingSchedule(null)
      fetchUsersData()
    } else {
      toast({ title: "Error", description: result.error || "No se pudo guardar.", variant: "destructive" })
    }
  }

  const toggleGroup = (key: string) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">Cargando personal...</p>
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
          <Button onClick={() => fetchUsersData(true)} size="sm"><RefreshCw className="h-4 w-4 mr-2" /> Reintentar</Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Stats */}
      {computedStats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
          {[
            { label: "Total", value: computedStats.total, icon: Users, color: "blue" },
            { label: "Administradores", value: computedStats.admins, icon: Shield, color: "purple" },
            { label: "Técnicos", value: computedStats.technicians, icon: Briefcase, color: "emerald" },
            { label: "Activos", value: computedStats.active, icon: UserCheck, color: "green" },
          ].map((stat) => {
            const Icon = stat.icon
            return (
              <div
                key={stat.label}
                className="rounded-xl border border-border bg-card p-3"
              >
                <div className="flex items-center justify-between mb-1">
                  <p className="text-xs font-medium text-muted-foreground">{stat.label}</p>
                  <Icon className="h-4 w-4 text-muted-foreground" />
                </div>
                <p className="text-xl font-bold">{stat.value}</p>
              </div>
            )
          })}
        </div>
      )}

      {/* Filters + Create */}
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
            <SelectTrigger className="w-[140px] h-9"><SelectValue placeholder="Rol" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los roles</SelectItem>
              <SelectItem value="company_admin">Admin</SelectItem>
              <SelectItem value="technician">Técnico</SelectItem>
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
          <Button onClick={() => fetchUsersData(true)} variant="outline" size="sm" className="h-9" disabled={dataLoading}>
            {dataLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          </Button>
          <CreateUserDialog companies={companies} onCreateUser={handleCreateUser} isCreating={isCreatingUser} />
        </div>
      </div>

      {/* Results count */}
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          {hasFilters ? `${allUsers.length} resultados` : `${allUsers.length} personas`}
        </p>
        {hasFilters && (
          <Button variant="ghost" size="sm" onClick={clearFilters} className="h-7 text-xs">
            <X className="h-3 w-3 mr-1" /> Limpiar filtros
          </Button>
        )}
      </div>

      {/* User List */}
      {allUsers.length === 0 ? (
        <div className="rounded-xl border border-border p-12 text-center">
          <Users className="mx-auto h-12 w-12 text-muted-foreground/40 mb-3" />
          <p className="text-sm font-medium text-muted-foreground">
            {hasFilters ? "No se encontraron personas con los filtros aplicados" : "No hay personas registradas"}
          </p>
          <p className="text-xs text-muted-foreground/70 mt-1">
            {hasFilters ? "Intenta cambiar los filtros" : "Crea la primera persona para comenzar"}
          </p>
        </div>
      ) : hasFilters ? (
        <div className="rounded-xl border border-border overflow-hidden">
          {allUsers.map((user) => (
            <UserRow
              key={user.id}
              user={user}
              onEdit={(u) => { setEditingUser(u); setIsEditUserOpen(true) }}
              onToggleStatus={handleToggleStatus}
              onResetPassword={(u) => { setResetPasswordUser(u); setIsResetOpen(true) }}
              onDelete={(u) => { setDeletingUser(u); setIsDeleteOpen(true) }}
              schedule={schedules.get(user.id) || null}
              onEditSchedule={user.role === "technician" ? openScheduleEditor : undefined}
            />
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {/* Administradores */}
          {groupedUsers.admins.length > 0 && (
            <GroupSection
              title="Administradores"
              count={groupedUsers.admins.length}
              icon={Shield}
              color="purple"
              collapsed={collapsedGroups.has("admins")}
              onToggle={() => toggleGroup("admins")}
              users={groupedUsers.admins}
              schedules={schedules}
              onEdit={(u) => { setEditingUser(u); setIsEditUserOpen(true) }}
              onToggleStatus={handleToggleStatus}
              onResetPassword={(u) => { setResetPasswordUser(u); setIsResetOpen(true) }}
              onDelete={(u) => { setDeletingUser(u); setIsDeleteOpen(true) }}
            />
          )}

          {/* Técnicos */}
          {groupedUsers.techs.length > 0 && (
            <GroupSection
              title="Técnicos"
              count={groupedUsers.techs.length}
              icon={Briefcase}
              color="emerald"
              collapsed={collapsedGroups.has("techs")}
              onToggle={() => toggleGroup("techs")}
              users={groupedUsers.techs}
              schedules={schedules}
              onEdit={(u) => { setEditingUser(u); setIsEditUserOpen(true) }}
              onToggleStatus={handleToggleStatus}
              onResetPassword={(u) => { setResetPasswordUser(u); setIsResetOpen(true) }}
              onDelete={(u) => { setDeletingUser(u); setIsDeleteOpen(true) }}
              onEditSchedule={openScheduleEditor}
            />
          )}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <p className="text-xs text-muted-foreground">
            Mostrando {((currentPage - 1) * PAGE_SIZE) + 1}-{Math.min(currentPage * PAGE_SIZE, allUsers.length)} de {allUsers.length}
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

      {/* Dialogs */}
      {editingUser && (
        <EditUserDialog user={editingUser} companies={companies} isOpen={isEditUserOpen} onOpenChange={setIsEditUserOpen} onUpdateUser={handleUpdateUser} isUpdating={isUpdatingUser} />
      )}
      <DeleteUserDialog user={deletingUser} open={isDeleteOpen} onOpenChange={setIsDeleteOpen} onDelete={handleDeleteUser} />
      <ResetPasswordDialog user={resetPasswordUser} open={isResetOpen} onOpenChange={setIsResetOpen} onReset={handleResetPassword} />

      {/* Schedule Editor Dialog */}
      <Dialog open={!!editingSchedule} onOpenChange={() => setEditingSchedule(null)}>
        <DialogContent className="sm:max-w-lg rounded-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarClock className="h-5 w-5" />
              Horario — {editingSchedule?.full_name}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Inicio jornada</Label>
                <Input type="time" value={scheduleForm.start_time} onChange={(e) => setScheduleForm({ ...scheduleForm, start_time: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Fin jornada</Label>
                <Input type="time" value={scheduleForm.end_time} onChange={(e) => setScheduleForm({ ...scheduleForm, end_time: e.target.value })} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Inicio colación</Label>
                <Input type="time" value={scheduleForm.lunch_start} onChange={(e) => setScheduleForm({ ...scheduleForm, lunch_start: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Fin colación</Label>
                <Input type="time" value={scheduleForm.lunch_end} onChange={(e) => setScheduleForm({ ...scheduleForm, lunch_end: e.target.value })} />
              </div>
            </div>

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

            <Button onClick={handleSaveSchedule} disabled={isSavingSchedule} className="w-full rounded-xl">
              {isSavingSchedule ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
              Guardar Horario
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

/* ─── Group Section ─────────────────────────────────────────────── */

interface GroupSectionProps {
  title: string
  count: number
  icon: React.ElementType
  color: string
  collapsed: boolean
  onToggle: () => void
  users: UserWithDetails[]
  schedules: Map<string, { start_time: string; end_time: string; work_monday: boolean; work_tuesday: boolean; work_wednesday: boolean; work_thursday: boolean; work_friday: boolean; work_saturday: boolean; work_sunday: boolean }>
  onEdit: (user: UserWithDetails) => void
  onToggleStatus: (user: UserWithDetails) => void
  onResetPassword: (user: UserWithDetails) => void
  onDelete: (user: UserWithDetails) => void
  onEditSchedule?: (user: UserWithDetails) => void
}

function GroupSection({ title, count, icon: Icon, color, collapsed, onToggle, users, schedules, onEdit, onToggleStatus, onResetPassword, onDelete, onEditSchedule }: GroupSectionProps) {
  const colorMap: Record<string, string> = {
    purple: "bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-200",
    emerald: "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-200",
    blue: "bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-200",
  }

  return (
    <div className="rounded-xl border border-border overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full flex items-center gap-2 px-4 py-2.5 bg-muted/30 hover:bg-muted/50 transition-colors text-left"
      >
        <div className={`p-1 rounded-md ${colorMap[color] || colorMap.blue}`}>
          <Icon className="h-3.5 w-3.5" />
        </div>
        <span className="text-sm font-semibold flex-1">{title}</span>
        <Badge variant="outline" className="rounded-full text-[10px] px-2 py-0">
          {count}
        </Badge>
        {collapsed ? (
          <ChevronsUpDown className="h-4 w-4 text-muted-foreground" />
        ) : (
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        )}
      </button>

      {!collapsed && (
        <div>
          {users.length === 0 ? (
            <div className="px-4 py-6 text-center">
              <p className="text-xs text-muted-foreground">No hay personas en este grupo</p>
            </div>
          ) : (
            users.map((user) => (
              <UserRow
                key={user.id}
                user={user}
                onEdit={onEdit}
                onToggleStatus={onToggleStatus}
                onResetPassword={onResetPassword}
                onDelete={onDelete}
                schedule={schedules.get(user.id) || null}
                onEditSchedule={user.role === "technician" ? onEditSchedule : undefined}
              />
            ))
          )}
        </div>
      )}
    </div>
  )
}
