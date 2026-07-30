"use server"

import { createClient } from "@/lib/supabase/server"
import type { AttendanceCorrection } from "@/types/attendance"

export async function createCorrection(
  recordId: string,
  correctedValue: string,
  reason: string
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

    if (!profile || profile.role !== "company_admin") {
      return { success: false, error: "Sin permisos" }
    }

    const { data: record, error: recordError } = await supabase
      .from("time_clock_records")
      .select("recorded_at, company_id")
      .eq("id", recordId)
      .single()

    if (recordError || !record) return { success: false, error: "Registro no encontrado" }
    if (record.company_id !== profile.company_id) return { success: false, error: "Sin permisos" }

    const { error: updateError } = await supabase
      .from("time_clock_records")
      .update({ recorded_at: correctedValue })
      .eq("id", recordId)

    if (updateError) return { success: false, error: updateError.message }

    const { error: correctionError } = await supabase
      .from("attendance_corrections")
      .insert({
        record_id: recordId,
        corrected_by: user.id,
        original_value: record.recorded_at,
        corrected_value: correctedValue,
        reason,
      })

    if (correctionError) return { success: false, error: correctionError.message }

    return { success: true, message: "Corrección registrada" }
  } catch {
    return { success: false, error: "Error al registrar corrección" }
  }
}

export async function getRecordsForCorrection(technicianId: string, date: string) {
  try {
    const supabase = await createClient()

    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) return { success: false, error: "No autenticado" }

    const { data: records, error } = await supabase
      .from("time_clock_records")
      .select(`
        *,
        corrections:attendance_corrections(*, corrector:corrected_by(full_name))
      `)
      .eq("technician_id", technicianId)
      .gte("recorded_at", `${date}T00:00:00`)
      .lte("recorded_at", `${date}T23:59:59`)
      .order("recorded_at", { ascending: true })

    if (error) return { success: false, error: error.message }

    return { success: true, data: records }
  } catch {
    return { success: false, error: "Error al obtener registros" }
  }
}
