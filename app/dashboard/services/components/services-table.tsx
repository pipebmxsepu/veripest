"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Eye, Calendar, MapPin, User } from "lucide-react"
import { getAllServices } from "@/actions/services"

const statusColors = {
  scheduled: "bg-blue-500/10 text-blue-500",
  confirmed: "bg-green-500/10 text-green-500",
  in_progress: "bg-orange-500/10 text-orange-500",
  completed: "bg-purple-500/10 text-purple-500",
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
    <div className="rounded-lg border bg-card">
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
                <Button variant="ghost" size="sm" onClick={() => router.push(`/dashboard/services/${service.id}`)}>
                  <Eye className="h-4 w-4" />
                  Ver Detalle
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
