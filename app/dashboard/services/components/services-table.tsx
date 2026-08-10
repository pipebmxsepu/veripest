"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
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
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import {
  Eye,
  Calendar,
  MapPin,
  User,
  MoreHorizontal,
  Play,
  CheckCircle2,
  MapPinned,
  AlertTriangle,
  Trash2,
  X,
} from "lucide-react"
import { getAllServices, deleteServices } from "@/actions/services"
import { ServiceValidationAlert } from "./service-validation-alert"
import { ServicesFilters } from "./services-filters"
import { toast } from "sonner"

const statusColors: Record<string, string> = {
  scheduled:          "bg-blue-500/10 text-blue-500",
  confirmed:          "bg-green-500/10 text-green-500",
  in_progress:        "bg-amber-500/10 text-amber-500",
  pending_validation: "bg-violet-500/10 text-violet-600",
  completed:          "bg-emerald-500/10 text-emerald-600",
  cancelled:          "bg-red-500/10 text-red-500",
  rescheduled:        "bg-yellow-500/10 text-yellow-600",
}

const statusLabels: Record<string, string> = {
  scheduled:          "Planificado",
  confirmed:          "Confirmado",
  in_progress:        "En Progreso",
  pending_validation: "Por Validar",
  completed:          "Finalizado",
  cancelled:          "Cancelado",
  rescheduled:        "Reprogramado",
}

