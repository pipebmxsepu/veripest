"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

// Función auxiliar para verificar permisos de admin global
async function checkGlobalAdminRole() {
  try {
    const supabase = await createClient()

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    if (userError || !user) {
      redirect("/login?message=Sesión expirada")
    }

    const { data: profile, error: profileError } = await supabase
      .from("user_profiles")
      .select("role")
      .eq("id", user.id)
      .single()

    if (profileError || !profile || profile.role !== "global_admin") {
      return { success: false, message: "No tienes permisos para realizar esta acción." }
    }

    return { success: true }
  } catch (error) {
    console.error("Error checking admin role:", error)
    return { success: false, message: "Error interno del servidor." }
  }
}

export async function getPlansPageData() {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) return { plans: [], companies: [], companiesWithSubscriptions: [] }

  try {
    const supabase = await createClient()

    const [plansResult, companiesResult, subscriptionsResult] = await Promise.all([
      supabase.from("plans").select("*").order("suggested_price", { ascending: true }),
      supabase.from("companies").select("id, name, contact_email, status, plan_id, trial_ends_at, created_at").order("name"),
      supabase.from("company_subscriptions").select("id, company_id, plan_id, monthly_price, next_billing_date, status").eq("status", "active"),
    ])

    const plansData = plansResult.data || []
    const companiesData = companiesResult.data || []
    const subscriptionsData = subscriptionsResult.data || []

    const subscribedCompanyIds = new Set(subscriptionsData.map((s) => s.company_id))
    const plansMap = new Map(plansData.map((p) => [p.id, p]))

    const enrichedCompanies = companiesData.map((company) => {
      const hasActiveSubscription = subscribedCompanyIds.has(company.id)
      let canBeSubscribed = false
      let statusMessage = ""
      if (hasActiveSubscription) { statusMessage = "Con suscripción"; canBeSubscribed = false }
      else if (company.status === "active") { statusMessage = "Sin suscripción"; canBeSubscribed = true }
      else if (company.status === "trial") { statusMessage = "En prueba"; canBeSubscribed = true }
      else if (company.status === "inactive") { statusMessage = "Inactiva"; canBeSubscribed = true }
      else { statusMessage = "No disponible"; canBeSubscribed = false }
      return { ...company, canBeSubscribed, statusMessage }
    })

    const companiesWithSubscriptions = companiesData
      .filter((c) => subscribedCompanyIds.has(c.id))
      .map((c) => {
        const sub = subscriptionsData.find((s) => s.company_id === c.id)
        const plan = sub?.plan_id ? plansMap.get(sub.plan_id) : null
        return {
          ...c, canBeSubscribed: false, statusMessage: "Con suscripción",
          subscription: sub ? { id: sub.id, plan_id: sub.plan_id, plan_name: plan?.name || "Desconocido", monthly_price: sub.monthly_price, next_billing_date: sub.next_billing_date, status: sub.status } : undefined,
        }
      })

    return { plans: plansData, companies: enrichedCompanies, companiesWithSubscriptions }
  } catch (error) {
    console.error("Error fetching plans page data:", error)
    return { plans: [], companies: [], companiesWithSubscriptions: [] }
  }
}

function optionalNumber(formData: FormData, field: string) {
  const value = formData.get(field)
  return typeof value === "string" && value.trim() !== "" ? Number(value) : null
}

function validSeatLimit(value: number | null) {
  return value === null || (Number.isSafeInteger(value) && value >= 0)
}

// CREAR PLAN
export async function createPlan(formData: FormData) {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return authCheck
  }

  try {
    const name = formData.get("name") as string
    const description = formData.get("description") as string
    const suggested_price = optionalNumber(formData, "suggested_price")
    const billing_cycle = formData.get("billing_cycle") as string
    const features = formData.get("features") as string
    const is_active = formData.get("is_active") === "true"
    const max_admins = optionalNumber(formData, "max_admins")
    const max_technicians = optionalNumber(formData, "max_technicians")

    if (!name || !billing_cycle) {
      return { success: false, message: "El nombre y el ciclo de facturación son obligatorios." }
    }

    if (suggested_price !== null && (!Number.isFinite(suggested_price) || suggested_price <= 0 || suggested_price > 99999999.99)) {
      return { success: false, message: "Ingresa un precio en CLP mayor a cero o déjalo vacío para cotizar." }
    }
    if (!validSeatLimit(max_admins) || !validSeatLimit(max_technicians)) {
      return { success: false, message: "Los cupos deben ser números enteros desde cero o quedar vacíos." }
    }

    const supabase = await createClient()

    // Verificar que no exista un plan con el mismo nombre
    const { data: existingPlan } = await supabase.from("plans").select("id").eq("name", name).single()

    if (existingPlan) {
      return { success: false, message: "Ya existe un plan con ese nombre. Elige un nombre diferente." }
    }

    // Procesar características (convertir string a array)
    let featuresArray: string[] = []
    if (features && features.trim()) {
      featuresArray = features
        .split("\n")
        .map((f) => f.trim())
        .filter((f) => f.length > 0)
    }

    // Construir limits
    const limits = { max_admins, max_technicians }

    const { data: plan, error } = await supabase
      .from("plans")
      .insert({
        name: name.trim(),
        description: description?.trim() || null,
        suggested_price,
        billing_cycle,
        features: featuresArray,
        limits,
        is_active,
      })
      .select()
      .single()

    if (error) {
      console.error("Error creating plan:", error)
      return { success: false, message: "Error al crear el plan: " + error.message }
    }

    revalidatePath("/admin/plans")

    return {
      success: true,
      message: `✅ Plan "${name}" creado exitosamente`,
      data: plan,
    }
  } catch (error) {
    console.error("Error in createPlan:", error)
    return { success: false, message: "Error inesperado al crear el plan." }
  }
}

