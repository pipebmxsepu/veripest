"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { SERVICE_CATEGORY_LABELS } from "@/lib/service-categories"
import { createClient as createSupabaseClient } from "@/lib/supabase/server"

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

// El estado de pago real vive en financial_incomes (facturado/pagado desde
// la pestaña Boleta o el modulo de Ingresos). service_executions.payment_status
// es un campo legado que nunca se actualiza (queda en "pending" para siempre),
// asi que las listas de servicios lo derivan de aca en su lugar.
async function fetchPaymentStatusMap(supabase: Awaited<ReturnType<typeof createClient>>, serviceIds: string[]) {
  const map: Record<string, "pending" | "paid" | "overdue" | "partial"> = {}
  if (serviceIds.length === 0) return map

  const { data } = await supabase
    .from("financial_incomes")
    .select("work_order_id, payment_status, amount, amount_paid, due_date, created_at")
    .in("work_order_id", serviceIds)
    .order("created_at", { ascending: false })

  const latestByService = new Map<string, { payment_status: string; amount: number; amount_paid: number; due_date: string | null }>()
  for (const row of data || []) {
    if (!latestByService.has(row.work_order_id)) {
      latestByService.set(row.work_order_id, {
        payment_status: row.payment_status,
        amount: Number(row.amount) || 0,
        amount_paid: Number(row.amount_paid) || 0,
        due_date: row.due_date,
      })
    }
  }

  const now = new Date()
  for (const [serviceId, income] of latestByService) {
    const isFullyPaid = income.amount_paid >= income.amount && income.amount_paid > 0
    if (isFullyPaid) {
      map[serviceId] = "paid"
    } else if (income.due_date && new Date(income.due_date) < now) {
      map[serviceId] = "overdue"
    } else if (income.amount_paid > 0) {
      map[serviceId] = "partial"
    } else {
      map[serviceId] = "pending"
    }
  }

  return map
}

export async function getLocationServices(locationId: string) {
  const supabase = await createClient()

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
  const supabase = await createClient()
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
  const supabase = await createClient()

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
  const supabase = await createClient()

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

  // Resolve names for all service_category_ids
  const allCategoryIds = new Set<string>()
  for (const service of data) {
    const catIds = (service as any).service_categories
    if (Array.isArray(catIds)) {
      catIds.forEach((id: string) => allCategoryIds.add(id))
    }
  }
  let categoryNameMap: Record<string, string> = {}
  let categoryCatMap: Record<string, string> = {}
  if (allCategoryIds.size > 0) {
    const { data: catTypes } = await supabase
      .from("service_types")
      .select("id, name, category")
      .in("id", Array.from(allCategoryIds))
    if (catTypes) {
      catTypes.forEach((ct: any) => {
        categoryNameMap[ct.id] = ct.name
        categoryCatMap[ct.id] = ct.category
      })
    }
  }

  const enriched = data.map((service: any) => {
    const catIds: string[] = service.service_categories || []
    return {
      ...service,
      service_category_names: catIds.map((id: string) => categoryNameMap[id]).filter(Boolean),
      service_category_categories: catIds.map((id: string) => categoryCatMap[id]).filter(Boolean),
    }
  })

  return { success: true, data: enriched }
}

