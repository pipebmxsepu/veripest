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

  // Campos obligatorios en la tabla (NOT NULL): si llegan vacios se ignoran
  // en vez de mandar null, para no romper la fila por un campo requerido
  // que el usuario borro por error -- el formulario ya los marca required,
  // esto es solo defensa en profundidad.
  const requiredFields = ["name", "contact_name", "contact_phone", "region", "city",
    "legal_representative", "legal_representative_rut"]

  // Campos opcionales (nullable): un valor vacio es una limpieza intencional
  // del campo y debe guardarse como null, no ignorarse -- de lo contrario un
  // campo ya lleno (ej. resolucion sanitaria) queda imposible de vaciar.
  const optionalFields = ["rut", "razon_social", "contact_email", "address", "website", "logo_url",
    "sanitary_resolution_number", "sanitary_resolution_authority", "sanitary_resolution_document_url",
    "technical_manager_name", "technical_manager_rut", "technical_manager_title", "technical_manager_signature_url"]

  for (const field of requiredFields) {
    const val = formData.get(field)
    if (val && typeof val === "string") {
      updates[field] = val.trim()
    }
  }

  for (const field of optionalFields) {
    const val = formData.get(field)
    if (typeof val === "string") {
      updates[field] = val.trim() || null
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
