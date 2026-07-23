"use client"

import { useState, useMemo, useTransition } from "react"
import { useRouter } from "next/navigation"
import {
  ClipboardList,
  Search,
  Filter,
  Trash2,
  ExternalLink,
  ChevronDown,
  X,
  CalendarDays,
  User,
  MapPin,
  Wrench,
  FileCheck,
  RotateCcw,
  AlertTriangle,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Checkbox } from "@/components/ui/checkbox"
import { Separator } from "@/components/ui/separator"
import { toast } from "sonner"
import { deleteService, getOrdersForAdmin } from "@/actions/services"
import { format, parseISO } from "date-fns"
import { es } from "date-fns/locale"

const STATUS_CONFIG: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline"; className: string }> = {
  scheduled: { label: "Programado", variant: "outline", className: "border-blue-300 text-blue-700 bg-blue-50 dark:bg-blue-950/30 dark:text-blue-400 dark:border-blue-800" },
  in_progress: { label: "En Proceso", variant: "outline", className: "border-amber-300 text-amber-700 bg-amber-50 dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-800" },
  completed: { label: "Completado", variant: "outline", className: "border-green-300 text-green-700 bg-green-50 dark:bg-green-950/30 dark:text-green-400 dark:border-green-800" },
  cancelled: { label: "Cancelado", variant: "outline", className: "border-red-300 text-red-700 bg-red-50 dark:bg-red-950/30 dark:text-red-400 dark:border-red-800" },
  pending: { label: "Pendiente", variant: "outline", className: "border-gray-300 text-gray-600 bg-gray-50 dark:bg-gray-900/30 dark:text-gray-400" },
}

interface Order {
  id: string
  scheduled_date: string
  scheduled_time: string
  estimated_duration_minutes: number
  status: string
  service_price: number | null
  client_name: string
  location_name: string
  location_address: string
  service_type_name: string
  technician_name: string
  certificate_number: string | null
  certificate_generated: boolean
  cancellation_reason: string | null
  created_at: string
}

interface OrdersClientProps {
  initialOrders: Order[]
  initialError?: string | null
  technicians: { id: string; full_name: string }[]
  canDelete: boolean
  userRole: string
}

