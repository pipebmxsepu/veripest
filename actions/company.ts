"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import type { Company } from "@/types/company"

// Función auxiliar para verificar el rol de global_admin
async function checkGlobalAdminRole() {
  try {
    const supabase = await createClient()

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    if (userError) {
      console.error("DEBUG Server Action: Auth error:", userError)
      return { success: false, message: "Error de autenticación. Por favor inicia sesión nuevamente." }
    }

    if (!user) {
      console.error("DEBUG Server Action: No user found")
      redirect("/login?message=Sesión expirada. Por favor inicia sesión.")
    }

    const { data: profile, error: profileError } = await supabase
      .from("user_profiles")
      .select("role")
      .eq("id", user.id)
      .single()

    if (profileError) {
      console.error("DEBUG Server Action: Profile error:", profileError)
      return { success: false, message: "Error al verificar permisos de usuario." }
    }

    if (!profile || profile.role !== "global_admin") {
      console.error("DEBUG Server Action: User is not global_admin")
      return { success: false, message: "No tienes permisos para realizar esta acción." }
    }

    return { success: true }
  } catch (error) {
    console.error("DEBUG Server Action: Unexpected error in checkGlobalAdminRole:", error)
    return { success: false, message: "Error interno del servidor. Intenta nuevamente." }
  }
}

export async function getCompanies(): Promise<{ data: Company[] | null; error?: string }> {
  try {
    const authCheck = await checkGlobalAdminRole()
    if (!authCheck.success) return { data: null, error: authCheck.message }

    const supabase = await createClient()
    const { data, error } = await supabase
      .from("companies")
      .select("*")
      .order("created_at", { ascending: false })

    if (error) {
      console.error("Error fetching companies:", error)
      return { data: null, error: "No se pudieron cargar las empresas." }
    }

    return { data: (data as Company[]) || [] }
  } catch (error) {
    console.error("Unexpected error fetching companies:", error)
    return { data: null, error: "Error interno al cargar empresas." }
  }
}

// Función auxiliar para validar datos de empresa
function validateCompanyData(formData: FormData) {
  const name = formData.get("name") as string
  const rut = formData.get("rut") as string
  const contact_email = formData.get("contact_email") as string
  const contact_phone = formData.get("contact_phone") as string
  const legal_representative_rut = formData.get("legal_representative_rut") as string

  // Validaciones básicas
  if (!name || name.trim().length < 2) {
    return { success: false, message: "El nombre de la empresa debe tener al menos 2 caracteres." }
  }

  if (!rut || rut.trim().length < 8) {
    return { success: false, message: "El RUT de la empresa es requerido y debe ser válido." }
  }

  if (contact_email && !contact_email.includes("@")) {
    return { success: false, message: "El email de contacto debe ser válido." }
  }

  if (!contact_phone || contact_phone.trim().length < 8) {
    return { success: false, message: "El teléfono de contacto es requerido." }
  }

  if (!legal_representative_rut || legal_representative_rut.trim().length < 8) {
    return { success: false, message: "El RUT del representante legal es requerido." }
  }

  // Validación de formato de RUT (básica)
  const rutPattern = /^[0-9]+-[0-9kK]{1}$/
  if (!rutPattern.test(rut.replace(/\./g, ""))) {
    return { success: false, message: "El formato del RUT no es válido. Usa el formato XX.XXX.XXX-X" }
  }

  return { success: true }
}

