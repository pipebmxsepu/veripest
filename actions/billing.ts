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
      .select("role, company_id")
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

// FUNCIÓN PARA OBTENER DATOS DE FACTURACIÓN (mejorada con validaciones de estado y plan)
export async function getBillingData() {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return authCheck
  }

  try {
    const supabase = await createClient()

    // 1. Obtener suscripciones con información completa de empresa y plan
    const { data: subscriptionsData, error: subsError } = await supabase
      .from("company_subscriptions")
      .select(`
        id,
        monthly_price,
        yearly_price,
        discount_percentage,
        discount_reason,
        status,
        next_billing_date,
        notes,
        company_id,
        plan_id,
        start_date,
        end_date,
        created_at
      `)
      .order("created_at", { ascending: false })

    if (subsError) {
      console.error("Error fetching subscriptions:", subsError)
      return {
        success: false,
        message: "Error al cargar suscripciones",
        error: subsError.message,
      }
    }

    // 2. Obtener empresas con información completa incluyendo plan asignado
    const { data: companiesData, error: compError } = await supabase
      .from("companies")
      .select(`
        id, 
        name, 
        contact_email, 
        status, 
        plan_id,
        trial_ends_at,
        created_at
      `)
      .order("name")

    if (compError) {
      console.error("Error fetching companies:", compError)
      return {
        success: false,
        message: "Error al cargar empresas",
        error: compError.message,
      }
    }

    // 3. Obtener planes
    const { data: plansData, error: plansError } = await supabase
      .from("plans")
      .select("id, name, description, suggested_price, is_active")
      .eq("is_active", true)

    if (plansError) {
      console.error("Error fetching plans:", plansError)
      return {
        success: false,
        message: "Error al cargar planes",
        error: plansError.message,
      }
    }

    // 4. Obtener facturas con información completa
    const { data: invoicesData, error: invError } = await supabase
      .from("invoices")
      .select(`
        id,
        invoice_number,
        amount,
        tax_amount,
        total_amount,
        period_start,
        period_end,
        issue_date,
        due_date,
        paid_date,
        status,
        sii_pdf_url,
        sii_pdf_filename,
        notes,
        company_id,
        subscription_id
      `)
      .order("issue_date", { ascending: false })
      .limit(100)

    if (invError) {
      console.error("Error fetching invoices:", invError)
      return {
        success: false,
        message: "Error al cargar facturas",
        error: invError.message,
      }
    }

    // 5. Crear mapas para relaciones
    const companiesMap = new Map(companiesData?.map((c) => [c.id, c]) || [])
    const plansMap = new Map(plansData?.map((p) => [p.id, p]) || [])

    // 6. Enriquecer empresas con información de plan y validaciones
    const enrichedCompanies =
      companiesData?.map((company) => {
        const plan = company.plan_id ? plansMap.get(company.plan_id) : null
        const isTrialExpired = company.trial_ends_at ? new Date(company.trial_ends_at) < new Date() : false

        // Verificar si tiene suscripción activa
        const hasActiveSubscription =
          subscriptionsData?.some(
            (sub) =>
              sub.company_id === company.id &&
              sub.status === "active" &&
              (!sub.end_date || new Date(sub.end_date) > new Date()),
          ) || false

        // Determinar si la empresa puede ser facturada
        const canBeInvoiced = company.status === "active" && plan && plan.is_active && hasActiveSubscription

        return {
          ...company,
          plan,
          hasActiveSubscription,
          canBeInvoiced,
          isTrialExpired,
          validationMessage: !canBeInvoiced
            ? company.status !== "active"
              ? "La empresa debe estar en estado 'Activo' para poder facturar"
              : !plan
                ? "La empresa debe tener un plan asignado para poder facturar"
                : !plan.is_active
                  ? "El plan asignado debe estar activo para poder facturar"
                  : !hasActiveSubscription
                    ? "La empresa debe tener una suscripción activa para poder facturar"
                    : null
            : null,
        }
      }) || []

    // 7. Filtrar solo empresas que pueden ser facturadas para el dropdown
    const invoiceableCompanies = enrichedCompanies.filter((company) => company.canBeInvoiced)

    // 8. Enriquecer suscripciones con datos relacionados
    const enrichedSubscriptions =
      subscriptionsData?.map((sub) => {
        const company = companiesMap.get(sub.company_id)
        const plan = plansMap.get(sub.plan_id)

        // Check if subscription is currently valid (not expired)
        const isCurrentlyValid = sub.status === "active" && (!sub.end_date || new Date(sub.end_date) > new Date())

        return {
          ...sub,
          company: company || {
            id: sub.company_id,
            name: "Empresa no encontrada",
            contact_email: "N/A",
          },
          plan: plan || {
            name: "Plan no encontrado",
          },
          isActive: isCurrentlyValid,
        }
      }) || []

    // 9. Enriquecer facturas con datos de empresa
    const enrichedInvoices =
      invoicesData?.map((inv) => ({
        ...inv,
        company: companiesMap.get(inv.company_id) || {
          id: inv.company_id,
          name: "Empresa no encontrada",
        },
      })) || []

    // 10. Calcular métricas financieras detalladas
    const totalRevenue = enrichedInvoices
      .filter((inv) => inv.status === "paid")
      .reduce((sum, inv) => sum + inv.total_amount, 0)

    const pendingAmount = enrichedInvoices
      .filter((inv) => inv.status === "pending")
      .reduce((sum, inv) => sum + inv.total_amount, 0)

    const overdueAmount = enrichedInvoices
      .filter((inv) => {
        if (inv.status !== "pending") return false
        const dueDate = new Date(inv.due_date)
        const today = new Date()
        return dueDate < today
      })
      .reduce((sum, inv) => sum + inv.total_amount, 0)

    const monthlyRecurring = enrichedSubscriptions
      .filter((sub) => sub.isActive)
      .reduce((sum, sub) => sum + sub.monthly_price, 0)

    const paidInvoices = enrichedInvoices.filter((inv) => inv.status === "paid").length
    const pendingInvoices = enrichedInvoices.filter((inv) => inv.status === "pending").length
    const overdueInvoices = enrichedInvoices.filter((inv) => {
      if (inv.status !== "pending") return false
      const dueDate = new Date(inv.due_date)
      const today = new Date()
      return dueDate < today
    }).length

    const allSubscriptions = enrichedSubscriptions.length
    const activeSubscriptionsCount = enrichedSubscriptions.filter((sub) => sub.status === "active" && sub.isActive).length
    const pausedSubscriptionsCount = enrichedSubscriptions.filter((sub) => sub.status === "paused").length
    const cancelledSubscriptionsCount = enrichedSubscriptions.filter((sub) => sub.status === "cancelled").length

    const metrics = {
      totalRevenue,
      monthlyRecurring,
      totalInvoices: enrichedInvoices.length,
      paidInvoices,
      pendingInvoices,
      overdueInvoices,
      activeSubscriptions: activeSubscriptionsCount,
      pausedSubscriptions: pausedSubscriptionsCount,
      cancelledSubscriptions: cancelledSubscriptionsCount,
      allSubscriptions,
      pendingAmount,
      paidAmount: totalRevenue,
      overdueAmount,
      totalCompanies: enrichedCompanies.length,
      invoiceableCompanies: invoiceableCompanies.length,
      trialCompanies: enrichedCompanies.filter((c) => c.status === "trial").length,
    }

    return {
      success: true,
      data: {
        subscriptions: enrichedSubscriptions,
        invoices: enrichedInvoices,
        companies: enrichedCompanies,
        invoiceableCompanies: invoiceableCompanies,
        plans: plansData || [],
        metrics,
      },
    }
  } catch (error) {
    console.error("Error in getBillingData:", error)
    return {
      success: false,
      message: "Error inesperado al cargar datos de facturación",
      error: error instanceof Error ? error.message : "Error desconocido",
    }
  }
}

