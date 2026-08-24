"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

async function getAuthedProfile() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { supabase, profile: null }

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id, role")
    .eq("id", user.id)
    .single()

  return { supabase, profile }
}

async function assertTechnicianInCompany(
  supabase: Awaited<ReturnType<typeof createClient>>,
  technicianId: string,
  companyId: string,
) {
  const { data: technician } = await supabase
    .from("user_profiles")
    .select("id")
    .eq("id", technicianId)
    .eq("company_id", companyId)
    .single()
  return !!technician
}

export async function getTechnicianSpecialties(technicianId: string) {
  const { supabase, profile } = await getAuthedProfile()
  if (!profile?.company_id) return { success: false, error: "No autenticado" }

  const belongsToCompany = await assertTechnicianInCompany(supabase, technicianId, profile.company_id)
  if (!belongsToCompany) return { success: false, error: "No autorizado" }

  const { data, error } = await supabase
    .from("technician_specialties")
    .select("*")
    .eq("technician_id", technicianId)
    .order("created_at", { ascending: false })

  if (error) {
    return { success: false, error: error.message }
  }

  return { success: true, data: data || [] }
}

export async function addTechnicianSpecialty(data: {
  technician_id: string
  specialty_type: string
  level: string
  years_experience?: number
  notes?: string
}) {
  const { supabase, profile } = await getAuthedProfile()
  if (!profile?.company_id) return { success: false, error: "No autenticado" }

  const belongsToCompany = await assertTechnicianInCompany(supabase, data.technician_id, profile.company_id)
  if (!belongsToCompany) return { success: false, error: "No autorizado" }

  const { error } = await supabase.from("technician_specialties").insert(data)

  if (error) {
    return { success: false, error: error.message }
  }

  revalidatePath("/dashboard/technicians")
  return { success: true }
}

export async function deleteTechnicianSpecialty(specialtyId: string) {
  const { supabase, profile } = await getAuthedProfile()
  if (!profile?.company_id) return { success: false, error: "No autenticado" }

  const { data: specialty } = await supabase
    .from("technician_specialties")
    .select("id, technician_id")
    .eq("id", specialtyId)
    .single()
  if (!specialty) return { success: false, error: "No autorizado" }

  const belongsToCompany = await assertTechnicianInCompany(supabase, specialty.technician_id, profile.company_id)
  if (!belongsToCompany) return { success: false, error: "No autorizado" }

  const { error } = await supabase.from("technician_specialties").delete().eq("id", specialtyId)

  if (error) {
    return { success: false, error: error.message }
  }

  revalidatePath("/dashboard/technicians")
  return { success: true }
}

export async function getTechnicianCertifications(technicianId: string) {
  const { supabase, profile } = await getAuthedProfile()
  if (!profile?.company_id) return { success: false, error: "No autenticado" }

  const belongsToCompany = await assertTechnicianInCompany(supabase, technicianId, profile.company_id)
  if (!belongsToCompany) return { success: false, error: "No autorizado" }

  const { data, error } = await supabase
    .from("technician_certifications")
    .select("*")
    .eq("technician_id", technicianId)
    .order("issue_date", { ascending: false })

  if (error) {
    return { success: false, error: error.message }
  }

  return { success: true, data: data || [] }
}

export async function addTechnicianCertification(data: {
  technician_id: string
  name: string
  issuer: string
  issue_date: string
  expiry_date?: string
  certificate_number?: string
  file_url?: string
}) {
  const { supabase, profile } = await getAuthedProfile()
  if (!profile?.company_id) return { success: false, error: "No autenticado" }

  const belongsToCompany = await assertTechnicianInCompany(supabase, data.technician_id, profile.company_id)
  if (!belongsToCompany) return { success: false, error: "No autorizado" }

  const { error } = await supabase.from("technician_certifications").insert(data)

  if (error) {
    return { success: false, error: error.message }
  }

  revalidatePath("/dashboard/technicians")
  return { success: true }
}

export async function getTechnicianAvailability(technicianId: string) {
  const { supabase, profile } = await getAuthedProfile()
  if (!profile?.company_id) return { success: false, error: "No autenticado" }

  const belongsToCompany = await assertTechnicianInCompany(supabase, technicianId, profile.company_id)
  if (!belongsToCompany) return { success: false, error: "No autorizado" }

  const { data, error } = await supabase
    .from("technician_availability")
    .select("*")
    .eq("technician_id", technicianId)
    .order("day_of_week", { ascending: true })

  if (error) {
    return { success: false, error: error.message }
  }

  return { success: true, data: data || [] }
}

export async function updateTechnicianAvailability(data: {
  technician_id: string
  day_of_week: number
  is_available: boolean
  start_time?: string
  end_time?: string
  notes?: string
}) {
  const { supabase, profile } = await getAuthedProfile()
  if (!profile?.company_id) return { success: false, error: "No autenticado" }

  const belongsToCompany = await assertTechnicianInCompany(supabase, data.technician_id, profile.company_id)
  if (!belongsToCompany) return { success: false, error: "No autorizado" }

  // Upsert: actualizar si existe, insertar si no
  const { error } = await supabase.from("technician_availability").upsert(
    {
      ...data,
      updated_at: new Date().toISOString(),
    },
    {
      onConflict: "technician_id,day_of_week",
    },
  )

  if (error) {
    return { success: false, error: error.message }
  }

  revalidatePath("/dashboard/technicians")
  return { success: true }
}

