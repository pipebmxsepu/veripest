export const dynamic = "force-dynamic"

import { createClient } from "@/lib/supabase/server"
import { notFound } from "next/navigation"
import { ArrowLeft, MapPin, Phone, Mail, Building2, Bell, CheckCircle2 } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { getClientLocations } from "@/actions/client-locations"
import { getClientAgreements } from "@/actions/service-agreements"
import { CreateLocationDialog } from "../components/create-location-dialog"
import { LocationCard } from "../components/location-card"
import { translateServiceFrequency } from "@/lib/utils/translations"
import { formatRut } from "@/lib/rut-validator"
import { EditClientDialog } from "../components/edit-client-dialog"
import { CreateAgreementDialog } from "../components/create-agreement-dialog"
import { AgreementsList } from "../components/agreements-list"
import { ClientOutstandingInvoices } from "@/app/dashboard/income/components/client-outstanding-invoices"

export default async function ClientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()

  // Obtener datos del cliente
  const { data: client, error } = await supabase.from("clients").select("*").eq("id", id).single()

  if (error || !client) {
    notFound()
  }

  const { data: clientType } = await supabase
    .from("client_types")
    .select("type_name")
    .eq("id", client.client_type)
    .single()

  // Obtener sedes del cliente
  const locationsResult = await getClientLocations(id)
  const locations = locationsResult.success ? locationsResult.data ?? [] : []

  // Obtener acuerdos del cliente
  const agreementsResult = await getClientAgreements(id)
  const agreements = agreementsResult.success ? agreementsResult.data ?? [] : []

  const { data: serviceRows } = await supabase
    .from("scheduled_services")
    .select("id, scheduled_date, status, location_id")
    .in("location_id", locations.map((location) => location.id))
  const { count: totalServices } = await supabase
    .from("service_executions")
    .select("*", { count: "exact", head: true })
    .in("scheduled_service_id", (serviceRows || []).map((service) => service.id))
  const completedServices = (serviceRows || []).filter((service) => service.status === "completed")
    .sort((a, b) => b.scheduled_date.localeCompare(a.scheduled_date)).slice(0, 5)

  // Mismo criterio que getServicesNeedingReminders (actions/services.ts):
  // sin la ventana de 14 dias ni el filtro de status, este contador incluia
  // cualquier servicio futuro con recordatorio pendiente sin importar cuan
  // lejos estuviera, mostrando "6 pendientes" en la sede aunque la pagina
  // central de Recordatorios (que si aplica la ventana) mostrara 0.
  const remindersToday = new Date()
  const remindersMaxDate = new Date()
  remindersMaxDate.setDate(remindersMaxDate.getDate() + 14)

  const { data: reminderCandidates } = await supabase
    .from("scheduled_services")
    .select("scheduled_date, requires_reminder, reminder_days_before, client_locations!inner(reminder_enabled, reminder_days_before)")
    .in(
      "location_id",
      locations.map((l) => l.id),
    )
    .not("reminder_status", "in", '("confirmed","not_needed")')
    .gte("scheduled_date", remindersToday.toISOString().split("T")[0])
    .lte("scheduled_date", remindersMaxDate.toISOString().split("T")[0])
    .in("status", ["scheduled", "confirmed"])

  const pendingRemindersCount = (reminderCandidates || []).filter((s: any) => {
    const daysUntil = Math.ceil((new Date(s.scheduled_date).getTime() - remindersToday.getTime()) / (1000 * 60 * 60 * 24))
    const locationReminderEnabled = s.client_locations?.reminder_enabled
    const locationReminderDays = s.client_locations?.reminder_days_before ?? 3
    const effectiveEnabled = s.requires_reminder || locationReminderEnabled
    const effectiveDays = s.requires_reminder ? (s.reminder_days_before ?? 3) : locationReminderDays
    return effectiveEnabled && daysUntil <= effectiveDays
  }).length

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-xl border bg-card p-6 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-4">
          <Button asChild variant="ghost" size="icon" className="mt-1 shrink-0">
            <Link href="/dashboard/clients" aria-label="Volver a clientes">
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </Link>
          </Button>
          <div className="flex items-start gap-4">
            <div className="hidden h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-blue-100 sm:flex">
              <Building2 className="h-7 w-7 text-blue-600" />
            </div>
            <div className="space-y-1">
              <h1 className="text-2xl font-bold leading-tight md:text-3xl">
                {client.fantasy_name || client.client_name}
              </h1>
              {client.fantasy_name && client.client_name !== client.fantasy_name && (
                <p className="text-sm text-muted-foreground">{client.client_name}</p>
              )}
              {client.client_rut && (
                <div className="flex items-center gap-2 pt-1">
                  <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    RUT
                  </span>
                  <span className="font-mono text-sm font-medium tabular-nums">{formatRut(client.client_rut)}</span>
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 self-start md:self-auto">
          <Badge variant={client.is_active ? "default" : "secondary"}>{client.is_active ? "Activo" : "Inactivo"}</Badge>
          <EditClientDialog client={client} />
        </div>
      </div>

      <Tabs defaultValue="info" className="w-full">
        <TabsList aria-label="Ficha del cliente" className="grid h-auto w-full max-w-2xl grid-cols-2 gap-1 lg:grid-cols-5">
          <TabsTrigger value="info">Información</TabsTrigger>
          <TabsTrigger value="locations">Sedes</TabsTrigger>
          <TabsTrigger value="agreements">Acuerdos</TabsTrigger>
          <TabsTrigger value="visits">Servicios</TabsTrigger>
          <TabsTrigger value="finance">Deuda y abonos</TabsTrigger>
        </TabsList>

        <TabsContent value="info" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            <Card className="p-6">
              <h2 className="text-lg font-semibold mb-4">Información General</h2>
              <div className="space-y-3">
                <div>
                  <p className="text-sm text-muted-foreground">Razón Social</p>
                  <p className="font-medium">{client.client_name}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Tipo de Cliente</p>
                  <p className="font-medium">{clientType?.type_name || "No especificado"}</p>
                </div>
                {client.service_frequency && (
                  <div>
                    <p className="text-sm text-muted-foreground">Frecuencia de Servicio</p>
                    <p className="font-medium">{translateServiceFrequency(client.service_frequency)}</p>
                  </div>
                )}
                <div>
                  <p className="text-sm text-muted-foreground">Total de Sedes</p>
                  <p className="font-medium">{locations.length}</p>
                </div>
                {client.reminder_enabled && (
                  <div>
                    <p className="text-sm text-muted-foreground">Recordatorios</p>
                    <p className="font-medium">Activo - {client.reminder_days_before} días antes</p>
                  </div>
                )}
                {/* R6 — Coordinación mejorada */}
                <div>
                  <p className="text-sm text-muted-foreground">Coordinación</p>
                  {client.reminder_enabled ? (
                    <div className="space-y-1">
                      <p className="font-medium text-sm">
                        Activo — {client.reminder_days_before} días antes
                      </p>
                      {(pendingRemindersCount ?? 0) > 0 ? (
                        <Badge variant="destructive" className="text-[10px]">
                          {pendingRemindersCount} pendiente{(pendingRemindersCount ?? 0) > 1 ? "s" : ""}
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="text-[10px]">
                          Todo coordinado
                        </Badge>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">Sin recordatorios configurados</p>
                  )}
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Servicios Realizados</p>
                  <p className="font-medium">{totalServices || 0}</p>
                </div>
              </div>
            </Card>

            <Card className="p-6">
              <h2 className="text-lg font-semibold mb-4">Contacto</h2>
              <div className="space-y-3">
                {client.requester_name && (
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm text-muted-foreground">Solicitante</p>
                      <p className="font-medium">{client.requester_name}</p>
                    </div>
                  </div>
                )}
                {client.requester_email && (
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    <p className="font-medium">{client.requester_email}</p>
                  </div>
                )}
                {client.contact_phone && (
                  <div className="flex items-center gap-2">
                    <Phone className="h-4 w-4 text-muted-foreground" />
                    <p className="font-medium">{client.contact_phone}</p>
                  </div>
                )}
              </div>
            </Card>
          </div>

          {locations.some((l) => l.flat_rate_per_visit) && (
            <Card className="p-6">
              <h2 className="text-lg font-semibold mb-4">Información de Cobro por Sede</h2>
              <div className="space-y-3">
                {locations
                  .filter((l) => l.flat_rate_per_visit)
                  .map((location) => (
                    <div key={location.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div>
                        <p className="font-medium">{location.location_name}</p>
                        <p className="text-sm text-muted-foreground">{location.city}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold">
                          {location.billing_currency === "UF"
                            ? `UF ${location.flat_rate_per_visit?.toFixed(2)}`
                            : `$${location.flat_rate_per_visit?.toLocaleString("es-CL")}`}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {location.billing_frequency === "monthly" ? "Mensual" :
                           location.billing_frequency === "quarterly" ? "Trimestral" :
                           location.billing_frequency === "yearly" ? "Anual" : "Por visita"}
                        </p>
                      </div>
                    </div>
                  ))}
              </div>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="locations" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-semibold">Sedes del Cliente</h2>
            <CreateLocationDialog
              clientId={id}
              clientEmail={client.requester_email}
              clientContactName={client.requester_name}
              clientContactPhone={client.contact_phone}
            />
          </div>

          {locations && locations.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {locations.map((location) => (
                <LocationCard key={location.id} location={location} />
              ))}
            </div>
          ) : (
            <Card className="p-12 text-center">
              <MapPin className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No hay sedes registradas</h3>
              <p className="text-muted-foreground mb-4">Agrega la primera sede para este cliente</p>
              <CreateLocationDialog
                clientId={id}
                clientEmail={client.requester_email}
                clientContactName={client.requester_name}
                clientContactPhone={client.contact_phone}
              />
            </Card>
          )}
        </TabsContent>

        <TabsContent value="agreements" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-semibold">Acuerdos de Servicio</h2>
            <CreateAgreementDialog clientId={id} />
          </div>
          <AgreementsList agreements={agreements} />
        </TabsContent>

        <TabsContent value="visits" className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold">Servicios realizados</h2>
            <p className="text-sm text-muted-foreground">Abre una visita para revisar su ejecución y certificado.</p>
          </div>
          {completedServices.length ? (
            <ul className="divide-y rounded-xl border bg-card">
              {completedServices.map((service) => (
                <li key={service.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                  <div className="min-w-0">
                    <p className="break-words text-sm font-medium">{locations.find((location) => location.id === service.location_id)?.location_name || "Sede"}</p>
                    <p className="text-xs text-muted-foreground">Fecha programada {service.scheduled_date}</p>
                  </div>
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/dashboard/services/${service.id}`}>Ver visita</Link>
                  </Button>
                </li>
              ))}
            </ul>
          ) : <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">Este cliente todavía no tiene servicios finalizados.</p>}
        </TabsContent>

        <TabsContent value="finance" className="space-y-4">
          <div>
            <h2 className="text-2xl font-bold">Deuda y abonos</h2>
            <p className="text-sm text-muted-foreground">Facturas pendientes o con abono parcial de este cliente</p>
          </div>
          <Link href="/dashboard/income/portfolio#pagos" className="inline-flex min-h-10 items-center text-sm font-medium underline underline-offset-4">
            Ver cómo se distribuyeron los pagos
          </Link>
          <ClientOutstandingInvoices clientId={id} clientName={client.fantasy_name || client.client_name} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