export async function createService(serviceData: any) {
  const supabase = await createClient()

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

  const scheduledDates: string[] = serviceData.scheduled_dates || [serviceData.service_date]

  // Use the first selected service_category UUID as the primary service_type_id
  const primaryServiceTypeId =
    Array.isArray(serviceData.service_categories) && serviceData.service_categories.length > 0
      ? serviceData.service_categories[0]
      : null

  // Fetch location pricing to auto-set service_price
  let locationPrice = 0
  if (serviceData.location_id) {
    const { data: loc } = await supabase
      .from("client_locations")
      .select("flat_rate_per_visit")
      .eq("id", serviceData.location_id)
      .single()
    if (loc?.flat_rate_per_visit && loc.flat_rate_per_visit > 0) {
      locationPrice = loc.flat_rate_per_visit
    }
  }

  const servicesToCreate = []
  const technicianAssignments = []

  // Create ONE service per date (not per technician)
  for (const scheduledDate of scheduledDates) {
    const serviceRecord: any = {
      company_id: profile.company_id,
      client_id: serviceData.client_id,
      location_id: serviceData.location_id,
      service_type_id: primaryServiceTypeId,
      // Store all selected service categories (array of service_type ids)
      service_categories: Array.isArray(serviceData.service_categories) && serviceData.service_categories.length > 0
        ? serviceData.service_categories
        : null,
      technician_id: technicianIds[0], // Primary technician
      scheduled_date: scheduledDate,
      scheduled_time: serviceData.service_time,
      estimated_duration_minutes: 60,
      service_price: serviceData.service_price ? Number(serviceData.service_price) : locationPrice,
      status: "scheduled",
      special_instructions: serviceData.internal_note || null,
      is_recurring: serviceData.frequency_id && serviceData.frequency_id !== "once",
      route_id: serviceData.route_id || null,
      requires_reminder: serviceData.requires_reminder || false,
      reminder_days_before: serviceData.requires_reminder ? serviceData.reminder_days_before : null,
      reminder_status: serviceData.requires_reminder ? "pending" : null,
      created_by: userAuth.user.id,
    }

    servicesToCreate.push(serviceRecord)
  }

  console.log(
    `[v0] Creating ${servicesToCreate.length} services for ${scheduledDates.length} dates with ${technicianIds.length} technician(s) each`,
  )

  const { data, error } = await supabase.from("scheduled_services").insert(servicesToCreate).select()

  if (error) {
    console.error("Error creating services:", error)
    return { success: false, error: error.message }
  }

  // Assign all technicians to each service
  if (data && data.length > 0 && technicianIds.length > 0) {
    const technicianAssignments = []
    for (const service of data) {
      for (let i = 0; i < technicianIds.length; i++) {
        technicianAssignments.push({
          scheduled_service_id: service.id,
          technician_id: technicianIds[i],
          is_primary: i === 0, // First technician is primary
        })
      }
    }

    // Insert technician assignments
    const { error: assignmentError } = await supabase
      .from("service_assigned_technicians")
      .insert(technicianAssignments)

    if (assignmentError) {
      console.error("Error assigning technicians:", assignmentError)
      // Don't fail the whole operation, just log the error
    }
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

export async function getScheduledServices(dateFrom?: string, dateTo?: string) {
  const supabase = await createClient()

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id")
    .eq("id", (await supabase.auth.getUser()).data.user?.id)
    .single()

  if (!profile) {
    return { success: false, error: "No se pudo obtener el perfil del usuario" }
  }

  let query = supabase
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
      )
    `)
    .eq("company_id", profile.company_id)

  if (dateFrom) query = query.gte("scheduled_date", dateFrom)
  if (dateTo) query = query.lte("scheduled_date", dateTo)

  const { data, error } = await query.order("scheduled_date", { ascending: true })

  if (error) {
    console.error("Error fetching scheduled services:", error)
    return { success: false, error: error.message }
  }

  // Gather all unique service_category UUIDs to resolve names
  const allCategoryIds = new Set<string>()
  for (const service of data) {
    const catIds = (service as any).service_categories
    if (Array.isArray(catIds)) {
      catIds.forEach((id: string) => allCategoryIds.add(id))
    }
  }
  let categoryNameMap: Record<string, string> = {}
  let categoryCatMap: Record<string, string> = {}
  if (allCategoryIds.size > 0) {
    const { data: catTypes } = await supabase
      .from("service_types")
      .select("id, name, category")
      .in("id", Array.from(allCategoryIds))
    if (catTypes) {
      catTypes.forEach((ct: any) => {
        categoryNameMap[ct.id] = SERVICE_CATEGORY_LABELS[ct.category?.toLowerCase()] || ct.name
        categoryCatMap[ct.id] = ct.category
      })
    }
  }

  const paymentStatusMap = await fetchPaymentStatusMap(supabase, data.map((s: any) => s.id))

  // Transform data to include flattened fields
  const transformedData = data.map((service: any) => {
    const catIds: string[] = service.service_categories || []
    const categoryNames = catIds.map((id: string) => categoryNameMap[id]).filter(Boolean)
    const categoryCats = catIds.map((id: string) => categoryCatMap[id]).filter(Boolean)
    return {
      ...service,
      client_name: service.clients?.client_name,
      location_name: service.client_locations?.location_name,
      service_type_name: SERVICE_CATEGORY_LABELS[service.service_types?.category?.toLowerCase()] || service.service_types?.name,
      service_type_category: service.service_types?.category,
      service_category_names: categoryNames,
      service_category_categories: categoryCats,
      technician_name: service.technician?.full_name,
      created_by_name: service.created_by_profile?.full_name,
      recurrence_type: service.service_recurrence_config?.[0]?.recurrence_type,
      payment_status: paymentStatusMap[service.id] || "pending",
    }
  })

  return { success: true, data: transformedData }
}

export async function updateServiceSchedule(
  serviceId: string,
  updates: {
    scheduled_date?: string
    scheduled_time?: string
    technician_id?: string
    is_date_locked?: boolean
    time_window_start?: string | null
    time_window_end?: string | null
  },
) {
  const supabase = await createClient()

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
  revalidatePath("/dashboard/services/routes")
  return { success: true, data }
}

export async function getUnassignedServices() {
  const supabase = await createClient()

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
  const supabase = await createClient()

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
        contact_phone,
        reminder_enabled,
        reminder_days_before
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
    .not("reminder_status", "in", '("confirmed","not_needed")')
    .gte("scheduled_date", today.toISOString().split("T")[0])
    .lte("scheduled_date", maxDate.toISOString().split("T")[0])
    .in("status", ["scheduled", "confirmed"])
    .order("scheduled_date", { ascending: true })

  if (error) {
    console.error("Error fetching services needing reminders:", error)
    return { success: false, error: error.message }
  }

  // Include service if: the service itself has requires_reminder=true,
  // OR the location has reminder_enabled=true — whichever window triggers first
  const transformedData = data
    .map((service: any) => {
      const serviceDate = new Date(service.scheduled_date)
      const daysUntil = Math.ceil((serviceDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))

      const locationReminderEnabled = service.client_locations?.reminder_enabled
      const locationReminderDays   = service.client_locations?.reminder_days_before ?? 3
      const serviceReminderEnabled = service.requires_reminder
      const serviceReminderDays    = service.reminder_days_before ?? 3

      // Determine effective reminder window: prefer the service-level config, fall back to location
      const effectiveEnabled = serviceReminderEnabled || locationReminderEnabled
      const effectiveDays    = serviceReminderEnabled ? serviceReminderDays : locationReminderDays

      const shouldRemind = effectiveEnabled && daysUntil <= effectiveDays

      return {
        ...service,
        client_name:          service.clients?.client_name,
        location_name:        service.client_locations?.location_name,
        service_type_name:    service.service_types?.name,
        service_type_category: service.service_types?.category,
        technician_name:      service.technician?.full_name,
        days_until_service:   daysUntil,
        effective_reminder_days: effectiveDays,
        should_remind:        shouldRemind,
        contact_phone:        service.client_locations?.contact_phone || service.clients?.contact_phone,
        contact_person:       service.client_locations?.contact_person,
      }
    })
    .filter((service: any) => service.should_remind)

  return { success: true, data: transformedData }
}

export async function updateReminderStatus(serviceId: string, status: "pending" | "sent" | "confirmed" | "not_needed") {
  const supabase = await createClient()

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
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("scheduled_services")
    .select(`
      *,
      clients!inner (
        id,
        client_name,
        contact_email,
        billing_email
      ),
      client_locations!inner (
        id,
        location_name,
        address,
        contact_email,
        latitude,
        longitude
      ),
      service_types (
        id,
        name,
        category
      ),
      service_categories,
      technician:user_profiles!scheduled_services_technician_id_fkey (
        id,
        full_name
      ),
      service_recurrence_config (
        recurrence_type
      ),
      service_executions (
        id,
        started_at,
        completed_at,
        start_latitude,
        start_longitude,
        end_latitude,
        end_longitude,
        observations,
        recommendations,
        payment_status,
        payment_date,
        payment_reference,
        invoice_pdf_url,
        total_product_cost,
        certificate_generated,
        certificate_number,
        certificate_url,
        client_name_signed,
        client_rut,
        client_position,
        representative_email,
        work_description,
        execution_status,
        certificate_sent_to,
        client_signature_url,
        original_signature_url,
        after_photos,
        photo_captions
      )
    `)
    .eq("id", serviceId)
    .single()

  if (error) {
    console.error("Error fetching service:", error)
    return { success: false, error: error.message }
  }

  // Resolve names for all service_category_ids
  const catIds: string[] = (data as any).service_categories || []
  let categoryNames: string[] = []
  let categoryCats: string[] = []
  if (catIds.length > 0) {
    const { data: catTypes } = await supabase
      .from("service_types")
      .select("id, name, category")
      .in("id", catIds)
    if (catTypes) {
      const nameMap: Record<string, string> = {}
      const catMap: Record<string, string> = {}
      catTypes.forEach((ct: any) => {
        nameMap[ct.id] = SERVICE_CATEGORY_LABELS[ct.category?.toLowerCase()] || ct.name
        catMap[ct.id] = ct.category
      })
      categoryNames = catIds.map((id) => nameMap[id]).filter(Boolean)
      categoryCats = catIds.map((id) => catMap[id]).filter(Boolean)
    }
  }

  const paymentStatusMap = await fetchPaymentStatusMap(supabase, [serviceId])

  // Todos los tecnicos asignados (no solo el primario en technician_id) --
  // service_assigned_technicians es la fuente de verdad desde que se
  // agrego soporte para varios tecnicos por servicio.
  const { data: assignedRows } = await supabase
    .from("service_assigned_technicians")
    .select("technician_id, is_primary, technician:user_profiles!service_assigned_technicians_technician_id_fkey(id, full_name)")
    .eq("scheduled_service_id", serviceId)
    .order("is_primary", { ascending: false })
  const assignedTechnicians = (assignedRows || []).map((r: any) => ({
    id: r.technician_id,
    full_name: r.technician?.full_name ?? null,
    is_primary: r.is_primary,
  }))

  // Transform data to include flattened fields
  const transformedData = {
    ...data,
    client_name: data.clients?.client_name,
    client_contact_email: data.client_locations?.contact_email || data.clients?.contact_email,
    client_billing_email: data.clients?.billing_email || data.clients?.contact_email || data.client_locations?.contact_email,
    location_name: data.client_locations?.location_name,
    location_address: data.client_locations?.address,
    location_id: data.client_locations?.id,
    location_latitude: data.client_locations?.latitude,
    location_longitude: data.client_locations?.longitude,
    service_type_name: data.service_types?.name,
    service_type_category: data.service_types?.category,
    service_category_ids: catIds,
    service_category_names: categoryNames,
    service_category_categories: categoryCats,
    technician_name: data.technician?.full_name,
    assigned_technicians: assignedTechnicians,
    technician_ids: assignedTechnicians.map((t) => t.id),
    technician_names: assignedTechnicians.map((t) => t.full_name).filter(Boolean),
    recurrence_type: data.service_recurrence_config?.[0]?.recurrence_type,
    execution_id: data.service_executions?.[0]?.id,
    actual_start_time: data.service_executions?.[0]?.started_at,
    actual_end_time: data.service_executions?.[0]?.completed_at,
    execution_start_latitude: data.service_executions?.[0]?.start_latitude,
    execution_start_longitude: data.service_executions?.[0]?.start_longitude,
    execution_end_latitude: data.service_executions?.[0]?.end_latitude,
    execution_end_longitude: data.service_executions?.[0]?.end_longitude,
    observations: data.service_executions?.[0]?.observations,
    recommendations: data.service_executions?.[0]?.recommendations,
    payment_status: paymentStatusMap[serviceId] || "pending",
    payment_date: data.service_executions?.[0]?.payment_date,
    payment_reference: data.service_executions?.[0]?.payment_reference,
    invoice_pdf_url: data.service_executions?.[0]?.invoice_pdf_url,
    total_product_cost: data.service_executions?.[0]?.total_product_cost,
    certificate_generated: data.service_executions?.[0]?.certificate_generated || false,
    certificate_number: data.service_executions?.[0]?.certificate_number,
    client_name_signed: data.service_executions?.[0]?.client_name_signed,
    client_rut: data.service_executions?.[0]?.client_rut,
    client_position: data.service_executions?.[0]?.client_position,
    representative_email: data.service_executions?.[0]?.representative_email,
    work_description: data.service_executions?.[0]?.work_description,
    execution_status: data.service_executions?.[0]?.execution_status,
    certificate_sent_to: data.service_executions?.[0]?.certificate_sent_to,
    client_signature_url: data.service_executions?.[0]?.client_signature_url,
    original_signature_url: data.service_executions?.[0]?.original_signature_url,
    after_photos: data.service_executions?.[0]?.after_photos,
    photo_captions: data.service_executions?.[0]?.photo_captions ?? {},
    device_count: 0,
    product_count: 0,
    photo_count: Array.isArray(data.service_executions?.[0]?.after_photos) ? data.service_executions[0].after_photos.length : 0,
  }

  return { success: true, data: transformedData }
}

export async function updateServicePaymentStatus(
  executionId: string,
  paymentStatus: "pending" | "invoiced" | "paid" | "overdue",
  opts?: { payment_date?: string; payment_reference?: string; invoice_pdf_url?: string },
) {
  const supabase = await createClient()

  const { error } = await supabase
    .from("service_executions")
    .update({
      payment_status: paymentStatus,
      ...(opts?.payment_date && { payment_date: opts.payment_date }),
      ...(opts?.payment_reference && { payment_reference: opts.payment_reference }),
      ...(opts?.invoice_pdf_url && { invoice_pdf_url: opts.invoice_pdf_url }),
    })
    .eq("id", executionId)

  if (error) return { success: false, error: error.message }

  // Auto-create income record when marked as paid
  if (paymentStatus === "paid") {
    try {
      const { data: exec } = await supabase
        .from("service_executions")
        .select("scheduled_service_id, total_product_cost")
        .eq("id", executionId)
        .single()

      if (exec) {
        const { data: svc } = await supabase
          .from("scheduled_services")
          .select("client_id, service_price")
          .eq("id", exec.scheduled_service_id)
          .single()

        if (svc) {
          // Check if income already exists for this service
          const { data: existingIncome } = await supabase
            .from("financial_incomes")
            .select("id")
            .eq("work_order_id", exec.scheduled_service_id)
            .limit(1)
            .maybeSingle()

          if (!existingIncome) {
            const { data: profile } = await supabase
              .from("user_profiles")
              .select("company_id")
              .eq("id", (await supabase.auth.getUser()).data.user?.id)
              .single()

            if (profile?.company_id && svc.service_price > 0) {
              await supabase.from("financial_incomes").insert({
                company_id: profile.company_id,
                work_order_id: exec.scheduled_service_id,
                client_id: svc.client_id,
                amount: svc.service_price,
                document_type: "none",
                payment_status: "paid",
                payment_date: opts?.payment_date || new Date().toISOString().split("T")[0],
                payment_reference: opts?.payment_reference || null,
                description: `Pago por servicio #${exec.scheduled_service_id.slice(-5).toUpperCase()}`,
              })
            }
          }
        }
      }
    } catch (e) {
      console.error("Error auto-creating income:", e)
    }
  }

  revalidatePath("/dashboard/services")
  return { success: true }
}

