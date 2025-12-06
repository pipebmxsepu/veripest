import { createClient } from "@/lib/supabase/server"
import { notFound, redirect } from "next/navigation"
import { DeviceDetailClient } from "./device-detail-client"

interface DeviceDetailPageProps {
  params: {
    id: string
    locationId: string
    deviceId: string
  }
}

export default async function DeviceDetailPage({ params }: DeviceDetailPageProps) {
  const supabase = await createClient()

  // Check auth
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/login")
  }

  // Get user profile
  const { data: profile } = await supabase.from("user_profiles").select("company_id, role").eq("id", user.id).single()

  if (!profile) {
    redirect("/login")
  }

  // Get device details with all relationships
  const { data: device, error: deviceError } = await supabase
    .from("client_location_devices")
    .select(
      `
      *,
      device_types (*),
      location_zones (*),
      client_locations (
        *,
        clients (
          *
        )
      )
    `,
    )
    .eq("id", params.deviceId)
    .single()

  if (deviceError || !device) {
    notFound()
  }

  // Verify device belongs to user's company
  if (device.client_locations.clients.company_id !== profile.company_id) {
    notFound()
  }

  // Get device inspection history
  const { data: inspections } = await supabase
    .from("device_inspections")
    .select(
      `
      *,
      service_executions (
        *,
        scheduled_services (
          *,
          service_types (*)
        ),
        user_profiles (
          full_name
        )
      )
    `,
    )
    .eq("device_id", params.deviceId)
    .order("inspection_date", { ascending: false })

  return (
    <DeviceDetailClient
      device={device}
      inspections={inspections || []}
      clientId={params.id}
      locationId={params.locationId}
    />
  )
}