// ACTIVAR SUSCRIPCIÓN PARA UNA EMPRESA
export async function activateCompanySubscription(formData: FormData) {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return authCheck
  }

  try {
    const company_id = formData.get("company_id") as string
    const plan_id = formData.get("plan_id") as string
    const monthly_price = Number.parseFloat(formData.get("monthly_price") as string)
    const yearly_price = formData.get("yearly_price") ? Number.parseFloat(formData.get("yearly_price") as string) : null
    const discount_percentage = formData.get("discount_percentage")
      ? Number.parseFloat(formData.get("discount_percentage") as string)
      : 0
    const discount_reason = formData.get("discount_reason") as string
    const subscription_months = formData.get("subscription_months")
      ? Number.parseInt(formData.get("subscription_months") as string)
      : 12 // Por defecto 12 meses
    const notes = formData.get("notes") as string
    const replace_existing = formData.get("replace_existing") === "true"

    if (!company_id || !plan_id || !monthly_price) {
      return { success: false, message: "Todos los campos obligatorios deben ser completados." }
    }

    const supabase = await createClient()

    // ✅ VALIDACIÓN CRÍTICA: Verificar que la empresa existe y está ACTIVA
    const { data: company, error: companyError } = await supabase
      .from("companies")
      .select("name, status, plan_id")
      .eq("id", company_id)
      .single()

    if (companyError || !company) {
      return { success: false, message: "La empresa seleccionada no existe." }
    }

    // Auto-activate empresa si está en trial o inactive
    if (company.status !== "active") {
      const newStatus = company.status === "trial" ? "active" : "active"
      await supabase
        .from("companies")
        .update({ status: newStatus, trial_ends_at: null })
        .eq("id", company_id)
    }

    // Verificar que el plan existe y está activo
    const { data: plan, error: planError } = await supabase
      .from("plans")
      .select("name, is_active")
      .eq("id", plan_id)
      .single()

    if (planError || !plan) {
      return { success: false, message: "El plan seleccionado no existe." }
    }

    if (!plan.is_active) {
      return {
        success: false,
        message: "No se puede crear una suscripción con un plan inactivo. Selecciona un plan activo.",
      }
    }

    // Verificar si ya existe una suscripción activa para esta empresa
    const { data: existingSubscription } = await supabase
      .from("company_subscriptions")
      .select("id, status")
      .eq("company_id", company_id)
      .eq("status", "active")
      .single()

    if (existingSubscription) {
      if (!replace_existing) {
        return {
          success: false,
          message:
            "❌ La empresa ya tiene una suscripción activa. Cancela o pausa la suscripción actual antes de crear una nueva.",
        }
      }

      // "Cambiar Plan" (replace_existing=true): la suscripcion activa actual
      // se marca cancelada antes de crear la nueva -- sin esto, el dialogo de
      // Cambiar Plan siempre fallaba con el mensaje de arriba, porque
      // cualquier empresa a la que tuviera sentido cambiarle el plan, por
      // definicion, ya tenia una suscripcion activa.
      const { error: cancelError } = await supabase
        .from("company_subscriptions")
        .update({ status: "cancelled" })
        .eq("id", existingSubscription.id)

      if (cancelError) {
        console.error("Error cancelling previous subscription:", cancelError)
        return { success: false, message: "Error al reemplazar la suscripción anterior: " + cancelError.message }
      }
    }

    // Calcular fechas
    const start_date = new Date()
    const end_date = new Date()
    end_date.setMonth(end_date.getMonth() + subscription_months)

    const next_billing_date = new Date(start_date)
    next_billing_date.setMonth(next_billing_date.getMonth() + 1)

    // Crear la suscripción
    const { data: subscription, error: subscriptionError } = await supabase
      .from("company_subscriptions")
      .insert({
        company_id,
        plan_id,
        monthly_price,
        yearly_price,
        discount_percentage,
        discount_reason: discount_reason || null,
        start_date: start_date.toISOString().split("T")[0],
        end_date: end_date.toISOString().split("T")[0],
        next_billing_date: next_billing_date.toISOString().split("T")[0],
        status: "active",
        notes: notes || null,
      })
      .select()
      .single()

    if (subscriptionError) {
      console.error("Error creating subscription:", subscriptionError)
      return { success: false, message: "Error al crear la suscripción: " + subscriptionError.message }
    }

    // Actualizar el plan_id en la empresa si es diferente
    if (company.plan_id !== plan_id) {
      const { error: companyUpdateError } = await supabase
        .from("companies")
        .update({
          plan_id: plan_id,
        })
        .eq("id", company_id)

      if (companyUpdateError) {
        console.error("Error updating company plan:", companyUpdateError)
        // No fallar la operación si solo falla la actualización del plan
      }
    }

    revalidatePath("/admin/billing")
    revalidatePath("/admin/companies")
    revalidatePath("/admin/plans")

    // Enviar email de bienvenida solo cuando se activa una suscripcion nueva
    // -- un cambio de plan (replace_existing) no es un alta nueva, no
    // corresponde reenviar el correo de "Bienvenido a VeriPest".
    if (!replace_existing) {
      try {
        const { data: fullCompany } = await supabase
          .from("companies")
          .select("name, contact_email, contact_name")
          .eq("id", company_id)
          .single()

        if (fullCompany?.contact_email) {
          const { sendEmail, buildWelcomeEmail } = await import("@/lib/email")
          await sendEmail({
            to: fullCompany.contact_email,
            subject: "Bienvenido a VeriPest",
            html: buildWelcomeEmail({
              companyName: fullCompany.name,
              planName: plan.name,
              contactName: fullCompany.contact_name || "Administrador",
              adminUrl: `${process.env.NEXT_PUBLIC_APP_URL || "https://veripest.cl"}/login`,
            }),
          })
        }
      } catch {
        // No fallar la operación si el email falla
      }
    }

    // Audit trail
    try {
      const { auditSubscriptionActivated } = await import("@/lib/audit")
      await auditSubscriptionActivated(subscription.id, company_id, plan.name)
    } catch {}

    return {
      success: true,
      message: replace_existing
        ? `✅ Plan de ${company.name} cambiado a "${plan.name}" exitosamente.`
        : `🎉 Suscripción activada exitosamente para ${company.name}. La empresa ahora tiene una suscripción activa y puede ser facturada.`,
      data: {
        subscription,
        company_updated: true,
      },
    }
  } catch (error) {
    console.error("Error in activateCompanySubscription:", error)
    return { success: false, message: "Error inesperado al activar la suscripción." }
  }
}

