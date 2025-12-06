"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

export async function getServiceTypes() {
  const supabase = await createClient()

  console.log("[v0] Getting service types...")

  const {
    data: { user },
  } = await supabase.auth.getUser()

  console.log("[v0] User:", user?.id)

  if (!user) {
    console.log("[v0] No user authenticated")
    return { success: false, error: "No autenticado" }
  }

  const { data: profile } = await supabase.from("user_profiles").select("company_id").eq("id", user.id).single()

  console.log("[v0] Profile:", profile)

  if (!profile) {
    console.log("[v0] No profile found")
    return { success: false, error: "Perfil no encontrado" }
  }

  console.log("[v0] Fetching service types for company:", profile.company_id)

  const { data, error } = await supabase
    .from("service_types")
    .select("*")
    .eq("company_id", profile.company_id)
    .eq("is_active", true)
    .order("category", { ascending: true })
    .order("name", { ascending: true })

  console.log("[v0] Service types result:", { data, error, count: data?.length })

  if (error) {
    console.error("[v0] Error fetching service types:", error)
    return { success: false, error: error.message }
  }

  return { success: true, data }
}

export async function createServiceAgreement(agreementData: {
  client_id: string
  agreement_name: string
  start_date: string
  services_included: string[]
  frequency_description?: string
  monthly_value?: number
}) {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return { success: false, error: "No autenticado" }
  }

  const { data, error } = await supabase
    .from("client_service_agreements")
    .insert({
      ...agreementData,
      is_active: true,
    })
    .select()
    .single()

  if (error) {
    console.error("Error creating service agreement:", error)
    return { success: false, error: error.message }
  }

  revalidatePath(`/dashboard/clients/${agreementData.client_id}`)
  return { success: true, data }
}
