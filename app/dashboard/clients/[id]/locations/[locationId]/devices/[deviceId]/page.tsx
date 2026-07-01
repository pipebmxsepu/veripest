import { createClient } from "@/lib/supabase/server"
import { notFound, redirect } from "next/navigation"
import { DeviceDetailClient } from "./device-detail-client"

interface DeviceDetailPageProps {
  params: Promise<{
    id: string
    locationId: string
    deviceId: string
  }>
}

export default async function DeviceDetailPage({ params }: DeviceDetailPageProps) {
  const { id, locationId, deviceId } = await params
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
    .eq("id", deviceId)
    .single()

  if (deviceError || !device) {
    notFound()
  }

  // Verify device belongs to user's company
  if (device.client_locations.clients.company_id !== profile.company_id) {
    notFound()
  }

  // Get all sibling devices for the carousel (same location, active)
  const { data: siblingDevices } = await supabase
    .from("client_location_devices")
    .select(
      `
      id,
      device_number,
      is_active,
      device_types (
        id,
        name,
        service_category
      )
    `,
    )
    .eq("location_id", locationId)
    .eq("is_active", true)
    .order("device_number", { ascending: true })

  // Sort siblings numerically
  const sortedSiblings = (siblingDevices || []).sort((a, b) => {
    const numA = parseInt(String(a.device_number).replace(/\D/g, "")) || 0
    const numB = parseInt(String(b.device_number).replace(/\D/g, "")) || 0
    return numA - numB
  })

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
    .eq("device_id", deviceId)
    .order("inspection_date", { ascending: false })

  return (
    <DeviceDetailClient
      device={device}
      inspections={inspections || []}
      siblingDevices={sortedSiblings as any[]}
      clientId={id}
      locationId={locationId}
    />
  )
}