// =====================================================
// COMBINED CALENDAR DATA — single auth + profile + all data
// =====================================================
export async function getCalendarData(dateFrom?: string, dateTo?: string) {
  console.log("[getCalendarData] START dateFrom:", dateFrom, "dateTo:", dateTo)
  const supabase = await createClient()

  const { data: userData } = await supabase.auth.getUser()
  if (!userData.user) {
    console.error("[getCalendarData] No authenticated user")
    return { success: false, error: "No autenticado" }
  }

  const { data: profile, error: profileErr } = await supabase
    .from("user_profiles")
    .select("company_id, role")
    .eq("id", userData.user.id)
    .single()

  if (!profile?.company_id) {
    console.error("[getCalendarData] No profile or company_id:", profileErr?.message)
    return { success: false, error: "Perfil no encontrado" }
  }

  const companyId = profile.company_id
  const isAdmin = profile.role === "global_admin"

  // Run all queries in parallel with single auth
  const [servicesRes, techsRes, freqsRes, routesRes] = await Promise.all([
    // Services
    (async () => {
      let q = supabase
        .from("scheduled_services")
        .select(`
          *,
          clients!inner (id, client_name),
          client_locations!inner (id, location_name),
          service_types (id, name, category),
          technician:user_profiles!scheduled_services_technician_id_fkey (id, full_name),
          created_by_profile:user_profiles!scheduled_services_created_by_fkey (id, full_name),
          service_recurrence_config (recurrence_type)
        `)
        .eq("company_id", companyId)
      if (dateFrom) q = q.gte("scheduled_date", dateFrom)
      if (dateTo) q = q.lte("scheduled_date", dateTo)
      return q.order("scheduled_date", { ascending: true })
    })(),
    // Technicians
    supabase
      .from("user_profiles")
      .select("id, full_name, phone, is_active, role, rut, signature_url, max_daily_minutes")
      .eq("role", "technician")
      .eq("is_active", true)
      .eq("company_id", companyId)
      .order("full_name", { ascending: true }),
    // Frequencies
    supabase
      .from("service_frequencies")
      .select("id, name, code, description, days_interval, sort_order")
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
    // Routes
    supabase
      .from("routes")
      .select("id, name, color, technician:technician_id (id, full_name)")
      .eq("company_id", companyId)
      .order("name"),
  ])

  // Services query is critical — if it fails, return error
  if (servicesRes.error) {
    console.error("[getCalendarData] Services query error:", servicesRes.error.message, servicesRes.error.details, "code:", servicesRes.error.code)
    return { success: false, error: servicesRes.error.message }
  }

  // Non-critical queries can fail gracefully
  if (techsRes.error) console.error("[getCalendarData] Techs query error (non-critical):", techsRes.error.message)
  if (freqsRes.error) console.error("[getCalendarData] Freqs query error (non-critical):", freqsRes.error.message)
  if (routesRes.error) console.error("[getCalendarData] Routes query error (non-critical):", routesRes.error.message)

  console.log("[getCalendarData] Raw results - services:", servicesRes.data?.length, "techs:", techsRes.data?.length, "freqs:", freqsRes.data?.length, "routes:", routesRes.data?.length)

  // Resolve category names
  const allCategoryIds = new Set<string>()
  for (const service of servicesRes.data || []) {
    const catIds = (service as any).service_categories
    if (Array.isArray(catIds)) catIds.forEach((id: string) => allCategoryIds.add(id))
  }

  const serviceIds = (servicesRes.data || []).map((s: any) => s.id)
  const locationIds = [...new Set((servicesRes.data || []).map((s: any) => s.location_id).filter(Boolean))]

  // Estas 3 consultas solo dependen de servicesRes (no entre si) -- antes se
  // hacian una tras otra (await secuencial), sumando 3 round-trips completos
  // de red al tiempo de carga del calendario. En paralelo se resuelven en el
  // tiempo del mas lento de los 3, no en la suma de los 3.
  const [catTypesRes, paymentStatusMap, deviceCountsRes] = await Promise.all([
    allCategoryIds.size > 0
      ? supabase.from("service_types").select("id, name, category").in("id", Array.from(allCategoryIds))
      : Promise.resolve({ data: null as any[] | null }),
    fetchPaymentStatusMap(supabase, serviceIds),
    locationIds.length > 0
      ? supabase.from("client_location_devices").select("location_id").in("location_id", locationIds).eq("is_active", true)
      : Promise.resolve({ data: null as any[] | null }),
  ])

  const categoryNameMap: Record<string, string> = {}
  const categoryCatMap: Record<string, string> = {}
  if (catTypesRes.data) {
    catTypesRes.data.forEach((ct: any) => {
      categoryNameMap[ct.id] = SERVICE_CATEGORY_LABELS[ct.category?.toLowerCase()] || ct.name
      categoryCatMap[ct.id] = ct.category
    })
  }

  const deviceCountMap: Record<string, number> = {}
  if (deviceCountsRes.data) {
    for (const d of deviceCountsRes.data) {
      deviceCountMap[d.location_id] = (deviceCountMap[d.location_id] || 0) + 1
    }
  }

  const services = (servicesRes.data || []).map((service: any) => {
    const catIds: string[] = service.service_categories || []
    return {
      ...service,
      client_name: service.clients?.client_name,
      location_name: service.client_locations?.location_name,
      service_type_name: SERVICE_CATEGORY_LABELS[service.service_types?.category?.toLowerCase()] || service.service_types?.name,
      service_type_category: service.service_types?.category,
      service_category_names: catIds.map((id: string) => categoryNameMap[id]).filter(Boolean),
      service_category_categories: catIds.map((id: string) => categoryCatMap[id]).filter(Boolean),
      technician_name: service.technician?.full_name,
      created_by_name: service.created_by_profile?.full_name,
      recurrence_type: service.service_recurrence_config?.[0]?.recurrence_type,
      payment_status: paymentStatusMap[service.id] || "pending",
      device_count: deviceCountMap[service.location_id] || 0,
    }
  })

  const technicians = techsRes.data || []
  const frequencies = (freqsRes.data || []).sort((a: any, b: any) => (a.sort_order || 0) - (b.sort_order || 0))
  const routes = (routesRes.data || []).map((r: any) => ({
    id: r.id,
    name: r.name,
    color: r.color,
    technician_name: r.technician?.full_name,
  }))

  console.log("[getCalendarData] Final - services:", services.length, "techs:", technicians.length, "freqs:", frequencies.length, "routes:", routes.length)
  return { success: true, data: { services, technicians, frequencies, routes } }
}

