"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"

export interface NotificationRecord {
  id: string
  type: string
  title: string
  body: string | null
  link: string | null
  readAt: string | null
  createdAt: string
}

// Crea una notificación para cada company_admin de la empresa -- es la
// audiencia de la campana por ahora (ver decisión: admin/supervisor, no
// técnicos ni global_admin). Se llama desde el punto donde ocurre el evento
// real (completar servicio, marcar pago, crear solicitud de stock), nunca
// calculada al leer.
export async function notifyCompanyAdmins(
  companyId: string,
  notification: { type: string; title: string; body?: string; link?: string },
) {
  const supabase = await createClient()

  // Usa el cliente admin (service role) para esta consulta: cuando quien
  // dispara el evento es un tecnico (solicitar stock, completar servicio),
  // las policies RLS de user_profiles no le permiten ver las filas de otros
  // usuarios -- ni siquiera las de los company_admin de su propia empresa.
  // Con el cliente normal, esa consulta volvia vacia y la funcion salia en
  // silencio sin crear ninguna notificacion, sin loggear error alguno.
  const adminClient = createAdminClient()
  const lookupClient = adminClient || supabase

  const { data: admins, error: adminsError } = await lookupClient
    .from("user_profiles")
    .select("id")
    .eq("company_id", companyId)
    .eq("role", "company_admin")

  if (adminsError) {
    console.error("[notifications] Error fetching company admins:", adminsError.message)
    return { success: false, error: adminsError.message }
  }

  if (!admins || admins.length === 0) return { success: true }

  const { error } = await supabase.from("notifications").insert(
    admins.map((a) => ({
      company_id: companyId,
      user_id: a.id,
      type: notification.type,
      title: notification.title,
      body: notification.body || null,
      link: notification.link || null,
    })),
  )

  if (error) {
    console.error("[notifications] Error creating notifications:", error.message)
    return { success: false, error: error.message }
  }

  return { success: true }
}

export async function getNotifications(limit = 30): Promise<{
  success: boolean
  data?: NotificationRecord[]
  error?: string
}> {
  const supabase = await createClient()
  const { data: userData } = await supabase.auth.getUser()
  if (!userData.user) return { success: false, error: "No autenticado" }

  const { data, error } = await supabase
    .from("notifications")
    .select("id, type, title, body, link, read_at, created_at")
    .eq("user_id", userData.user.id)
    .order("created_at", { ascending: false })
    .limit(limit)

  if (error) return { success: false, error: error.message }

  return {
    success: true,
    data: (data || []).map((n) => ({
      id: n.id,
      type: n.type,
      title: n.title,
      body: n.body,
      link: n.link,
      readAt: n.read_at,
      createdAt: n.created_at,
    })),
  }
}

export async function getUnreadNotificationCount(): Promise<number> {
  const supabase = await createClient()
  const { data: userData } = await supabase.auth.getUser()
  if (!userData.user) return 0

  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userData.user.id)
    .is("read_at", null)

  return count || 0
}

export async function markNotificationRead(notificationId: string) {
  const supabase = await createClient()
  const { data: userData } = await supabase.auth.getUser()
  if (!userData.user) return { success: false, error: "No autenticado" }

  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", notificationId)
    .eq("user_id", userData.user.id)

  if (error) return { success: false, error: error.message }
  revalidatePath("/dashboard")
  return { success: true }
}

export async function markAllNotificationsRead() {
  const supabase = await createClient()
  const { data: userData } = await supabase.auth.getUser()
  if (!userData.user) return { success: false, error: "No autenticado" }

  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", userData.user.id)
    .is("read_at", null)

  if (error) return { success: false, error: error.message }
  revalidatePath("/dashboard")
  return { success: true }
}
