"use server"

import { createClient } from "@/lib/supabase/server"
import { isAttendanceEnabled } from "@/lib/plan-features"
import type { ClockRecordType, TimeClockRecord, DailyAttendanceSummary } from "@/types/attendance"
import { calculateDailySummary, toChileDateString, chileDayRangeToUtc } from "@/lib/attendance-calculations"

export async function clockAction(
  recordType: ClockRecordType,
  latitude: number | null,
  longitude: number | null,
  gpsAccuracy: number | null
) {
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

    if (profile.company_id) {
      const enabled = await isAttendanceEnabled(profile.company_id)
      if (!enabled) return { success: false, error: "Esta función no está disponible en tu plan actual" }
    }

    const { data: record, error } = await supabase
      .from("time_clock_records")
      .insert({
        technician_id: user.id,
        company_id: profile.company_id,
        record_type: recordType,
        latitude,
        longitude,
        gps_accuracy_meters: gpsAccuracy,
        recorded_by: user.id,
      })
      .select()
      .single()

    if (error) return { success: false, error: error.message }

    return { success: true, data: record as TimeClockRecord }
  } catch {
    return { success: false, error: "Error al registrar marcación" }
  }
}

export async function getTodayClockRecords(technicianId?: string) {
  try {
    const supabase = await createClient()

    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) return { success: false, error: "No autenticado" }

    const today = toChileDateString(new Date().toISOString())
    const targetId = technicianId || user.id
    const { startUtc, endUtc } = chileDayRangeToUtc(today)

    const { data: records, error } = await supabase
      .from("time_clock_records")
      .select("*")
      .eq("technician_id", targetId)
      .gte("recorded_at", startUtc)
      .lte("recorded_at", endUtc)
      .order("recorded_at", { ascending: true })

    if (error) return { success: false, error: error.message }

    return { success: true, data: records as TimeClockRecord[] }
  } catch {
    return { success: false, error: "Error al obtener marcaciones" }
  }
}

export async function getTechnicianAttendance(technicianId: string, startDate: string, endDate: string) {
  try {
    const supabase = await createClient()

    const { data: records, error } = await supabase
      .from("time_clock_records")
      .select("*")
      .eq("technician_id", technicianId)
      .gte("recorded_at", chileDayRangeToUtc(startDate).startUtc)
      .lte("recorded_at", chileDayRangeToUtc(endDate).endUtc)
      .order("recorded_at", { ascending: true })

    if (error) return { success: false, error: error.message }

    const { data: schedule } = await supabase
      .from("work_schedules")
      .select("*")
      .eq("technician_id", technicianId)
      .eq("is_active", true)
      .single()

    const { data: permissions } = await supabase
      .from("permission_requests")
      .select("*")
      .eq("technician_id", technicianId)
      .eq("status", "approved")
      .lte("start_date", endDate)
      .gte("end_date", startDate)

    const summaries: DailyAttendanceSummary[] = []
    const current = new Date(startDate)
    const end = new Date(endDate)

    while (current <= end) {
      const dateStr = current.toISOString().split("T")[0]
      const dayRecords = (records || []).filter((r) => toChileDateString(r.recorded_at) === dateStr)

      const dayPermission = (permissions || []).find((p) => {
        if (p.permission_type === "half_day" && p.permission_date === dateStr) return true
        if (p.start_date && p.end_date && dateStr >= p.start_date && dateStr <= p.end_date) return true
        return false
      }) || null

      summaries.push(calculateDailySummary(dayRecords, schedule || null, dayPermission, dateStr))
      current.setDate(current.getDate() + 1)
    }

    return { success: true, data: summaries }
  } catch {
    return { success: false, error: "Error al obtener asistencia" }
  }
}

export async function getAllTechniciansAttendance(date: string) {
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
    if (!technicians) return { success: false, error: "No se encontraron técnicos" }

    const { startUtc, endUtc } = chileDayRangeToUtc(date)

    const { data: records } = await supabase
      .from("time_clock_records")
      .select("*")
      .in("technician_id", technicians.map((t) => t.id))
      .gte("recorded_at", startUtc)
      .lte("recorded_at", endUtc)

    const { data: permissions } = await supabase
      .from("permission_requests")
      .select("*")
      .in("technician_id", technicians.map((t) => t.id))
      .eq("status", "approved")
      .lte("start_date", date)
      .gte("end_date", date)

    // Antes se pasaba schedule=null para todos, asi que calculateDailySummary
    // caia siempre al horario por defecto 08:00-17:00 para calcular atrasos y
    // salidas anticipadas, sin importar el horario real configurado de cada
    // tecnico -- el reporte individual (getTechnicianAttendance, arriba) si lo
    // hacia bien, pero este dashboard general no.
    const { data: schedules } = await supabase
      .from("work_schedules")
      .select("*")
      .in("technician_id", technicians.map((t) => t.id))
      .eq("is_active", true)

    const summaries = technicians.map((tech) => {
      const techRecords = (records || []).filter((r) => r.technician_id === tech.id)
      const techPermission = (permissions || []).find((p) => p.technician_id === tech.id) || null
      const techSchedule = (schedules || []).find((s) => s.technician_id === tech.id) || null

      return {
        technician: tech,
        summary: calculateDailySummary(techRecords, techSchedule, techPermission, date),
      }
    })

    return { success: true, data: summaries }
  } catch {
    return { success: false, error: "Error al obtener asistencia" }
  }
}
