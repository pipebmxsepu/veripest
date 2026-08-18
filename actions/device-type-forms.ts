"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

export interface CustomField {
  id: string
  device_type_id: string
  field_name: string
  field_label: string
  field_type: "text" | "number" | "select" | "multiselect" | "boolean" | "date"
  field_options: string[] | null
  is_required: boolean
  default_value: string | null
  display_order: number
  created_at: string
}

async function checkGlobalAdminRole() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { success: false, error: "No autenticado", supabase }

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id, role")
    .eq("id", user.id)
    .single()

  if (!profile?.company_id) return { success: false, error: "No se encontró la empresa", supabase }
  if (profile.role !== "global_admin") return { success: false, error: "No autorizado", supabase }

  return { success: true, supabase }
}

export async function getDeviceTypeCustomFields(deviceTypeId: string) {
  const auth = await checkGlobalAdminRole()
  if (!auth.success) return { success: false, error: auth.error }
  const supabase = auth.supabase

  const { data, error } = await supabase
    .from("device_type_custom_fields")
    .select("*")
    .eq("device_type_id", deviceTypeId)
    .order("display_order", { ascending: true })

  if (error) {
    console.error("Error fetching custom fields:", error)
    return { success: false, error: error.message }
  }

  return { success: true, data }
}

export async function createCustomField(data: {
  device_type_id: string
  field_name: string
  field_label: string
  field_type: "text" | "number" | "select" | "multiselect" | "boolean" | "date"
  field_options?: string[]
  is_required: boolean
  default_value?: string
  display_order: number
}) {
  const auth = await checkGlobalAdminRole()
  if (!auth.success) return { success: false, error: auth.error }
  const supabase = auth.supabase

  const { data: newField, error } = await supabase
    .from("device_type_custom_fields")
    .insert({
      device_type_id: data.device_type_id,
      field_name: data.field_name,
      field_label: data.field_label,
      field_type: data.field_type,
      field_options: data.field_options || null,
      is_required: data.is_required,
      default_value: data.default_value || null,
      display_order: data.display_order,
    })
    .select()
    .single()

  if (error) {
    console.error("Error creating custom field:", error)
    return { success: false, error: error.message }
  }

  revalidatePath("/admin/device-types")
  return { success: true, data: newField }
}

export async function updateCustomField(
  fieldId: string,
  data: {
    field_label?: string
    field_type?: "text" | "number" | "select" | "multiselect" | "boolean" | "date"
    field_options?: string[]
    is_required?: boolean
    default_value?: string
    display_order?: number
  },
) {
  const auth = await checkGlobalAdminRole()
  if (!auth.success) return { success: false, error: auth.error }
  const supabase = auth.supabase

  const { data: updatedField, error } = await supabase
    .from("device_type_custom_fields")
    .update(data)
    .eq("id", fieldId)
    .select()
    .single()

  if (error) {
    console.error("Error updating custom field:", error)
    return { success: false, error: error.message }
  }

  revalidatePath("/admin/device-types")
  return { success: true, data: updatedField }
}

export async function deleteCustomField(fieldId: string) {
  const auth = await checkGlobalAdminRole()
  if (!auth.success) return { success: false, error: auth.error }
  const supabase = auth.supabase

  const { error } = await supabase.from("device_type_custom_fields").delete().eq("id", fieldId)

  if (error) {
    console.error("Error deleting custom field:", error)
    return { success: false, error: error.message }
  }

  revalidatePath("/admin/device-types")
  return { success: true }
}

export async function createDeviceType(data: {
  name: string
  description: string | null
  service_category: string
}) {
  const auth = await checkGlobalAdminRole()
  if (!auth.success) return { success: false, error: auth.error }
  const supabase = auth.supabase

  const { data: newDeviceType, error } = await supabase
    .from("device_types")
    .insert({
      name: data.name,
      description: data.description,
      service_category: data.service_category,
      is_active: true,
    })
    .select()
    .single()

  if (error) {
    console.error("Error creating device type:", error)
    return { success: false, error: error.message }
  }

  revalidatePath("/admin/device-types")
  return { success: true, data: newDeviceType }
}

export async function getAllDeviceTypes() {
  const auth = await checkGlobalAdminRole()
  if (!auth.success) return { success: false, error: auth.error }
  const supabase = auth.supabase

  const { data, error } = await supabase
    .from("device_types")
    .select(
      `
      *,
      company:companies(id, name)
    `,
    )
    .order("service_category", { ascending: true })
    .order("name", { ascending: true })

  if (error) {
    console.error("Error fetching device types:", error)
    return { success: false, error: error.message }
  }

  return { success: true, data }
}