export function OrdersClient({ initialOrders, initialError, technicians, canDelete, userRole }: OrdersClientProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  const [orders, setOrders] = useState<Order[]>(initialOrders)
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [technicianFilter, setTechnicianFilter] = useState("all")
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [showFilters, setShowFilters] = useState(false)

  // Filtered list
  const filtered = useMemo(() => {
    return orders.filter((o) => {
      const q = search.toLowerCase()
      const matchesSearch =
        !q ||
        o.client_name.toLowerCase().includes(q) ||
        o.location_name.toLowerCase().includes(q) ||
        o.service_type_name.toLowerCase().includes(q) ||
        o.technician_name.toLowerCase().includes(q) ||
        (o.certificate_number ?? "").toLowerCase().includes(q) ||
        o.id.toLowerCase().includes(q)

      const matchesStatus = statusFilter === "all" || o.status === statusFilter
      const matchesTech = technicianFilter === "all" || o.technician_name === technicianFilter

      const matchesFrom = !dateFrom || o.scheduled_date >= dateFrom
      const matchesTo = !dateTo || o.scheduled_date <= dateTo

      return matchesSearch && matchesStatus && matchesTech && matchesFrom && matchesTo
    })
  }, [orders, search, statusFilter, technicianFilter, dateFrom, dateTo])

  const activeFilterCount = [
    statusFilter !== "all",
    technicianFilter !== "all",
    !!dateFrom,
    !!dateTo,
  ].filter(Boolean).length

  function clearFilters() {
    setStatusFilter("all")
    setTechnicianFilter("all")
    setDateFrom("")
    setDateTo("")
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  function toggleSelectAll() {
    if (selectedIds.size === filtered.length) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(filtered.map((o) => o.id)))
    }
  }

  async function refresh() {
    const res = await getOrdersForAdmin()
    if (res.success && res.data) setOrders(res.data)
  }

  async function handleDeleteOne(id: string) {
    setIsDeleting(true)
    const res = await deleteService(id)
    setIsDeleting(false)
    setDeleteTarget(null)
    if (res.success) {
      toast.success("Orden eliminada correctamente")
      setSelectedIds((prev) => { const n = new Set(prev); n.delete(id); return n })
      startTransition(() => { refresh() })
    } else {
      toast.error(res.error ?? "Error al eliminar la orden")
    }
  }

  async function handleDeleteBulk() {
    setIsDeleting(true)
    const ids = Array.from(selectedIds)
    let failed = 0
    for (const id of ids) {
      const res = await deleteService(id)
      if (!res.success) failed++
    }
    setIsDeleting(false)
    setBulkDeleteOpen(false)
    setSelectedIds(new Set())
    if (failed === 0) {
      toast.success(`${ids.length} orden${ids.length > 1 ? "es" : ""} eliminada${ids.length > 1 ? "s" : ""} correctamente`)
    } else {
      toast.warning(`${ids.length - failed} eliminadas, ${failed} con error`)
    }
    startTransition(() => { refresh() })
  }

  function formatDate(date: string) {
    try {
      return format(parseISO(date), "d MMM yyyy", { locale: es })
    } catch {
      return date
    }
  }

  function formatTime(time: string) {
    return time?.slice(0, 5) ?? ""
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2.5">
          <ClipboardList className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold tracking-tight">Órdenes de Trabajo</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          {orders.length} orden{orders.length !== 1 ? "es" : ""} en total
          {filtered.length !== orders.length && ` · ${filtered.length} visibles con filtros activos`}
        </p>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col gap-3">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            <Input
              placeholder="Buscar por cliente, sede, técnico, certificado..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 text-sm"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowFilters(!showFilters)}
            className="gap-1.5 shrink-0"
          >
            <Filter className="h-4 w-4" />
            <span className="hidden sm:inline">Filtros</span>
            {activeFilterCount > 0 && (
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground text-[10px] font-bold">
                {activeFilterCount}
              </span>
            )}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => startTransition(() => { refresh() })}
            disabled={isPending}
            className="shrink-0"
            title="Actualizar"
          >
            <RotateCcw className={`h-4 w-4 ${isPending ? "animate-spin" : ""}`} />
          </Button>
        </div>

        {/* Filters panel */}
        {showFilters && (
          <div className="rounded-lg border bg-card p-4 space-y-3">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Estado</label>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="text-xs h-8">
                    <SelectValue placeholder="Todos" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos</SelectItem>
                    <SelectItem value="scheduled">Programado</SelectItem>
                    <SelectItem value="in_progress">En Proceso</SelectItem>
                    <SelectItem value="completed">Completado</SelectItem>
                    <SelectItem value="cancelled">Cancelado</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Técnico</label>
                <Select value={technicianFilter} onValueChange={setTechnicianFilter}>
                  <SelectTrigger className="text-xs h-8">
                    <SelectValue placeholder="Todos" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos</SelectItem>
                    {technicians.map((t) => (
                      <SelectItem key={t.id} value={t.full_name}>
                        {t.full_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Desde</label>
                <Input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="text-xs h-8"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Hasta</label>
                <Input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="text-xs h-8"
                />
              </div>
            </div>

            {activeFilterCount > 0 && (
              <div className="flex justify-end">
                <Button variant="ghost" size="sm" onClick={clearFilters} className="text-xs gap-1.5 h-7 text-muted-foreground">
                  <X className="h-3 w-3" />
                  Limpiar filtros
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Bulk actions bar */}
        {selectedIds.size > 0 && canDelete && (
          <div className="flex items-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-2.5">
            <span className="text-sm font-medium text-destructive">
              {selectedIds.size} orden{selectedIds.size > 1 ? "es" : ""} seleccionada{selectedIds.size > 1 ? "s" : ""}
            </span>
            <Separator orientation="vertical" className="h-4" />
            <Button
              variant="destructive"
              size="sm"
              onClick={() => setBulkDeleteOpen(true)}
              className="gap-1.5 h-7 text-xs"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Eliminar seleccionadas
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedIds(new Set())}
              className="h-7 text-xs ml-auto"
            >
              Cancelar
            </Button>
          </div>
        )}
      </div>

      {/* Error state */}
      {initialError && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-center">
          <AlertTriangle className="h-8 w-8 mx-auto text-destructive mb-2" />
          <p className="text-sm font-medium text-destructive">Error al cargar órdenes</p>
          <p className="text-xs text-muted-foreground mt-1">{initialError}</p>
        </div>
      )}

      {/* List */}
      {!initialError && (
      <div className="rounded-xl border overflow-hidden bg-card">
        {/* List header */}
        <div className="flex items-center gap-3 px-4 py-3 border-b bg-muted/40">
          {canDelete && (
            <Checkbox
              checked={filtered.length > 0 && selectedIds.size === filtered.length}
              onCheckedChange={toggleSelectAll}
              aria-label="Seleccionar todas"
              className="shrink-0"
            />
          )}
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
            {filtered.length} resultado{filtered.length !== 1 ? "s" : ""}
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-muted-foreground">
            <ClipboardList className="h-10 w-10 opacity-30" />
            <p className="text-sm">No hay órdenes que coincidan con los filtros</p>
            {activeFilterCount > 0 && (
              <Button variant="ghost" size="sm" onClick={clearFilters} className="text-xs">
                Limpiar filtros
              </Button>
            )}
          </div>
        ) : (
          <ul className="divide-y">
            {filtered.map((order) => {
              const statusCfg = STATUS_CONFIG[order.status] ?? STATUS_CONFIG.pending
              const isSelected = selectedIds.has(order.id)

              return (
                <li
                  key={order.id}
                  className={`flex items-start gap-3 px-4 py-3.5 transition-colors ${
                    isSelected ? "bg-muted/60" : "hover:bg-muted/30"
                  }`}
                >
                  {/* Checkbox */}
                  {canDelete && (
                    <Checkbox
                      checked={isSelected}
                      onCheckedChange={() => toggleSelect(order.id)}
                      aria-label={`Seleccionar orden de ${order.client_name}`}
                      className="mt-0.5 shrink-0"
                    />
                  )}

                  {/* Content */}
                  <div className="flex-1 min-w-0 space-y-2">
                    {/* Row 1: client + status */}
                    <div className="flex items-start gap-2 justify-between">
                      <div className="min-w-0">
                        <p className="font-semibold text-sm truncate leading-tight">{order.client_name}</p>
                        <p className="text-xs text-muted-foreground truncate">{order.location_name}</p>
                      </div>
                      <Badge className={`shrink-0 text-[10px] px-1.5 py-0 h-5 font-medium border ${statusCfg.className}`}>
                        {statusCfg.label}
                      </Badge>
                    </div>

                    {/* Row 2: details chips */}
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <CalendarDays className="h-3 w-3 shrink-0" />
                        {formatDate(order.scheduled_date)}{order.scheduled_time ? ` · ${formatTime(order.scheduled_time)}` : ""}
                      </span>
                      <span className="flex items-center gap-1 truncate max-w-[160px]">
                        <Wrench className="h-3 w-3 shrink-0" />
                        {order.service_type_name}
                      </span>
                      <span className="flex items-center gap-1">
                        <User className="h-3 w-3 shrink-0" />
                        {order.technician_name}
                      </span>
                      {order.certificate_generated && (
                        <span className="flex items-center gap-1 text-green-600 dark:text-green-400">
                          <FileCheck className="h-3 w-3 shrink-0" />
                          {order.certificate_number ?? "Certificado"}
                        </span>
                      )}
                      {order.status === "cancelled" && order.cancellation_reason && (
                        <span className="flex items-center gap-1 text-red-500 truncate max-w-[200px]">
                          <AlertTriangle className="h-3 w-3 shrink-0" />
                          {order.cancellation_reason}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1 shrink-0 pt-0.5">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => router.push(`/dashboard/services/${order.id}`)}
                      title="Ver detalle"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Button>
                    {canDelete && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={() => setDeleteTarget(order.id)}
                        title="Eliminar orden"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
      )}

      {/* Single delete confirm */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar orden de trabajo</AlertDialogTitle>
            <AlertDialogDescription>
              Esta accion es <strong>permanente e irreversible</strong>. Se eliminara la orden junto con toda su informacion de ejecucion, inspecciones de dispositivos y datos registrados por el tecnico.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteTarget && handleDeleteOne(deleteTarget)}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? "Eliminando..." : "Eliminar definitivamente"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Bulk delete confirm */}
      <AlertDialog open={bulkDeleteOpen} onOpenChange={(o) => !o && setBulkDeleteOpen(false)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar {selectedIds.size} ordenes</AlertDialogTitle>
            <AlertDialogDescription>
              Esta accion eliminara de forma <strong>permanente</strong> las {selectedIds.size} ordenes seleccionadas junto con toda su informacion de ejecucion. Esta accion no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteBulk}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? "Eliminando..." : `Eliminar ${selectedIds.size} ordenes`}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
