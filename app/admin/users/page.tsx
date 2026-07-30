"use client"

import { useState, useEffect, useCallback } from "react"
import { useSearchParams } from "next/navigation"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/components/ui/use-toast"
import { UsersIcon, RefreshCwIcon, SearchIcon, FilterIcon, Loader2Icon, AlertCircleIcon, XIcon, ShieldCheckIcon, UserXIcon, ClockIcon, BuildingIcon } from "lucide-react"
import { getAllUsers, getUserStats, createUser, updateUser, toggleUserStatus, resetUserPassword, deleteUser } from "@/actions/users"
import { UserCard } from "@/components/users/user-card"
import { CreateUserDialog } from "@/components/users/create-user-dialog"
import { EditUserDialog } from "@/components/users/edit-user-dialog"
import { DeleteUserDialog } from "@/components/users/delete-user-dialog"
import { ResetPasswordDialog } from "@/components/users/reset-password-dialog"
import type { UserWithDetails, UserStats, UserFilters } from "@/types/users"

interface Company { id: string; name: string; status: string }

const REGIONS: Record<string, string> = {}

export default function UsersPage() {
  const searchParams = useSearchParams()
  const initialCompany = searchParams.get("company") || "all"

  const [loading, setLoading] = useState(true)
  const [dataLoading, setDataLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [users, setUsers] = useState<UserWithDetails[]>([])
  const [stats, setStats] = useState<UserStats | null>(null)
  const [companies, setCompanies] = useState<Company[]>([])

  const [searchTerm, setSearchTerm] = useState("")
  const [roleFilter, setRoleFilter] = useState("all")
  const [statusFilter, setStatusFilter] = useState("all")
  const [companyFilter, setCompanyFilter] = useState(initialCompany)

  const [isCreatingUser, setIsCreatingUser] = useState(false)
  const [editingUser, setEditingUser] = useState<UserWithDetails | null>(null)
  const [isEditUserOpen, setIsEditUserOpen] = useState(false)
  const [isUpdatingUser, setIsUpdatingUser] = useState(false)
  const [deletingUser, setDeletingUser] = useState<UserWithDetails | null>(null)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [resetPasswordUser, setResetPasswordUser] = useState<UserWithDetails | null>(null)
  const [isResetOpen, setIsResetOpen] = useState(false)

  const { toast } = useToast()

  const fetchCompanies = async () => {
    try {
      const { createClient } = await import("@/lib/supabase/client")
      const supabase = createClient()
      const { data } = await supabase.from("companies").select("id, name, status").eq("status", "active").order("name")
      setCompanies((data as Company[]) || [])
    } catch {}
  }

  const fetchUsersData = useCallback(
    async (showToast = false) => {
      setDataLoading(true)
      setError(null)
      try {
        const filters: UserFilters = { search: searchTerm, role: roleFilter, status: statusFilter, activity: "all", company: companyFilter }
        const [usersData, statsData] = await Promise.all([getAllUsers(filters), getUserStats()])
        setUsers(usersData)
        setStats(statsData)
        if (showToast) toast({ title: "Datos actualizados", description: "Información de usuarios actualizada." })
      } catch {
        setError("No se pudo cargar la información de usuarios.")
        toast({ title: "Error", description: "No se pudo cargar la información.", variant: "destructive" })
      } finally {
        setDataLoading(false)
        setLoading(false)
      }
    },
    [searchTerm, roleFilter, statusFilter, companyFilter, toast],
  )

  useEffect(() => { fetchCompanies() }, [])
  useEffect(() => { fetchUsersData() }, [fetchUsersData])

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

  const clearFilters = () => { setSearchTerm(""); setRoleFilter("all"); setStatusFilter("all"); setCompanyFilter("all") }
  const hasFilters = searchTerm || roleFilter !== "all" || statusFilter !== "all" || companyFilter !== "all"

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <Loader2Icon className="h-8 w-8 animate-spin text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">Cargando usuarios...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center max-w-md">
          <AlertCircleIcon className="h-12 w-12 text-destructive mx-auto mb-3" />
          <p className="font-medium mb-2">Error al cargar datos</p>
          <p className="text-sm text-muted-foreground mb-4">{error}</p>
          <Button onClick={() => fetchUsersData(true)} size="sm"><RefreshCwIcon className="h-4 w-4 mr-2" /> Reintentar</Button>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full min-h-screen">
      <div className="w-full max-w-none p-4 lg:p-6 space-y-4 lg:space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 shadow-lg flex-shrink-0">
              <UsersIcon className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-2xl lg:text-3xl font-bold">Gestión de Usuarios</h1>
              <p className="text-sm text-muted-foreground mt-0.5">
                {stats ? `${stats.total} usuarios en ${companies.length} empresas` : "Administra usuarios, roles y permisos"}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => fetchUsersData(true)} variant="outline" size="sm" disabled={dataLoading}>
              {dataLoading ? <Loader2Icon className="h-4 w-4 animate-spin" /> : <RefreshCwIcon className="h-4 w-4" />}
            </Button>
            <CreateUserDialog companies={companies} onCreateUser={handleCreateUser} isCreating={isCreatingUser} />
          </div>
        </div>

        {/* Actionable Stats */}
        {stats && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
            {[
              { label: "Sin confirmar email", value: stats.unconfirmed, icon: ClockIcon, color: "orange", sub: "Necesitan activación" },
              { label: "Inactivos", value: stats.inactive, icon: UserXIcon, color: "red", sub: "Desactivados" },
              { label: "Sin login 30+ días", value: stats.total - stats.active_last_30_days, icon: AlertCircleIcon, color: "amber", sub: "Usuarios dormidos" },
              { label: "Global Admins", value: stats.by_role.global_admin, icon: ShieldCheckIcon, color: "purple", sub: "Acceso total" },
            ].map((stat) => {
              const Icon = stat.icon
              return (
                <Card key={stat.label} className={`bg-gradient-to-br from-${stat.color}-50 to-${stat.color}-100 dark:from-${stat.color}-950/50 dark:to-${stat.color}-900/50 border-${stat.color}-200 dark:border-${stat.color}-800`}>
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className={`text-xs font-medium text-${stat.color}-700 dark:text-${stat.color}-200`}>{stat.label}</p>
                        <p className={`text-xl font-bold text-${stat.color}-900 dark:text-${stat.color}-100`}>{stat.value}</p>
                        <p className={`text-[10px] text-${stat.color}-600 dark:text-${stat.color}-300`}>{stat.sub}</p>
                      </div>
                      <Icon className={`h-5 w-5 text-${stat.color}-600`} />
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}

        {/* Filters */}
        <div className="space-y-2">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Buscar por nombre o email..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-9 h-10" />
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <FilterIcon className="h-4 w-4 text-muted-foreground hidden sm:block" />
              <Select value={roleFilter} onValueChange={setRoleFilter}>
                <SelectTrigger className="w-[140px] h-9"><SelectValue placeholder="Rol" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos los roles</SelectItem>
                  <SelectItem value="global_admin">Global Admin</SelectItem>
                  <SelectItem value="company_admin">Admin Empresa</SelectItem>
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
              <Select value={companyFilter} onValueChange={setCompanyFilter}>
                <SelectTrigger className="w-[160px] h-9"><SelectValue placeholder="Empresa" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas</SelectItem>
                  {companies.map((c) => (<SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">{users.length} usuarios</p>
            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters} className="h-7 text-xs">
                <XIcon className="h-3 w-3 mr-1" /> Limpiar filtros
              </Button>
            )}
          </div>
        </div>

        {/* User Grid */}
        {users.length === 0 ? (
          <Card className="p-12 text-center">
            <UsersIcon className="mx-auto h-12 w-12 text-muted-foreground/40 mb-3" />
            <p className="text-sm font-medium text-muted-foreground">
              {hasFilters ? "No se encontraron usuarios con los filtros aplicados" : "No hay usuarios registrados"}
            </p>
            <p className="text-xs text-muted-foreground/70 mt-1">
              {hasFilters ? "Intenta cambiar los filtros" : "Crea el primer usuario para comenzar"}
            </p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {users.map((user) => (
              <UserCard
                key={user.id}
                user={user}
                onEdit={(u) => { setEditingUser(u); setIsEditUserOpen(true) }}
                onToggleStatus={handleToggleStatus}
                onResetPassword={(u) => { setResetPasswordUser(u); setIsResetOpen(true) }}
                onDelete={(u) => { setDeletingUser(u); setIsDeleteOpen(true) }}
              />
            ))}
          </div>
        )}
      </div>

      {editingUser && (
        <EditUserDialog user={editingUser} companies={companies} isOpen={isEditUserOpen} onOpenChange={setIsEditUserOpen} onUpdateUser={handleUpdateUser} isUpdating={isUpdatingUser} />
      )}
      <DeleteUserDialog user={deletingUser} open={isDeleteOpen} onOpenChange={setIsDeleteOpen} onDelete={handleDeleteUser} />
      <ResetPasswordDialog user={resetPasswordUser} open={isResetOpen} onOpenChange={setIsResetOpen} onReset={handleResetPassword} />
    </div>
  )
}
