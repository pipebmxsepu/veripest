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
  const supabase = createClient()

  // Get company_id from user profile
  const { data: userAuth } = await supabase.auth.getUser()
  if (!userAuth.user) {
    return { success: false, error: "No se pudo autenticar al usuario" }
  }

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id")
    .eq("id", userAuth.user.id)
    .single()

  if (!profile) {
    return { success: false, error: "No se pudo obtener el perfil del usuario" }
  }

  const technicianIds = Array.isArray(serviceData.technician_ids)
    ? serviceData.technician_ids
    : [serviceData.technician_ids]

  // Get a service type for the company
  const { data: serviceType } = await supabase
    .from("service_types")
    .select("id")
    .eq("company_id", profile.company_id)
    .limit(1)
    .single()

  const scheduledDates: string[] = [serviceData.service_date]

  if (serviceData.frequency_id && serviceData.frequency_id !== "once" && serviceData.scheduled_dates) {
    // Use dates passed from frontend (calculated preview dates)
    scheduledDates.length = 0
    scheduledDates.push(...serviceData.scheduled_dates)
  } else if (serviceData.frequency_id && serviceData.frequency_id !== "once") {
    // Calculate dates based on frequency if not passed from frontend
    const { data: frequency } = await supabase
      .from("service_frequencies")
      .select("days_interval")
      .eq("id", serviceData.frequency_id)
      .single()

    if (frequency && frequency.days_interval > 0) {
      const baseDate = new Date(serviceData.service_date)
      const monthsInterval = Math.round(frequency.days_interval / 30)

      // Generate next occurrences based on scheduling type
      for (let i = 1; i < 12; i++) {
        // Create up to 12 future services (1 year)
        let nextDate: Date

        if (
          serviceData.scheduling_type === "weekday" &&
          serviceData.recurrence_week_of_month &&
          serviceData.recurrence_day_of_week
        ) {
          // Calculate specific day of week in specific week of month
          const targetMonth = new Date(baseDate)
          targetMonth.setMonth(targetMonth.getMonth() + monthsInterval * i)

          const weekOfMonth = Number.parseInt(serviceData.recurrence_week_of_month)
          const dayOfWeek = Number.parseInt(serviceData.recurrence_day_of_week)

          // Find first day of target month
          const firstDay = new Date(targetMonth.getFullYear(), targetMonth.getMonth(), 1)
          const firstDayOfWeek = firstDay.getDay()

          // Calculate offset to target day
          let dayOffset = dayOfWeek - firstDayOfWeek
          if (dayOffset < 0) dayOffset += 7

          // Add weeks
          const targetDay = 1 + dayOffset + (weekOfMonth - 1) * 7
          nextDate = new Date(targetMonth.getFullYear(), targetMonth.getMonth(), targetDay)
        } else {
          // Simple monthly recurrence - same day of month
          nextDate = new Date(baseDate)
          nextDate.setMonth(nextDate.getMonth() + monthsInterval * i)
        }

        scheduledDates.push(nextDate.toISOString().split("T")[0])
      }
    }
  }

  const servicesToCreate = []

  for (const technicianId of technicianIds) {
    for (const scheduledDate of scheduledDates) {
      const serviceRecord: any = {
        company_id: profile.company_id,
        client_id: serviceData.client_id,
        location_id: serviceData.location_id,
        service_type_id: serviceType?.id || null,
        technician_id: technicianId,
        scheduled_date: scheduledDate,
        scheduled_time: serviceData.service_time,
        estimated_duration_minutes: 60,
        service_price: 0,
        status: "scheduled",
        special_instructions: serviceData.internal_note || null,
        is_recurring: serviceData.frequency_id && serviceData.frequency_id !== "once",
        created_by: userAuth.user.id,
      }

      servicesToCreate.push(serviceRecord)
    }
  }

  console.log(
    `[v0] Creating ${servicesToCreate.length} services for ${technicianIds.length} technicians and ${scheduledDates.length} dates`,
  )

  const { data, error } = await supabase.from("scheduled_services").insert(servicesToCreate).select()

  if (error) {
    console.error("Error creating services:", error)
    return { success: false, error: error.message }
  }

  // Save recurrence config for reference
  if (serviceData.frequency_id && serviceData.frequency_id !== "once" && data && data.length > 0) {
    const recurrenceConfigs = data.map((service: any) => ({
      service_id: service.id,
      frequency_type: serviceData.frequency_id,
      day_of_week: serviceData.recurrence_day_of_week || null,
      week_of_month: serviceData.recurrence_week_of_month || null,
      is_active: true,
    }))

    // Try to insert recurrence config, but don't fail if table doesn't exist
    await supabase.from("service_recurrence_config").insert(recurrenceConfigs).select()
  }

  revalidatePath("/dashboard/services")
  return { success: true, data, count: servicesToCreate.length }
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

export async function getServiceById(serviceId: string) {
  const supabase = createClient()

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
        name,
        category
      ),
      technician:user_profiles!scheduled_services_technician_id_fkey (
        id,
        full_name
      ),
      service_recurrence_config (
        recurrence_type
      ),
      service_executions (
        id,
        actual_start_time,
        actual_end_time,
        observations,
        payment_status
      )
    `)
    .eq("id", serviceId)
    .single()

  if (error) {
    console.error("Error fetching service:", error)
    return { success: false, error: error.message }
  }

  // Transform data to include flattened fields
  const transformedData = {
    ...data,
    client_name: data.clients?.client_name,
    location_name: data.client_locations?.location_name,
    location_address: data.client_locations?.address,
    service_type_name: data.service_types?.name,
    service_type_category: data.service_types?.category,
    technician_name: data.technician?.full_name,
    recurrence_type: data.service_recurrence_config?.[0]?.recurrence_type,
    actual_start_time: data.service_executions?.[0]?.actual_start_time,
    actual_end_time: data.service_executions?.[0]?.actual_end_time,
    observations: data.service_executions?.[0]?.observations,
    payment_status: data.service_executions?.[0]?.payment_status || "pending",
    device_count: 0,
    product_count: 0,
    photo_count: 0,
  }

  return { success: true, data: transformedData }
}

export async function deleteServices(serviceIds: string[]) {
  const supabase = createClient()

  if (!serviceIds || serviceIds.length === 0) {
    return { success: false, error: "No se proporcionaron servicios para eliminar" }
  }

  // First delete related records
  const { error: executionsError } = await supabase
    .from("service_executions")
    .delete()
    .in("scheduled_service_id", serviceIds)

  if (executionsError) {
    console.error("Error deleting service executions:", executionsError)
  }

  // Delete recurrence configs
  const { error: recurrenceError } = await supabase
    .from("service_recurrence_config")
    .delete()
    .in("scheduled_service_id", serviceIds)

  if (recurrenceError) {
    console.error("Error deleting recurrence configs:", recurrenceError)
  }

  // Finally delete the services
  const { error } = await supabase.from("scheduled_services").delete().in("id", serviceIds)

  if (error) {
    console.error("Error deleting services:", error)
    return { success: false, error: error.message }
  }

  revalidatePath("/dashboard/services")
  return { success: true, deletedCount: serviceIds.length }
}

export async function deleteService(serviceId: string) {
  return deleteServices([serviceId])
}
