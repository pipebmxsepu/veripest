"use client"

import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Building2, MapPin, Calendar, Clock, User, FileText, Repeat } from "lucide-react"
import { format } from "date-fns"
import { es } from "date-fns/locale"

interface ServiceInfoCardProps {
  service: any
}

export function ServiceInfoCard({ service }: ServiceInfoCardProps) {
  return (
    <Card className="p-5">
      <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">
        Información del Servicio
      </h2>
      <div className="grid grid-cols-2 gap-5">
        <div className="flex items-start gap-3">
          <Building2 className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
          <div>
            <p className="text-xs text-muted-foreground">Cliente</p>
            <p className="font-medium">{service.client_name}</p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <MapPin className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
          <div>
            <p className="text-xs text-muted-foreground">Sede</p>
            <p className="font-medium">{service.location_name}</p>
            {service.location_address && (
              <p className="text-xs text-muted-foreground">{service.location_address}</p>
            )}
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Calendar className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
          <div>
            <p className="text-xs text-muted-foreground">Fecha</p>
            <p className="font-medium">
              {(() => {
                const [y, m, d] = service.scheduled_date.split("-").map(Number)
                return format(new Date(y, m - 1, d), "PPP", { locale: es })
              })()}
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Clock className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
          <div>
            <p className="text-xs text-muted-foreground">Hora agendada · Duración estimada</p>
            <p className="font-medium">
              {service.scheduled_time || "—"} · {service.estimated_duration_minutes ? `${service.estimated_duration_minutes} min` : "—"}
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <User className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
          <div>
            <p className="text-xs text-muted-foreground">{service.technician_names?.length > 1 ? "Técnicos" : "Técnico"}</p>
            {service.technician_names?.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 mt-0.5">
                {service.technician_names.map((name: string, i: number) => (
                  <Badge key={i} variant="secondary" className="text-xs font-normal">{name}</Badge>
                ))}
              </div>
            ) : (
              <p className="font-medium">Sin asignar</p>
            )}
          </div>
        </div>
        <div className="flex items-start gap-3">
          <FileText className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
          <div>
            <p className="text-xs text-muted-foreground">Tipo de Servicio</p>
            {service.service_category_names?.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 mt-1">
                {service.service_category_names.map((name: string, i: number) => (
                  <Badge key={i} variant="secondary" className="text-xs font-normal">{name}</Badge>
                ))}
              </div>
            ) : (
              <p className="font-medium">{service.service_type_name || "—"}</p>
            )}
          </div>
        </div>
      </div>

      {service.is_recurring && (
        <>
          <Separator className="my-4" />
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Repeat className="h-4 w-4" />
            <span>Servicio recurrente · {service.recurrence_type || "Recurrente"}</span>
          </div>
        </>
      )}
    </Card>
  )
}
