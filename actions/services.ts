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
  requires_reminder?: boolean
  reminder_days_before?: number
  reminder_status?: string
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
  console.log("[v0] createService called with:", serviceData)
  const supabase = createClient()

  // Get company_id from user profile
  const { data: userAuth } = await supabase.auth.getUser()
  if (!userAuth.user) {
    console.error("[v0] No authenticated user found")
    return { success: false, error: "No se pudo autenticar al usuario" }
  }

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id")
    .eq("id", userAuth.user.id)
    .single()

  if (!profile) {
    console.error("[v0] No profile found for user:", userAuth.user.id)
    return { success: false, error: "No se pudo obtener el perfil del usuario" }
  }

  console.log("[v0] User company_id:", profile.company_id)

  const serviceCategories = Array.isArray(serviceData.service_categories)
    ? serviceData.service_categories
    : [serviceData.service_categories]

  const { data: serviceTypes, error: serviceTypesError } = await supabase
    .from("service_types")
    .select("id, category")
    .eq("company_id", profile.company_id)
    .in("category", serviceCategories)

  if (serviceTypesError || !serviceTypes || serviceTypes.length === 0) {
    console.error("[v0] Error fetching service types:", serviceTypesError)
    return { success: false, error: "No se encontraron tipos de servicio para las categorías seleccionadas" }
  }

  console.log("[v0] Found service types:", serviceTypes)

  const technicianIds = Array.isArray(serviceData.technician_ids)
    ? serviceData.technician_ids
    : [serviceData.technician_ids]

  console.log("[v0] Creating services for:", { serviceTypes, technicianIds })

  const servicesToCreate = []

  const recurrenceTypeMap: Record<string, string> = {
    weekly: "weekly",
    biweekly: "weekly",
    monthly: "monthly",
    bimonthly: "monthly",
    quarterly: "quarterly",
    semiannual: "yearly",
    annual: "yearly",
  }

  const recurrenceIntervalMap: Record<string, number> = {
    weekly: 1,
    biweekly: 2,
    monthly: 1,
    bimonthly: 2,
    quarterly: 3,
    semiannual: 6,
    annual: 12,
  }

  // Create a service for each combination of service_type and technician
  for (const serviceType of serviceTypes) {
    for (const technicianId of technicianIds) {
      const serviceRecord: any = {
        company_id: profile.company_id,
        client_id: serviceData.client_id,
        location_id: serviceData.location_id,
        service_type_id: serviceType.id,
        technician_id: technicianId,
        scheduled_date: serviceData.service_date,
        scheduled_time: serviceData.service_time,
        estimated_duration_minutes: 60,
        service_price: 0,
        status: serviceData.status || "scheduled",
        special_instructions: serviceData.internal_note,
        is_recurring: serviceData.frequency !== "once",
        requires_reminder: serviceData.requires_reminder || false,
        reminder_days_before: serviceData.reminder_days_before || null,
        reminder_status: serviceData.requires_reminder ? "pending" : "not_needed",
        created_by: userAuth.user.id,
      }

      if (serviceData.frequency !== "once") {
        serviceRecord.recurrence_type = recurrenceTypeMap[serviceData.frequency]
        serviceRecord.recurrence_interval = recurrenceIntervalMap[serviceData.frequency] || 1

        // Add recurrence day/week based on scheduling type
        if (serviceData.scheduling_type === "weekday" && serviceData.day_of_week !== undefined) {
          serviceRecord.recurrence_day_of_week = serviceData.day_of_week
          if (serviceData.week_of_month) {
            serviceRecord.recurrence_week_of_month = serviceData.week_of_month
          }
        } else if (serviceData.scheduling_type === "monthday" && serviceData.day_of_month !== undefined) {
          serviceRecord.recurrence_day_of_week = null
          serviceRecord.recurrence_week_of_month = null
        }
      }

      servicesToCreate.push(serviceRecord)
    }
  }

  console.log("[v0] Services to create:", servicesToCreate.length, servicesToCreate)

  const { data, error } = await supabase.from("scheduled_services").insert(servicesToCreate).select()

  if (error) {
    console.error("[v0] Error creating services:", error)
    return { success: false, error: error.message }
  }

  console.log("[v0] Services created successfully:", data?.length)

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

export async function getServicesNeedingReminders() {
  const supabase = createClient()

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id")
    .eq("id", (await supabase.auth.getUser()).data.user?.id)
    .single()

  if (!profile) {
    return { success: false, error: "No se pudo obtener el perfil del usuario" }
  }

  const today = new Date()
  const maxDate = new Date()
  maxDate.setDate(maxDate.getDate() + 14) // Look ahead 14 days

  const { data, error } = await supabase
    .from("scheduled_services")
    .select(`
      *,
      clients!inner (
        id,
        client_name,
        contact_phone,
        contact_email
      ),
      client_locations!inner (
        id,
        location_name,
        contact_person,
        contact_phone
      ),
      service_types (
        id,
        name,
        category
      ),
      technician:user_profiles!scheduled_services_technician_id_fkey (
        id,
        full_name
      )
    `)
    .eq("company_id", profile.company_id)
    .eq("requires_reminder", true)
    .eq("reminder_status", "pending")
    .gte("scheduled_date", today.toISOString().split("T")[0])
    .lte("scheduled_date", maxDate.toISOString().split("T")[0])
    .in("status", ["scheduled", "confirmed"])
    .order("scheduled_date", { ascending: true })

  if (error) {
    console.error("Error fetching services needing reminders:", error)
    return { success: false, error: error.message }
  }

  // Calculate days until service for each
  const transformedData = data
    .map((service: any) => {
      const serviceDate = new Date(service.scheduled_date)
      const daysUntil = Math.ceil((serviceDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
      const shouldRemindToday = daysUntil <= (service.reminder_days_before || 3)

      return {
        ...service,
        client_name: service.clients?.client_name,
        location_name: service.client_locations?.location_name,
        service_type_name: service.service_types?.name,
        service_type_category: service.service_types?.category,
        technician_name: service.technician?.full_name,
        days_until_service: daysUntil,
        should_remind_today: shouldRemindToday,
        contact_phone: service.client_locations?.contact_phone || service.clients?.contact_phone,
        contact_person: service.client_locations?.contact_person,
      }
    })
    .filter((service: any) => service.should_remind_today)

  return { success: true, data: transformedData }
}

export async function updateReminderStatus(serviceId: string, status: "pending" | "sent" | "confirmed" | "not_needed") {
  const supabase = createClient()

  const { data, error } = await supabase
    .from("scheduled_services")
    .update({ reminder_status: status })
    .eq("id", serviceId)
    .select()
    .single()

  if (error) {
    console.error("Error updating reminder status:", error)
    return { success: false, error: error.message }
  }

  revalidatePath("/dashboard/services")
  return { success: true, data }
}
