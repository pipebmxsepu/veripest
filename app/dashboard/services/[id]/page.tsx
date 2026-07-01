import { notFound } from "next/navigation"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { ArrowLeft, Calendar, Clock, MapPin, User, FileText, DollarSign, CheckCircle2, Repeat } from "lucide-react"
import Link from "next/link"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import { getServiceById } from "@/actions/services"

export default async function ServiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const result = await getServiceById(id)

  if (!result.success || !result.data) {
    notFound()
  }

  const service = result.data

  const statusConfig = {
    scheduled: { label: "Planificado", color: "bg-blue-500" },
    in_progress: { label: "En Proceso", color: "bg-yellow-500" },
    pending_validation: { label: "Por Validar", color: "bg-orange-500" },
    completed: { label: "Finalizado", color: "bg-green-500" },
    cancelled: { label: "Cancelado", color: "bg-red-500" },
  }

  const status = statusConfig[service.status as keyof typeof statusConfig] || statusConfig.scheduled

  return (
    <div className="flex flex-col gap-6 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/dashboard/services">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold">Detalle del Servicio</h1>
            <p className="text-sm text-muted-foreground">#{service.id.slice(0, 8).toUpperCase()}</p>
          </div>
        </div>
        <Badge className={status.color}>{status.label}</Badge>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Client and Location Info */}
          <Card className="p-6">
            <h2 className="text-xl font-semibold mb-4">Información del Cliente</h2>
            <div className="grid grid-cols-2 gap-6">
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Cliente</p>
                <p className="font-medium text-lg">{service.client_name}</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Sede</p>
                <div className="flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-muted-foreground" />
                  <p className="font-medium text-lg">{service.location_name}</p>
                </div>
              </div>
            </div>
          </Card>

          {/* Schedule Info */}
          <Card className="p-6">
            <h2 className="text-xl font-semibold mb-4">Programación</h2>
            <div className="grid grid-cols-3 gap-6">
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Fecha</p>
                <div className="flex items-center gap-2">
                  <Calendar className="h-5 w-5 text-muted-foreground" />
                  <p className="font-medium">{format(new Date(service.scheduled_date), "PPP", { locale: es })}</p>
                </div>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Hora</p>
                <div className="flex items-center gap-2">
                  <Clock className="h-5 w-5 text-muted-foreground" />
                  <p className="font-medium">{service.scheduled_time || "No especificada"}</p>
                </div>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Duración</p>
                <div className="flex items-center gap-2">
                  <Clock className="h-5 w-5 text-muted-foreground" />
                  <p className="font-medium">{service.estimated_duration_minutes || 120} min</p>
                </div>
              </div>
            </div>

            {service.is_recurring && (
              <>
                <Separator className="my-4" />
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Recurrencia</p>
                  <div className="flex items-center gap-2">
                    <Repeat className="h-5 w-5 text-muted-foreground" />
                    <p className="font-medium capitalize">{service.recurrence_type || "Servicio recurrente"}</p>
                  </div>
                </div>
              </>
            )}
          </Card>

          {/* Service Details */}
          <Card className="p-6">
            <h2 className="text-xl font-semibold mb-4">Detalles del Servicio</h2>
            <div className="space-y-4">
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Tipo de Servicio</p>
                <p className="font-medium text-lg">{service.service_type_name}</p>
              </div>

              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Técnico Asignado</p>
                <div className="flex items-center gap-2">
                  <User className="h-5 w-5 text-muted-foreground" />
                  <p className="font-medium">{service.technician_name || "Sin asignar"}</p>
                </div>
              </div>

              {service.service_price && (
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Precio del Servicio</p>
                  <div className="flex items-center gap-2">
                    <DollarSign className="h-5 w-5 text-muted-foreground" />
                    <p className="font-medium text-lg">${service.service_price.toLocaleString("es-CL")}</p>
                  </div>
                </div>
              )}

              {service.special_instructions && (
                <>
                  <Separator />
                  <div className="space-y-1">
                    <p className="text-sm text-muted-foreground">Instrucciones Especiales</p>
                    <p className="text-sm bg-muted p-3 rounded-lg">{service.special_instructions}</p>
                  </div>
                </>
              )}
            </div>
          </Card>

          {/* Execution Details (if service has been started) */}
          {service.status !== "scheduled" && (
            <Card className="p-6">
              <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Detalles de Ejecución
              </h2>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <p className="text-sm text-muted-foreground">Fecha de Inicio</p>
                    <p className="font-medium">
                      {service.actual_start_time
                        ? format(new Date(service.actual_start_time), "PPP 'a las' p", { locale: es })
                        : "No iniciado"}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm text-muted-foreground">Fecha de Finalización</p>
                    <p className="font-medium">
                      {service.actual_end_time
                        ? format(new Date(service.actual_end_time), "PPP 'a las' p", { locale: es })
                        : "No finalizado"}
                    </p>
                  </div>
                </div>

                {service.observations && (
                  <>
                    <Separator />
                    <div className="space-y-1">
                      <p className="text-sm text-muted-foreground">Observaciones del Técnico</p>
                      <p className="text-sm bg-muted p-3 rounded-lg">{service.observations}</p>
                    </div>
                  </>
                )}
              </div>
            </Card>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Actions */}
          <Card className="p-6">
            <h2 className="text-lg font-semibold mb-4">Acciones</h2>
            <div className="flex flex-col gap-2">
              <Button className="w-full">Editar Servicio</Button>
              <Button variant="outline" className="w-full bg-transparent">
                Reasignar Técnico
              </Button>
              <Button variant="outline" className="w-full bg-transparent">
                Cambiar Fecha
              </Button>
              {service.status === "scheduled" && (
                <Button variant="outline" className="w-full text-yellow-600 bg-transparent">
                  Iniciar Servicio
                </Button>
              )}
              {service.status === "pending_validation" && (
                <Button variant="outline" className="w-full text-green-600 bg-transparent">
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  Validar Servicio
                </Button>
              )}
              <Separator />
              <Button variant="destructive" className="w-full">
                Cancelar Servicio
              </Button>
            </div>
          </Card>

          {/* Quick Stats */}
          <Card className="p-6">
            <h2 className="text-lg font-semibold mb-4">Información Adicional</h2>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Dispositivos</span>
                <span className="font-medium">{service.device_count || 0}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Productos</span>
                <span className="font-medium">{service.product_count || 0}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Fotos</span>
                <span className="font-medium">{service.photo_count || 0}</span>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