export async function createCompany(formData: FormData) {
  // Verificar permisos
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return authCheck
  }

  // Validar datos
  const validation = validateCompanyData(formData)
  if (!validation.success) {
    return validation
  }

  try {
    // Extraer todos los campos del formulario
    const name = (formData.get("name") as string).trim()
    const rut = (formData.get("rut") as string).trim()
    const razon_social = (formData.get("razon_social") as string).trim()

    // Información de contacto
    const contact_name = (formData.get("contact_name") as string).trim()
    const contact_phone = (formData.get("contact_phone") as string).trim()
    const contact_email = (formData.get("contact_email") as string).trim()

    // Ubicación
    const region = formData.get("region") as string
    const city = (formData.get("city") as string).trim()
    const address = (formData.get("address") as string).trim()

    // Información legal
    const legal_representative = (formData.get("legal_representative") as string).trim()
    const legal_representative_rut = (formData.get("legal_representative_rut") as string).trim()

    // Información comercial
    const company_size = formData.get("company_size") as string
    const industry_focus = formData.get("industry_focus") as string
    const website = formData.get("website") as string
    const billing_email = formData.get("billing_email") as string

    // Plan y configuración
    const plan_type = formData.get("plan_type") as string
    const notes = formData.get("notes") as string

    // Determinar el estado y fecha de trial basado en el plan
    let status: Company["status"] = "active"
    let trial_ends_at: string | null = null

    if (plan_type === "trial") {
      status = "trial"
      // Trial de 30 días
      const trialEnd = new Date()
      trialEnd.setDate(trialEnd.getDate() + 30)
      trial_ends_at = trialEnd.toISOString()
    }

    const supabase = await createClient()

    // Verificar si ya existe una empresa con el mismo RUT
    const { data: existingCompany, error: checkError } = await supabase
      .from("companies")
      .select("id, name")
      .eq("rut", rut)
      .single()

    if (checkError && checkError.code !== "PGRST116") {
      // PGRST116 = no rows found
      console.error("Error checking existing company:", checkError)
      return { success: false, message: "Error al verificar datos existentes." }
    }

    if (existingCompany) {
      return {
        success: false,
        message: `Ya existe una empresa registrada con el RUT ${rut}: ${existingCompany.name}`,
      }
    }

    // Crear la empresa
    const { data: newCompany, error } = await supabase.from("companies").insert({
      // Información básica
      name,
      rut,
      razon_social: razon_social || null,

      // Información de contacto
      contact_name,
      contact_phone,
      contact_email: contact_email || null,

      // Ubicación
      region,
      city,
      address: address || null,

      // Información legal
      legal_representative,
      legal_representative_rut,

      // Información comercial
      company_size: company_size || null,
      industry_focus: industry_focus || null,
      website: website || null,
      billing_email: billing_email || null,

      // Estado y configuración
      status,
      trial_ends_at,
      notes: notes || null,

      // plan_id se puede asignar después basado en plan_type
      plan_id: null,
    })

    if (error) {
      console.error("Error creating company:", error)

      // Manejar errores específicos de Supabase
      if (error.code === "23505") {
        // Unique constraint violation
        return { success: false, message: "Ya existe una empresa con estos datos." }
      } else if (error.code === "23502") {
        // Not null violation
        return { success: false, message: "Faltan campos requeridos." }
      } else if (error.code === "23514") {
        // Check constraint violation
        return { success: false, message: "Algunos valores no son válidos." }
      }

      return { success: false, message: "Error al crear la empresa. Intenta nuevamente." }
    }

    revalidatePath("/admin/companies")

    // Enviar email de bienvenida si hay email de contacto
    if (contact_email) {
      try {
        const { sendEmail, buildWelcomeEmail } = await import("@/lib/email")
        const planName = plan_type === "trial" ? "Prueba" : "Activo"
        await sendEmail({
          to: contact_email,
          subject: "Bienvenido a VeriPest",
          html: buildWelcomeEmail({
            companyName: name,
            planName,
            contactName: contact_name || "Administrador",
            adminUrl: `${process.env.NEXT_PUBLIC_APP_URL || "https://veripest.cl"}/login`,
          }),
        })
      } catch {
        // No fallar la creación si el email falla
      }
    }

    // Audit trail
    try {
      const { auditCompanyCreated } = await import("@/lib/audit")
      if (newCompany?.id) await auditCompanyCreated(newCompany.id, name)
    } catch {}

    return {
      success: true,
      message: `La empresa ${name} ha sido creada exitosamente y está en período de prueba por 30 días.`,
    }
  } catch (error) {
    console.error("Unexpected error in createCompany:", error)
    return { success: false, message: "Error interno del servidor. Por favor contacta al administrador." }
  }
}

