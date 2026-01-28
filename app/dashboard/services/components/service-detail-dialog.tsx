"use client"

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Calendar, Clock, MapPin, User, DollarSign, AlertCircle, Repeat, ExternalLink } from "lucide-react"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import { useRouter } from "next/navigation"

interface ServiceDetailDialogProps {
  service: any
  open: boolean
  onOpenChange: (open: boolean) => void
  onUpdate: () => void
}

export function ServiceDetailDialog({ service, open, onOpenChange, onUpdate }: ServiceDetailDialogProps) {
  const router = useRouter()

  const statusLabels = {
    scheduled: "Planificado",
    in_progress: "En Progreso",
    pending_validation: "Por Validar",
    completed: "Finalizado",
    cancelled: "Cancelado",
  }

  const handleViewMore = () => {
    onOpenChange(false)
    router.push(`/dashboard/services/${service.id}`)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[95vw] sm:max-w-2xl max-h-[90vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle className="text-lg sm:text-xl">Detalle del Servicio</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 sm:space-y-6">
          {/* Status and Payment Alert */}
          <div className="flex items-center justify-between">
            <Badge variant="outline">{statusLabels[service.status as keyof typeof statusLabels]}</Badge>
            {service.payment_status === "overdue" && (
              <div className="flex items-center gap-2 text-red-600">
                <AlertCircle className="h-4 w-4" />
                <span className="text-sm font-medium">Pago Pendiente</span>
              </div>
            )}
          </div>

          {/* Client and Location */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Cliente</p>
              <p className="font-medium">{service.client_name}</p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Sede</p>
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-muted-foreground" />
                <p className="font-medium">{service.location_name}</p>
              </div>
            </div>
          </div>

          {/* Date, Time, and Technician */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Fecha</p>
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <p className="font-medium">{format(new Date(service.scheduled_date), "PPP", { locale: es })}</p>
              </div>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Hora</p>
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <p className="font-medium">{service.scheduled_time || "No especificada"}</p>
              </div>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Técnico</p>
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-muted-foreground" />
                <p className="font-medium">{service.technician_name || "Sin asignar"}</p>
              </div>
            </div>
          </div>

          {/* Service Type and Recurrence */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Tipo de Servicio</p>
              <p className="font-medium">{service.service_type_name}</p>
            </div>
            {service.is_recurring && (
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Frecuencia</p>
                <div className="flex items-center gap-2">
                  <Repeat className="h-4 w-4 text-muted-foreground" />
                  <p className="font-medium">{service.recurrence_type}</p>
                </div>
              </div>
            )}
          </div>

          {/* Price */}
          {service.service_price && (
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Precio del Servicio</p>
              <div className="flex items-center gap-2">
                <DollarSign className="h-4 w-4 text-muted-foreground" />
                <p className="font-medium">${service.service_price.toLocaleString("es-CL")}</p>
              </div>
            </div>
          )}

          {/* Instructions */}
          {service.special_instructions && (
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Instrucciones Especiales</p>
              <p className="text-sm">{service.special_instructions}</p>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)} className="w-full sm:w-auto">
              Cerrar
            </Button>
            <Button onClick={handleViewMore} className="w-full sm:w-auto">
              <ExternalLink className="mr-2 h-4 w-4" />
              Ver Más
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
