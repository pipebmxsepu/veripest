"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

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

export async function getDeviceTypes(companyId: string) {
  const { supabase, profile } = await getAuthedProfile()
  if (!profile?.company_id) throw new Error("No autenticado")

  const { data, error } = await supabase
    .from("device_types")
    .select("*")
    .eq("company_id", profile.company_id)
    .eq("is_active", true)
    .order("service_category", { ascending: true })

  if (error) throw error
  return data || []
}

export async function createDeviceType(deviceTypeData: {
  company_id: string
  name: string
  service_category: string
  icon_name?: string
  description?: string
}) {
  const { supabase, profile } = await getAuthedProfile()
  if (!profile?.company_id) throw new Error("No autenticado")

  const { data, error } = await supabase
    .from("device_types")
    .insert({ ...deviceTypeData, company_id: profile.company_id })
    .select()
    .single()

  if (error) throw error

  revalidatePath("/dashboard/clients/[id]/locations/[locationId]")
  return { success: true, data }
}

export async function updateDeviceType(
  deviceTypeId: string,
  updates: {
    name?: string
    service_category?: string
    icon_name?: string
    description?: string
  },
) {
  const { supabase, profile } = await getAuthedProfile()
  if (!profile?.company_id) throw new Error("No autenticado")

  const { data: existing } = await supabase
    .from("device_types")
    .select("id")
    .eq("id", deviceTypeId)
    .eq("company_id", profile.company_id)
    .single()
  if (!existing) throw new Error("No autorizado")

  const { data, error } = await supabase.from("device_types").update(updates).eq("id", deviceTypeId).select().single()

  if (error) throw error

  revalidatePath("/dashboard/clients/[id]/locations/[locationId]")
  return { success: true, data }
}

export async function deleteDeviceType(deviceTypeId: string) {
  const { supabase, profile } = await getAuthedProfile()
  if (!profile?.company_id) throw new Error("No autenticado")

  const { data: existing } = await supabase
    .from("device_types")
    .select("id")
    .eq("id", deviceTypeId)
    .eq("company_id", profile.company_id)
    .single()
  if (!existing) throw new Error("No autorizado")

  const { error } = await supabase.from("device_types").update({ is_active: false }).eq("id", deviceTypeId)

  if (error) throw error

  revalidatePath("/dashboard/clients/[id]/locations/[locationId]")
  return { success: true }
}
