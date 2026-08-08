"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

export async function getMyCompanySettings() {
  const supabase = await createClient()

  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (userError || !user) {
    return { success: false, error: "No autenticado" }
  }

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id")
    .eq("id", user.id)
    .single()

  if (!profile?.company_id) {
    return { success: false, error: "Sin empresa asignada" }
  }

  const { data: company, error } = await supabase
    .from("companies")
    .select("*")
    .eq("id", profile.company_id)
    .single()

  if (error || !company) {
    return { success: false, error: "Empresa no encontrada" }
  }

  return { success: true, data: company }
}

export async function updateCompanySettings(formData: FormData) {
  const supabase = await createClient()

  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (userError || !user) {
    return { success: false, error: "No autenticado" }
  }

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id")
    .eq("id", user.id)
    .single()

  if (!profile?.company_id) {
    return { success: false, error: "Sin empresa asignada" }
  }

  const updates: Record<string, any> = {}

  const fields = ["name", "rut", "razon_social", "contact_name", "contact_phone",
    "contact_email", "region", "city", "address", "legal_representative",
    "legal_representative_rut", "website", "logo_url",
    "sanitary_resolution_number", "sanitary_resolution_authority",
    "technical_manager_name", "technical_manager_rut", "technical_manager_title"]

  for (const field of fields) {
    const val = formData.get(field)
    if (val && typeof val === "string") {
      updates[field] = val.trim()
    }
  }

  // Campo de fecha: distinto de los de texto porque un string vacio no es
  // una fecha valida para Postgres -- hay que mandar null explicito.
  const resolutionDate = formData.get("sanitary_resolution_date")
  if (typeof resolutionDate === "string") {
    updates.sanitary_resolution_date = resolutionDate.trim() || null
  }

  const { error } = await supabase
    .from("companies")
    .update(updates)
    .eq("id", profile.company_id)

  if (error) {
    console.error("Error updating company:", error)
    return { success: false, error: error.message }
  }

  revalidatePath("/dashboard/settings")
  return { success: true }
}
