"use client"

import { useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/components/ui/use-toast"
import { UsersIcon, RefreshCwIcon, SearchIcon, FilterIcon, Loader2Icon, AlertCircleIcon, XIcon } from "lucide-react"
import {
  getAllUsers,
  getUserStats,
  createUser,
  updateUser,
  toggleUserStatus,
  resetUserPassword,
  deleteUser,
} from "@/actions/users"
import { UserMetrics } from "@/components/users/user-metrics"
import { UserCard } from "@/components/users/user-card"
import { CreateUserDialog } from "@/components/users/create-user-dialog"
import { EditUserDialog } from "@/components/users/edit-user-dialog"
import type { UserWithDetails, UserStats, UserFilters } from "@/types/users"

interface Company {
  id: string
  name: string
  status: string
}

export default function UsersPage() {
  const [loading, setLoading] = useState(true)
  const [dataLoading, setDataLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [users, setUsers] = useState<UserWithDetails[]>([])
  const [stats, setStats] = useState<UserStats | null>(null)
  const [companies, setCompanies] = useState<Company[]>([])

  // Estados de filtros y búsqueda
  const [searchTerm, setSearchTerm] = useState("")
  const [roleFilter, setRoleFilter] = useState<string>("all")
  const [statusFilter, setStatusFilter] = useState<string>("all")

  // Estados para operaciones
  const [isCreatingUser, setIsCreatingUser] = useState(false)
  const [editingUser, setEditingUser] = useState<UserWithDetails | null>(null)
  const [isEditUserOpen, setIsEditUserOpen] = useState(false)
  const [isUpdatingUser, setIsUpdatingUser] = useState(false)

  const { toast } = useToast()

  const fetchUsersData = useCallback(
    async (showToast = false) => {
      setDataLoading(true)
      setError(null)

      try {
        const filters: UserFilters = {
          search: searchTerm,
          role: roleFilter,
          status: statusFilter,
          activity: "all",
          company: "all",
        }

        const [usersData, statsData] = await Promise.all([getAllUsers(filters), getUserStats()])

        setUsers(usersData)
        setStats(statsData)

        if (showToast) {
          toast({
            title: "Datos actualizados",
            description: "Información de usuarios actualizada correctamente.",
          })
        }
      } catch (error) {
        console.error("Error fetching users data:", error)
        const errorMessage = "No se pudo cargar la información de usuarios."
        setError(errorMessage)
        toast({
          title: "Error al cargar datos",
          description: errorMessage,
          variant: "destructive",
        })
      } finally {
        setDataLoading(false)
        setLoading(false)
      }
    },
    [searchTerm, roleFilter, statusFilter, toast],
  )

  useEffect(() => {
    fetchUsersData()
  }, [fetchUsersData])

  const handleCreateUser = async (formData: FormData) => {
    setIsCreatingUser(true)
    try {
      const result = await createUser(formData)
      if (result.success) {
        toast({
          title: "Usuario creado",
          description: result.message,
        })
        fetchUsersData()
      } else {
        toast({
          title: "Error al crear usuario",
          description: result.message,
          variant: "destructive",
        })
      }
    } catch (error) {
      toast({
        title: "Error inesperado",
        description: "No se pudo crear el usuario.",
        variant: "destructive",
      })
    } finally {
      setIsCreatingUser(false)
    }
  }

  const handleUpdateUser = async (formData: FormData) => {
    if (!editingUser) return

    setIsUpdatingUser(true)
    try {
      const result = await updateUser(formData)
      if (result.success) {
        setIsEditUserOpen(false)
        setEditingUser(null)
        toast({
          title: "Usuario actualizado",
          description: result.message,
        })
        fetchUsersData()
      } else {
        toast({
          title: "Error al actualizar usuario",
          description: result.message,
          variant: "destructive",
        })
      }
    } catch (error) {
      toast({
        title: "Error inesperado",
        description: "No se pudo actualizar el usuario.",
        variant: "destructive",
      })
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
        toast({
          title: "Estado actualizado",
          description: result.message,
        })
        fetchUsersData()
      } else {
        toast({
          title: "Error",
          description: result.message,
          variant: "destructive",
        })
      }
    } catch (error) {
      toast({
        title: "Error inesperado",
        description: "No se pudo cambiar el estado.",
        variant: "destructive",
      })
    }
  }

  const handleResetPassword = async (user: UserWithDetails) => {
    try {
      const formData = new FormData()
      formData.append("user_id", user.id)

      const result = await resetUserPassword(formData)
      if (result.success) {
        toast({
          title: "Email enviado",
          description: result.message,
        })
      } else {
        toast({
          title: "Error",
          description: result.message,
          variant: "destructive",
        })
      }
    } catch (error) {
      toast({
        title: "Error inesperado",
        description: "No se pudo resetear la contraseña.",
        variant: "destructive",
      })
    }
  }

  const handleDeleteUser = async (user: UserWithDetails) => {
    if (!confirm(`¿Estás seguro de que quieres eliminar al usuario ${user.full_name || user.email}?`)) {
      return
    }

    try {
      const formData = new FormData()
      formData.append("user_id", user.id)

      const result = await deleteUser(formData)
      if (result.success) {
        toast({
          title: "Usuario eliminado",
          description: result.message,
        })
        fetchUsersData()
      } else {
        toast({
          title: "Error",
          description: result.message,
          variant: "destructive",
        })
      }
    } catch (error) {
      toast({
        title: "Error inesperado",
        description: "No se pudo eliminar el usuario.",
        variant: "destructive",
      })
    }
  }

  const clearFilters = () => {
    setSearchTerm("")
    setRoleFilter("all")
    setStatusFilter("all")
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <Loader2Icon className="h-12 w-12 animate-spin text-foreground mx-auto mb-4" />
          <p className="text-muted-foreground font-medium">Cargando usuarios...</p>
          <p className="text-muted-foreground text-sm mt-1">Esto puede tomar unos segundos</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center max-w-md">
          <AlertCircleIcon className="h-16 w-16 text-destructive mx-auto mb-4" />
          <h2 className="text-xl font-bold text-destructive mb-2">Error al cargar datos</h2>
          <p className="text-muted-foreground mb-4">{error}</p>
          <Button
            onClick={() => fetchUsersData(true)}
            disabled={dataLoading}
            className="bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 rounded-xl"
          >
            {dataLoading ? (
              <>
                <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
                Reintentando...
              </>
            ) : (
              <>
                <RefreshCwIcon className="mr-2 h-4 w-4" />
                Reintentar
              </>
            )}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full min-h-screen">
      <div className="w-full max-w-none p-3 sm:p-4 lg:p-6 space-y-4 lg:space-y-6">
        {/* Header - EXACTAMENTE igual que Facturación */}
        <div className="w-full">
          <div className="flex flex-col space-y-3 lg:space-y-0 lg:flex-row lg:items-start lg:justify-between lg:gap-4">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div className="p-2.5 lg:p-3 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 shadow-lg relative flex-shrink-0">
                <UsersIcon className="h-5 w-5 lg:h-6 lg:w-6 text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-foreground flex items-center gap-2 lg:gap-3">
                  <span className="truncate">Gestión de Usuarios</span>
                </h1>
                <p className="text-muted-foreground text-sm sm:text-base lg:text-lg mt-1">
                  Administra usuarios, roles y permisos del sistema
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 lg:gap-3 flex-shrink-0 w-full sm:w-auto">
              <Button
                onClick={() => fetchUsersData(true)}
                disabled={dataLoading}
                variant="outline"
                className="rounded-xl px-3 py-2 text-sm bg-transparent border-input hover:bg-muted w-full sm:w-auto"
              >
                {dataLoading ? (
                  <Loader2Icon className="mr-2 h-3 w-3 animate-spin" />
                ) : (
                  <RefreshCwIcon className="mr-2 h-3 w-3" />
                )}
                <span className="hidden sm:inline">Actualizar</span>
                <span className="sm:hidden">Actualizar</span>
              </Button>

              <CreateUserDialog companies={companies} onCreateUser={handleCreateUser} isCreating={isCreatingUser} />
            </div>
          </div>
        </div>

        {/* Dashboard Metrics */}
        {stats && <UserMetrics stats={stats} />}

        {/* Search and Filters */}
        <Card className="bg-card border shadow-lg rounded-2xl">
          <CardContent className="p-4 sm:p-6">
            <div className="flex flex-col gap-4">
              <div className="relative flex-1">
                <SearchIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar usuarios por nombre o email..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 rounded-xl border-input bg-background h-11"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <FilterIcon className="h-4 w-4 text-muted-foreground" />

                <Select value={roleFilter} onValueChange={setRoleFilter}>
                  <SelectTrigger className="w-40 rounded-xl border-input bg-background h-9">
                    <SelectValue placeholder="Rol" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl bg-background border shadow-lg">
                    <SelectItem value="all">Todos los roles</SelectItem>
                    <SelectItem value="global_admin">Global Admin</SelectItem>
                    <SelectItem value="admin">Admin Empresa</SelectItem>
                    <SelectItem value="manager">Manager</SelectItem>
                    <SelectItem value="technician">Técnico</SelectItem>
                  </SelectContent>
                </Select>

                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-32 rounded-xl border-input bg-background h-9">
                    <SelectValue placeholder="Estado" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl bg-background border shadow-lg">
                    <SelectItem value="all">Todos</SelectItem>
                    <SelectItem value="active">Activos</SelectItem>
                    <SelectItem value="inactive">Inactivos</SelectItem>
                  </SelectContent>
                </Select>

                <Button
                  onClick={clearFilters}
                  variant="outline"
                  className="rounded-xl border-input hover:bg-muted bg-transparent"
                >
                  <XIcon className="h-4 w-4 mr-2" />
                  Limpiar
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Usuarios */}
        <Card className="bg-card border shadow-2xl rounded-2xl">
          <CardHeader className="bg-muted/50 border-b border-border p-4 sm:p-6">
            <CardTitle className="text-xl font-bold text-foreground flex items-center">
              <UsersIcon className="mr-3 h-6 w-6" />
              Usuarios del Sistema
            </CardTitle>
            <CardDescription className="text-base text-muted-foreground">
              {users.length} usuarios • {stats?.active} activos, {stats?.inactive} inactivos
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {users.length === 0 ? (
              <div className="text-center py-16 px-4">
                <UsersIcon className="mx-auto h-16 w-16 text-muted-foreground/50 mb-4" />
                <p className="text-muted-foreground text-lg">
                  {searchTerm || roleFilter !== "all" || statusFilter !== "all"
                    ? "No se encontraron usuarios con los filtros aplicados."
                    : "No hay usuarios registrados aún."}
                </p>
                <p className="text-muted-foreground/70 text-sm mt-2">
                  {searchTerm || roleFilter !== "all" || statusFilter !== "all"
                    ? "Intenta cambiar los filtros de búsqueda."
                    : "Crea el primer usuario para comenzar."}
                </p>
              </div>
            ) : (
              <div className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                  {users.map((user) => (
                    <UserCard
                      key={user.id}
                      user={user}
                      onEdit={(user) => {
                        setEditingUser(user)
                        setIsEditUserOpen(true)
                      }}
                      onToggleStatus={handleToggleStatus}
                      onResetPassword={handleResetPassword}
                      onDelete={handleDeleteUser}
                    />
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Edit User Dialog */}
        {editingUser && (
          <EditUserDialog
            user={editingUser}
            companies={companies}
            isOpen={isEditUserOpen}
            onOpenChange={setIsEditUserOpen}
            onUpdateUser={handleUpdateUser}
            isUpdating={isUpdatingUser}
          />
        )}
      </div>
    </div>
  )
}
