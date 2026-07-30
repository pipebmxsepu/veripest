"use server"

import { createClient } from "@/lib/supabase/server"
import { isAttendanceEnabled } from "@/lib/plan-features"
import type { ClockRecordType, TimeClockRecord, DailyAttendanceSummary } from "@/types/attendance"
import { calculateDailySummary } from "@/lib/attendance-calculations"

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

    const today = new Date().toISOString().split("T")[0]
    const targetId = technicianId || user.id

    const { data: records, error } = await supabase
      .from("time_clock_records")
      .select("*")
      .eq("technician_id", targetId)
      .gte("recorded_at", `${today}T00:00:00`)
      .lte("recorded_at", `${today}T23:59:59`)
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
      .gte("recorded_at", `${startDate}T00:00:00`)
      .lte("recorded_at", `${endDate}T23:59:59`)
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
      const dayRecords = (records || []).filter((r) => {
        const recordDate = new Date(r.recorded_at).toISOString().split("T")[0]
        return recordDate === dateStr
      })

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

    const startOfDay = `${date}T00:00:00`
    const endOfDay = `${date}T23:59:59`

    const { data: records } = await supabase
      .from("time_clock_records")
      .select("*")
      .in("technician_id", technicians.map((t) => t.id))
      .gte("recorded_at", startOfDay)
      .lte("recorded_at", endOfDay)

    const { data: permissions } = await supabase
      .from("permission_requests")
      .select("*")
      .in("technician_id", technicians.map((t) => t.id))
      .eq("status", "approved")
      .lte("start_date", date)
      .gte("end_date", date)

    const summaries = technicians.map((tech) => {
      const techRecords = (records || []).filter((r) => r.technician_id === tech.id)
      const techPermission = (permissions || []).find((p) => p.technician_id === tech.id) || null

      return {
        technician: tech,
        summary: calculateDailySummary(techRecords, null, techPermission, date),
      }
    })

    return { success: true, data: summaries }
  } catch {
    return { success: false, error: "Error al obtener asistencia" }
  }
}
