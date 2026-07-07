"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

export async function getDeviceTypes(companyId: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("device_types")
    .select("*")
    .eq("company_id", companyId)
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
  const supabase = await createClient()

  const { data, error } = await supabase.from("device_types").insert(deviceTypeData).select().single()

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
  const supabase = await createClient()

  const { data, error } = await supabase.from("device_types").update(updates).eq("id", deviceTypeId).select().single()

  if (error) throw error

  revalidatePath("/dashboard/clients/[id]/locations/[locationId]")
  return { success: true, data }
}

export async function deleteDeviceType(deviceTypeId: string) {
  const supabase = await createClient()

  const { error } = await supabase.from("device_types").update({ is_active: false }).eq("id", deviceTypeId)

  if (error) throw error

  revalidatePath("/dashboard/clients/[id]/locations/[locationId]")
  return { success: true }
}