// EDITAR PLAN
export async function updatePlan(formData: FormData) {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return authCheck
  }

  try {
    const plan_id = formData.get("plan_id") as string
    const name = formData.get("name") as string
    const description = formData.get("description") as string
    const suggested_price = optionalNumber(formData, "suggested_price")
    const billing_cycle = formData.get("billing_cycle") as string
    const features = formData.get("features") as string
    const is_active = formData.get("is_active") === "true"
    const max_admins = optionalNumber(formData, "max_admins")
    const max_technicians = optionalNumber(formData, "max_technicians")

    if (!plan_id || !name || !billing_cycle) {
      return { success: false, message: "Campos obligatorios faltantes." }
    }

    if (suggested_price !== null && (!Number.isFinite(suggested_price) || suggested_price <= 0 || suggested_price > 99999999.99)) {
      return { success: false, message: "Ingresa un precio en CLP mayor a cero o déjalo vacío para cotizar." }
    }
    if (!validSeatLimit(max_admins) || !validSeatLimit(max_technicians)) {
      return { success: false, message: "Los cupos deben ser números enteros desde cero o quedar vacíos." }
    }

    const supabase = await createClient()

    // Verificar que el plan existe
    const { data: currentPlan, error: fetchError } = await supabase
      .from("plans")
      .select("limits")
      .eq("id", plan_id)
      .single()

    if (fetchError || !currentPlan) {
      return { success: false, message: "Plan no encontrado." }
    }

    // Verificar que no exista otro plan con el mismo nombre (excepto el actual)
    const { data: existingPlan } = await supabase
      .from("plans")
      .select("id")
      .eq("name", name)
      .neq("id", plan_id)
      .single()

    if (existingPlan) {
      return { success: false, message: "Ya existe otro plan con ese nombre. Elige un nombre diferente." }
    }

    // Procesar características (convertir string a array)
    let featuresArray: string[] = []
    if (features && features.trim()) {
      featuresArray = features
        .split("\n")
        .map((f) => f.trim())
        .filter((f) => f.length > 0)
    }

    // Si se está desactivando el plan, verificar que no tenga suscripciones activas
    if (!is_active) {
      const { data: activeSubscriptions } = await supabase
        .from("company_subscriptions")
        .select("id")
        .eq("plan_id", plan_id)
        .eq("status", "active")
        .limit(1)

      if (activeSubscriptions && activeSubscriptions.length > 0) {
        return {
          success: false,
          message:
            "No se puede desactivar el plan porque tiene suscripciones activas. Cancela las suscripciones primero.",
        }
      }
    }

    // Construir limits
    const limits = { ...currentPlan.limits, max_admins, max_technicians }

    const { data: plan, error } = await supabase
      .from("plans")
      .update({
        name: name.trim(),
        description: description?.trim() || null,
        suggested_price,
        billing_cycle,
        features: featuresArray,
        limits,
        is_active,
      })
      .eq("id", plan_id)
      .select()
      .single()

    if (error) {
      console.error("Error updating plan:", error)
      return { success: false, message: "Error al actualizar el plan: " + error.message }
    }

    revalidatePath("/admin/plans")

    return {
      success: true,
      message: `✅ Plan "${name}" actualizado exitosamente`,
      data: plan,
    }
  } catch (error) {
    console.error("Error in updatePlan:", error)
    return { success: false, message: "Error inesperado al actualizar el plan." }
  }
}

// ELIMINAR PLAN
export async function deletePlan(formData: FormData) {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return authCheck
  }

  try {
    const plan_id = formData.get("plan_id") as string

    if (!plan_id) {
      return { success: false, message: "ID de plan requerido." }
    }

    const supabase = await createClient()

    // Verificar que el plan existe
    const { data: plan, error: fetchError } = await supabase.from("plans").select("name").eq("id", plan_id).single()

    if (fetchError || !plan) {
      return { success: false, message: "Plan no encontrado." }
    }

    // Verificar que no tenga suscripciones asociadas
    const { data: subscriptions } = await supabase
      .from("company_subscriptions")
      .select("id")
      .eq("plan_id", plan_id)
      .limit(1)

    if (subscriptions && subscriptions.length > 0) {
      return {
        success: false,
        message: "No se puede eliminar el plan porque tiene suscripciones asociadas. Desactiva el plan en su lugar.",
      }
    }

    // Verificar que no tenga empresas asignadas
    const { data: companies } = await supabase.from("companies").select("id").eq("plan_id", plan_id).limit(1)

    if (companies && companies.length > 0) {
      return {
        success: false,
        message: "No se puede eliminar el plan porque hay empresas asignadas a él. Reasigna las empresas primero.",
      }
    }

    const { error } = await supabase.from("plans").delete().eq("id", plan_id)

    if (error) {
      console.error("Error deleting plan:", error)
      return { success: false, message: "Error al eliminar el plan: " + error.message }
    }

    revalidatePath("/admin/plans")

    return {
      success: true,
      message: `✅ Plan "${plan.name}" eliminado permanentemente`,
    }
  } catch (error) {
    console.error("Error in deletePlan:", error)
    return { success: false, message: "Error inesperado al eliminar el plan." }
  }
}