// ─── Admin: edit service details, reassign technician, update execution notes ─
export async function updateServiceAdmin(
  serviceId: string,
  executionId: string | null,
  updates: {
    // Scheduling
    technician_id?: string
    // Lista completa de tecnicos asignados (incluye al primario). Si se
    // pasa, reemplaza technician_id y sincroniza service_assigned_technicians;
    // el primer id de la lista queda como is_primary.
    technician_ids?: string[]
    special_instructions?: string
    scheduled_date?: string
    scheduled_time?: string
    estimated_duration_minutes?: number
    service_price?: number | null
    frequency_id?: string | null
    frequency_days?: number | null
    is_recurring?: boolean
    // Reminder
    requires_reminder?: boolean
    reminder_days_before?: number | null
    // Execution notes
    observations?: string
    recommendations?: string
    work_description?: string
    started_at?: string | null
    completed_at?: string | null
    after_photos?: string[]
    photo_captions?: Record<string, string>
    // Representative / client who signed
    client_name_signed?: string
    client_rut?: string
    client_position?: string
    representative_email?: string
    client_signature_url?: string | null
    // Diagnóstico previo (para el certificado)
    pest_species?: string
    infestation_grade?: string
  },
) {
  const supabase = await createClient()

  const results: { success: boolean; error?: string }[] = []

  // Fields that live on scheduled_services
  const svcFields: Record<string, unknown> = {}
  if (updates.technician_ids !== undefined) {
    svcFields.technician_id = updates.technician_ids[0] ?? null
  } else if (updates.technician_id !== undefined) {
    svcFields.technician_id = updates.technician_id
  }
  if (updates.special_instructions !== undefined) svcFields.special_instructions = updates.special_instructions
  if (updates.scheduled_date !== undefined)       svcFields.scheduled_date = updates.scheduled_date
  if (updates.scheduled_time !== undefined)       svcFields.scheduled_time = updates.scheduled_time
  if (updates.estimated_duration_minutes !== undefined) svcFields.estimated_duration_minutes = updates.estimated_duration_minutes
  if (updates.service_price !== undefined)        svcFields.service_price = updates.service_price
  if (updates.requires_reminder !== undefined)    svcFields.requires_reminder = updates.requires_reminder
  if (updates.reminder_days_before !== undefined) svcFields.reminder_days_before = updates.reminder_days_before
  if (updates.is_recurring !== undefined)         svcFields.is_recurring = updates.is_recurring
  if (updates.pest_species !== undefined)         svcFields.pest_species = updates.pest_species
  if (updates.infestation_grade !== undefined)    svcFields.infestation_grade = updates.infestation_grade

  if (Object.keys(svcFields).length > 0) {
    const { error } = await supabase
      .from("scheduled_services")
      .update(svcFields)
      .eq("id", serviceId)
    results.push({ success: !error, error: error?.message })
  }

  // Sync service_assigned_technicians -- reemplaza el set completo de
  // tecnicos asignados. Antes editar un servicio via technician_id solo
  // tocaba el campo primario y dejaba la tabla de asignacion desactualizada
  // (tecnicos adicionales agregados en la creacion quedaban "fantasma": ya
  // no coincidian con quien realmente estaba asignado).
  if (updates.technician_ids !== undefined) {
    const ids = updates.technician_ids.filter(Boolean)
    const { error: delError } = await supabase
      .from("service_assigned_technicians")
      .delete()
      .eq("scheduled_service_id", serviceId)
      .not("technician_id", "in", `(${ids.length > 0 ? ids.join(",") : "00000000-0000-0000-0000-000000000000"})`)
    if (delError) results.push({ success: false, error: delError.message })

    if (ids.length > 0) {
      const { error: upsertError } = await supabase
        .from("service_assigned_technicians")
        .upsert(
          ids.map((technician_id, i) => ({
            scheduled_service_id: serviceId,
            technician_id,
            is_primary: i === 0,
          })),
          { onConflict: "scheduled_service_id,technician_id" },
        )
      if (upsertError) results.push({ success: false, error: upsertError.message })
    }
  }

  // Update recurrence config if frequency changed
  if (updates.frequency_id !== undefined) {
    const isRecurring = updates.is_recurring || (updates.frequency_id && updates.frequency_id !== "once")
    // Delete existing recurrence config
    await supabase.from("service_recurrence_config").delete().eq("service_id", serviceId)
    // Insert new config if recurring
    if (isRecurring && updates.frequency_id && updates.frequency_id !== "once") {
      const { error: recErr } = await supabase.from("service_recurrence_config").insert({
        service_id: serviceId,
        frequency_type: updates.frequency_id,
        is_active: true,
      })
      if (recErr) console.error("Error updating recurrence config:", recErr)
    }
  }

  // Fields that live on service_executions
  if (executionId) {
    const execFields: Record<string, unknown> = {}
    if (updates.observations !== undefined)        execFields.observations = updates.observations
    if (updates.recommendations !== undefined)     execFields.recommendations = updates.recommendations
    if (updates.work_description !== undefined)    execFields.work_description = updates.work_description
    if (updates.started_at !== undefined)          execFields.started_at = updates.started_at
    if (updates.completed_at !== undefined)        execFields.completed_at = updates.completed_at
    if (updates.started_at && updates.completed_at) {
      const diffMinutes = Math.round(
        (new Date(updates.completed_at).getTime() - new Date(updates.started_at).getTime()) / 60000,
      )
      execFields.actual_duration_minutes = diffMinutes >= 0 ? diffMinutes : null
    }
    if (updates.after_photos !== undefined)        execFields.after_photos = updates.after_photos
    if (updates.photo_captions !== undefined)      execFields.photo_captions = updates.photo_captions
    if (updates.client_name_signed !== undefined)  execFields.client_name_signed = updates.client_name_signed
    if (updates.client_rut !== undefined)          execFields.client_rut = updates.client_rut
    if (updates.client_position !== undefined)     execFields.client_position = updates.client_position
    if (updates.representative_email !== undefined) execFields.representative_email = updates.representative_email
    if (updates.client_signature_url !== undefined) execFields.client_signature_url = updates.client_signature_url

    if (Object.keys(execFields).length > 0) {
      const { error } = await supabase
        .from("service_executions")
        .update(execFields)
        .eq("id", executionId)
      results.push({ success: !error, error: error?.message })
    }
  }

  const failed = results.find((r) => !r.success)
  if (failed) return { success: false, error: failed.error }

  revalidatePath("/dashboard/services")
  revalidatePath(`/dashboard/services/${serviceId}`)
  return { success: true }
}

