"use client"

import { useState, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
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
  Mail,
  Phone,
  Eye,
  Edit,
  Award,
  Briefcase,
} from "lucide-react"
import Link from "next/link"
import { getTechnicians } from "@/actions/users"
import { CreateUserDialog } from "@/components/users/create-user-dialog"
import { EditUserDialog } from "@/components/users/edit-user-dialog"
import { DeleteUserDialog } from "@/components/users/delete-user-dialog"
import { createUser, updateUser, toggleUserStatus, deleteUser } from "@/actions/users"
import type { UserWithDetails } from "@/types/users"

interface TeamTabProps {
  companyId: string
}

const PAGE_SIZE = 20

export function TeamTab({ companyId }: TeamTabProps) {
  const [loading, setLoading] = useState(true)
  const [dataLoading, setDataLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [technicians, setTechnicians] = useState<UserWithDetails[]>([])

  const [searchTerm, setSearchTerm] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")

  const [currentPage, setCurrentPage] = useState(1)

  const [editingUser, setEditingUser] = useState<UserWithDetails | null>(null)
  const [isEditUserOpen, setIsEditUserOpen] = useState(false)
  const [isUpdatingUser, setIsUpdatingUser] = useState(false)
  const [deletingUser, setDeletingUser] = useState<UserWithDetails | null>(null)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)

  const { toast } = useToast()

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchTerm), 300)
    return () => clearTimeout(timer)
  }, [searchTerm])

  const fetchTechnicians = useCallback(async () => {
    setDataLoading(true)
    setError(null)
    try {
      const result = await getTechnicians()
      if (result.success) {
        let filtered = result.data || []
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
        setTechnicians(filtered)
      }
    } catch {
      setError("No se pudo cargar la información de técnicos.")
    } finally {
      setDataLoading(false)
      setLoading(false)
    }
  }, [debouncedSearch, statusFilter])

  useEffect(() => {
    fetchTechnicians()
  }, [fetchTechnicians])

  useEffect(() => {
    setCurrentPage(1)
  }, [debouncedSearch, statusFilter])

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
        fetchTechnicians()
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
        fetchTechnicians()
      } else {
        toast({ title: "Error", description: result.message, variant: "destructive" })
      }
    } catch {
      toast({ title: "Error", description: "No se pudo cambiar el estado.", variant: "destructive" })
    }
  }

  const handleDeleteUser = async (user: UserWithDetails) => {
    try {
      const formData = new FormData()
      formData.append("user_id", user.id)
      const result = await deleteUser(formData)
      if (result.success) {
        toast({ title: "Técnico eliminado", description: result.message })
        fetchTechnicians()
      } else {
        toast({ title: "Error", description: result.message, variant: "destructive" })
      }
    } catch {
      toast({ title: "Error", description: "No se pudo eliminar.", variant: "destructive" })
    }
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
          <Button onClick={fetchTechnicians} size="sm">
            <RefreshCw className="h-4 w-4 mr-2" /> Reintentar
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-3">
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
            <p className="text-xs font-medium text-muted-foreground">Inactivos</p>
            <Briefcase className="h-4 w-4 text-muted-foreground" />
          </div>
          <p className="text-xl font-bold">{technicians.filter((t) => !t.is_active).length}</p>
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
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[130px] h-9"><SelectValue placeholder="Estado" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="active">Activos</SelectItem>
              <SelectItem value="inactive">Inactivos</SelectItem>
            </SelectContent>
          </Select>
          <Button onClick={fetchTechnicians} variant="outline" size="sm" className="h-9" disabled={dataLoading}>
            {dataLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      {/* Results count */}
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          {debouncedSearch || statusFilter !== "all"
            ? `${technicians.length} resultados`
            : `${technicians.length} técnicos`}
        </p>
      </div>

      {/* Technician List */}
      {technicians.length === 0 ? (
        <div className="rounded-xl border border-border p-12 text-center">
          <Users className="mx-auto h-12 w-12 text-muted-foreground/40 mb-3" />
          <p className="text-sm font-medium text-muted-foreground">
            {debouncedSearch || statusFilter !== "all"
              ? "No se encontraron técnicos con los filtros aplicados"
              : "No hay técnicos registrados"}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {paginatedTechnicians.map((tech) => (
            <div
              key={tech.id}
              className="flex items-center gap-4 p-3 rounded-xl bg-card border border-border hover:bg-muted/50 transition-colors"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold truncate">{tech.full_name}</p>
                  <Badge
                    variant={tech.is_active ? "default" : "secondary"}
                    className="rounded-full text-[10px] px-2 py-0"
                  >
                    {tech.is_active ? "Activo" : "Inactivo"}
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
              </div>
              <div className="flex items-center gap-1">
                <Link href={`/dashboard/technicians/${tech.id}`}>
                  <Button variant="ghost" size="icon" className="h-8 w-8">
                    <Eye className="h-4 w-4" />
                  </Button>
                </Link>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => { setEditingUser(tech); setIsEditUserOpen(true) }}
                >
                  <Edit className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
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

      {/* Dialogs */}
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
      <DeleteUserDialog
        user={deletingUser}
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        onDelete={handleDeleteUser}
      />
    </div>
  )
}