// CREAR SUSCRIPCIÓN (con validaciones mejoradas)
export async function createCompanySubscription(formData: FormData) {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return authCheck
  }

  try {
    const company_id = formData.get("company_id") as string
    const plan_id = formData.get("plan_id") as string
    const monthly_price = Number.parseFloat(formData.get("monthly_price") as string)
    const yearly_price = formData.get("yearly_price") ? Number.parseFloat(formData.get("yearly_price") as string) : null
    const discount_percentage = formData.get("discount_percentage")
      ? Number.parseFloat(formData.get("discount_percentage") as string)
      : 0
    const discount_reason = formData.get("discount_reason") as string
    const start_date = formData.get("start_date") as string
    const notes = formData.get("notes") as string

    if (!company_id || !plan_id || !monthly_price || !start_date) {
      return { success: false, message: "Todos los campos obligatorios deben ser completados." }
    }

    const supabase = await createClient()

    // Verificar que la empresa existe y está en estado activo
    const { data: company, error: companyError } = await supabase
      .from("companies")
      .select("name, status, plan_id")
      .eq("id", company_id)
      .single()

    if (companyError || !company) {
      return { success: false, message: "La empresa seleccionada no existe." }
    }

    if (company.status !== "active") {
      return {
        success: false,
        message:
          "No se puede crear una suscripción para una empresa que no está en estado 'Activo'. La empresa debe estar activa para generar suscripciones.",
      }
    }

    // Verificar que el plan existe y está activo
    const { data: plan, error: planError } = await supabase
      .from("plans")
      .select("name, is_active")
      .eq("id", plan_id)
      .single()

    if (planError || !plan) {
      return { success: false, message: "El plan seleccionado no existe." }
    }

    if (!plan.is_active) {
      return {
        success: false,
        message: "No se puede crear una suscripción con un plan inactivo. Selecciona un plan activo.",
      }
    }

    // Verificar si ya existe una suscripción activa para esta empresa
    const { data: existingSubscription } = await supabase
      .from("company_subscriptions")
      .select("id")
      .eq("company_id", company_id)
      .eq("status", "active")
      .single()

    if (existingSubscription) {
      return {
        success: false,
        message: "La empresa ya tiene una suscripción activa. Cancela la suscripción actual antes de crear una nueva.",
      }
    }

    // Calcular próxima fecha de facturación (1 mes después del start_date)
    const nextBillingDate = new Date(start_date)
    nextBillingDate.setMonth(nextBillingDate.getMonth() + 1)

    const { data: subscription, error } = await supabase
      .from("company_subscriptions")
      .insert({
        company_id,
        plan_id,
        monthly_price,
        yearly_price,
        discount_percentage,
        discount_reason: discount_reason || null,
        start_date,
        next_billing_date: nextBillingDate.toISOString().split("T")[0],
        status: "active",
        notes: notes || null,
      })
      .select("id")
      .single()

    if (error) {
      console.error("Error creating subscription:", error)
      return { success: false, message: "Error al crear la suscripción: " + error.message }
    }

    // Actualizar el plan_id en la empresa si no lo tiene
    if (!company.plan_id) {
      await supabase.from("companies").update({ plan_id }).eq("id", company_id)
    }

    revalidatePath("/admin/billing")

    return {
      success: true,
      message: `Suscripción creada exitosamente para ${company.name}`,
      data: subscription,
    }
  } catch (error) {
    console.error("Error in createCompanySubscription:", error)
    return { success: false, message: "Error inesperado al crear la suscripción." }
  }
}