export async function getTechnicianAbsences(technicianId: string) {
  const { supabase, profile } = await getAuthedProfile()
  if (!profile?.company_id) return { success: false, error: "No autenticado" }

  const belongsToCompany = await assertTechnicianInCompany(supabase, technicianId, profile.company_id)
  if (!belongsToCompany) return { success: false, error: "No autorizado" }

  const { data, error } = await supabase
    .from("technician_absences")
    .select("*")
    .eq("technician_id", technicianId)
    .order("start_date", { ascending: false })

  if (error) {
    return { success: false, error: error.message }
  }

  return { success: true, data: data || [] }
}

export async function addTechnicianAbsence(data: {
  technician_id: string
  start_date: string
  end_date: string
  reason: string
  notes?: string
}) {
  const { supabase, profile } = await getAuthedProfile()
  if (!profile?.company_id) return { success: false, error: "No autenticado" }

  const belongsToCompany = await assertTechnicianInCompany(supabase, data.technician_id, profile.company_id)
  if (!belongsToCompany) return { success: false, error: "No autorizado" }

  const { error } = await supabase.from("technician_absences").insert({
    ...data,
    status: "pending",
  })

  if (error) {
    return { success: false, error: error.message }
  }

  revalidatePath("/dashboard/technicians")
  return { success: true }
}

export async function updateAbsenceStatus(absenceId: string, status: "approved" | "rejected") {
  const { supabase, profile } = await getAuthedProfile()
  if (!profile?.company_id) return { success: false, error: "No autenticado" }
  if (profile.role !== "company_admin" && profile.role !== "global_admin") {
    return { success: false, error: "No autorizado" }
  }

  const { data: absence } = await supabase
    .from("technician_absences")
    .select("id, technician_id")
    .eq("id", absenceId)
    .single()
  if (!absence) return { success: false, error: "No autorizado" }

  const belongsToCompany = await assertTechnicianInCompany(supabase, absence.technician_id, profile.company_id)
  if (!belongsToCompany) return { success: false, error: "No autorizado" }

  const { error } = await supabase.from("technician_absences").update({ status }).eq("id", absenceId)

  if (error) {
    return { success: false, error: error.message }
  }

  revalidatePath("/dashboard/technicians")
  return { success: true }
}

// Calcula el desempeno directamente desde scheduled_services (todo el
// historico, no un periodo especifico) -- antes esta funcion leia de la
// tabla technician_performance, que tiene columnas completamente distintas
// a las que espera la UI (total_services_completed en vez de
// total_services, sin cancelled_services ni last_service_date en absoluto)
// y ademas guarda un bucket por mes via trigger, asi que un tecnico con
// servicios en varios meses tendria varias filas para un .single(). El
// resultado era que el tecnico aparecia con 0 servicios en RRHH aunque
// tuviera servicios completados reales.
export async function getTechnicianPerformance(technicianId: string) {
  const { supabase, profile } = await getAuthedProfile()
  if (!profile?.company_id) return { success: false, error: "No autenticado" }

  const belongsToCompany = await assertTechnicianInCompany(supabase, technicianId, profile.company_id)
  if (!belongsToCompany) return { success: false, error: "No autorizado" }

  // Credito completo por servicio asignado, no solo cuando es el tecnico
  // primario -- service_assigned_technicians es la fuente de verdad.
  const { data: assignedRows } = await supabase
    .from("service_assigned_technicians")
    .select("scheduled_service_id")
    .eq("technician_id", technicianId)
  const assignedServiceIds = (assignedRows || []).map((r) => r.scheduled_service_id)

  if (assignedServiceIds.length === 0) {
    return { success: true, data: null }
  }

  const { data: services, error } = await supabase
    .from("scheduled_services")
    .select("status, service_price, scheduled_date, started_at, completed_at")
    .in("id", assignedServiceIds)
    .eq("company_id", profile.company_id)

  if (error) {
    return { success: false, error: error.message }
  }

  if (!services || services.length === 0) {
    return { success: true, data: null }
  }

  const completed = services.filter((s) => s.status === "completed")
  const cancelled = services.filter((s) => s.status === "cancelled")

  const durations = completed
    .filter((s) => s.started_at && s.completed_at)
    .map((s) => (new Date(s.completed_at!).getTime() - new Date(s.started_at!).getTime()) / 60000)
    .filter((mins) => mins > 0)

  const lastServiceDate = completed
    .map((s) => s.scheduled_date)
    .filter(Boolean)
    .sort()
    .at(-1)

  return {
    success: true,
    data: {
      total_services: services.length,
      completed_services: completed.length,
      cancelled_services: cancelled.length,
      total_revenue: completed.reduce((sum, s) => sum + (Number(s.service_price) || 0), 0),
      average_service_time: durations.length > 0 ? durations.reduce((a, b) => a + b, 0) / durations.length : null,
      last_service_date: lastServiceDate || null,
      average_rating: null,
    },
  }
}
