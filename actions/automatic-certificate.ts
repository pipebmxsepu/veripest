"use server"

import { createClient } from "@/lib/supabase/server"
import { getCertificateData } from "./certificates"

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

    // Get certificate data
    const certDataResult = await getCertificateData(executionId)

    if (!certDataResult.success || !certDataResult.data) {
      return { success: false, error: "No se pudieron obtener los datos del certificado" }
    }

    // Generate certificate number (timestamp + service ID last 4 digits)
    const timestamp = Date.now().toString().slice(-6)
    const serviceIdSuffix = serviceId.slice(-4).toUpperCase()
    const certificateNumber = `CERT-${timestamp}-${serviceIdSuffix}`

    // Here you would call your PDF generation service
    // For now, we'll simulate it with a placeholder URL
    const certificateUrl = `/api/certificates/${executionId}/download`

    // Update execution with certificate info
    const { error: updateError } = await supabase
      .from("service_executions")
      .update({
        certificate_generated: true,
        certificate_url: certificateUrl,
        certificate_number: certificateNumber,
        updated_at: new Date().toISOString(),
      })
      .eq("id", executionId)

    if (updateError) {
      console.error("[v0] Error updating execution with certificate:", updateError)
      return { success: false, error: "Error al guardar información del certificado" }
    }

    console.log("[v0] Certificate generated successfully:", certificateNumber)

    // Optionally send certificate via email
    await sendCertificateEmail(executionId, certificateUrl, certificateNumber)

    return {
      success: true,
      certificateUrl,
      certificateNumber,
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
 * Enviar certificado automáticamente por email al cliente
 */
async function sendCertificateEmail(
  executionId: string,
  certificateUrl: string,
  certificateNumber: string,
): Promise<void> {
  const supabase = await createClient()

  try {
    // Get client email
    const { data: execution } = await supabase
      .from("service_executions")
      .select(
        `
        scheduled_services!inner (
          clients!inner (
            contact_email,
            client_name
          ),
          client_locations!inner (
            location_name
          )
        )
      `,
      )
      .eq("id", executionId)
      .single()

    if (!execution) {
      console.error("[v0] Could not find execution for email")
      return
    }

    const service = execution.scheduled_services as any
    const clientEmail = service.clients.contact_email
    const clientName = service.clients.client_name
    const locationName = service.client_locations.location_name

    if (!clientEmail) {
      console.log("[v0] No client email found, skipping email send")
      return
    }

    // Send real email via Resend
    const { sendEmail, buildCertificateEmail } = await import("@/lib/email")

    const html = buildCertificateEmail({
      clientName,
      serviceName: "Servicio de Control de Plagas",
      serviceDate: new Date().toLocaleDateString("es-CL"),
      locationName,
      certificateNumber,
      certificateUrl,
      companyName: "VeriPest",
    })

    const result = await sendEmail({
      to: clientEmail,
      subject: `Certificado ${certificateNumber} - VeriPest`,
      html,
    })

    if (result.success) {
      // Update execution with email sent timestamp
      await supabase
        .from("service_executions")
        .update({
          certificate_sent_at: new Date().toISOString(),
          certificate_sent_to: clientEmail,
        })
        .eq("id", executionId)

      console.log("[v0] Certificate email sent successfully to:", clientEmail)
    } else {
      console.error("[v0] Failed to send certificate email:", result.error)
    }
  } catch (error) {
    console.error("[v0] Error sending certificate email:", error)
    // Don't throw - email sending is optional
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