export async function deleteServices(serviceIds: string[]) {
  const supabase = await createClient()

  if (!serviceIds || serviceIds.length === 0) {
    return { success: false, error: "No se proporcionaron servicios para eliminar" }
  }

  // Check for invoices — block deletion if any service has associated invoices
  try {
    const { data: invoices, error: invoiceCheckError } = await supabase
      .from("service_invoices")
      .select("id, scheduled_service_id, invoice_number, total_amount")
      .in("scheduled_service_id", serviceIds)

    if (!invoiceCheckError && invoices && invoices.length > 0) {
      const serviceIdsWithInvoices = [...new Set(invoices.map((inv) => inv.scheduled_service_id))]
      const totalAmount = invoices.reduce((sum, inv) => sum + Number(inv.total_amount || 0), 0)
      return {
        success: false,
        error: `No se pueden eliminar ${serviceIdsWithInvoices.length} servicio(s) que tienen factura(s) asociada(s) (${invoices.length} factura(s) por $${totalAmount.toLocaleString("es-CL")}). Anule las facturas primero.`,
      }
    }
  } catch {
    // service_invoices table doesn't exist yet — skip check
  }

  // Delete related records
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
  revalidatePath("/dashboard/orders")
  return { success: true, deletedCount: serviceIds.length }
}

