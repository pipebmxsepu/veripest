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
  monday_start?: string | null
  monday_end?: string | null
  monday_lunch_start?: string | null
  monday_lunch_end?: string | null
  tuesday_start?: string | null
  tuesday_end?: string | null
  tuesday_lunch_start?: string | null
  tuesday_lunch_end?: string | null
  wednesday_start?: string | null
  wednesday_end?: string | null
  wednesday_lunch_start?: string | null
  wednesday_lunch_end?: string | null
  thursday_start?: string | null
  thursday_end?: string | null
  thursday_lunch_start?: string | null
  thursday_lunch_end?: string | null
  friday_start?: string | null
  friday_end?: string | null
  friday_lunch_start?: string | null
  friday_lunch_end?: string | null
  saturday_start?: string | null
  saturday_end?: string | null
  saturday_lunch_start?: string | null
  saturday_lunch_end?: string | null
  sunday_start?: string | null
  sunday_end?: string | null
  sunday_lunch_start?: string | null
  sunday_lunch_end?: string | null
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

    if (!profile || !["company_admin", "global_admin"].includes(profile.role)) {
      return { success: false, error: "Sin permisos" }
    }

    // El id del tecnico objetivo llega directo del cliente. Sin esta
    // verificacion, un company_admin podia sobrescribir el horario de un
    // tecnico de OTRA empresa pasando su id -- las policies RLS de
    // work_schedules solo validan la empresa de la fila que se escribe (que
    // este codigo siempre tageaba con la propia empresa del admin), nunca la
    // empresa real del technician_id recibido.
    const { data: targetTech } = await supabase
      .from("user_profiles")
      .select("company_id")
      .eq("id", data.technician_id)
      .eq("role", "technician")
      .single()

    if (!targetTech) return { success: false, error: "Técnico no encontrado" }
    if (profile.role !== "global_admin" && targetTech.company_id !== profile.company_id) {
      return { success: false, error: "Sin permisos" }
    }
    const targetCompanyId = targetTech.company_id

    const { data: existing } = await supabase
      .from("work_schedules")
      .select("id")
      .eq("technician_id", data.technician_id)
      .eq("is_active", true)
      .single()

    const scheduleData = {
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
      monday_start: data.monday_start ?? null,
      monday_end: data.monday_end ?? null,
      monday_lunch_start: data.monday_lunch_start ?? null,
      monday_lunch_end: data.monday_lunch_end ?? null,
      tuesday_start: data.tuesday_start ?? null,
      tuesday_end: data.tuesday_end ?? null,
      tuesday_lunch_start: data.tuesday_lunch_start ?? null,
      tuesday_lunch_end: data.tuesday_lunch_end ?? null,
      wednesday_start: data.wednesday_start ?? null,
      wednesday_end: data.wednesday_end ?? null,
      wednesday_lunch_start: data.wednesday_lunch_start ?? null,
      wednesday_lunch_end: data.wednesday_lunch_end ?? null,
      thursday_start: data.thursday_start ?? null,
      thursday_end: data.thursday_end ?? null,
      thursday_lunch_start: data.thursday_lunch_start ?? null,
      thursday_lunch_end: data.thursday_lunch_end ?? null,
      friday_start: data.friday_start ?? null,
      friday_end: data.friday_end ?? null,
      friday_lunch_start: data.friday_lunch_start ?? null,
      friday_lunch_end: data.friday_lunch_end ?? null,
      saturday_start: data.saturday_start ?? null,
      saturday_end: data.saturday_end ?? null,
      saturday_lunch_start: data.saturday_lunch_start ?? null,
      saturday_lunch_end: data.saturday_lunch_end ?? null,
      sunday_start: data.sunday_start ?? null,
      sunday_end: data.sunday_end ?? null,
      sunday_lunch_start: data.sunday_lunch_start ?? null,
      sunday_lunch_end: data.sunday_lunch_end ?? null,
      updated_at: new Date().toISOString(),
    }

    let result

    if (existing) {
      const { data: updated, error } = await supabase
        .from("work_schedules")
        .update(scheduleData)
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
          company_id: targetCompanyId,
          ...scheduleData,
          updated_at: undefined,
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
      .select("role, company_id")
      .eq("id", user.id)
      .single()

    if (!profile || !["company_admin", "global_admin"].includes(profile.role)) {
      return { success: false, error: "Sin permisos" }
    }

    let query = supabase
      .from("work_schedules")
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq("id", scheduleId)

    // Un company_admin solo puede desactivar horarios de su propia empresa.
    if (profile.role !== "global_admin") {
      query = query.eq("company_id", profile.company_id)
    }

    const { error } = await query

    if (error) return { success: false, error: error.message }

    return { success: true, message: "Horario eliminado" }
  } catch {
    return { success: false, error: "Error al eliminar horario" }
  }
}
