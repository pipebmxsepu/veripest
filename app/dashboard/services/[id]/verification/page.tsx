import { createClient } from "@/lib/supabase/server"
import { notFound } from "next/navigation"
import { VerificationMapView } from "./components/verification-map-view"

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function ServiceVerificationPage({ params }: PageProps) {
  const { id } = await params
  const supabase = await createClient()

  // Obtener el servicio y su ejecución
  const { data: service, error } = await supabase
    .from("scheduled_services")
    .select(`
      *,
      clients(client_name),
      client_locations(name, address, latitude, longitude),
      user_profiles!scheduled_services_technician_id_fkey(first_name, last_name),
      service_executions(
        id,
        started_at,
        completed_at,
        device_inspections(
          id,
          device_number,
          device_type,
          zone_name,
          status,
          condition,
          qr_scanned,
          scan_latitude,
          scan_longitude,
          scan_accuracy,
          scan_timestamp,
          inspected_at
        )
      )
    `)
    .eq("id", id)
    .single()

  if (error || !service) {
    notFound()
  }

  const execution = service.service_executions?.[0]
  const inspections = execution?.device_inspections || []

  // Obtener logs de verificación
  const { data: verificationLogs } = await supabase
    .from("inspection_verification_logs")
    .select("*")
    .in(
      "device_inspection_id",
      inspections.map((i: any) => i.id),
    )
    .order("created_at", { ascending: true })

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Verificación de Servicio</h1>
        <p className="text-muted-foreground">
          {service.clients?.client_name} - {service.client_locations?.name}
        </p>
      </div>

      <VerificationMapView
        service={service}
        inspections={inspections}
        verificationLogs={verificationLogs || []}
        locationCoords={{
          latitude: service.client_locations?.latitude,
          longitude: service.client_locations?.longitude,
        }}
      />
    </div>
  )
}
