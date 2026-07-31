"use server"

import { createClient } from "@/lib/supabase/server"

// =====================================================
// FRECUENCIAS DE SERVICIO
// =====================================================
export async function getServiceFrequencies() {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("service_frequencies")
    .select("id, name, code, description, default_interval_days, sort_order")
    .eq("is_active", true)
    .order("sort_order", { ascending: true })

  if (error) {
    console.error("Error fetching service frequencies:", error)
    return { success: false, data: [], error: error.message }
  }

  return { success: true, data: data || [] }
}

// =====================================================
// ESTADOS DE SERVICIO
// =====================================================
export async function getServiceStatuses() {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("service_statuses")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true })

  if (error) {
    console.error("Error fetching service statuses:", error)
    return { success: false, data: [], error: error.message }
  }

  return { success: true, data: data || [] }
}

// =====================================================
// ESTADOS DE CLIENTE
// =====================================================
export async function getClientStatuses() {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("client_statuses")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true })

  if (error) {
    console.error("Error fetching client statuses:", error)
    return { success: false, data: [], error: error.message }
  }

  return { success: true, data: data || [] }
}

// =====================================================
// UNIDADES DE MEDIDA
// =====================================================
export async function getUnitsOfMeasure() {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("units_of_measure")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true })

  if (error) {
    console.error("Error fetching units of measure:", error)
    return { success: false, data: [], error: error.message }
  }

  return { success: true, data: data || [] }
}

// =====================================================
// MÉTODOS DE PAGO
// =====================================================
export async function getPaymentMethods() {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("payment_methods")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true })

  if (error) {
    console.error("Error fetching payment methods:", error)
    return { success: false, data: [], error: error.message }
  }

  return { success: true, data: data || [] }
}

// =====================================================
// CONDICIONES DE PLAGAS
// =====================================================
export async function getPestConditions() {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("pest_conditions")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true })

  if (error) {
    console.error("Error fetching pest conditions:", error)
    return { success: false, data: [], error: error.message }
  }

  return { success: true, data: data || [] }
}

// =====================================================
// TIPOS DE DOCUMENTO
// =====================================================
export async function getDocumentTypes() {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("document_types")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true })

  if (error) {
    console.error("Error fetching document types:", error)
    return { success: false, data: [], error: error.message }
  }

  return { success: true, data: data || [] }
}

// =====================================================
// DÍAS DE LA SEMANA
// =====================================================
export async function getWeekDays() {
  const supabase = await createClient()

  const { data, error } = await supabase.from("week_days").select("*").order("iso_number", { ascending: true })

  if (error) {
    console.error("Error fetching week days:", error)
    return { success: false, data: [], error: error.message }
  }

  return { success: true, data: data || [] }
}

// =====================================================
// OBTENER TODA LA CONFIGURACIÓN DE UNA VEZ
// =====================================================
export async function getAllSystemConfig() {
  const [frequencies, serviceStatuses, clientStatuses, units, paymentMethods, pestConditions, documentTypes, weekDays] =
    await Promise.all([
      getServiceFrequencies(),
      getServiceStatuses(),
      getClientStatuses(),
      getUnitsOfMeasure(),
      getPaymentMethods(),
      getPestConditions(),
      getDocumentTypes(),
      getWeekDays(),
    ])

  return {
    frequencies,
    serviceStatuses,
    clientStatuses,
    units,
    paymentMethods,
    pestConditions,
    documentTypes,
    weekDays,
  }
}

// =====================================================
// CRUD PARA ADMINISTRAR CONFIGURACIONES
// =====================================================

export async function createServiceFrequency(data: {
  name: string
  code: string
  days_interval: number
  description?: string
}) {
  const supabase = await createClient()

  const { data: result, error } = await supabase
    .from("service_frequencies")
    .insert({
      ...data,
      sort_order: 99,
    })
    .select()
    .single()

  if (error) {
    console.error("Error creating service frequency:", error)
    return { success: false, error: error.message }
  }

  return { success: true, data: result }
}

export async function updateServiceFrequency(
  id: string,
  data: Partial<{
    name: string
    code: string
    days_interval: number
    description: string
    is_active: boolean
    sort_order: number
  }>,
) {
  const supabase = await createClient()

  const { error } = await supabase.from("service_frequencies").update(data).eq("id", id)

  if (error) {
    console.error("Error updating service frequency:", error)
    return { success: false, error: error.message }
  }

  return { success: true }
}

export async function deleteServiceFrequency(id: string) {
  const supabase = await createClient()

  const { error } = await supabase.from("service_frequencies").delete().eq("id", id)

  if (error) {
    console.error("Error deleting service frequency:", error)
    return { success: false, error: error.message }
  }

  return { success: true }
}
