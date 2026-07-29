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

export async function getClientAgreements(clientId: string) {
  const supabase = await createClient()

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
  const supabase = await createClient()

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
  const supabase = await createClient()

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
  const supabase = await createClient()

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
