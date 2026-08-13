"use server"

import { createClient } from "@/lib/supabase/server"
import { isAttendanceEnabled } from "@/lib/plan-features"
import type { PermissionRequest, PermissionType, PermissionStatus } from "@/types/attendance"
import { countBusinessDays } from "@/lib/chilean-holidays"

// ADMIN: Contar solicitudes de permiso/vacaciones pendientes
// (para badge en sidebar del admin -- mismo patron que
// getPendingStockRequestsCount en actions/stock-requests.ts)
export async function getPendingPermissionRequestsCount(): Promise<number> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return 0

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id, role")
    .eq("id", user.id)
    .single()

  if (!profile?.company_id) return 0
  if (!["company_admin", "global_admin"].includes(profile.role)) return 0

  const enabled = await isAttendanceEnabled(profile.company_id)
  if (!enabled) return 0

  const { count } = await supabase
    .from("permission_requests")
    .select("id", { count: "exact", head: true })
    .eq("company_id", profile.company_id)
    .eq("status", "pending")

  return count || 0
}

export async function createPermissionRequest(data: {
  permission_type: PermissionType
  permission_date?: string
  start_time?: string
  end_time?: string
  start_date?: string
  end_date?: string
  reason: string
}) {
  try {
    const supabase = await createClient()

    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) return { success: false, error: "No autenticado" }

    const { data: profile } = await supabase
      .from("user_profiles")
      .select("company_id")
      .eq("id", user.id)
      .single()

    if (!profile) return { success: false, error: "Perfil no encontrado" }

    if (profile.company_id) {
      const enabled = await isAttendanceEnabled(profile.company_id)
      if (!enabled) return { success: false, error: "Esta función no está disponible en tu plan actual" }
    }

    let totalDays = 0
    if (data.permission_type === "full_day" && data.start_date) {
      totalDays = 1
    } else if (data.permission_type === "vacation" && data.start_date && data.end_date) {
      totalDays = await countBusinessDays(data.start_date, data.end_date)
    } else if (data.permission_type === "half_day") {
      totalDays = 0.5
    }

    const { data: request, error } = await supabase
      .from("permission_requests")
      .insert({
        technician_id: user.id,
        company_id: profile.company_id,
        permission_type: data.permission_type,
        status: "pending",
        permission_date: data.permission_date || null,
        start_time: data.start_time || null,
        end_time: data.end_time || null,
        start_date: data.start_date || null,
        end_date: data.end_date || null,
        total_days: totalDays,
        reason: data.reason,
      })
      .select()
      .single()

    if (error) return { success: false, error: error.message }

    return { success: true, data: request as PermissionRequest }
  } catch {
    return { success: false, error: "Error al crear solicitud" }
  }
}

export async function getMyPermissionRequests() {
  try {
    const supabase = await createClient()

    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) return { success: false, error: "No autenticado" }

    const { data: requests, error } = await supabase
      .from("permission_requests")
      .select("*")
      .eq("technician_id", user.id)
      .order("created_at", { ascending: false })

    if (error) return { success: false, error: error.message }

    return { success: true, data: requests as PermissionRequest[] }
  } catch {
    return { success: false, error: "Error al obtener solicitudes" }
  }
}

export async function getCompanyPermissionRequests(status?: PermissionStatus) {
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

    let query = supabase
      .from("permission_requests")
      .select(`
        *,
        technician:technician_id (full_name),
        reviewer:approved_by (full_name)
      `)
      .eq("company_id", profile.company_id)

    if (status) {
      query = query.eq("status", status)
    }

    query = query.order("created_at", { ascending: false })

    const { data: requests, error } = await query

    if (error) return { success: false, error: error.message }

    return { success: true, data: requests as PermissionRequest[] }
  } catch {
    return { success: false, error: "Error al obtener solicitudes" }
  }
}

export async function reviewPermissionRequest(
  requestId: string,
  action: "approved" | "rejected",
  adminNotes?: string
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

    const { data: request, error: fetchError } = await supabase
      .from("permission_requests")
      .select("*")
      .eq("id", requestId)
      .eq("company_id", profile.company_id)
      .single()

    if (fetchError || !request) return { success: false, error: "Solicitud no encontrada" }
    if (request.status !== "pending") return { success: false, error: "Solicitud ya procesada" }

    const { error } = await supabase
      .from("permission_requests")
      .update({
        status: action,
        admin_notes: adminNotes || null,
        approved_by: user.id,
        reviewed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", requestId)

    if (error) return { success: false, error: error.message }

    return { success: true, message: `Solicitud ${action === "approved" ? "aprobada" : "rechazada"}` }
  } catch {
    return { success: false, error: "Error al procesar solicitud" }
  }
}

export async function cancelPermissionRequest(requestId: string) {
  try {
    const supabase = await createClient()

    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) return { success: false, error: "No autenticado" }

    const { data: request, error: fetchError } = await supabase
      .from("permission_requests")
      .select("technician_id, status")
      .eq("id", requestId)
      .single()

    if (fetchError || !request) return { success: false, error: "Solicitud no encontrada" }
    if (request.technician_id !== user.id) return { success: false, error: "Sin permisos" }
    if (request.status !== "pending") return { success: false, error: "Solo se pueden cancelar pendientes" }

    const { error } = await supabase
      .from("permission_requests")
      .update({ status: "rejected", updated_at: new Date().toISOString() })
      .eq("id", requestId)

    if (error) return { success: false, error: error.message }

    return { success: true, message: "Solicitud cancelada" }
  } catch {
    return { success: false, error: "Error al cancelar solicitud" }
  }
}
