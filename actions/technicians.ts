"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

export async function getTechnicianSpecialties(technicianId: string) {
  const supabase = await createClient()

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
  const supabase = await createClient()

  const { error } = await supabase.from("technician_specialties").insert(data)

  if (error) {
    return { success: false, error: error.message }
  }

  revalidatePath("/dashboard/technicians")
  return { success: true }
}

export async function deleteTechnicianSpecialty(specialtyId: string) {
  const supabase = await createClient()

  const { error } = await supabase.from("technician_specialties").delete().eq("id", specialtyId)

  if (error) {
    return { success: false, error: error.message }
  }

  revalidatePath("/dashboard/technicians")
  return { success: true }
}

export async function getTechnicianCertifications(technicianId: string) {
  const supabase = await createClient()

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
  const supabase = await createClient()

  const { error } = await supabase.from("technician_certifications").insert(data)

  if (error) {
    return { success: false, error: error.message }
  }

  revalidatePath("/dashboard/technicians")
  return { success: true }
}

export async function getTechnicianAvailability(technicianId: string) {
  const supabase = await createClient()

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
  const supabase = await createClient()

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
  const supabase = await createClient()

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
  const supabase = await createClient()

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
  const supabase = await createClient()

  const { error } = await supabase.from("technician_absences").update({ status }).eq("id", absenceId)

  if (error) {
    return { success: false, error: error.message }
  }

  revalidatePath("/dashboard/technicians")
  return { success: true }
}

export async function getTechnicianPerformance(technicianId: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("technician_performance")
    .select("*")
    .eq("technician_id", technicianId)
    .single()

  if (error && error.code !== "PGRST116") {
    return { success: false, error: error.message }
  }

  return { success: true, data: data || null }
}