export async function deleteService(serviceId: string) {
  return deleteServices([serviceId])
}

export async function updateServiceCategories(
  serviceId: string,
  newCategoryIds: string[],
): Promise<{ success: boolean; error?: string; removedCount?: number }> {
  const supabase = await createClient()

  if (!newCategoryIds || newCategoryIds.length === 0) {
    return { success: false, error: "Debe quedar al menos una categoría" }
  }

  // Get current service
  const { data: service, error: fetchError } = await supabase
    .from("scheduled_services")
    .select("id, service_categories, service_type_id, service_executions(id)")
    .eq("id", serviceId)
    .single()

  if (fetchError || !service) {
    return { success: false, error: "Servicio no encontrado" }
  }

  const oldCategoryIds: string[] = service.service_categories || []
  const removedCategoryIds = oldCategoryIds.filter((id) => !newCategoryIds.includes(id))

  if (removedCategoryIds.length === 0) {
    return { success: true, removedCount: 0 }
  }

  // Get the service_category strings for removed categories
  const { data: removedTypes } = await supabase
    .from("service_types")
    .select("id, category")
    .in("id", removedCategoryIds)

  const removedCategoryStrings = (removedTypes || []).map((t) => t.category)

  // 1. Update the service categories
  const primaryCategoryId = newCategoryIds[0]
  const { error: updateError } = await supabase
    .from("scheduled_services")
    .update({
      service_categories: newCategoryIds,
      service_type_id: primaryCategoryId,
    })
    .eq("id", serviceId)

  if (updateError) {
    return { success: false, error: updateError.message }
  }

  const executionId = service.service_executions?.[0]?.id
  if (!executionId) {
    revalidatePath("/dashboard/services")
    return { success: true, removedCount: removedCategoryStrings.length }
  }

  let totalCleaned = 0

  // 2. Delete device_inspections for devices of removed categories
  //    JOIN: device_inspections.device_id -> client_location_devices.device_type_id -> device_types.service_category
  try {
    const { data: inspectionsToDelete } = await supabase
      .from("device_inspections")
      .select(`
        id,
        client_location_devices!device_id (
          device_types ( service_category )
        )
      `)
      .eq("service_execution_id", executionId)

    const inspectionIdsToDelete = (inspectionsToDelete || [])
      .filter((insp: any) => {
        const cat = insp.client_location_devices?.device_types?.service_category
        return cat && removedCategoryStrings.includes(cat)
      })
      .map((insp: any) => insp.id)

    if (inspectionIdsToDelete.length > 0) {
      const { error: delInspError } = await supabase
        .from("device_inspections")
        .delete()
        .in("id", inspectionIdsToDelete)
      if (!delInspError) totalCleaned += inspectionIdsToDelete.length
    }
  } catch {
    // FK chain may not exist — skip silently
  }

  // 3. Delete service_product_usage for products of removed categories
  //    JOIN: product_id -> inventory_products.service_category
  try {
    const { data: usagesToDelete } = await supabase
      .from("service_product_usage")
      .select(`
        id,
        inventory_products ( service_category )
      `)
      .eq("service_execution_id", executionId)

    const usageIdsToDelete = (usagesToDelete || [])
      .filter((u: any) => {
        const cat = u.inventory_products?.service_category
        return cat && removedCategoryStrings.includes(cat)
      })
      .map((u: any) => u.id)

    if (usageIdsToDelete.length > 0) {
      const { error: delUsageError } = await supabase
        .from("service_product_usage")
        .delete()
        .in("id", usageIdsToDelete)
      if (!delUsageError) totalCleaned += usageIdsToDelete.length
    }
  } catch {
    // FK may not exist — skip silently
  }

  // 4. Delete service_product_usage for products of removed categories
  //    product_id is NOT a FK to inventory_products, so we try the JOIN but handle gracefully
  try {
    const { data: appsToDelete } = await supabase
      .from("service_product_usage")
      .select(`
        id,
        product_id,
        inventory_products ( service_category )
      `)
      .eq("service_execution_id", executionId)

    const appIdsToDelete = (appsToDelete || [])
      .filter((a: any) => {
        const cat = a.inventory_products?.service_category
        return cat && removedCategoryStrings.includes(cat)
      })
      .map((a: any) => a.id)

    if (appIdsToDelete.length > 0) {
      const { error: delAppError } = await supabase
        .from("service_product_usage")
        .delete()
        .in("id", appIdsToDelete)
      if (!delAppError) totalCleaned += appIdsToDelete.length
    }
  } catch {
    // product_id may not have FK to inventory_products — skip silently
  }

  // 5. Clean work_description: remove sentences belonging to removed categories
  const { data: execution } = await supabase
    .from("service_executions")
    .select("work_description")
    .eq("id", executionId)
    .single()

  if (execution?.work_description) {
    const cleaned = cleanWorkDescription(execution.work_description, removedCategoryStrings)
    if (cleaned !== execution.work_description) {
      await supabase
        .from("service_executions")
        .update({ work_description: cleaned })
        .eq("id", executionId)
    }
  }

  revalidatePath("/dashboard/services")
  revalidatePath(`/dashboard/services/${serviceId}`)
  return { success: true }
}

