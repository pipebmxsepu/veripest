"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Eye, Calendar, MapPin, User, MoreHorizontal, Play, CheckCircle2, MapPinned } from "lucide-react"
import { getAllServices } from "@/actions/services"

const statusColors = {
  scheduled: "bg-blue-500/10 text-blue-500",
  confirmed: "bg-green-500/10 text-green-500",
  in_progress: "bg-amber-500/10 text-amber-500",
  completed: "bg-emerald-500/10 text-emerald-500",
  cancelled: "bg-red-500/10 text-red-500",
  rescheduled: "bg-yellow-500/10 text-yellow-500",
}

const statusLabels = {
  scheduled: "Programado",
  confirmed: "Confirmado",
  in_progress: "En Progreso",
  completed: "Completado",
  cancelled: "Cancelado",
  rescheduled: "Reprogramado",
}

export function ServicesTable() {
  const router = useRouter()
  const [services, setServices] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadServices()
  }, [])

  async function loadServices() {
    setLoading(true)
    const result = await getAllServices()
    if (result.success && result.data) {
      setServices(result.data)
    }
    setLoading(false)
  }

  const canExecute = (status: string) => {
    return ["scheduled", "confirmed", "in_progress"].includes(status)
  }

  if (loading) {
    return <div className="text-center py-8">Cargando servicios...</div>
  }

  if (services.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <Calendar className="h-12 w-12 text-muted-foreground mb-4" />
        <h3 className="text-lg font-semibold mb-2">No hay servicios programados</h3>
        <p className="text-muted-foreground mb-4">Comienza creando tu primer servicio</p>
      </div>
    )
  }

  return (
    <>
      {/* Desktop Table */}
      <div className="rounded-lg border bg-card hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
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
            {services.map((service) => (
              <TableRow key={service.id}>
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
                  <p>{service.service_types?.name || "N/A"}</p>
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
                        onClick={() => router.push(`/dashboard/services/execute/${service.id}`)}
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
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Mobile Cards */}
      <div className="space-y-3 md:hidden">
        {services.map((service) => (
          <Card key={service.id}>
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-3 mb-3">
                <div>
                  <p className="font-medium">{service.clients?.client_name || "N/A"}</p>
                  <p className="text-sm text-muted-foreground">{service.client_locations?.location_name || "N/A"}</p>
                </div>
                <Badge className={statusColors[service.status as keyof typeof statusColors]}>
                  {statusLabels[service.status as keyof typeof statusLabels]}
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-2 text-sm mb-3">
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

              <div className="flex flex-col gap-2">
                {canExecute(service.status) && (
                  <Button
                    size="sm"
                    className="w-full bg-emerald-600 hover:bg-emerald-700"
                    onClick={() => router.push(`/dashboard/services/execute/${service.id}`)}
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
    </>
  )
}