// EDITAR SUSCRIPCIÓN
export async function updateCompanySubscription(formData: FormData) {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return authCheck
  }

  try {
    const subscription_id = formData.get("subscription_id") as string
    const monthly_price = Number.parseFloat(formData.get("monthly_price") as string)
    const yearly_price = formData.get("yearly_price") ? Number.parseFloat(formData.get("yearly_price") as string) : null
    const discount_percentage = formData.get("discount_percentage")
      ? Number.parseFloat(formData.get("discount_percentage") as string)
      : 0
    const discount_reason = formData.get("discount_reason") as string
    const status = formData.get("status") as string
    const notes = formData.get("notes") as string

    if (!subscription_id || !monthly_price) {
      return { success: false, message: "Campos obligatorios faltantes." }
    }

    const supabase = await createClient()

    // Obtener información actual de la suscripción
    const { data: currentSub, error: fetchError } = await supabase
      .from("company_subscriptions")
      .select(`
        id,
        company_id,
        status
      `)
      .eq("id", subscription_id)
      .single()

    if (fetchError || !currentSub) {
      return { success: false, message: "Suscripción no encontrada." }
    }

    // Obtener nombre de la empresa
    const { data: company } = await supabase.from("companies").select("name").eq("id", currentSub.company_id).single()

    const { data: subscription, error } = await supabase
      .from("company_subscriptions")
      .update({
        monthly_price,
        yearly_price,
        discount_percentage,
        discount_reason: discount_reason || null,
        status,
        notes: notes || null,
      })
      .eq("id", subscription_id)
      .select()
      .single()

    if (error) {
      console.error("Error updating subscription:", error)
      return { success: false, message: "Error al actualizar la suscripción: " + error.message }
    }

    // Si se cancela la suscripción, limpiar plan_id de la empresa (no cambiar estado a trial)
    if (currentSub.status === "active" && status === "cancelled") {
      // Verificar si la empresa tiene otras suscripciones activas
      const { data: otherActiveSubscriptions } = await supabase
        .from("company_subscriptions")
        .select("id")
        .eq("company_id", currentSub.company_id)
        .eq("status", "active")
        .neq("id", subscription_id)

      // Si no tiene otras suscripciones activas, limpiar plan_id (empresa queda activa sin suscripción)
      if (!otherActiveSubscriptions || otherActiveSubscriptions.length === 0) {
        await supabase
          .from("companies")
          .update({ plan_id: null })
          .eq("id", currentSub.company_id)
      }
    }

    revalidatePath("/admin/billing")
    revalidatePath("/admin/companies")

    const companyName = company?.name || "empresa desconocida"
    return {
      success: true,
      message: `Suscripción de ${companyName} actualizada exitosamente`,
      data: subscription,
    }
  } catch (error) {
    console.error("Error in updateCompanySubscription:", error)
    return { success: false, message: "Error inesperado al actualizar la suscripción." }
  }
}

// ELIMINAR SUSCRIPCIÓN
export async function deleteCompanySubscription(formData: FormData) {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return authCheck
  }

  try {
    const subscription_id = formData.get("subscription_id") as string

    if (!subscription_id) {
      return { success: false, message: "ID de suscripción requerido." }
    }

    const supabase = await createClient()

    // Obtener información de la suscripción antes de eliminarla
    const { data: subscription, error: fetchError } = await supabase
      .from("company_subscriptions")
      .select(`
        id,
        monthly_price,
        company_id
      `)
      .eq("id", subscription_id)
      .single()

    if (fetchError || !subscription) {
      return { success: false, message: "Suscripción no encontrada." }
    }

    // Obtener nombre de la empresa
    const { data: company } = await supabase.from("companies").select("name").eq("id", subscription.company_id).single()

    // Verificar si hay facturas asociadas
    const { data: invoices } = await supabase
      .from("invoices")
      .select("id")
      .eq("subscription_id", subscription_id)
      .limit(1)

    if (invoices && invoices.length > 0) {
      return {
        success: false,
        message:
          "No se puede eliminar la suscripción porque tiene facturas asociadas. Cambia el estado a 'inactiva' en su lugar.",
      }
    }

    const { error } = await supabase.from("company_subscriptions").delete().eq("id", subscription_id)

    if (error) {
      console.error("Error deleting subscription:", error)
      return { success: false, message: "Error al eliminar la suscripción: " + error.message }
    }

    revalidatePath("/admin/billing")

    const companyName = company?.name || "empresa desconocida"
    return {
      success: true,
      message: `Suscripción de ${companyName} eliminada permanentemente`,
    }
  } catch (error) {
    console.error("Error in deleteCompanySubscription:", error)
    return { success: false, message: "Error inesperado al eliminar la suscripción." }
  }
}

