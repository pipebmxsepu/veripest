"use server"

import { createClient as createSupabaseClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

export interface ClientType {
  id: string
  company_id: string
  type_name: string
  type_code: string
  description: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export async function getClientTypes() {
  try {
    const supabase = await createSupabaseClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) throw new Error("No autenticado")

    const { data: profile } = await supabase.from("user_profiles").select("company_id").eq("id", user.id).single()

    if (!profile?.company_id) throw new Error("Usuario sin empresa asignada")

    const { data, error } = await supabase
      .from("client_types")
      .select("*")
      .eq("company_id", profile.company_id)
      .eq("is_active", true)
      .order("type_name", { ascending: true })

    if (error) throw error

    return { success: true, data: data as ClientType[] }
  } catch (error) {
    console.error("Error in getClientTypes:", error)
    return { success: false, error: "Error al obtener tipos de cliente" }
  }
}

export async function createClientType(typeData: {
  type_name: string
  type_code: string
  description?: string
}) {
  try {
    const supabase = await createSupabaseClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) throw new Error("No autenticado")

    const { data: profile } = await supabase.from("user_profiles").select("company_id").eq("id", user.id).single()

    if (!profile?.company_id) throw new Error("Usuario sin empresa asignada")

    const { data, error } = await supabase
      .from("client_types")
      .insert({
        ...typeData,
        company_id: profile.company_id,
      })
      .select()
      .single()

    if (error) throw error

    revalidatePath("/dashboard/clients")
    return { success: true, data }
  } catch (error) {
    console.error("Error in createClientType:", error)
    return { success: false, error: "Error al crear tipo de cliente" }
  }
}

export async function updateClientType(id: string, typeData: Partial<ClientType>) {
  try {
    const supabase = await createSupabaseClient()

    const { data, error } = await supabase.from("client_types").update(typeData).eq("id", id).select().single()

    if (error) throw error

    revalidatePath("/dashboard/clients")
    return { success: true, data }
  } catch (error) {
    console.error("Error in updateClientType:", error)
    return { success: false, error: "Error al actualizar tipo de cliente" }
  }
}