export async function updateCompany(formData: FormData) {
  // Verificar permisos
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return authCheck
  }

  try {
    const id = formData.get("id") as string
    const name = (formData.get("name") as string).trim()
    const rut = formData.get("rut") as string
    const contact_email = formData.get("contact_email") as string
    const address = formData.get("address") as string
    const status = formData.get("status") as Company["status"]

    if (!id) {
      return { success: false, message: "ID de empresa requerido." }
    }

    if (!name || name.length < 2) {
      return { success: false, message: "El nombre de la empresa debe tener al menos 2 caracteres." }
    }

    if (contact_email && !contact_email.includes("@")) {
      return { success: false, message: "El email debe ser válido." }
    }

    const supabase = await createClient()

    // Verificar que la empresa existe
    const { data: existingCompany, error: checkError } = await supabase
      .from("companies")
      .select("id, name")
      .eq("id", id)
      .single()

    if (checkError || !existingCompany) {
      return { success: false, message: "La empresa no existe o no se pudo encontrar." }
    }

    const { error } = await supabase
      .from("companies")
      .update({
        name,
        rut: rut || null,
        contact_email: contact_email || null,
        address: address || null,
        status,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)

    if (error) {
      console.error("Error updating company:", error)

      if (error.code === "23505") {
        return { success: false, message: "Ya existe otra empresa con estos datos." }
      }

      return { success: false, message: "Error al actualizar la empresa." }
    }

    revalidatePath("/admin/companies")
    return {
      success: true,
      message: `Los datos de ${name} han sido actualizados correctamente.`,
    }
  } catch (error) {
    console.error("Unexpected error in updateCompany:", error)
    return { success: false, message: "Error interno del servidor." }
  }
}

export async function deleteCompany(formData: FormData) {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return authCheck
  }

  try {
    const id = formData.get("id") as string

    if (!id) {
      return { success: false, message: "ID de empresa requerido." }
    }

    const supabase = await createClient()

    const { data: existingCompany, error: checkError } = await supabase
      .from("companies")
      .select("id, name")
      .eq("id", id)
      .single()

    if (checkError || !existingCompany) {
      return { success: false, message: "La empresa no existe o ya fue eliminada." }
    }

    // Verificar datos relacionados
    const [usersResult, servicesResult, subsResult] = await Promise.all([
      supabase.from("user_profiles").select("id", { count: "exact", head: true }).eq("company_id", id),
      supabase.from("scheduled_services").select("id", { count: "exact", head: true }).eq("company_id", id),
      supabase.from("company_subscriptions").select("id", { count: "exact", head: true }).eq("company_id", id),
    ])

    const userCount = usersResult.count || 0
    const serviceCount = servicesResult.count || 0
    const subCount = subsResult.count || 0

    if (userCount > 0 || serviceCount > 0) {
      const parts: string[] = []
      if (userCount > 0) parts.push(`${userCount} usuario(s)`)
      if (serviceCount > 0) parts.push(`${serviceCount} servicio(s)`)
      return {
        success: false,
        message: `No se puede eliminar "${existingCompany.name}" porque tiene datos relacionados: ${parts.join(", ")}. Elimina primero estos datos.`,
      }
    }

    // Eliminar suscripciones si existen (no bloquean)
    if (subCount > 0) {
      await supabase.from("company_subscriptions").delete().eq("company_id", id)
    }

    const { error } = await supabase.from("companies").delete().eq("id", id)

    if (error) {
      console.error("Error deleting company:", error)
      if (error.code === "23503") {
        return { success: false, message: "No se puede eliminar la empresa porque tiene datos relacionados." }
      }
      return { success: false, message: "Error al eliminar la empresa." }
    }

    revalidatePath("/admin/companies")

    // Audit trail
    try {
      const { auditCompanyDeleted } = await import("@/lib/audit")
      await auditCompanyDeleted(id, existingCompany.name)
    } catch {}

    return { success: true, message: `La empresa "${existingCompany.name}" ha sido eliminada.` }
  } catch (error) {
    console.error("Unexpected error in deleteCompany:", error)
    return { success: false, message: "Error interno del servidor." }
  }
}