// CREAR FACTURA (con validaciones completas de estado y plan)
export async function createInvoice(formData: FormData) {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return authCheck
  }

  try {
    const company_id = formData.get("company_id") as string
    const subscription_id = (formData.get("subscription_id") as string) || null
    const invoice_number = formData.get("invoice_number") as string
    const amount = Number.parseFloat(formData.get("amount") as string)
    const tax_amount = formData.get("tax_amount") ? Number.parseFloat(formData.get("tax_amount") as string) : 0
    const period_start = formData.get("period_start") as string
    const period_end = formData.get("period_end") as string
    const issue_date = formData.get("issue_date") as string
    const notes = formData.get("notes") as string
    const pdf_file = formData.get("pdf_file") as File | null

    // Validaciones básicas
    if (!company_id || !amount || !period_start || !period_end || !issue_date) {
      return { success: false, message: "Todos los campos obligatorios deben ser completados." }
    }

    if (amount <= 0) {
      return { success: false, message: "El monto debe ser mayor a cero." }
    }

    const supabase = await createClient()

    // VALIDACIÓN CRÍTICA: Verificar estado de empresa y plan
    const { data: company, error: companyError } = await supabase
      .from("companies")
      .select(`
        name, 
        contact_email, 
        status, 
        plan_id,
        trial_ends_at
      `)
      .eq("id", company_id)
      .single()

    if (companyError || !company) {
      return { success: false, message: "Empresa no encontrada." }
    }

    // Validar estado de la empresa
    if (company.status !== "active") {
      return {
        success: false,
        message:
          "❌ No es posible generar una factura porque la empresa está en periodo de prueba o no tiene un estado activo. Solo se pueden facturar empresas con estado 'Activo'.",
      }
    }

    // Validar que la empresa tenga un plan asignado
    if (!company.plan_id) {
      return {
        success: false,
        message:
          "❌ No es posible generar una factura porque la empresa no tiene un plan asignado. Asigna un plan a la empresa antes de facturar.",
      }
    }

    // Verificar que el plan existe y está activo
    const { data: plan, error: planError } = await supabase
      .from("plans")
      .select("name, is_active")
      .eq("id", company.plan_id)
      .single()

    if (planError || !plan) {
      return {
        success: false,
        message: "❌ No es posible generar una factura porque el plan asignado a la empresa no existe o no es válido.",
      }
    }

    if (!plan.is_active) {
      return {
        success: false,
        message:
          "❌ No es posible generar una factura porque el plan asignado a la empresa está inactivo. Activa el plan o asigna un plan activo.",
      }
    }

    // Verificar que la empresa tiene una suscripción activa
    const { data: activeSubscription } = await supabase
      .from("company_subscriptions")
      .select("id, status, end_date")
      .eq("company_id", company_id)
      .eq("status", "active")
      .single()

    if (!activeSubscription) {
      return {
        success: false,
        message:
          "❌ No es posible generar una factura porque la empresa no tiene una suscripción activa. Activa una suscripción antes de facturar.",
      }
    }

    // Verificar si la suscripción está vencida
    if (activeSubscription.end_date && new Date(activeSubscription.end_date) < new Date()) {
      return {
        success: false,
        message:
          "❌ No es posible generar una factura porque la suscripción está vencida. Renueva la suscripción antes de facturar.",
      }
    }

    // Si hay subscription_id específico, verificar que coincida con la suscripción activa
    if (subscription_id && subscription_id !== activeSubscription.id) {
      const { data: specificSubscription, error: subError } = await supabase
        .from("company_subscriptions")
        .select("status, end_date")
        .eq("id", subscription_id)
        .eq("company_id", company_id)
        .single()

      if (subError || !specificSubscription) {
        return {
          success: false,
          message: "La suscripción seleccionada no existe o no pertenece a esta empresa.",
        }
      }

      if (specificSubscription.status !== "active") {
        return {
          success: false,
          message: "No se puede facturar una suscripción inactiva. La suscripción debe estar activa.",
        }
      }

      // Verificar si la suscripción específica está vencida
      if (specificSubscription.end_date && new Date(specificSubscription.end_date) < new Date()) {
        return {
          success: false,
          message: "No se puede facturar una suscripción vencida. Renueva la suscripción antes de facturar.",
        }
      }
    }

    // Calcular total con IVA
    const total_amount = amount + tax_amount

    // Calcular fecha de vencimiento (+30 días)
    const due_date = new Date(issue_date)
    due_date.setDate(due_date.getDate() + 30)

    // Crear la factura
    const { data: invoice, error: invoiceError } = await supabase
      .from("invoices")
      .insert({
        company_id,
        subscription_id: subscription_id || activeSubscription.id,
        invoice_number: invoice_number || null,
        amount,
        tax_amount,
        total_amount,
        period_start,
        period_end,
        issue_date,
        due_date: due_date.toISOString().split("T")[0],
        status: "pending",
        notes: notes || null,
      })
      .select("id")
      .single()

    if (invoiceError) {
      console.error("Error creating invoice:", invoiceError)
      return { success: false, message: "Error al crear la factura: " + invoiceError.message }
    }

    let pdfMessage = ""

    // Si hay un PDF, subirlo
    if (pdf_file && pdf_file.size > 0) {
      try {
        // Validar el archivo PDF
        if (pdf_file.type !== "application/pdf") {
          return { success: false, message: "Solo se permiten archivos PDF." }
        }

        if (pdf_file.size > 10 * 1024 * 1024) {
          return { success: false, message: "El archivo PDF no puede ser mayor a 10MB." }
        }

        // Generar nombre único para el archivo
        const timestamp = new Date().toISOString().replace(/[:.]/g, "-")
        const companyName = company.name.replace(/[^a-zA-Z0-9]/g, "_")
        const fileName = `factura_${companyName}_${timestamp}.pdf`
        const filePath = `invoices/${company_id}/${fileName}`

        // Subir archivo a Supabase Storage
        const { error: uploadError } = await supabase.storage.from("invoices").upload(filePath, pdf_file, {
          cacheControl: "3600",
          upsert: false,
        })

        if (uploadError) {
          console.error("Error uploading PDF:", uploadError)
          pdfMessage = " (PDF no se pudo subir, podrás subirlo después)"
        } else {
          // Obtener URL pública
          const { data: urlData } = supabase.storage.from("invoices").getPublicUrl(filePath)

          // Actualizar la factura con la URL del PDF
          await supabase
            .from("invoices")
            .update({
              sii_pdf_url: urlData.publicUrl,
              sii_pdf_filename: fileName,
            })
            .eq("id", invoice.id)

          pdfMessage = " con PDF adjunto"
        }
      } catch (uploadError) {
        console.error("Error processing PDF:", uploadError)
        pdfMessage = " (PDF no se pudo procesar, podrás subirlo después)"
      }
    }

    revalidatePath("/admin/billing")

    const companyName = company?.name || "empresa desconocida"

    // Audit trail
    try {
      const { auditInvoiceCreated } = await import("@/lib/audit")
      await auditInvoiceCreated(invoice.id, company_id, total_amount)
    } catch {}

    return {
      success: true,
      message: `✅ Factura creada exitosamente para ${company.name}${pdfMessage}`,
      data: { ...invoice, total_amount, company: { name: company.name } },
    }
  } catch (error) {
    console.error("Error in createInvoice:", error)
    return { success: false, message: "Error inesperado al crear la factura." }
  }
}

