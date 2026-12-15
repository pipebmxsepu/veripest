"use server"

import { createClient } from "@/lib/supabase/server"

/**
 * Sistema de generación automática de certificados
 * Se dispara automáticamente al completar un servicio
 */
export async function generateCertificateAutomatically(
  executionId: string,
  serviceId: string,
): Promise<{
  success: boolean
  certificateUrl?: string
  certificateNumber?: string
  error?: string
}> {
  const supabase = await createClient()

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return { success: false, error: "No autenticado" }

    const { data: profile } = await supabase
      .from("user_profiles")
      .select("company_id, role")
      .eq("id", user.id)
      .single()

    if (!profile?.company_id) return { success: false, error: "No se encontró la empresa" }

    // Verify the execution belongs to the caller's company via its scheduled service
    const { data: executionOwnership } = await supabase
      .from("service_executions")
      .select("id, scheduled_services!inner(company_id)")
      .eq("id", executionId)
      .eq("scheduled_service_id", serviceId)
      .eq("scheduled_services.company_id", profile.company_id)
      .single()

    if (!executionOwnership) return { success: false, error: "No autorizado" }

    console.log("[v0] Starting automatic certificate generation for execution:", executionId)

    // Check if certificate already exists
    const { data: existingExecution } = await supabase
      .from("service_executions")
      .select("certificate_generated, certificate_url, certificate_number")
      .eq("id", executionId)
      .single()

    if (existingExecution?.certificate_generated) {
      console.log("[v0] Certificate already exists")
      return {
        success: true,
        certificateUrl: existingExecution.certificate_url,
        certificateNumber: existingExecution.certificate_number,
      }
    }

    return {
      success: false,
      error: "La emisión requiere revisar el folio, la vigencia y el PDF desde la visita.",
    }
  } catch (error) {
    console.error("[v0] Error in automatic certificate generation:", error)
    return {
      success: false,
      error: "Error inesperado al generar certificado",
    }
  }
}

/**
 * Verificar y generar certificados pendientes
 * Útil para ejecutar como tarea programada
 */
export async function generatePendingCertificates(): Promise<{
  success: boolean
  generated: number
  errors: number
}> {
  const supabase = await createClient()

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return { success: false, generated: 0, errors: 0 }

    const { data: profile } = await supabase
      .from("user_profiles")
      .select("company_id, role")
      .eq("id", user.id)
      .single()

    // System/batch task (no existing call sites found) — gated to global_admin.
    // NOTE: because generateCertificateAutomatically now enforces per-company
    // ownership, this will only actually generate certificates for executions
    // that belong to the caller's own company; a true cross-company scheduled
    // job would need to run with a service-role client instead of a user session.
    if (!profile?.company_id || profile.role !== "global_admin") {
      return { success: false, generated: 0, errors: 0 }
    }

    // Find completed executions without certificates
    const { data: pendingExecutions } = await supabase
      .from("service_executions")
      .select(
        `
        id,
        scheduled_service_id,
        certificate_generated
      `,
      )
      .not("completed_at", "is", null)
      .eq("certificate_generated", false)
      .limit(50)

    if (!pendingExecutions || pendingExecutions.length === 0) {
      console.log("[v0] No pending certificates to generate")
      return { success: true, generated: 0, errors: 0 }
    }

    console.log(`[v0] Found ${pendingExecutions.length} pending certificates`)

    let generated = 0
    let errors = 0

    for (const execution of pendingExecutions) {
      const result = await generateCertificateAutomatically(execution.id, execution.scheduled_service_id)

      if (result.success) {
        generated++
      } else {
        errors++
        console.error(`[v0] Error generating certificate for execution ${execution.id}:`, result.error)
      }
    }

    console.log(`[v0] Certificate generation complete. Generated: ${generated}, Errors: ${errors}`)

    return { success: true, generated, errors }
  } catch (error) {
    console.error("[v0] Error in generatePendingCertificates:", error)
    return { success: false, generated: 0, errors: 0 }
  }
}