export async function getAllServiceTypes(): Promise<{ success: boolean; data?: { id: string; name: string; category: string }[]; error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: "No autenticado" }

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id")
    .eq("id", user.id)
    .single()

  if (!profile?.company_id) return { success: false, error: "No se encontró empresa" }

  const { data, error } = await supabase
    .from("service_types")
    .select("id, name, category")
    .eq("company_id", profile.company_id)
    .eq("is_active", true)
    .order("category")

  if (error) return { success: false, error: error.message }
  return { success: true, data: data || [] }
}

function cleanWorkDescription(text: string, removedCategories: string[]): string {
  if (!text || removedCategories.length === 0) return text

  const sentences = text.split(/\.\s+/).filter(Boolean)

  const categoryKeywords: Record<string, RegExp[]> = {
    desratizacion: [/retiran?\s+\d+\s+roedor/i, /reponen?\s+cebo/i, /reponen?\s+unidad/i, /capturado/i],
    desinsectacion: [/desinsecta/i, /se\s+aplic[óo]\s+qu[ií]mico/i],
    higienizacion: [/higienizan/i, /higienizado/i],
    sanitizacion: [/sanitizan/i, /sanitizado/i],
    higienizado: [/higienizan/i, /higienizado/i],
  }

  const kept = sentences.filter((sentence) => {
    for (const cat of removedCategories) {
      const keywords = categoryKeywords[cat]
      if (keywords && keywords.some((kw) => kw.test(sentence))) {
        return false
      }
    }
    return true
  })

  return kept.join(". ") + (kept.length > 0 ? "." : "")
}