// EDITAR FACTURA
export async function updateInvoice(formData: FormData) {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return authCheck
  }

  try {
    const invoice_id = formData.get("invoice_id") as string
    const invoice_number = formData.get("invoice_number") as string
    const amount = Number.parseFloat(formData.get("amount") as string)
    const tax_amount = formData.get("tax_amount") ? Number.parseFloat(formData.get("tax_amount") as string) : 0
    const period_start = formData.get("period_start") as string
    const period_end = formData.get("period_end") as string
    const issue_date = formData.get("issue_date") as string
    const status = formData.get("status") as string
    const notes = formData.get("notes") as string
    const pdf_file = formData.get("pdf_file") as File | null

    if (!invoice_id || !amount || !period_start || !period_end || !issue_date) {
      return { success: false, message: "Campos obligatorios faltantes." }
    }

    if (amount <= 0) {
      return { success: false, message: "El monto debe ser mayor a cero." }
    }

    const supabase = await createClient()

    // Obtener información actual de la factura
    const { data: currentInvoice, error: fetchError } = await supabase
      .from("invoices")
      .select(`
        id,
        company_id,
        sii_pdf_url,
        sii_pdf_filename
      `)
      .eq("id", invoice_id)
      .single()

    if (fetchError || !currentInvoice) {
      return { success: false, message: "Factura no encontrada." }
    }

    // Obtener nombre de la empresa
    const { data: company } = await supabase
      .from("companies")
      .select("name")
      .eq("id", currentInvoice.company_id)
      .single()

    // Calcular total con IVA
    const total_amount = amount + tax_amount

    // Calcular fecha de vencimiento (+30 días desde issue_date)
    const due_date = new Date(issue_date)
    due_date.setDate(due_date.getDate() + 30)

    // Preparar datos para actualizar
    const updateData: any = {
      invoice_number: invoice_number || null,
      amount,
      tax_amount,
      total_amount,
      period_start,
      period_end,
      issue_date,
      due_date: due_date.toISOString().split("T")[0],
      status,
      notes: notes || null,
    }

    // Si el estado cambia a "paid", agregar fecha de pago
    if (status === "paid") {
      updateData.paid_date = new Date().toISOString().split("T")[0]
    } else if (status !== "paid") {
      updateData.paid_date = null
    }

    let pdfMessage = ""

    // Si hay un nuevo PDF, procesarlo
    if (pdf_file && pdf_file.size > 0) {
      try {
        // Validar el archivo PDF
        if (pdf_file.type !== "application/pdf") {
          return { success: false, message: "Solo se permiten archivos PDF." }
        }

        if (pdf_file.size > 10 * 1024 * 1024) {
          return { success: false, message: "El archivo PDF no puede ser mayor a 10MB." }
        }

        // Eliminar PDF anterior si existe
        if (currentInvoice.sii_pdf_filename) {
          const oldFilePath = `invoices/${currentInvoice.company_id}/${currentInvoice.sii_pdf_filename}`
          await supabase.storage.from("invoices").remove([oldFilePath])
        }

        // Generar nombre único para el nuevo archivo
        const timestamp = new Date().toISOString().replace(/[:.]/g, "-")
        const companyName = company?.name?.replace(/[^a-zA-Z0-9]/g, "_") || "empresa"
        const fileName = `factura_${companyName}_${timestamp}.pdf`
        const filePath = `invoices/${currentInvoice.company_id}/${fileName}`

        // Subir nuevo archivo a Supabase Storage
        const { error: uploadError } = await supabase.storage.from("invoices").upload(filePath, pdf_file, {
          cacheControl: "3600",
          upsert: false,
        })

        if (uploadError) {
          console.error("Error uploading PDF:", uploadError)
          pdfMessage = " (PDF no se pudo actualizar)"
        } else {
          // Obtener URL pública
          const { data: urlData } = supabase.storage.from("invoices").getPublicUrl(filePath)

          // Agregar información del PDF a los datos de actualización
          updateData.sii_pdf_url = urlData.publicUrl
          updateData.sii_pdf_filename = fileName

          pdfMessage = " con PDF actualizado"
        }
      } catch (uploadError) {
        console.error("Error processing PDF:", uploadError)
        pdfMessage = " (PDF no se pudo procesar)"
      }
    }

    // Actualizar la factura
    const { data: invoice, error } = await supabase
      .from("invoices")
      .update(updateData)
      .eq("id", invoice_id)
      .select()
      .single()

    if (error) {
      console.error("Error updating invoice:", error)
      return { success: false, message: "Error al actualizar la factura: " + error.message }
    }

    revalidatePath("/admin/billing")

    const companyName = company?.name || "empresa desconocida"
    return {
      success: true,
      message: `✅ Factura de ${companyName} actualizada exitosamente${pdfMessage}`,
      data: invoice,
    }
  } catch (error) {
    console.error("Error in updateInvoice:", error)
    return { success: false, message: "Error inesperado al actualizar la factura." }
  }
}

