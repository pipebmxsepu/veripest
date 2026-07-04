"use client"

import { useState, useEffect } from "react"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import { Phone, Mail, Check, Clock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { getServicesNeedingReminders, updateReminderStatus } from "@/actions/services"
import { useToast } from "@/hooks/use-toast"

export function ReminderList() {
  const [reminders, setReminders] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const { toast } = useToast()

  useEffect(() => {
    loadReminders()
  }, [])

  async function loadReminders() {
    setLoading(true)
    const result = await getServicesNeedingReminders()
    if (result.success && result.data) {
      setReminders(result.data)
    }
    setLoading(false)
  }

  async function markAsContacted(serviceId: string) {
    const result = await updateReminderStatus(serviceId, "sent")
    if (result.success) {
      toast({
        title: "Aviso registrado",
        description: "Se marcó que ya se avisó al cliente",
      })
      loadReminders()
    }
  }

  async function markAsConfirmed(serviceId: string) {
    const result = await updateReminderStatus(serviceId, "confirmed")
    if (result.success) {
      toast({
        title: "Coordinacion confirmada",
        description: "El cliente confirmó la visita",
      })
      loadReminders()
    }
  }

  if (loading) {
    return <div className="text-sm text-muted-foreground">Cargando...</div>
  }

  if (reminders.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <Clock className="h-12 w-12 mx-auto mb-2 opacity-50" />
        <p>No hay recordatorios pendientes</p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {reminders.map((service) => (
        <Card key={service.id} className="p-4">
          <div className="space-y-3">
            <div>
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold">{service.client_name}</h3>
                  <p className="text-sm text-muted-foreground">{service.location_name}</p>
                </div>
                <Badge variant={service.days_until_service <= 1 ? "destructive" : "default"}>
                  {service.days_until_service === 0 ? "Hoy" : `${service.days_until_service}d`}
                </Badge>
              </div>
              <p className="text-sm mt-2">
                {format(new Date(service.scheduled_date), "EEEE, d 'de' MMMM", { locale: es })}
                {service.scheduled_time && ` a las ${service.scheduled_time}`}
              </p>
              <p className="text-xs text-muted-foreground mt-1">Técnico: {service.technician_name}</p>
            </div>

            <div className="flex items-center gap-2 text-xs">
              {service.contact_phone && (
                <div className="flex items-center gap-1">
                  <Phone className="h-3 w-3" />
                  <span>{service.contact_phone}</span>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <p className="text-xs text-muted-foreground">
                Coordinacion pendiente — avisa al cliente y luego confirma
              </p>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1 bg-transparent"
                  onClick={() => markAsContacted(service.id)}
                >
                  <Mail className="h-3 w-3 mr-1" />
                  Ya avisé
                </Button>
                <Button size="sm" className="flex-1" onClick={() => markAsConfirmed(service.id)}>
                  <Check className="h-3 w-3 mr-1" />
                  Coordinado
                </Button>
              </div>
            </div>
          </div>
        </Card>
      ))}
    </div>
  )
}
