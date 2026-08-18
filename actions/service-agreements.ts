"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

export interface ServiceAgreement {
  id: string
  client_id: string
  agreement_name: string
  start_date: string
  end_date?: string
  services_included: string[]
  frequency_description?: string
  monthly_value: number
  contract_pdf_url?: string
  is_active: boolean
  created_at: string
  updated_at: string
}

async function getAuthedProfile() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { supabase, profile: null }

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id, role")
    .eq("id", user.id)
    .single()

  return { supabase, profile }
}

async function assertClientInCompany(supabase: Awaited<ReturnType<typeof createClient>>, clientId: string, companyId: string) {
  const { data: client } = await supabase.from("clients").select("id").eq("id", clientId).eq("company_id", companyId).single()
  return !!client
}

async function assertAgreementInCompany(supabase: Awaited<ReturnType<typeof createClient>>, agreementId: string, companyId: string) {
  const { data: agreement } = await supabase
    .from("client_service_agreements")
    .select("id, client_id, clients!inner(company_id)")
    .eq("id", agreementId)
    .eq("clients.company_id", companyId)
    .single()
  return !!agreement
}

export async function getClientAgreements(clientId: string) {
  const { supabase, profile } = await getAuthedProfile()
  if (!profile?.company_id) return { success: false, error: "No autenticado" }

  const belongsToCompany = await assertClientInCompany(supabase, clientId, profile.company_id)
  if (!belongsToCompany) return { success: false, error: "No autorizado" }

  const { data, error } = await supabase
    .from("client_service_agreements")
    .select("*")
    .eq("client_id", clientId)
    .order("created_at", { ascending: false })

  if (error) {
    console.error("Error fetching agreements:", error)
    return { success: false, error: error.message }
  }

  return { success: true, data: data || [] }
}

export async function createServiceAgreement(agreement: Omit<ServiceAgreement, "id" | "created_at" | "updated_at">) {
  const { supabase, profile } = await getAuthedProfile()
  if (!profile?.company_id) return { success: false, error: "No autenticado" }

  const belongsToCompany = await assertClientInCompany(supabase, agreement.client_id, profile.company_id)
  if (!belongsToCompany) return { success: false, error: "No autorizado" }

  const { data, error } = await supabase
    .from("client_service_agreements")
    .insert(agreement)
    .select()
    .single()

  if (error) {
    console.error("Error creating agreement:", error)
    return { success: false, error: error.message }
  }

  revalidatePath("/dashboard/clients")
  return { success: true, data }
}

export async function updateServiceAgreement(
  agreementId: string,
  updates: Partial<ServiceAgreement>,
) {
  const { supabase, profile } = await getAuthedProfile()
  if (!profile?.company_id) return { success: false, error: "No autenticado" }

  const belongsToCompany = await assertAgreementInCompany(supabase, agreementId, profile.company_id)
  if (!belongsToCompany) return { success: false, error: "No autorizado" }

  const { error } = await supabase
    .from("client_service_agreements")
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq("id", agreementId)

  if (error) {
    console.error("Error updating agreement:", error)
    return { success: false, error: error.message }
  }

  revalidatePath("/dashboard/clients")
  return { success: true }
}

export async function deleteServiceAgreement(agreementId: string) {
  const { supabase, profile } = await getAuthedProfile()
  if (!profile?.company_id) return { success: false, error: "No autenticado" }

  const belongsToCompany = await assertAgreementInCompany(supabase, agreementId, profile.company_id)
  if (!belongsToCompany) return { success: false, error: "No autorizado" }

  const { error } = await supabase
    .from("client_service_agreements")
    .update({ is_active: false, updated_at: new Date().toISOString() })
    .eq("id", agreementId)

  if (error) {
    console.error("Error deleting agreement:", error)
    return { success: false, error: error.message }
  }

  revalidatePath("/dashboard/clients")
  return { success: true }
}