// MARCAR FACTURA COMO PAGADA
export async function markInvoiceAsPaid(formData: FormData) {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return authCheck
  }

  try {
    const invoice_id = formData.get("invoice_id") as string

    if (!invoice_id) {
      return { success: false, message: "ID de factura requerido." }
    }

    const supabase = await createClient()

    // Operación optimizada: actualizar y obtener datos en una sola query
    const { data: invoice, error } = await supabase
      .from("invoices")
      .update({
        status: "paid",
        paid_date: new Date().toISOString().split("T")[0],
      })
      .eq("id", invoice_id)
      .select(`
        id,
        status,
        total_amount,
        company_id
      `)
      .single()

    if (error) {
      console.error("Error marking invoice as paid:", error)
      return { success: false, message: "Error al marcar la factura como pagada: " + error.message }
    }

    // Obtener nombre de la empresa
    const { data: company } = await supabase.from("companies").select("name").eq("id", invoice.company_id).single()

    revalidatePath("/admin/billing")

    const companyName = company?.name || "empresa desconocida"

    // Audit trail
    try {
      const { auditInvoicePaid } = await import("@/lib/audit")
      await auditInvoicePaid(invoice_id, invoice.company_id, invoice.total_amount)
    } catch {}

    return {
      success: true,
      message: `✅ Factura de ${companyName} marcada como pagada`,
      data: invoice,
    }
  } catch (error) {
    console.error("Error in markInvoiceAsPaid:", error)
    return { success: false, message: "Error inesperado al marcar la factura como pagada." }
  }
}

// REVERTIR PAGO DE FACTURA
export async function revertInvoicePayment(formData: FormData) {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return authCheck
  }

  try {
    const invoice_id = formData.get("invoice_id") as string

    if (!invoice_id) {
      return { success: false, message: "ID de factura requerido." }
    }

    const supabase = await createClient()

    // Operación optimizada: actualizar y obtener datos en una sola query
    const { data: invoice, error } = await supabase
      .from("invoices")
      .update({
        status: "pending",
        paid_date: null,
      })
      .eq("id", invoice_id)
      .select(`
        id,
        status,
        total_amount,
        company_id
      `)
      .single()

    if (error) {
      console.error("Error reverting invoice payment:", error)
      return { success: false, message: "Error al revertir el pago de la factura: " + error.message }
    }

    // Obtener nombre de la empresa
    const { data: company } = await supabase.from("companies").select("name").eq("id", invoice.company_id).single()

    revalidatePath("/admin/billing")

    const companyName = company?.name || "empresa desconocida"
    return {
      success: true,
      message: `✅ Pago de ${companyName} revertido exitosamente`,
      data: invoice,
    }
  } catch (error) {
    console.error("Error in revertInvoicePayment:", error)
    return { success: false, message: "Error inesperado al revertir el pago." }
  }
}

// ELIMINAR FACTURA
export async function deleteInvoice(formData: FormData) {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return authCheck
  }

  try {
    const invoice_id = formData.get("invoice_id") as string

    if (!invoice_id) {
      return { success: false, message: "ID de factura requerido." }
    }

    const supabase = await createClient()

    // Verificar que la factura existe y obtener información
    const { data: invoice, error: fetchError } = await supabase
      .from("invoices")
      .select(`
        id,
        sii_pdf_url,
        sii_pdf_filename,
        invoice_number,
        company_id
      `)
      .eq("id", invoice_id)
      .single()

    if (fetchError || !invoice) {
      return { success: false, message: "Factura no encontrada." }
    }

    // Obtener nombre de la empresa
    const { data: company } = await supabase.from("companies").select("name").eq("id", invoice.company_id).single()

    // Si hay un PDF asociado, eliminarlo del storage
    if (invoice.sii_pdf_url && invoice.sii_pdf_filename) {
      const filePath = `invoices/${invoice.company_id}/${invoice.sii_pdf_filename}`
      await supabase.storage.from("invoices").remove([filePath])
      // No fallar si no se puede eliminar el archivo
    }

    // Eliminar la factura de la base de datos
    const { error } = await supabase.from("invoices").delete().eq("id", invoice_id)

    if (error) {
      console.error("Error deleting invoice:", error)
      return { success: false, message: "Error al eliminar la factura: " + error.message }
    }

    revalidatePath("/admin/billing")

    const companyName = company?.name || "empresa desconocida"
    const invoiceRef = invoice.invoice_number || `ID ${invoice_id.slice(0, 8)}`
    return {
      success: true,
      message: `✅ Factura ${invoiceRef} de ${companyName} eliminada permanentemente`,
    }
  } catch (error) {
    console.error("Error in deleteInvoice:", error)
    return { success: false, message: "Error inesperado al eliminar la factura." }
  }
}

// =============================================================================
// FACTURACIÓN AUTOMÁTICA + RECORDATORIOS
// =============================================================================

