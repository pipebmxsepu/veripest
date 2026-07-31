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
  // Billing fields
  flat_rate_per_visit?: number
  billing_currency?: string
  billing_frequency?: string
  payment_terms_days?: number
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

/**
 * Lightweight version for select/combobox — only returns id + location_name.
 */
export async function getClientLocationsForSelect(clientId: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("client_locations")
    .select("id, location_name")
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
  const supabase = await createClient()

  // Extract services from locationData
  const { services, ...locationFields } = locationData

  // Create the location
  const { data: location, error: locationError } = await supabase
    .from("client_locations")
    .insert([locationFields])
    .select()
    .single()

  if (locationError) {
    console.error("Error creating client location:", locationError)
    return { success: false, error: locationError.message }
  }

  // If services were provided, save them
  if (services && services.length > 0 && location) {
    const serviceRecords = services.map((category) => ({
      location_id: location.id,
      service_category: category,
      is_active: true,
    }))

    const { error: servicesError } = await supabase.from("client_location_services").insert(serviceRecords)

    if (servicesError) {
      console.error("Error creating location services:", servicesError)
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

    // Higienizado and sanitizacion are area services — no physical devices auto-created
  }

  revalidatePath(`/dashboard/clients`)
  return { success: true }
}

// Higienizado, sanitizacion and other area services do NOT create physical devices.
// The technician page handles them via virtual devices injected at runtime.

export interface LocationDeviceSummary {
  service_category: string
  device_type_name: string
  total_quantity: number
  zones: string[]
  last_inspection_date: string | null
}

export interface LocationServiceSummaryItem {
  service_category: string
  label: string
  quantity: number
  type: "device" | "zone"
}

export async function getLocationServiceSummary(locationId: string): Promise<{ success: boolean; data: LocationServiceSummaryItem[] }> {
  const supabase = await createClient()

  const [devicesRes, areaServicesRes] = await Promise.all([
    supabase
      .from("client_location_devices")
      .select(`
        id, zone, is_active,
        device_types!inner ( name, service_category )
      `)
      .eq("location_id", locationId)
      .eq("is_active", true),
    supabase
      .from("client_location_services")
      .select("service_category, zone_id, location_zones ( id, name )")
      .eq("location_id", locationId)
      .eq("is_active", true)
      .not("zone_id", "is", null),
  ])

  const items: LocationServiceSummaryItem[] = []

  // Physical devices grouped by category + type name
  const deviceGroups = new Map<string, { category: string; name: string; count: number }>()
  for (const d of devicesRes.data || []) {
    const cat = (d.device_types as any).service_category
    const name = (d.device_types as any).name
    const key = `${cat}::${name}`
    if (!deviceGroups.has(key)) {
      deviceGroups.set(key, { category: cat, name, count: 0 })
    }
    deviceGroups.get(key)!.count += 1
  }
  for (const g of deviceGroups.values()) {
    items.push({ service_category: g.category, label: g.name, quantity: g.count, type: "device" })
  }

  // Area zones from client_location_services + location_zones
  const AREA_CATEGORIES = ["higienizado", "sanitizacion", "desinsectacion"]
  for (const s of areaServicesRes.data || []) {
    if (!AREA_CATEGORIES.includes(s.service_category)) continue
    const zone = (s as any).location_zones
    const zoneName = zone?.name
    if (!zoneName) continue
    // Avoid duplicates if zone already appears via devices
    const exists = items.some((i) => i.service_category === s.service_category && i.label === zoneName)
    if (!exists) {
      items.push({ service_category: s.service_category, label: zoneName, quantity: 0, type: "zone" })
    }
  }

  return { success: true, data: items }
}

export async function getLocationZones(locationId: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("client_location_devices")
    .select("zone")
    .eq("location_id", locationId)
    .eq("is_active", true)
    .not("zone", "is", null)

  if (error) {
    console.error("Error fetching location zones:", error)
    return { success: false, error: error.message, data: [] }
  }

  const uniqueZones = [...new Set((data || []).map((d) => d.zone).filter(Boolean))]
  return { success: true, data: uniqueZones }
}
