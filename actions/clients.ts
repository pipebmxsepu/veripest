"use server"

import { createClient as createSupabaseClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

export interface Client {
  id: string
  company_id: string
  client_name: string
  client_type: string | null
  client_rut: string | null
  legal_representative: string | null
  contact_person: string | null
  contact_email: string | null
  contact_phone: string | null
  contact_position: string | null
  address: string | null
  city: string | null
  region: string | null
  monthly_contract_value: number
  payment_terms_days: number
  payment_method: "transfer" | "check" | "cash" | "invoice" | null
  billing_email: string | null
  billing_currency: "UF" | "CLP" | null
  billing_amount: number | null
  requires_photos: boolean
  requires_detailed_reports: boolean
  is_public_entity: boolean
  is_active: boolean
  notes: string | null
  special_instructions: string | null
  fantasy_name: string | null
  service_frequency: string | null
  tax_address: string | null
  property_address: string | null
  corporate_email: string | null
  requester_name: string | null
  requester_email: string | null
  reminder_enabled: boolean
  reminder_days_before: number
  created_by: string | null
  created_at: string
  updated_at: string
  // Suma de client_service_agreements.monthly_value activos -- no es una
  // columna real, se calcula en getAllClients(). monthly_contract_value es
  // un campo manual que se llena solo al crear el cliente y nunca se
  // actualiza al crear/editar/eliminar Acuerdos de Servicio, asi que ya no
  // se usa para mostrar el "Valor Mensual" (quedaba desincronizado apenas
  // el cliente empezaba a usar Acuerdos).
  agreements_monthly_value?: number
}

export interface ClientStats {
  total_clients: number
  active_clients: number
  inactive_clients: number
  total_locations: number
  total_monthly_value: number
}

export async function getAllClients() {
  try {
    const supabase = await createSupabaseClient()

    const { data: clients, error } = await supabase
      .from("clients")
      .select("*")
      .order("created_at", { ascending: false })

    if (error) throw error

    const clientIds = (clients || []).map((c) => c.id)
    const agreementsByClient = new Map<string, number>()

    if (clientIds.length > 0) {
      const { data: agreements } = await supabase
        .from("client_service_agreements")
        .select("client_id, monthly_value")
        .in("client_id", clientIds)
        .eq("is_active", true)

      for (const a of agreements || []) {
        agreementsByClient.set(a.client_id, (agreementsByClient.get(a.client_id) || 0) + (a.monthly_value || 0))
      }
    }

    const clientsWithAgreements = (clients || []).map((c) => ({
      ...c,
      agreements_monthly_value: agreementsByClient.get(c.id) || 0,
    }))

    return { success: true, data: clientsWithAgreements as Client[] }
  } catch (error) {
    console.error("Error in getAllClients:", error)
    return { success: false, error: "Error al obtener clientes" }
  }
}

export async function getClientStats() {
  try {
    const supabase = await createSupabaseClient()

    const { data: clients, error: clientsError } = await supabase
      .from("clients")
      .select("id, is_active")

    if (clientsError) throw clientsError

    const { data: locations, error: locationsError } = await supabase
      .from("client_locations")
      .select("id")
      .eq("is_active", true)

    if (locationsError) throw locationsError

    const clientIds = (clients || []).map((c) => c.id)
    let totalAgreementsValue = 0

    if (clientIds.length > 0) {
      const { data: agreements } = await supabase
        .from("client_service_agreements")
        .select("monthly_value")
        .in("client_id", clientIds)
        .eq("is_active", true)

      totalAgreementsValue = (agreements || []).reduce((sum, a) => sum + (a.monthly_value || 0), 0)
    }

    const stats: ClientStats = {
      total_clients: clients?.length || 0,
      active_clients: clients?.filter((c) => c.is_active).length || 0,
      inactive_clients: clients?.filter((c) => !c.is_active).length || 0,
      total_locations: locations?.length || 0,
      total_monthly_value: totalAgreementsValue,
    }

    return { success: true, data: stats }
  } catch (error) {
    console.error("Error in getClientStats:", error)
    return { success: false, error: "Error al obtener estadísticas" }
  }
}

export async function createClient(clientData: Partial<Client>) {
  try {
    const supabase = await createSupabaseClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) throw new Error("No autenticado")

    const { data: profile } = await supabase.from("user_profiles").select("company_id").eq("id", user.id).single()

    if (!profile?.company_id) throw new Error("Usuario sin empresa asignada")

    const { data, error } = await supabase
      .from("clients")
      .insert({
        ...clientData,
        company_id: profile.company_id,
        created_by: user.id,
      })
      .select()
      .single()

    if (error) throw error

    revalidatePath("/dashboard/clients")
    return { success: true, data }
  } catch (error) {
    console.error("Error in createClient:", error)
    return { success: false, error: "Error al crear cliente" }
  }
}

