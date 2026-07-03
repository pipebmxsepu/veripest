"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

export interface ClientLocation {
  id: string
  client_id: string
  location_name: string
  location_code?: string
  address: string
  city?: string
  region?: string
  contact_person?: string
  contact_phone?: string
  contact_email?: string
  location_type?: string
  square_meters?: number
  floors_count?: number
  latitude?: number
  longitude?: number
  access_instructions?: string
  access_schedule?: string
  requires_appointment?: boolean
  special_instructions?: string
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface ClientLocationArea {
  id: string
  location_id: string
  area_name: string
  area_description?: string
  display_order: number
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface ClientLocationService {
  id: string
  location_id: string
  service_category: string
  is_active: boolean
}

export async function getClientLocations(clientId: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("client_locations")
    .select("*")
    .eq("client_id", clientId)
    .eq("is_active", true)
    .order("location_name")

  if (error) {
    console.error("Error fetching client locations:", error)
    return { success: false, error: error.message }
  }

  return { success: true, data }
}

export async function getClientLocation(locationId: string) {
  const supabase = await createClient()

  const { data, error } = await supabase.from("client_locations").select("*").eq("id", locationId).single()

  if (error) {
    console.error("Error fetching client location:", error)
    return { success: false, error: error.message }
  }

  return { success: true, data }
}

export async function createClientLocation(locationData: Partial<ClientLocation> & { services?: string[] }) {
  console.log("[v0] createClientLocation called with data:", locationData)
  const supabase = await createClient()

  // Extract services from locationData
  const { services, ...locationFields } = locationData

  console.log("[v0] Inserting location fields:", locationFields)
  console.log("[v0] Services to insert:", services)

  // Create the location
  const { data: location, error: locationError } = await supabase
    .from("client_locations")
    .insert([locationFields])
    .select()
    .single()

  if (locationError) {
    console.error("[v0] Error creating client location:", locationError)
    return { success: false, error: locationError.message }
  }

  console.log("[v0] Location created successfully:", location)

  // If services were provided, save them
  if (services && services.length > 0 && location) {
    const serviceRecords = services.map((category) => ({
      location_id: location.id,
      service_category: category,
      is_active: true,
    }))

    console.log("[v0] Inserting service records:", serviceRecords)

    const { error: servicesError } = await supabase.from("client_location_services").insert(serviceRecords)

    if (servicesError) {
      console.error("[v0] Error creating location services:", servicesError)
      console.warn("[v0] Location created but services could not be saved")
    } else {
      console.log("[v0] Services saved successfully")
      // Auto-create physical devices for categories that require them (e.g. higienizado)
      await ensureDevicesForServices(supabase, location.id, services)
    }
  }

  revalidatePath(`/dashboard/clients/${locationData.client_id}`)
  return { success: true, data: location }
}

export async function updateClientLocation(locationId: string, locationData: Partial<ClientLocation>) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("client_locations")
    .update(locationData)
    .eq("id", locationId)
    .select()
    .single()

  if (error) {
    console.error("Error updating client location:", error)
    return { success: false, error: error.message }
  }

  revalidatePath(`/dashboard/clients`)
  return { success: true, data }
}

export async function deleteClientLocation(locationId: string) {
  const supabase = await createClient()

  const { error } = await supabase.from("client_locations").update({ is_active: false }).eq("id", locationId)

  if (error) {
    console.error("Error deleting client location:", error)
    return { success: false, error: error.message }
  }

  revalidatePath(`/dashboard/clients`)
  return { success: true }
}

// Áreas por sede
export async function getLocationAreas(locationId: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("client_location_areas")
    .select("*")
    .eq("location_id", locationId)
    .eq("is_active", true)
    .order("display_order")

  if (error) {
    console.error("Error fetching location areas:", error)
    return { success: false, error: error.message }
  }

  return { success: true, data }
}

export async function createLocationArea(areaData: Partial<ClientLocationArea>) {
  const supabase = await createClient()

  const { data, error } = await supabase.from("client_location_areas").insert([areaData]).select().single()

  if (error) {
    console.error("Error creating location area:", error)
    return { success: false, error: error.message }
  }

  revalidatePath(`/dashboard/clients`)
  return { success: true, data }
}

export async function deleteLocationArea(areaId: string) {
  const supabase = await createClient()

  const { error } = await supabase.from("client_location_areas").update({ is_active: false }).eq("id", areaId)

  if (error) {
    console.error("Error deleting location area:", error)
    return { success: false, error: error.message }
  }

  revalidatePath(`/dashboard/clients`)
  return { success: true }
}

export async function getLocationServices(locationId: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("client_location_services")
    .select("*")
    .eq("location_id", locationId)
    .eq("is_active", true)

  if (error) {
    console.error("Error fetching location services:", error)
    return { success: false, error: error.message }
  }

  return { success: true, data }
}

export async function updateLocationServices(locationId: string, services: string[]) {
  const supabase = await createClient()

  // First, deactivate all existing services for this location
  await supabase.from("client_location_services").update({ is_active: false }).eq("location_id", locationId)

  // Then insert the new services
  if (services.length > 0) {
    const serviceRecords = services.map((category) => ({
      location_id: locationId,
      service_category: category,
      is_active: true,
    }))

    const { error } = await supabase.from("client_location_services").upsert(serviceRecords, {
      onConflict: "location_id,service_category",
    })

    if (error) {
      console.error("Error updating location services:", error)
      return { success: false, error: error.message }
    }

    // Auto-create physical devices for service categories that require them
    await ensureDevicesForServices(supabase, locationId, services)
  }

  revalidatePath(`/dashboard/clients`)
  return { success: true }
}

// Maps service_category slugs to device_type names that should be auto-created
const SERVICE_CATEGORY_DEVICE_MAP: Record<string, string> = {
  higienizado: "Equipo de Higienizado",
  sanitizacion: "Equipo de Higienizado", // reuse same device type for sanitizacion
}

async function ensureDevicesForServices(
  supabase: any,
  locationId: string,
  categories: string[],
) {
  for (const category of categories) {
    const deviceTypeName = SERVICE_CATEGORY_DEVICE_MAP[category]
    if (!deviceTypeName) continue // No auto-device for this category (e.g. desratizacion has manual devices)

    // Find the device_type id by name
    const { data: deviceType } = await supabase
      .from("device_types")
      .select("id")
      .ilike("name", `%${deviceTypeName}%`)
      .limit(1)
      .single()

    if (!deviceType) continue

    // Check if this location already has a device of this type
    const { data: existing } = await supabase
      .from("client_location_devices")
      .select("id")
      .eq("location_id", locationId)
      .eq("device_type_id", deviceType.id)
      .eq("is_active", true)
      .limit(1)

    if (existing && existing.length > 0) continue // Already exists, skip

    // Get next device_number for this location
    // device_number is stored as text in the DB so we parse to int before comparing
    const { data: allDevices } = await supabase
      .from("client_location_devices")
      .select("device_number")
      .eq("location_id", locationId)

    const maxNumber =
      allDevices && allDevices.length > 0
        ? Math.max(...allDevices.map((d: any) => parseInt(d.device_number, 10) || 0))
        : 0

    const nextNumber = maxNumber + 1

    // Get a zone for this location (required by check_location_info constraint)
    const { data: zone } = await supabase
      .from("location_zones")
      .select("id")
      .eq("location_id", locationId)
      .limit(1)
      .single()

    const insertData: any = {
      location_id: locationId,
      device_type_id: deviceType.id,
      device_number: nextNumber,
      is_active: true,
    }

    if (zone) {
      insertData.zone_id = zone.id
    } else {
      insertData.location_detail = "General"
    }

    await supabase.from("client_location_devices").insert(insertData)
  }
}
