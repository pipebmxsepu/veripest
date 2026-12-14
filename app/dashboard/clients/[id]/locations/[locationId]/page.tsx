export const dynamic = "force-dynamic"

import { createClient } from "@/lib/supabase/server"
import { notFound } from "next/navigation"
import { ArrowLeft, MapPin, Phone, Mail, Building2, Calendar, FileText, Package, Pencil } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ServiceTabs } from "./components/service-tabs"
import { IncompleteServicesAlert } from "./components/incomplete-services-alert"
import { EditLocationDialog } from "@/app/dashboard/clients/components/edit-location-dialog"

export default async function LocationDetailPage({
  params,
}: {
  params: Promise<{ id: string; locationId: string }>
}) {
  const { id, locationId } = await params
  const supabase = await createClient()

  // Obtener datos del usuario actual
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    notFound()
  }

  const { data: userProfile } = await supabase.from("user_profiles").select("company_id").eq("id", user.id).single()

  if (!userProfile?.company_id) {
    notFound()
  }

  // Obtener datos de la sede, cliente, servicios, dispositivos y servicios de área en paralelo
  const [
    { data: location, error: locationError },
    { data: client },
    { data: services },
    { data: devices },
    { data: serviceOnlyRecords },
  ] = await Promise.all([
    supabase.from("client_locations").select("*").eq("id", locationId).single(),
    supabase.from("clients").select("*").eq("id", id).single(),
    supabase
      .from("scheduled_services")
      .select(`
        *,
        service_types (name, category),
        user_profiles (full_name)
      `)
      .eq("location_id", locationId)
      .order("scheduled_date", { ascending: false })
      .limit(10),
    supabase
      .from("client_location_devices")
      .select(`
        *,
        device_types (id, name, service_category, icon_name),
        location_zones (id, name)
      `)
      .eq("location_id", locationId)
      .eq("is_active", true)
      .order("device_number", { ascending: true }),
    supabase
      .from("client_location_services")
      .select(`*, location_zones (id, name)`)
      .eq("location_id", locationId)
      .eq("is_active", true)
      .order("created_at", { ascending: false }),
  ])

  if (locationError || !location) {
    notFound()
  }

  // Obtener ejecuciones completadas (depende de services)
  const { data: completedServices } = await supabase
    .from("service_executions")
    .select(`
      *,
      scheduled_services (
        scheduled_date,
        service_types (name, category)
      )
    `)
    .in(
      "scheduled_service_id",
      (services || []).map((s) => s.id),
    )
    .eq("execution_status", "completed")
    .order("completed_at", { ascending: false })
    .limit(20)

  // Calcular indicadores
  const lastService = completedServices?.[0]
  const nextService = services?.find((s) => s.status === "scheduled" && new Date(s.scheduled_date) > new Date())
  const certificatesCount = completedServices?.filter((s) => s.certificate_generated)?.length || 0

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-xl border bg-card p-3 sm:p-6 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-4">
          <Button asChild variant="ghost" size="icon" className="mt-1 shrink-0">
            <Link href={`/dashboard/clients/${id}`} aria-label="Volver al cliente">
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </Link>
          </Button>
          <div className="flex items-start gap-4">
            <div className="hidden h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-blue-100 sm:flex">
              <Building2 className="h-7 w-7 text-blue-600" />
            </div>
            <div className="min-w-0 space-y-1 break-words">
              <h1 className="text-2xl font-bold leading-tight md:text-3xl">{location.location_name}</h1>
              <p className="text-muted-foreground">
                {client?.fantasy_name || client?.client_name}
                {location.location_code && ` • ${location.location_code}`}
              </p>
              <div className="flex items-start gap-2 pt-1 text-sm text-muted-foreground">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  {location.address}
                  {location.city && `, ${location.city}`}
                </span>
              </div>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 self-start md:self-auto">
          <Badge variant={location.is_active ? "default" : "secondary"}>
            {location.is_active ? "Activa" : "Inactiva"}
          </Badge>
          <EditLocationDialog location={location}>
            <Button variant="outline" size="sm">
              <Pencil className="mr-2 h-4 w-4" />
              Editar sede
            </Button>
          </EditLocationDialog>
        </div>
      </div>

      {/* Indicadores Clave */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card className="p-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Package className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Dispositivos</p>
              <p className="text-2xl font-bold">{devices.length}</p>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-100 rounded-lg">
              <Calendar className="h-5 w-5 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Último Servicio</p>
              <p className="text-lg font-semibold">
                {lastService && (lastService.completed_at || lastService.scheduled_services?.scheduled_date)
                  ? new Date(
                      lastService.completed_at || lastService.scheduled_services?.scheduled_date
                    ).toLocaleDateString("es-CL", { timeZone: "America/Santiago" })
                  : "Sin servicios"}
              </p>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-100 rounded-lg">
              <Calendar className="h-5 w-5 text-purple-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Próximo Servicio</p>
              <p className="text-lg font-semibold">
                {nextService
                  ? new Date(nextService.scheduled_date).toLocaleDateString("es-CL", { timeZone: "America/Santiago" })
                  : "Sin programar"}
              </p>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-orange-100 rounded-lg">
              <FileText className="h-5 w-5 text-orange-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Certificados</p>
              <p className="text-2xl font-bold">{certificatesCount}</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Información General y Contacto */}
      <div className={`grid gap-6 ${location.contact_person || location.contact_phone || location.contact_email || location.access_schedule || location.billing_amount ? "md:grid-cols-2" : ""}`}>
        <Card className="p-6">
          <h2 className="text-lg font-semibold mb-4">Información General</h2>
          <div className="space-y-3">
            <div className="flex items-start gap-2">
              <MapPin className="h-4 w-4 text-muted-foreground mt-0.5" />
              <div>
                <p className="text-sm text-muted-foreground">Dirección</p>
                <p className="font-medium">{location.address}</p>
                <p className="text-sm text-muted-foreground">
                  {location.city}
                  {location.region && `, ${location.region}`}
                </p>
              </div>
            </div>

            {location.location_type && (
              <div>
                <p className="text-sm text-muted-foreground">Tipo de Ubicación</p>
                <p className="font-medium">{location.location_type}</p>
              </div>
            )}

            {location.square_meters && (
              <div>
                <p className="text-sm text-muted-foreground">Metros Cuadrados</p>
                <p className="font-medium">{location.square_meters} m²</p>
              </div>
            )}

            {location.floors_count && (
              <div>
                <p className="text-sm text-muted-foreground">Número de Pisos</p>
                <p className="font-medium">{location.floors_count}</p>
              </div>
            )}

            {location.requires_appointment && <Badge variant="outline">Requiere cita previa</Badge>}
          </div>
        </Card>

        {(location.contact_person || location.contact_phone || location.contact_email || location.access_schedule || location.billing_amount) && (
        <Card className="p-6">
          <h2 className="text-lg font-semibold mb-4">Contacto</h2>
          <div className="space-y-3">
            {location.contact_person && (
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-sm text-muted-foreground">Persona de Contacto</p>
                  <p className="font-medium">{location.contact_person}</p>
                </div>
              </div>
            )}

            {location.contact_phone && (
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-muted-foreground" />
                <p className="font-medium">{location.contact_phone}</p>
              </div>
            )}

            {location.contact_email && (
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-muted-foreground" />
                <p className="font-medium">{location.contact_email}</p>
              </div>
            )}

            {location.access_schedule && (
              <div>
                <p className="text-sm text-muted-foreground">Horario de Acceso</p>
                <p className="font-medium">{location.access_schedule}</p>
              </div>
            )}
          </div>

          {location.billing_amount && (
            <div className="mt-4 pt-4 border-t">
              <p className="text-sm text-muted-foreground mb-2">Información de Cobro</p>
              <div className="space-y-1">
                <p className="font-semibold text-lg">
                  {location.billing_currency === "UF"
                    ? `UF ${location.billing_amount.toFixed(2)}`
                    : `$${location.billing_amount.toLocaleString("es-CL")}`}
                </p>
                {location.billing_currency === "UF" && location.billing_amount_clp && (
                  <p className="text-sm text-muted-foreground">
                    Aprox. ${location.billing_amount_clp.toLocaleString("es-CL")} CLP
                  </p>
                )}
                {location.payment_method && (
                  <p className="text-sm text-muted-foreground">Método: {location.payment_method}</p>
                )}
              </div>
            </div>
          )}
        </Card>
        )}
      </div>
      {(location.access_instructions || location.special_instructions) && (
        <Card className="p-6">
          <h2 className="text-lg font-semibold mb-4">Notas e Instrucciones</h2>
          <div className="space-y-3">
            {location.access_instructions && (
              <div>
                <p className="text-sm text-muted-foreground mb-1">Instrucciones de Acceso</p>
                <p className="text-sm">{location.access_instructions}</p>
              </div>
            )}
            {location.special_instructions && (
              <div>
                <p className="text-sm text-muted-foreground mb-1">Instrucciones Especiales</p>
                <p className="text-sm">{location.special_instructions}</p>
              </div>
            )}
          </div>
        </Card>
      )}

      <Card id="unidades-servicios" className="min-w-0 scroll-mt-24 p-3 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            <h2 className="text-lg font-semibold">Servicios y Dispositivos</h2>
          </div>
          <Badge variant="secondary">{devices?.length || 0} unidades</Badge>
        </div>
        <ServiceTabs
          locationId={locationId}
          locationName={location.location_name}
          clientId={id}
          companyId={userProfile.company_id}
          devices={devices || []}
          serviceOnlyRecords={serviceOnlyRecords || []}
        />
      </Card>

      <IncompleteServicesAlert locationId={locationId} clientId={id} />

      {/* Próximos Servicios Programados */}
      <Card className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Próximos Servicios Programados</h2>
        </div>

        {services &&
        services.filter((s) => s.status === "scheduled" && new Date(s.scheduled_date) > new Date()).length > 0 ? (
          <div className="space-y-3">
            {services
              .filter((s) => s.status === "scheduled" && new Date(s.scheduled_date) > new Date())
              .slice(0, 5)
              .map((service) => (
                <div key={service.id} className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-center gap-4">
                    <div className="p-2 bg-blue-100 rounded-lg">
                      <Calendar className="h-5 w-5 text-blue-600" />
                    </div>
                    <div>
                      <p className="font-medium">{service.service_types?.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {new Date(service.scheduled_date).toLocaleDateString("es-CL", {
                          timeZone: "America/Santiago",
                          weekday: "long",
                          year: "numeric",
                          month: "long",
                          day: "numeric",
                        })}
                        {service.scheduled_time && ` • ${service.scheduled_time}`}
                      </p>
                      {service.user_profiles?.full_name && (
                        <p className="text-sm text-muted-foreground">Técnico: {service.user_profiles.full_name}</p>
                      )}
                    </div>
                  </div>
                  <Badge>{service.status}</Badge>
                </div>
              ))}
          </div>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            <Calendar className="h-12 w-12 mx-auto mb-2 opacity-50" />
            <p>No hay servicios programados</p>
          </div>
        )}
      </Card>

      {/* Historial de Servicios */}
      <Card className="p-6">
        <h2 className="text-lg font-semibold mb-4">Historial de Servicios</h2>

        {completedServices && completedServices.length > 0 ? (
          <div className="space-y-3">
            {completedServices.slice(0, 10).map((execution) => (
              <div key={execution.id} className="flex items-center justify-between p-4 border rounded-lg">
                <div className="flex items-center gap-4">
                  <div className="p-2 bg-green-100 rounded-lg">
                    <FileText className="h-5 w-5 text-green-600" />
                  </div>
                  <div>
                    <p className="font-medium">{execution.scheduled_services?.service_types?.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {execution.completed_at
                        ? new Date(execution.completed_at).toLocaleDateString("es-CL", { timeZone: "America/Santiago" })
                        : "—"}
                    </p>
                    {execution.certificate_number && (
                      <p className="text-sm text-muted-foreground">Certificado: {execution.certificate_number}</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{execution.execution_status}</Badge>
                  {execution.certificate_generated && execution.scheduled_service_id && (
                    <Button variant="ghost" size="sm" asChild>
                      <Link href={`/dashboard/services/${execution.scheduled_service_id}`}>
                        Ver Certificado
                      </Link>
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            <FileText className="h-12 w-12 mx-auto mb-2 opacity-50" />
            <p>No hay servicios completados</p>
          </div>
        )}
      </Card>

      {/* Certificados */}
      <Card className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Certificados Emitidos</h2>
        </div>

        {completedServices && completedServices.filter((s) => s.certificate_generated).length > 0 ? (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {completedServices
              .filter((s) => s.certificate_generated)
              .map((execution) => (
                <div key={execution.id} className="p-4 border rounded-lg hover:shadow-md transition-shadow">
                  <div className="flex items-start justify-between mb-2">
                    <div className="p-2 bg-orange-100 rounded-lg">
                      <FileText className="h-5 w-5 text-orange-600" />
                    </div>
                    <Badge variant="secondary">PDF</Badge>
                  </div>
                  <p className="font-medium mb-1">{execution.certificate_number}</p>
                  <p className="text-sm text-muted-foreground mb-3">
                    {execution.scheduled_services?.service_types?.name}
                  </p>
                  <p className="text-xs text-muted-foreground mb-3">
                    Emitido:{" "}
                    {execution.completed_at
                      ? new Date(execution.completed_at).toLocaleDateString("es-CL", { timeZone: "America/Santiago" })
                      : "—"}
                  </p>
                  <Button variant="outline" size="sm" className="w-full bg-transparent" asChild>
                    <Link href={`/dashboard/services/${execution.scheduled_service_id}`}>
                      Ver Certificado
                    </Link>
                  </Button>
                </div>
              ))}
          </div>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            <FileText className="h-12 w-12 mx-auto mb-2 opacity-50" />
            <p>No hay certificados emitidos</p>
          </div>
        )}
      </Card>
    </div>
  )
}
