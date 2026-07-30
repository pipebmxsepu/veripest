"use client"

import { useState, useEffect, useCallback, useMemo } from "react"
import { useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/components/ui/use-toast"
import {
  UsersIcon,
  RefreshCwIcon,
  SearchIcon,
  FilterIcon,
  Loader2Icon,
  AlertCircleIcon,
  XIcon,
  ShieldCheckIcon,
  UserXIcon,
  ClockIcon,
  BuildingIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsUpDownIcon,
  ChevronDownIcon,
  ChevronUpIcon,
} from "lucide-react"
import { getAllUsers, getUserStats, getActiveCompanies, createUser, updateUser, toggleUserStatus, resetUserPassword, deleteUser } from "@/actions/users"
import { UserRow } from "@/components/users/user-row"
import { CreateUserDialog } from "@/components/users/create-user-dialog"
import { EditUserDialog } from "@/components/users/edit-user-dialog"
import { DeleteUserDialog } from "@/components/users/delete-user-dialog"
import { ResetPasswordDialog } from "@/components/users/reset-password-dialog"
import type { UserWithDetails, UserStats, UserFilters } from "@/types/users"

interface Company { id: string; name: string; status: string }

const PAGE_SIZE = 20

export default function UsersPage() {
  const searchParams = useSearchParams()
  const initialCompany = searchParams.get("company") || "all"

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
  const [companyFilter, setCompanyFilter] = useState(initialCompany)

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

  const { toast } = useToast()

  // Debounce search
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
        const filters: UserFilters = { search: debouncedSearch, role: roleFilter, status: statusFilter, activity: "all", company: companyFilter }
        const [usersData, statsData] = await Promise.all([getAllUsers(filters), getUserStats()])
        setAllUsers(usersData)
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
    [debouncedSearch, roleFilter, statusFilter, companyFilter, toast],
  )

  useEffect(() => { fetchCompanies() }, [])
  useEffect(() => { fetchUsersData() }, [fetchUsersData])
  useEffect(() => { setCurrentPage(1) }, [debouncedSearch, roleFilter, statusFilter, companyFilter])

  // Group users
  const groupedUsers = useMemo(() => {
    const globalAdmins: UserWithDetails[] = []
    const byCompany = new Map<string, UserWithDetails[]>()
    const noCompany: UserWithDetails[] = []

    for (const user of allUsers) {
      if (user.role === "global_admin") {
        globalAdmins.push(user)
      } else if (user.company_id && user.company) {
        const key = user.company_id
        if (!byCompany.has(key)) byCompany.set(key, [])
        byCompany.get(key)!.push(user)
      } else {
        noCompany.push(user)
      }
    }

    const companyEntries = Array.from(byCompany.entries())
      .map(([companyId, users]) => {
        const company = companies.find((c) => c.id === companyId)
        return { companyId, companyName: company?.name || "Empresa desconocida", users }
      })
      .sort((a, b) => a.companyName.localeCompare(b.companyName))

    return { globalAdmins, companyEntries, noCompany }
  }, [allUsers, companies])

  // Pagination
  const paginatedUsers = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE
    return allUsers.slice(start, start + PAGE_SIZE)
  }, [allUsers, currentPage])

  const totalPages = Math.ceil(allUsers.length / PAGE_SIZE)

  // Stats computed from real data
  const computedStats = useMemo(() => {
    if (!stats) return null
    return {
      total: stats.total,
      globalAdmins: allUsers.filter((u) => u.role === "global_admin").length,
      companyAdmins: allUsers.filter((u) => u.role === "company_admin").length,
      technicians: allUsers.filter((u) => u.role === "technician").length,
      active: allUsers.filter((u) => u.is_active).length,
      inactive: allUsers.filter((u) => !u.is_active).length,
      unconfirmed: stats.unconfirmed,
      dormant: stats.total - stats.active_last_30_days,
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

  const clearFilters = () => { setSearchTerm(""); setRoleFilter("all"); setStatusFilter("all"); setCompanyFilter("all") }
  const hasFilters = debouncedSearch || roleFilter !== "all" || statusFilter !== "all" || companyFilter !== "all"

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
                {computedStats ? `${computedStats.total} usuarios en ${companies.length} empresas` : "Administra usuarios, roles y permisos"}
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

        {/* Stats — clickable to filter */}
        {computedStats && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
            {[
              { label: "Global Admins", value: computedStats.globalAdmins, icon: ShieldCheckIcon, color: "purple", filter: "global_admin", sub: "Acceso total" },
              { label: "Admins Empresa", value: computedStats.companyAdmins, icon: BuildingIcon, color: "blue", filter: "company_admin", sub: "Gestión" },
              { label: "Técnicos", value: computedStats.technicians, icon: UsersIcon, color: "emerald", filter: "technician", sub: "Operación" },
              { label: "Activos", value: computedStats.active, icon: ClockIcon, color: "green", filter: "active", sub: "Último mes" },
            ].map((stat) => {
              const Icon = stat.icon
              const isActiveFilter = (stat.filter === "active" && statusFilter === "active") ||
                (stat.filter !== "active" && roleFilter === stat.filter)
              return (
                <button
                  key={stat.label}
                  onClick={() => {
                    if (stat.filter === "active") {
                      setStatusFilter(statusFilter === "active" ? "all" : "active")
                    } else {
                      setRoleFilter(roleFilter === stat.filter ? "all" : stat.filter)
                    }
                  }}
                  className={`text-left rounded-xl border p-3 transition-all duration-200 ${
                    isActiveFilter
                      ? "bg-primary/10 border-primary/30 ring-1 ring-primary/20"
                      : "bg-card hover:bg-muted/50 border-border"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <p className={`text-xs font-medium ${isActiveFilter ? "text-primary" : "text-muted-foreground"}`}>{stat.label}</p>
                    <Icon className={`h-4 w-4 ${isActiveFilter ? "text-primary" : "text-muted-foreground"}`} />
                  </div>
                  <p className="text-xl font-bold">{stat.value}</p>
                  <p className="text-[10px] text-muted-foreground">{stat.sub}</p>
                </button>
              )
            })}
          </div>
        )}

        {/* Filters */}
        <div className="space-y-2">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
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
                  <XIcon className="h-4 w-4" />
                </button>
              )}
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
            <p className="text-xs text-muted-foreground">
              {hasFilters ? `${allUsers.length} resultados` : `${allUsers.length} usuarios`}
            </p>
            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters} className="h-7 text-xs">
                <XIcon className="h-3 w-3 mr-1" /> Limpiar filtros
              </Button>
            )}
          </div>
        </div>

        {/* User List — Grouped */}
        {allUsers.length === 0 ? (
          <div className="rounded-xl border border-border p-12 text-center">
            <UsersIcon className="mx-auto h-12 w-12 text-muted-foreground/40 mb-3" />
            <p className="text-sm font-medium text-muted-foreground">
              {hasFilters ? "No se encontraron usuarios con los filtros aplicados" : "No hay usuarios registrados"}
            </p>
            <p className="text-xs text-muted-foreground/70 mt-1">
              {hasFilters ? "Intenta cambiar los filtros" : "Crea el primer usuario para comenzar"}
            </p>
          </div>
        ) : hasFilters ? (
          /* Flat list when filters are active */
          <div className="rounded-xl border border-border overflow-hidden">
            <div className="bg-muted/30 px-4 py-2 border-b border-border">
              <p className="text-xs font-medium text-muted-foreground">{allUsers.length} resultado{allUsers.length !== 1 ? "s" : ""}</p>
            </div>
            {allUsers.map((user) => (
              <UserRow
                key={user.id}
                user={user}
                onEdit={(u) => { setEditingUser(u); setIsEditUserOpen(true) }}
                onToggleStatus={handleToggleStatus}
                onResetPassword={(u) => { setResetPasswordUser(u); setIsResetOpen(true) }}
                onDelete={(u) => { setDeletingUser(u); setIsDeleteOpen(true) }}
              />
            ))}
          </div>
        ) : (
          /* Grouped list when no filters */
          <div className="space-y-3">
            {/* Global Admins */}
            {groupedUsers.globalAdmins.length > 0 && (
              <GroupSection
                title="Global Admins"
                count={groupedUsers.globalAdmins.length}
                icon={ShieldCheckIcon}
                color="purple"
                collapsed={collapsedGroups.has("global")}
                onToggle={() => toggleGroup("global")}
                users={groupedUsers.globalAdmins}
                onEdit={(u) => { setEditingUser(u); setIsEditUserOpen(true) }}
                onToggleStatus={handleToggleStatus}
                onResetPassword={(u) => { setResetPasswordUser(u); setIsResetOpen(true) }}
                onDelete={(u) => { setDeletingUser(u); setIsDeleteOpen(true) }}
              />
            )}

            {/* Companies */}
            {groupedUsers.companyEntries.map((entry) => (
              <GroupSection
                key={entry.companyId}
                title={entry.companyName}
                count={entry.users.length}
                icon={BuildingIcon}
                color="blue"
                collapsed={collapsedGroups.has(entry.companyId)}
                onToggle={() => toggleGroup(entry.companyId)}
                users={entry.users}
                onEdit={(u) => { setEditingUser(u); setIsEditUserOpen(true) }}
                onToggleStatus={handleToggleStatus}
                onResetPassword={(u) => { setResetPasswordUser(u); setIsResetOpen(true) }}
                onDelete={(u) => { setDeletingUser(u); setIsDeleteOpen(true) }}
              />
            ))}

            {/* No company */}
            {groupedUsers.noCompany.length > 0 && (
              <GroupSection
                title="Sin empresa"
                count={groupedUsers.noCompany.length}
                icon={UserXIcon}
                color="orange"
                collapsed={collapsedGroups.has("no-company")}
                onToggle={() => toggleGroup("no-company")}
                users={groupedUsers.noCompany}
                onEdit={(u) => { setEditingUser(u); setIsEditUserOpen(true) }}
                onToggleStatus={handleToggleStatus}
                onResetPassword={(u) => { setResetPasswordUser(u); setIsResetOpen(true) }}
                onDelete={(u) => { setDeletingUser(u); setIsDeleteOpen(true) }}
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
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => p - 1)}
              >
                <ChevronLeftIcon className="h-4 w-4" />
              </Button>
              {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                let page: number
                if (totalPages <= 5) {
                  page = i + 1
                } else if (currentPage <= 3) {
                  page = i + 1
                } else if (currentPage >= totalPages - 2) {
                  page = totalPages - 4 + i
                } else {
                  page = currentPage - 2 + i
                }
                return (
                  <Button
                    key={page}
                    variant={page === currentPage ? "default" : "outline"}
                    size="icon"
                    className="h-8 w-8 text-xs"
                    onClick={() => setCurrentPage(page)}
                  >
                    {page}
                  </Button>
                )
              })}
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => p + 1)}
              >
                <ChevronRightIcon className="h-4 w-4" />
              </Button>
            </div>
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

/* ─── Group Section ─────────────────────────────────────────────── */

interface GroupSectionProps {
  title: string
  count: number
  icon: React.ElementType
  color: string
  collapsed: boolean
  onToggle: () => void
  users: UserWithDetails[]
  onEdit: (user: UserWithDetails) => void
  onToggleStatus: (user: UserWithDetails) => void
  onResetPassword: (user: UserWithDetails) => void
  onDelete: (user: UserWithDetails) => void
}

function GroupSection({ title, count, icon: Icon, color, collapsed, onToggle, users, onEdit, onToggleStatus, onResetPassword, onDelete }: GroupSectionProps) {
  const colorMap: Record<string, string> = {
    purple: "bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-200",
    blue: "bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-200",
    orange: "bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-200",
  }

  return (
    <div className="rounded-xl border border-border overflow-hidden">
      {/* Group header */}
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
          <ChevronsUpDownIcon className="h-4 w-4 text-muted-foreground" />
        ) : (
          <ChevronDownIcon className="h-4 w-4 text-muted-foreground" />
        )}
      </button>

      {/* Users */}
      {!collapsed && (
        <div>
          {users.length === 0 ? (
            <div className="px-4 py-6 text-center">
              <p className="text-xs text-muted-foreground">No hay usuarios en este grupo</p>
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
              />
            ))
          )}
        </div>
      )}
    </div>
  )
}
