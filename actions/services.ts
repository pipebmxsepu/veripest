"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

export interface ScheduledService {
  id: string
  company_id: string
  client_id: string
  location_id: string
  service_type: string
  scheduled_date: string
  scheduled_time?: string
  assigned_technician_id?: string
  status: string
  priority?: string
  estimated_duration?: number
  special_instructions?: string
  created_at: string
  updated_at: string
}

export interface ServiceExecution {
  id: string
  scheduled_service_id: string
  execution_date: string
  start_time?: string
  end_time?: string
  technician_id: string
  status: string
  observations?: string
  created_at: string
  updated_at: string
}

export async function getLocationServices(locationId: string) {
  const supabase = createClient()

  const { data, error } = await supabase
    .from("scheduled_services")
    .select(`
      *,
      service_executions (*)
    `)
    .eq("location_id", locationId)
    .order("scheduled_date", { ascending: false })

  if (error) {
    console.error("Error fetching location services:", error)
    return { success: false, error: error.message }
  }

  return { success: true, data }
}

export async function getUpcomingLocationServices(locationId: string) {
  const supabase = createClient()
  const today = new Date().toISOString().split("T")[0]

  const { data, error } = await supabase
    .from("scheduled_services")
    .select("*")
    .eq("location_id", locationId)
    .gte("scheduled_date", today)
    .in("status", ["scheduled", "confirmed"])
    .order("scheduled_date", { ascending: true })
    .limit(5)

  if (error) {
    console.error("Error fetching upcoming services:", error)
    return { success: false, error: error.message }
  }

  return { success: true, data }
}

export async function getCompletedLocationServices(locationId: string) {
  const supabase = createClient()

  const { data, error } = await supabase
    .from("service_executions")
    .select(`
      *,
      scheduled_services!inner (
        location_id,
        service_type,
        scheduled_date
      )
    `)
    .eq("scheduled_services.location_id", locationId)
    .eq("status", "completed")
    .order("execution_date", { ascending: false })

  if (error) {
    console.error("Error fetching completed services:", error)
    return { success: false, error: error.message }
  }

  return { success: true, data }
}

export async function getAllServices() {
  const supabase = createClient()

  const { data, error } = await supabase
    .from("scheduled_services")
    .select(`
      *,
      clients (
        id,
        client_name
      ),
      client_locations (
        id,
        location_name
      ),
      service_types (
        id,
        name
      ),
      user_profiles (
        id,
        full_name
      )
    `)
    .order("scheduled_date", { ascending: false })

  if (error) {
    console.error("Error fetching services:", error)
    return { success: false, error: error.message }
  }

  return { success: true, data }
}

export async function createService(serviceData: any) {
  const supabase = createClient()

  // Get company_id from user profile
  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id")
    .eq("id", (await supabase.auth.getUser()).data.user?.id)
    .single()

  if (!profile) {
    return { success: false, error: "No se pudo obtener el perfil del usuario" }
  }

  const { data, error } = await supabase
    .from("scheduled_services")
    .insert({
      ...serviceData,
      company_id: profile.company_id,
    })
    .select()
    .single()

  if (error) {
    console.error("Error creating service:", error)
    return { success: false, error: error.message }
  }

  revalidatePath("/dashboard/services")
  return { success: true, data }
}

export async function getScheduledServices() {
  const supabase = createClient()

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id")
    .eq("id", (await supabase.auth.getUser()).data.user?.id)
    .single()

  if (!profile) {
    return { success: false, error: "No se pudo obtener el perfil del usuario" }
  }

  const { data, error } = await supabase
    .from("scheduled_services")
    .select(`
      *,
      clients!inner (
        id,
        client_name
      ),
      client_locations!inner (
        id,
        location_name
      ),
      service_types (
        id,
        name,
        category
      ),
      technician:user_profiles!scheduled_services_technician_id_fkey (
        id,
        full_name
      ),
      created_by_profile:user_profiles!scheduled_services_created_by_fkey (
        id,
        full_name
      ),
      service_recurrence_config (
        recurrence_type
      ),
      service_executions (
        payment_status
      )
    `)
    .eq("company_id", profile.company_id)
    .order("scheduled_date", { ascending: true })

  if (error) {
    console.error("Error fetching scheduled services:", error)
    return { success: false, error: error.message }
  }

  // Transform data to include flattened fields
  const transformedData = data.map((service: any) => ({
    ...service,
    client_name: service.clients?.client_name,
    location_name: service.client_locations?.location_name,
    service_type_name: service.service_types?.name,
    service_type_category: service.service_types?.category,
    technician_name: service.technician?.full_name,
    created_by_name: service.created_by_profile?.full_name,
    recurrence_type: service.service_recurrence_config?.[0]?.recurrence_type,
    payment_status: service.service_executions?.[0]?.payment_status || "pending",
  }))

  return { success: true, data: transformedData }
}

export async function updateServiceSchedule(
  serviceId: string,
  updates: {
    scheduled_date?: string
    scheduled_time?: string
    technician_id?: string
  },
) {
  const supabase = createClient()

  const { data, error } = await supabase
    .from("scheduled_services")
    .update(updates)
    .eq("id", serviceId)
    .select()
    .single()

  if (error) {
    console.error("Error updating service schedule:", error)
    return { success: false, error: error.message }
  }

  revalidatePath("/dashboard/services")
  return { success: true, data }
}

export async function getUnassignedServices() {
  const supabase = createClient()

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id")
    .eq("id", (await supabase.auth.getUser()).data.user?.id)
    .single()

  if (!profile) {
    return { success: false, error: "No se pudo obtener el perfil del usuario" }
  }

  const { data, error } = await supabase
    .from("scheduled_services")
    .select(`
      *,
      clients!inner (
        id,
        client_name
      ),
      client_locations!inner (
        id,
        location_name,
        address
      ),
      service_types (
        id,
        name
      )
    `)
    .eq("company_id", profile.company_id)
    .is("technician_id", null)
    .in("status", ["scheduled", "pending"])
    .order("scheduled_date", { ascending: true })

  if (error) {
    console.error("Error fetching unassigned services:", error)
    return { success: false, error: error.message }
  }

  return { success: true, data }
}
