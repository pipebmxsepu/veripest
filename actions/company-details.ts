"use server"

import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"

export async function getCompanyDetails(companyId: string) {
  try {
    const supabase = await createClient()

    // Verificar autenticación
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    if (userError || !user) {
      redirect("/login?message=Sesión expirada. Por favor inicia sesión.")
    }

    // Verificar rol de global_admin
    const { data: profile, error: profileError } = await supabase
      .from("user_profiles")
      .select("role, company_id")
      .eq("id", user.id)
      .single()

    if (profileError || !profile || profile.role !== "global_admin") {
      return { success: false, message: "No tienes permisos para ver esta información." }
    }

    // Obtener información de la empresa
    const { data: company, error: companyError } = await supabase
      .from("companies")
      .select("*")
      .eq("id", companyId)
      .single()

    if (companyError || !company) {
      return { success: false, message: "Empresa no encontrada." }
    }

    // ✅ CORRECCIÓN: Usar el nombre correcto de la tabla: company_subscriptions
    const { data: subscriptionData, error: subscriptionError } = await supabase
      .from("company_subscriptions")
      .select("*")
      .eq("company_id", companyId)
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()

    console.log("Subscription query result:", subscriptionData, subscriptionError)

    let subscription = null
    if (subscriptionData && !subscriptionError) {
      // Si hay suscripción, obtener el plan completo
      const { data: planData, error: planError } = await supabase
        .from("plans")
        .select("*")
        .eq("id", subscriptionData.plan_id)
        .single()

      console.log("Plan query result:", planData, planError)

      if (planData && !planError) {
        subscription = {
          ...subscriptionData,
          plan: planData,
        }
      }
    }

    // Obtener facturas de la empresa
    const { data: invoices, error: invoicesError } = await supabase
      .from("invoices")
      .select(
        `
        id,
        invoice_number,
        amount,
        total_amount,
        status,
        issue_date,
        due_date,
        paid_date,
        period_start,
        period_end,
        sii_pdf_url,
        notes
      `,
      )
      .eq("company_id", companyId)
      .order("issue_date", { ascending: false })

    // Obtener estadísticas operativas
    const operationalStats = {
      total_technicians: 0,
      active_technicians: 0,
      total_certificates: 0,
      total_services: 0,
    }

    // Intentar obtener técnicos
    const { data: technicians } = await supabase
      .from("user_profiles")
      .select("id, role")
      .eq("company_id", companyId)
      .eq("role", "technician")

    if (technicians) {
      operationalStats.total_technicians = technicians.length
      operationalStats.active_technicians = technicians.length
    }

    // Intentar obtener certificados y servicios -- la tabla real es
    // scheduled_services (la tabla "services" es de un esquema anterior y
    // ya no existe, asi que esta consulta siempre volvia vacia en silencio).
    const { data: services } = await supabase
      .from("scheduled_services")
      .select("id, status")
      .eq("company_id", companyId)

    if (services) {
      operationalStats.total_services = services.length
      operationalStats.total_certificates = services.filter((s) => s.status === "completed").length
    }

    console.log("Final subscription data:", subscription)

    return {
      success: true,
      data: {
        company,
        subscription: subscription,
        invoices: invoices || [],
        operationalStats,
      },
    }
  } catch (error) {
    console.error("Error getting company details:", error)
    return { success: false, message: "Error al obtener los detalles de la empresa." }
  }
}

export async function toggleCompanyStatus(companyId: string, currentStatus: string) {
  try {
    const supabase = await createClient()

    // Verificar autenticación y permisos
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    if (userError || !user) {
      redirect("/login?message=Sesión expirada. Por favor inicia sesión.")
    }

    // Verificar rol de global_admin
    const { data: profile, error: profileError } = await supabase
      .from("user_profiles")
      .select("role, company_id")
      .eq("id", user.id)
      .single()

    if (profileError || !profile || profile.role !== "global_admin") {
      return { success: false, message: "No tienes permisos para realizar esta acción." }
    }

    // Determinar nuevo estado
    let newStatus: string
    if (currentStatus === "active") {
      newStatus = "inactive"
    } else if (currentStatus === "inactive") {
      newStatus = "active"
    } else if (currentStatus === "trial") {
      newStatus = "active"
    } else {
      newStatus = "active"
    }

    // Actualizar estado
    const { error: updateError } = await supabase
      .from("companies")
      .update({
        status: newStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", companyId)

    if (updateError) {
      console.error("Error updating company status:", updateError)
      return { success: false, message: "Error al actualizar el estado de la empresa." }
    }

    return {
      success: true,
      message: `Estado de la empresa actualizado a ${newStatus === "active" ? "Activo" : "Inactivo"}.`,
      newStatus,
    }
  } catch (error) {
    console.error("Error toggling company status:", error)
    return { success: false, message: "Error interno del servidor." }
  }
}