export async function runAutomaticBilling() {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return authCheck
  }

  try {
    const supabase = await createClient()

    // Buscar suscripciones activas con next_billing_date <= hoy
    const today = new Date().toISOString().split("T")[0]
    const { data: subscriptions, error: subError } = await supabase
      .from("company_subscriptions")
      .select(`
        id, company_id, plan_id, monthly_price, next_billing_date, end_date
      `)
      .eq("status", "active")
      .lte("next_billing_date", today)

    if (subError) {
      return { success: false, message: "Error al buscar suscripciones: " + subError.message }
    }

    if (!subscriptions || subscriptions.length === 0) {
      return { success: true, message: "No hay suscripciones pendientes de facturación.", data: { created: 0 } }
    }

    let createdCount = 0
    const errors: string[] = []

    for (const sub of subscriptions) {
      // Saltar si la suscripción ya expiró
      if (sub.end_date && new Date(sub.end_date) < new Date()) {
        continue
      }

      // Verificar que no exista ya una factura para este período
      const periodStart = sub.next_billing_date
      const periodEnd = new Date(new Date(sub.next_billing_date).setMonth(new Date(sub.next_billing_date).getMonth() + 1))
        .toISOString()
        .split("T")[0]

      const { data: existingInvoice } = await supabase
        .from("invoices")
        .select("id")
        .eq("subscription_id", sub.id)
        .eq("period_start", periodStart)
        .limit(1)

      if (existingInvoice && existingInvoice.length > 0) {
        // Ya existe factura para este período, avanzar next_billing_date
        const nextDate = new Date(sub.next_billing_date)
        nextDate.setMonth(nextDate.getMonth() + 1)
        await supabase
          .from("company_subscriptions")
          .update({ next_billing_date: nextDate.toISOString().split("T")[0] })
          .eq("id", sub.id)
        continue
      }

      // Obtener empresa
      const { data: company } = await supabase
        .from("companies")
        .select("name, contact_email, contact_name")
        .eq("id", sub.company_id)
        .single()

      // Calcular montos
      const amount = sub.monthly_price
      const taxAmount = Math.round(amount * 0.19)
      const totalAmount = amount + taxAmount

      // Calcular vencimiento (+30 días)
      const dueDate = new Date(sub.next_billing_date)
      dueDate.setDate(dueDate.getDate() + 30)

      // Crear factura
      const { data: invoice, error: invError } = await supabase
        .from("invoices")
        .insert({
          company_id: sub.company_id,
          subscription_id: sub.id,
          amount,
          tax_amount: taxAmount,
          total_amount: totalAmount,
          period_start: periodStart,
          period_end: periodEnd,
          issue_date: sub.next_billing_date,
          due_date: dueDate.toISOString().split("T")[0],
          status: "pending",
        })
        .select("id")
        .single()

      if (invError) {
        errors.push(`Empresa ${sub.company_id}: ${invError.message}`)
        continue
      }

      // Avanzar next_billing_date
      const nextDate = new Date(sub.next_billing_date)
      nextDate.setMonth(nextDate.getMonth() + 1)
      await supabase
        .from("company_subscriptions")
        .update({ next_billing_date: nextDate.toISOString().split("T")[0] })
        .eq("id", sub.id)

      // Enviar email de factura si hay email de contacto
      if (company?.contact_email) {
        const { sendEmail, buildInvoiceEmail } = await import("@/lib/email")
        await sendEmail({
          to: company.contact_email,
          subject: `Nueva Factura VeriPest - ${company.name}`,
          html: buildInvoiceEmail({
            companyName: "VeriPest",
            contactName: company.contact_name || "Administrador",
            invoiceNumber: invoice.id.slice(0, 8).toUpperCase(),
            amount: totalAmount,
            dueDate: dueDate.toLocaleDateString("es-CL"),
            periodStart,
            periodEnd,
          }),
        })
      }

      createdCount++
    }

    return {
      success: true,
      message: `Facturación automática completada. ${createdCount} factura(s) creada(s).`,
      data: { created: createdCount, errors },
    }
  } catch (error) {
    console.error("Error in runAutomaticBilling:", error)
    return { success: false, message: "Error inesperado en facturación automática." }
  }
}

export async function runPaymentReminders() {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return authCheck
  }

  try {
    const supabase = await createClient()

    const today = new Date()
    const reminderDate = new Date()
    reminderDate.setDate(reminderDate.getDate() + 3)

    // Buscar facturas pendientes vencidas o por vencer en 3 días
    const { data: invoices, error: invError } = await supabase
      .from("invoices")
      .select(`
        id, invoice_number, amount, total_amount, due_date, company_id,
        company:company_id ( name, contact_email, contact_name )
      `)
      .eq("status", "pending")
      .lte("due_date", reminderDate.toISOString().split("T")[0])

    if (invError) {
      return { success: false, message: "Error al buscar facturas: " + invError.message }
    }

    if (!invoices || invoices.length === 0) {
      return { success: true, message: "No hay facturas pendientes de recordatorio.", data: { sent: 0 } }
    }

    let sentCount = 0

    for (const invoice of invoices) {
      const company = invoice.company as any
      if (!company?.contact_email) continue

      const isOverdue = new Date(invoice.due_date) < today
      const { sendEmail, buildPaymentReminderEmail } = await import("@/lib/email")

      await sendEmail({
        to: company.contact_email,
        subject: isOverdue
          ? `Factura Vencida VeriPest - ${company.name}`
          : `Recordatorio de Pago VeriPest - ${company.name}`,
        html: buildPaymentReminderEmail({
          companyName: "VeriPest",
          contactName: company.contact_name || "Administrador",
          invoiceNumber: invoice.invoice_number || invoice.id.slice(0, 8).toUpperCase(),
          amount: invoice.total_amount,
          dueDate: new Date(invoice.due_date).toLocaleDateString("es-CL"),
          daysOverdue: isOverdue,
        }),
      })

      sentCount++
    }

    return {
      success: true,
      message: `Recordatorios enviados. ${sentCount} correo(s) enviado(s).`,
      data: { sent: sentCount },
    }
  } catch (error) {
    console.error("Error in runPaymentReminders:", error)
    return { success: false, message: "Error inesperado al enviar recordatorios." }
  }
}
