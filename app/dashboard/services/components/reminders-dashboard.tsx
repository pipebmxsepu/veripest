"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Bell, Phone, CheckCircle2, Clock, AlertTriangle } from "lucide-react"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import { getServicesNeedingReminders, updateReminderStatus } from "@/actions/services"
import { toast } from "sonner"

export function RemindersDashboard() {
  const [reminders, setReminders] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [updatingId, setUpdatingId] = useState<string | null>(null)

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

  async function markAsReminded(serviceId: string) {
    setUpdatingId(serviceId)
    const result = await updateReminderStatus(serviceId, "sent")
    if (result.success) {
      toast.success("Recordatorio marcado como enviado")
      await loadReminders()
    } else {
      toast.error("Error al actualizar el recordatorio")
    }
    setUpdatingId(null)
  }

  async function markAsConfirmed(serviceId: string) {
    setUpdatingId(serviceId)
    const result = await updateReminderStatus(serviceId, "confirmed")
    if (result.success) {
      toast.success("Servicio confirmado con el cliente")
      await loadReminders()
    } else {
      toast.error("Error al actualizar el estado")
    }
    setUpdatingId(null)
  }

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5" />
            Recordatorios Pendientes
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">Cargando recordatorios...</div>
        </CardContent>
      </Card>
    )
  }

  if (reminders.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5" />
            Recordatorios Pendientes
          </CardTitle>
          <CardDescription>Servicios que requieren coordinación con clientes</CardDescription>
        </CardHeader>
        <CardContent>
          <Alert>
            <CheckCircle2 className="h-4 w-4 text-green-500" />
            <AlertDescription>No hay servicios que necesiten recordatorio en este momento.</AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bell className="h-5 w-5" />
          Recordatorios Pendientes
          <Badge variant="destructive" className="ml-auto">
            {reminders.length}
          </Badge>
        </CardTitle>
        <CardDescription>Servicios que requieren coordinación con clientes</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {reminders.map((reminder) => (
            <Card key={reminder.id} className="border-l-4 border-l-orange-500">
              <CardContent className="pt-6">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                  <div className="flex-1 space-y-2">
                    <div className="flex items-start gap-3">
                      <div
                        className={`p-2 rounded-lg ${
                          reminder.days_until_service <= 1
                            ? "bg-red-100 dark:bg-red-950"
                            : reminder.days_until_service <= 3
                              ? "bg-orange-100 dark:bg-orange-950"
                              : "bg-yellow-100 dark:bg-yellow-950"
                        }`}
                      >
                        <Clock
                          className={`h-5 w-5 ${
                            reminder.days_until_service <= 1
                              ? "text-red-600"
                              : reminder.days_until_service <= 3
                                ? "text-orange-600"
                                : "text-yellow-600"
                          }`}
                        />
                      </div>
                      <div className="flex-1">
                        <h4 className="font-semibold text-lg">{reminder.client_name}</h4>
                        <p className="text-sm text-muted-foreground">{reminder.location_name}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                      <div>
                        <span className="text-muted-foreground">Servicio:</span>{" "}
                        <span className="font-medium capitalize">{reminder.service_type_category}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Técnico:</span>{" "}
                        <span className="font-medium">{reminder.technician_name}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Fecha:</span>{" "}
                        <span className="font-medium">
                          {format(new Date(reminder.scheduled_date), "PPP", { locale: es })}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Hora:</span>{" "}
                        <span className="font-medium">{reminder.scheduled_time || "No especificada"}</span>
                      </div>
                    </div>

                    {reminder.days_until_service <= 1 && (
                      <Alert variant="destructive" className="mt-2">
                        <AlertTriangle className="h-4 w-4" />
                        <AlertDescription>
                          <strong>Urgente:</strong> El servicio es{" "}
                          {reminder.days_until_service === 0 ? "hoy" : "mañana"}
                        </AlertDescription>
                      </Alert>
                    )}

                    {reminder.contact_phone && (
                      <div className="flex flex-wrap items-center gap-2 mt-2">
                        <Phone className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm font-medium">{reminder.contact_phone}</span>
                        {reminder.contact_person && (
                          <span className="text-sm text-muted-foreground">({reminder.contact_person})</span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col gap-2 sm:min-w-[150px]">
                    <Badge
                      variant="outline"
                      className={`justify-center ${
                        reminder.days_until_service <= 1
                          ? "border-red-500 text-red-600"
                          : reminder.days_until_service <= 3
                            ? "border-orange-500 text-orange-600"
                            : "border-yellow-500 text-yellow-600"
                      }`}
                    >
                      {reminder.days_until_service === 0
                        ? "HOY"
                        : reminder.days_until_service === 1
                          ? "MAÑANA"
                          : `En ${reminder.days_until_service} días`}
                    </Badge>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => markAsReminded(reminder.id)}
                      disabled={updatingId === reminder.id}
                      className="w-full"
                    >
                      <Phone className="h-4 w-4 mr-2" />
                      Recordado
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => markAsConfirmed(reminder.id)}
                      disabled={updatingId === reminder.id}
                      className="w-full"
                    >
                      <CheckCircle2 className="h-4 w-4 mr-2" />
                      Confirmado
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
