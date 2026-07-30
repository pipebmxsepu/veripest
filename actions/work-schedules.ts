"use server"

import { createClient } from "@/lib/supabase/server"
import type { WorkSchedule } from "@/types/attendance"

export async function getTechnicianSchedule(technicianId: string) {
  try {
    const supabase = await createClient()

    const { data: schedule, error } = await supabase
      .from("work_schedules")
      .select("*")
      .eq("technician_id", technicianId)
      .eq("is_active", true)
      .single()

    if (error && error.code !== "PGRST116") return { success: false, error: error.message }

    return { success: true, data: schedule as WorkSchedule | null }
  } catch {
    return { success: false, error: "Error al obtener horario" }
  }
}

export async function getCompanySchedules() {
  try {
    const supabase = await createClient()

    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) return { success: false, error: "No autenticado" }

    const { data: profile } = await supabase
      .from("user_profiles")
      .select("company_id, role")
      .eq("id", user.id)
      .single()

    if (!profile) return { success: false, error: "Perfil no encontrado" }

    let techQuery = supabase
      .from("user_profiles")
      .select("id, full_name")
      .eq("role", "technician")
      .eq("is_active", true)

    if (profile.role !== "global_admin") {
      techQuery = techQuery.eq("company_id", profile.company_id)
    }

    const { data: technicians } = await techQuery
    if (!technicians) return { success: true, data: [] }

    const { data: schedules, error } = await supabase
      .from("work_schedules")
      .select("*")
      .in("technician_id", technicians.map((t) => t.id))

    if (error) return { success: false, error: error.message }

    const result = technicians.map((tech) => ({
      technician: tech,
      schedule: schedules?.find((s) => s.technician_id === tech.id) || null,
    }))

    return { success: true, data: result }
  } catch {
    return { success: false, error: "Error al obtener horarios" }
  }
}

export async function upsertWorkSchedule(data: {
  technician_id: string
  schedule_name?: string
  start_time: string
  end_time: string
  lunch_start: string
  lunch_end: string
  work_monday?: boolean
  work_tuesday?: boolean
  work_wednesday?: boolean
  work_thursday?: boolean
  work_friday?: boolean
  work_saturday?: boolean
  work_sunday?: boolean
}) {
  try {
    const supabase = await createClient()

    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) return { success: false, error: "No autenticado" }

    const { data: profile } = await supabase
      .from("user_profiles")
      .select("company_id, role")
      .eq("id", user.id)
      .single()

    if (!profile || profile.role !== "company_admin") {
      return { success: false, error: "Sin permisos" }
    }

    const { data: existing } = await supabase
      .from("work_schedules")
      .select("id")
      .eq("technician_id", data.technician_id)
      .eq("is_active", true)
      .single()

    let result

    if (existing) {
      const { data: updated, error } = await supabase
        .from("work_schedules")
        .update({
          schedule_name: data.schedule_name || "Horario estándar",
          start_time: data.start_time,
          end_time: data.end_time,
          lunch_start: data.lunch_start,
          lunch_end: data.lunch_end,
          work_monday: data.work_monday ?? true,
          work_tuesday: data.work_tuesday ?? true,
          work_wednesday: data.work_wednesday ?? true,
          work_thursday: data.work_thursday ?? true,
          work_friday: data.work_friday ?? true,
          work_saturday: data.work_saturday ?? false,
          work_sunday: data.work_sunday ?? false,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing.id)
        .select()
        .single()

      if (error) return { success: false, error: error.message }
      result = updated
    } else {
      const { data: created, error } = await supabase
        .from("work_schedules")
        .insert({
          technician_id: data.technician_id,
          company_id: profile.company_id,
          schedule_name: data.schedule_name || "Horario estándar",
          start_time: data.start_time,
          end_time: data.end_time,
          lunch_start: data.lunch_start,
          lunch_end: data.lunch_end,
          work_monday: data.work_monday ?? true,
          work_tuesday: data.work_tuesday ?? true,
          work_wednesday: data.work_wednesday ?? true,
          work_thursday: data.work_thursday ?? true,
          work_friday: data.work_friday ?? true,
          work_saturday: data.work_saturday ?? false,
          work_sunday: data.work_sunday ?? false,
        })
        .select()
        .single()

      if (error) return { success: false, error: error.message }
      result = created
    }

    return { success: true, data: result as WorkSchedule }
  } catch {
    return { success: false, error: "Error al guardar horario" }
  }
}

export async function deleteWorkSchedule(scheduleId: string) {
  try {
    const supabase = await createClient()

    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) return { success: false, error: "No autenticado" }

    const { data: profile } = await supabase
      .from("user_profiles")
      .select("role")
      .eq("id", user.id)
      .single()

    if (!profile || profile.role !== "company_admin") {
      return { success: false, error: "Sin permisos" }
    }

    const { error } = await supabase
      .from("work_schedules")
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq("id", scheduleId)

    if (error) return { success: false, error: error.message }

    return { success: true, message: "Horario eliminado" }
  } catch {
    return { success: false, error: "Error al eliminar horario" }
  }
}