export async function getOrdersForAdmin(): Promise<{ success: boolean; data?: any[]; error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: "No autenticado" }

  const { data: profile, error: profileError } = await supabase
    .from("user_profiles")
    .select("*")
    .eq("id", user.id)
    .single()

  if (profileError || !profile) {
    console.error("[getOrdersForAdmin] Error fetching profile:", profileError)
    return { success: false, error: profileError?.message || "No se pudo obtener el perfil del usuario" }
  }

  if (!profile.company_id) {
    console.error("[getOrdersForAdmin] Profile has no company_id:", profile)
    return { success: false, error: "El perfil del usuario no tiene empresa asignada" }
  }

  const { data, error } = await supabase
    .from("scheduled_services")
    .select(`
      id,
      company_id,
      scheduled_date,
      scheduled_time,
      estimated_duration_minutes,
      status,
      service_price,
      special_instructions,
      cancellation_reason,
      created_at,
      clients!inner (id, client_name, client_rut),
      client_locations!inner (id, location_name, address),
      service_types (id, name, category),
      technician:user_profiles!scheduled_services_technician_id_fkey (id, full_name),
      service_executions!service_executions_scheduled_service_id_fkey (
        id,
        execution_status,
        started_at,
        completed_at,
        certificate_number,
        certificate_generated
      )
    `)
    .eq("company_id", profile.company_id)
    .order("scheduled_date", { ascending: false })
    .order("scheduled_time", { ascending: false })

  if (error) {
    console.error("[getOrdersForAdmin] Query error:", error)
    return { success: false, error: error.message }
  }

  if (!data || data.length === 0) {
    console.log("[getOrdersForAdmin] No data returned for company:", profile.company_id)
    return { success: true, data: [] }
  }

  const mapped = (data ?? []).map((row: any) => ({
    id: row.id,
    scheduled_date: row.scheduled_date,
    scheduled_time: row.scheduled_time,
    estimated_duration_minutes: row.estimated_duration_minutes,
    status: row.status,
    service_price: row.service_price,
    special_instructions: row.special_instructions,
    cancellation_reason: row.cancellation_reason,
    created_at: row.created_at,
    client_name: row.clients?.client_name ?? "-",
    location_name: row.client_locations?.location_name ?? "-",
    location_address: row.client_locations?.address ?? "",
    service_type_name: SERVICE_CATEGORY_LABELS[row.service_types?.category?.toLowerCase()] ?? row.service_types?.name ?? "-",
    technician_name: row.technician?.full_name ?? "Sin asignar",
    certificate_number: row.service_executions?.[0]?.certificate_number ?? null,
    certificate_generated: row.service_executions?.[0]?.certificate_generated ?? false,
  }))

  return { success: true, data: mapped }
}

export async function cancelService(serviceId: string, reason?: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: "No autenticado" }

  const { error } = await supabase
    .from("scheduled_services")
    .update({
      status: "cancelled",
      cancellation_reason: reason || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", serviceId)

  if (error) return { success: false, error: error.message }

  revalidatePath("/dashboard/services")
  revalidatePath(`/dashboard/services/${serviceId}`)
  return { success: true }
}

// =====================================================
// COMBINED CREATE SERVICE DATA — single auth + all dropdown data
// =====================================================
export async function getCreateServiceData() {
  console.log("[getCreateServiceData] START")
  const supabase = await createClient()

  const { data: userData } = await supabase.auth.getUser()
  if (!userData.user) {
    console.error("[getCreateServiceData] No authenticated user")
    return { success: false, error: "No autenticado" }
  }

  const { data: profile, error: profileErr } = await supabase
    .from("user_profiles")
    .select("company_id, role")
    .eq("id", userData.user.id)
    .single()

  if (!profile?.company_id) {
    console.error("[getCreateServiceData] No profile or company_id:", profileErr?.message)
    return { success: false, error: "Perfil no encontrado" }
  }

  const companyId = profile.company_id

  const [clientsRes, techsRes, freqsRes, typesRes, routesRes] = await Promise.all([
    supabase
      .from("clients")
      .select("id, client_name, service_frequency, reminder_enabled, reminder_days_before")
      .eq("company_id", companyId)
      .eq("is_active", true)
      .order("client_name"),
    supabase
      .from("user_profiles")
      .select("id, full_name")
      .eq("role", "technician")
      .eq("is_active", true)
      .eq("company_id", companyId)
      .order("full_name"),
    supabase
      .from("service_frequencies")
      .select("id, name, code, description, days_interval, sort_order")
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
    supabase
      .from("service_types")
      .select("id, name, category, description")
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("routes")
      .select("id, name, color")
      .eq("company_id", companyId)
      .order("name"),
  ])

  console.log("[getCreateServiceData] Results - clients:", clientsRes.data?.length, "techs:", techsRes.data?.length, "freqs:", freqsRes.data?.length, "types:", typesRes.data?.length, "routes:", routesRes.data?.length)

  // Only clients query is critical
  if (clientsRes.error) {
    console.error("[getCreateServiceData] Clients query error:", clientsRes.error.message, "code:", clientsRes.error.code)
    return { success: false, error: clientsRes.error.message }
  }

  // Non-critical — log but don't block
  if (techsRes.error) console.error("[getCreateServiceData] Techs error (non-critical):", techsRes.error.message)
  if (freqsRes.error) console.error("[getCreateServiceData] Freqs error (non-critical):", freqsRes.error.message)
  if (typesRes.error) console.error("[getCreateServiceData] Types error (non-critical):", typesRes.error.message)
  if (routesRes.error) console.error("[getCreateServiceData] Routes error (non-critical):", routesRes.error.message)

  return {
    success: true,
    data: {
      clients: clientsRes.data || [],
      technicians: techsRes.data || [],
      frequencies: (freqsRes.data || []).sort((a: any, b: any) => (a.sort_order || 0) - (b.sort_order || 0)),
      serviceTypes: typesRes.data || [],
      routes: routesRes.data || [],
    },
  }
}