export async function updateClient(id: string, clientData: Partial<Client>) {
  try {
    const supabase = await createSupabaseClient()

    const { data, error } = await supabase.from("clients").update(clientData).eq("id", id).select().single()

    if (error) throw error

    revalidatePath("/dashboard/clients")
    revalidatePath(`/dashboard/clients/${id}`)
    return { success: true, data }
  } catch (error) {
    console.error("Error in updateClient:", error)
    return { success: false, error: "Error al actualizar cliente" }
  }
}

// "Eliminar" un cliente ahora solo lo desactiva -- un borrado fisico
// arrastraba en cascada (ON DELETE CASCADE) todas sus sedes, servicios
// agendados y ejecutados, fotos, firmas, documentos y acuerdos, de forma
// irreversible. Se mantiene el nombre de la funcion por compatibilidad.
export async function deleteClient(id: string) {
  return toggleClientStatus(id, false)
}

export async function toggleClientStatus(id: string, isActive: boolean) {
  try {
    const supabase = await createSupabaseClient()

    const { data, error } = await supabase
      .from("clients")
      .update({ is_active: isActive })
      .eq("id", id)
      .select()
      .single()

    if (error) throw error

    revalidatePath("/dashboard/clients")
    return { success: true, data }
  } catch (error) {
    console.error("Error in toggleClientStatus:", error)
    return { success: false, error: "Error al cambiar estado del cliente" }
  }
}

export async function getClientById(id: string) {
  try {
    const supabase = await createSupabaseClient()

    const { data, error } = await supabase.from("clients").select("*").eq("id", id).single()

    if (error) throw error

    return { success: true, data: data as Client }
  } catch (error) {
    console.error("Error in getClientById:", error)
    return { success: false, error: "Error al obtener cliente" }
  }
}

export { getAllClients as getClients }

/**
 * Lightweight version for select/combobox — only returns id + name + minimal fields.
 * Filtered by company_id for performance.
 */
export async function getClientsForSelect() {
  try {
    const supabase = await createSupabaseClient()

    const { data: user } = await supabase.auth.getUser()
    if (!user.user) {
      console.error("getClientsForSelect: No authenticated user")
      return { success: false, error: "No autenticado" }
    }

    const { data: profile, error: profileError } = await supabase
      .from("user_profiles")
      .select("company_id, role")
      .eq("id", user.user.id)
      .single()

    if (profileError || !profile) {
      console.error("getClientsForSelect: Profile error:", profileError?.message)
      return { success: false, error: "Perfil no encontrado" }
    }

    console.log("getClientsForSelect: role=", profile.role, "company_id=", profile.company_id)

    let query = supabase
      .from("clients")
      .select("id, client_name, service_frequency, reminder_enabled, reminder_days_before")
      .eq("is_active", true)
      .order("client_name", { ascending: true })

    if (profile.role !== "global_admin") {
      query = query.eq("company_id", profile.company_id)
    }

    const { data: clients, error } = await query

    if (error) {
      console.error("getClientsForSelect: Query error:", error.message)
      throw error
    }

    console.log("getClientsForSelect: Found", clients?.length ?? 0, "clients")

    return { success: true, data: clients }
  } catch (error) {
    console.error("Error in getClientsForSelect:", error)
    return { success: false, error: "Error al obtener clientes" }
  }
}