export function ServicesTable() {
  const router = useRouter()
  const [services, setServices] = useState<any[]>([])
  const [filteredServices, setFilteredServices] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [validationDialogOpen, setValidationDialogOpen] = useState(false)
  const [selectedService, setSelectedService] = useState<any>(null)
  const [canProceed, setCanProceed] = useState(false)

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [dateFilter, setDateFilter] = useState("all")
  const [technicianFilter, setTechnicianFilter] = useState("all")
  const [technicians, setTechnicians] = useState<Array<{ id: string; full_name: string }>>([])
  const [groupByTechnician, setGroupByTechnician] = useState(false)

  useEffect(() => {
    loadServices()
  }, [])

  useEffect(() => {
    let filtered = [...services]

    // Search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase()
      filtered = filtered.filter(
        (s) =>
          s.clients?.client_name?.toLowerCase().includes(query) ||
          s.client_locations?.location_name?.toLowerCase().includes(query) ||
          s.user_profiles?.full_name?.toLowerCase().includes(query),
      )
    }

    // Status filter
    if (statusFilter !== "all") {
      filtered = filtered.filter((s) => s.status === statusFilter)
    }

    // Technician filter
    if (technicianFilter !== "all") {
      filtered = filtered.filter((s) => s.technician_id === technicianFilter)
    }

    // Date filter
    if (dateFilter !== "all") {
      const today = new Date()
      today.setHours(0, 0, 0, 0)

      filtered = filtered.filter((s) => {
        const serviceDate = new Date(s.scheduled_date)
        serviceDate.setHours(0, 0, 0, 0)

        if (dateFilter === "today") {
          return serviceDate.getTime() === today.getTime()
        } else if (dateFilter === "week") {
          const weekEnd = new Date(today)
          weekEnd.setDate(today.getDate() + 7)
          return serviceDate >= today && serviceDate <= weekEnd
        } else if (dateFilter === "month") {
          return serviceDate.getMonth() === today.getMonth() && serviceDate.getFullYear() === today.getFullYear()
        }
        return true
      })
    }

    setFilteredServices(filtered)
  }, [services, searchQuery, statusFilter, dateFilter, technicianFilter])

  async function loadServices() {
    setLoading(true)
    const result = await getAllServices()
    if (result.success && result.data) {
      setServices(result.data)

      const uniqueTechs = result.data
        .filter((s: any) => s.user_profiles?.full_name)
        .reduce((acc: any[], curr: any) => {
          if (!acc.find((t) => t.id === curr.technician_id)) {
            acc.push({
              id: curr.technician_id,
              full_name: curr.user_profiles.full_name,
            })
          }
          return acc
        }, [])
      setTechnicians(uniqueTechs)
    }
    setLoading(false)
  }

  function handleClearFilters() {
    setSearchQuery("")
    setStatusFilter("all")
    setDateFilter("all")
    setTechnicianFilter("all")
    setSelectedIds(new Set())
  }

  function groupServicesByTechnician() {
    if (!filteredServices || filteredServices.length === 0) return []
    
    const grouped = filteredServices.reduce((acc: any, service: any) => {
      const techId = service.technician_id || "unassigned"
      if (!acc[techId]) {
        acc[techId] = {
          technician: service.user_profiles?.full_name || "Sin asignar",
          services: [],
        }
      }
      acc[techId].services.push(service)
      return acc
    }, {})
    return Object.values(grouped)
  }

  const canExecute = (status: string) => {
    return ["scheduled", "confirmed", "in_progress"].includes(status)
  }

  function handleExecuteClick(service: any) {
    setSelectedService(service)
    setValidationDialogOpen(true)
  }

  function handleProceedToExecution() {
    if (selectedService) {
      router.push(`/dashboard/services/execute/${selectedService.id}`)
    }
    setValidationDialogOpen(false)
  }

  function toggleSelection(id: string) {
    const newSelected = new Set(selectedIds)
    if (newSelected.has(id)) {
      newSelected.delete(id)
    } else {
      newSelected.add(id)
    }
    setSelectedIds(newSelected)
  }

  function toggleSelectAll() {
    if (selectedIds.size === filteredServices.length) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(filteredServices.map((s) => s.id)))
    }
  }

  function clearSelection() {
    setSelectedIds(new Set())
  }

  async function handleBulkDelete() {
    if (selectedIds.size === 0) return

    setIsDeleting(true)
    try {
      const result = await deleteServices(Array.from(selectedIds))
      if (result.success) {
        toast.success(`${selectedIds.size} servicio(s) eliminado(s) correctamente`)
        setSelectedIds(new Set())
        await loadServices()
      } else {
        toast.error(result.error || "Error al eliminar servicios")
      }
    } catch (error) {
      toast.error("Error inesperado al eliminar")
    } finally {
      setIsDeleting(false)
      setDeleteDialogOpen(false)
    }
  }

  if (loading) {
    return <div className="text-center py-8">Cargando servicios...</div>
  }

  return (
    <>
      <ServicesFilters
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        statusFilter={statusFilter}
        onStatusChange={setStatusFilter}
        dateFilter={dateFilter}
        onDateChange={setDateFilter}
        technicianFilter={technicianFilter}
        onTechnicianChange={setTechnicianFilter}
        technicians={technicians}
        onClearFilters={handleClearFilters}
      />

      {selectedIds.size > 0 && (
        <div className="flex items-center justify-between p-3 mb-3 rounded-lg bg-primary/10 border border-primary/20">
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium">
              {selectedIds.size} servicio{selectedIds.size !== 1 ? "s" : ""} seleccionado
              {selectedIds.size !== 1 ? "s" : ""}
            </span>
            <Button variant="ghost" size="sm" onClick={clearSelection}>
              <X className="h-4 w-4 mr-1" />
              Limpiar selección
            </Button>
          </div>
          <Button variant="destructive" size="sm" onClick={() => setDeleteDialogOpen(true)}>
            <Trash2 className="h-4 w-4 mr-1" />
            Eliminar seleccionados
          </Button>
        </div>
      )}

      <div className="flex items-center justify-between mb-3">
        <p className="text-sm text-muted-foreground">
          {filteredServices.length} servicio{filteredServices.length !== 1 ? "s" : ""} encontrado
          {filteredServices.length !== 1 ? "s" : ""}
        </p>
        <Button variant="outline" size="sm" onClick={() => setGroupByTechnician(!groupByTechnician)}>
          {groupByTechnician ? "Vista Normal" : "Agrupar por Técnico"}
        </Button>
      </div>

      {groupByTechnician ? (
        <div className="space-y-4">
          {groupServicesByTechnician().length === 0 ? (
            <Card className="p-8 text-center">
              <p className="text-muted-foreground">No hay servicios para mostrar</p>
            </Card>
          ) : (
            groupServicesByTechnician().map((group: any, idx: number) => (
              <Card key={idx} className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-lg font-semibold flex items-center gap-2">
                    <User className="h-5 w-5" />
                    {group.technician}
                  </h3>
                  <Badge variant="secondary">{group.services.length} servicios</Badge>
                </div>
                <div className="space-y-2">
                  {group.services.map((service: any) => (
                    <div key={service.id} className="flex items-center gap-3 p-2 rounded-lg border">
                      <Checkbox
                        checked={selectedIds.has(service.id)}
                        onCheckedChange={() => toggleSelection(service.id)}
                      />
                      <div className="flex-1">
                        <p className="font-medium text-sm">{service.clients?.client_name || "N/A"}</p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(service.scheduled_date).toLocaleDateString("es-CL")} -{" "}
                          {service.client_locations?.location_name}
                        </p>
                      </div>
                      <Badge className={statusColors[service.status as keyof typeof statusColors]}>
                        {statusLabels[service.status as keyof typeof statusLabels]}
                      </Badge>
                    </div>
                  ))}
                </div>
              </Card>
            ))
          )}
        </div>
      ) : (
        <div className="rounded-lg border bg-card hidden md:block">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">
                  <Checkbox
                    checked={selectedIds.size === filteredServices.length && filteredServices.length > 0}
                    onCheckedChange={toggleSelectAll}
                  />
                </TableHead>
                <TableHead>Fecha</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead>Sede</TableHead>
                <TableHead>Tipo de Servicio</TableHead>
                <TableHead>Técnico</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredServices.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                    No hay servicios para mostrar
                  </TableCell>
                </TableRow>
              ) : (
                filteredServices.map((service) => (
                  <TableRow key={service.id} className={selectedIds.has(service.id) ? "bg-primary/5" : ""}>
                    <TableCell>
                      <Checkbox
                        checked={selectedIds.has(service.id)}
                        onCheckedChange={() => toggleSelection(service.id)}
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <p className="font-medium">{new Date(service.scheduled_date).toLocaleDateString("es-CL")}</p>
                          {service.scheduled_time && (
                            <p className="text-sm text-muted-foreground">{service.scheduled_time}</p>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <p className="font-medium">{service.clients?.client_name || "N/A"}</p>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-muted-foreground" />
                        <p>{service.client_locations?.location_name || "N/A"}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <p>{service.service_category_names?.join(", ") || service.service_types?.name || "N/A"}</p>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <User className="h-4 w-4 text-muted-foreground" />
                        <p>{service.user_profiles?.full_name || "Sin asignar"}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={statusColors[service.status as keyof typeof statusColors]}>
                        {statusLabels[service.status as keyof typeof statusLabels]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        {canExecute(service.status) && (
                          <Button
                            size="sm"
                            onClick={() => handleExecuteClick(service)}
                            className="bg-emerald-600 hover:bg-emerald-700"
                          >
                            <Play className="h-4 w-4 mr-1" />
                            Ejecutar
                          </Button>
                        )}
                        {service.status === "completed" && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => router.push(`/dashboard/services/execute/${service.id}/summary`)}
                            >
                              <CheckCircle2 className="h-4 w-4 mr-1" />
                              Ver Ejecución
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => router.push(`/dashboard/services/${service.id}/certificates`)}
                              className="bg-transparent"
                            >
                              <Eye className="h-4 w-4 mr-1" />
                              Certificados
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => router.push(`/dashboard/services/${service.id}/verification`)}
                              className="bg-transparent"
                            >
                              <MapPinned className="h-4 w-4 mr-1" />
                              Trazabilidad
                            </Button>
                          </>
                        )}
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => router.push(`/dashboard/services/${service.id}`)}>
                              <Eye className="h-4 w-4 mr-2" />
                              Ver Detalle
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => {
                                setSelectedIds(new Set([service.id]))
                                setDeleteDialogOpen(true)
                              }}
                              className="text-red-600"
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              Eliminar
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                  </TableCell>
                </TableRow>
              )))}
            </TableBody>
          </Table>
        </div>
      )}

      <div className="space-y-3 md:hidden">
        {filteredServices.map((service) => (
          <Card key={service.id} className={selectedIds.has(service.id) ? "ring-2 ring-primary" : ""}>
            <CardContent className="p-4">
              <div className="flex items-start gap-3 mb-3">
                <Checkbox
                  checked={selectedIds.has(service.id)}
                  onCheckedChange={() => toggleSelection(service.id)}
                  className="mt-1"
                />
                <div className="flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium">{service.clients?.client_name || "N/A"}</p>
                      <p className="text-sm text-muted-foreground">
                        {service.client_locations?.location_name || "N/A"}
                      </p>
                    </div>
                    <Badge className={statusColors[service.status as keyof typeof statusColors]}>
                      {statusLabels[service.status as keyof typeof statusLabels]}
                    </Badge>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-sm mb-3 ml-7">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Calendar className="h-4 w-4" />
                  <span>{new Date(service.scheduled_date).toLocaleDateString("es-CL")}</span>
                </div>
                {service.scheduled_time && <div className="text-muted-foreground">{service.scheduled_time}</div>}
                <div className="flex items-center gap-2 text-muted-foreground">
                  <User className="h-4 w-4" />
                  <span className="truncate">{service.user_profiles?.full_name || "Sin asignar"}</span>
                </div>
              </div>

              <div className="flex flex-col gap-2 ml-7">
                {canExecute(service.status) && (
                  <Button
                    size="sm"
                    className="w-full bg-emerald-600 hover:bg-emerald-700"
                    onClick={() => handleExecuteClick(service)}
                  >
                    <Play className="h-4 w-4 mr-1" />
                    Ejecutar
                  </Button>
                )}
                {service.status === "completed" && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full bg-transparent"
                      onClick={() => router.push(`/dashboard/services/execute/${service.id}/summary`)}
                    >
                      <CheckCircle2 className="h-4 w-4 mr-1" />
                      Ver Ejecución
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full bg-transparent"
                      onClick={() => router.push(`/dashboard/services/${service.id}/certificates`)}
                    >
                      <Eye className="h-4 w-4 mr-1" />
                      Descargar Certificados
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full bg-transparent"
                      onClick={() => router.push(`/dashboard/services/${service.id}/verification`)}
                    >
                      <MapPinned className="h-4 w-4 mr-1" />
                      Ver Trazabilidad
                    </Button>
                  </>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full bg-transparent"
                  onClick={() => router.push(`/dashboard/services/${service.id}`)}
                >
                  <Eye className="h-4 w-4 mr-1" />
                  Ver Detalle
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar servicios</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción eliminará permanentemente {selectedIds.size} servicio{selectedIds.size !== 1 ? "s" : ""}{" "}
              seleccionado{selectedIds.size !== 1 ? "s" : ""}. Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleBulkDelete} disabled={isDeleting} className="bg-red-600 hover:bg-red-700">
              {isDeleting ? "Eliminando..." : "Eliminar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={validationDialogOpen} onOpenChange={setValidationDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Validación Pre-Ejecución
            </DialogTitle>
            <DialogDescription>
              Verificando requisitos antes de ejecutar el servicio. Este chequeo previene problemas en campo.
            </DialogDescription>
          </DialogHeader>

          {selectedService && (
            <div className="space-y-4">
              <div className="rounded-lg border p-4 bg-muted/30">
                <h4 className="font-medium mb-2">Servicio a Ejecutar</h4>
                <div className="text-sm space-y-1">
                  <p>
                    <span className="text-muted-foreground">Cliente:</span>{" "}
                    <span className="font-medium">{selectedService.clients?.client_name}</span>
                  </p>
                  <p>
                    <span className="text-muted-foreground">Sede:</span>{" "}
                    <span className="font-medium">{selectedService.client_locations?.location_name}</span>
                  </p>
                  <p>
                    <span className="text-muted-foreground">Fecha:</span>{" "}
                    <span className="font-medium">
                      {new Date(selectedService.scheduled_date).toLocaleDateString("es-CL")}
                    </span>
                  </p>
                </div>
              </div>

              <ServiceValidationAlert serviceId={selectedService.id} onValidationComplete={setCanProceed} />
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setValidationDialogOpen(false)}>
              Cancelar
            </Button>
            <Button
              onClick={handleProceedToExecution}
              disabled={!canProceed}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              {canProceed ? "Proceder a Ejecutar" : "Resolver Problemas Primero"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
