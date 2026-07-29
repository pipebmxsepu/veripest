"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import type { CertificateData, DetailedCertificateData, DeviceInspectionRow } from "@/types/certificate"

export async function getCertificateData(executionId: string): Promise<{
  success: boolean
  data?: CertificateData
  error?: string
}> {
  const supabase = await createClient()

  // Get execution with all related data
  const { data: execution, error } = await supabase
    .from("service_executions")
    .select(
      `
      *,
      scheduled_services!inner (
        *,
        clients!inner (
          id,
          client_name,
          business_name,
          rut,
          phone,
          email,
          address
        ),
        client_locations!inner (
          id,
          location_name,
          address,
          property_type
        ),
        service_types (
          name,
          category
        ),
        technician:user_profiles!scheduled_services_technician_id_fkey (
          full_name
        )
      )
    `,
    )
    .eq("id", executionId)
    .single()

  if (error || !execution) {
    return { success: false, error: "Ejecución no encontrada" }
  }

  // Get company info
  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id")
    .eq("id", execution.executed_by)
    .single()

  const { data: company } = await supabase.from("companies").select("*").eq("id", profile?.company_id).single()

  // Get product applications
  const { data: applications } = await supabase
    .from("service_product_applications")
    .select("*")
    .eq("service_execution_id", executionId)

  const service = execution.scheduled_services
  const client = service.clients
  const location = service.client_locations

  // Generate folio number (service ID last 5 digits)
  const folioNumber = service.id.slice(-5).toUpperCase()

  // Calculate expiration date (3 months from service date)
  const serviceDate = new Date(service.scheduled_date)
  const expirationDate = new Date(serviceDate)
  expirationDate.setMonth(expirationDate.getMonth() + 3)

  const certificateData: CertificateData = {
    // Company info
    companyName: company?.company_name || "EcoSanPlagas",
    companyRUT: company?.rut || "",
    companyAddress: company?.address || "",
    companyPhone: company?.phone || "",
    companyEmail: company?.email || "",

    // Certificate info
    folioNumber,
    serviceDate: serviceDate.toLocaleDateString("es-CL"),
    expirationDate: expirationDate.toLocaleDateString("es-CL"),

    // Client/Property info
    clientName: client.business_name || client.client_name,
    propertyAddress: location.address,
    propertyOwner: client.client_name,
    propertyOwnerAddress: client.address || location.address,
    propertyType: location.property_type || "Comercial",

    // Service info
    serviceType: service.service_types?.name || "Servicio de Control de Plagas",
    treatmentType: service.service_types?.category || "Desinsectación",
    areasTreated: execution.areas_treated || [],
    treatmentDate: serviceDate.toLocaleDateString("es-CL"),

    // Products
    productApplications:
      applications?.map((app) => ({
        productName: app.product_name,
        activeIngredient: app.active_ingredient || "N/A",
        concentration: app.concentration || "N/A",
        quantity: `${app.quantity_used} ${app.unit || "ml"}`,
        applicationMethod: app.application_method || "",
        targetPest: app.target_pest || "",
      })) || [],

    // Observations
    observations: execution.observations || "Sin observaciones adicionales.",
    recommendations: execution.recommendations || "Mantener las medidas de higiene y prevención recomendadas.",

    // Signatures
    technicianName: service.technician?.full_name || "Técnico Responsable",
    technicianTitle: "Ingeniero Agrónomo",
    technicianSignature: execution.technician_signature_url,
    clientPosition: execution.client_position || "Representante",
    clientSignature: execution.client_signature_url,

    // QR (would need to generate)
    qrCodeUrl: "",
  }

  return { success: true, data: certificateData }
}

export async function getDetailedCertificateData(executionId: string): Promise<{
  success: boolean
  data?: DetailedCertificateData
  error?: string
}> {
  const supabase = await createClient()

  // Get base certificate data
  const { success, data: baseData, error } = await getCertificateData(executionId)

  if (!success || !baseData) {
    return { success: false, error }
  }

  // Get device inspections
  const { data: inspections } = await supabase
    .from("device_inspections")
    .select(
      `
      *,
      client_location_devices (
        device_number,
        location_detail
      )
    `,
    )
    .eq("service_execution_id", executionId)
    .order("device_number")

  const deviceRows: DeviceInspectionRow[] =
    inspections?.map((inspection) => ({
      date: new Date(inspection.inspected_at || inspection.created_at).toLocaleDateString("es-CL"),
      area: inspection.zone_name || "Exterior",
      perimeter: inspection.client_location_devices?.location_detail || "",
      deviceCode: inspection.device_number,
      technician: baseData.technicianName,
      stationType: inspection.device_type,
      stationPresent: inspection.status === "inspected",
      activityPresent: (inspection.activity_level || 0) > 0,
      consumptionPercentage: inspection.bait_consumed_percentage || 0,
      conservationState:
        inspection.condition === "good"
          ? "Buen estado"
          : inspection.condition === "damaged"
            ? "Mal estado"
            : "Sin Actividad",
      baitRepositioned: inspection.bait_replaced || false,
      baitRepositionedCount: inspection.bait_replaced ? 1 : 0,
      cableReplaced: false,
      cableReplacedCount: 0,
      maintenanceType: "Mantención General",
      stationOperational: inspection.status === "inspected",
      notes: inspection.findings || "",
    })) || []

  const detailedData: DetailedCertificateData = {
    ...baseData,
    deviceInspections: deviceRows,
  }

  return { success: true, data: detailedData }
}

// ─── Save the certificate folio / number back to the execution ────────────────
export async function saveCertificateNumber(
  executionId: string,
  certificateNumber: string,
) {
  const supabase = await createClient()

  const { error } = await supabase
    .from("service_executions")
    .update({
      certificate_number: certificateNumber,
      certificate_generated: true,
    })
    .eq("id", executionId)

  if (error) return { success: false, error: error.message }

  revalidatePath("/dashboard/services")
  return { success: true }
}

// ─── Mark service as finalizado after certificate is sent ─────────────────────
export async function finalizeService(executionId: string, serviceId: string) {
  const supabase = await createClient()

  const [execRes, svcRes] = await Promise.all([
    supabase
      .from("service_executions")
      .update({ execution_status: "completed" })
      .eq("id", executionId),
    supabase
      .from("scheduled_services")
      .update({ status: "completed" })
      .eq("id", serviceId),
  ])

  if (execRes.error || svcRes.error) {
    return { success: false, error: execRes.error?.message || svcRes.error?.message }
  }

  revalidatePath("/dashboard/services")
  revalidatePath(`/dashboard/services/${serviceId}`)
  return { success: true }
}

// ─── Send certificate email (real email via Resend) ──────────────────────────
export async function sendServiceEmail(opts: {
  executionId: string
  serviceId: string
  recipientEmail: string
  includeInvoice: boolean
  invoiceUrl?: string
}) {
  const supabase = await createClient()

  // Get service data for email
  const { data: execution } = await supabase
    .from("service_executions")
    .select(`
      certificate_number,
      certificate_url,
      scheduled_services!inner (
        scheduled_date,
        service_types ( name ),
        clients ( client_name ),
        client_locations ( location_name )
      )
    `)
    .eq("id", opts.executionId)
    .single()

  if (execution) {
    const svc = execution.scheduled_services as any
    const { sendEmail, buildCertificateEmail } = await import("@/lib/email")

    const html = buildCertificateEmail({
      clientName: svc.clients?.client_name || "Cliente",
      serviceName: svc.service_types?.name || "Servicio",
      serviceDate: new Date(svc.scheduled_date).toLocaleDateString("es-CL"),
      locationName: svc.client_locations?.location_name || "",
      certificateNumber: execution.certificate_number || "N/A",
      certificateUrl: opts.invoiceUrl || execution.certificate_url || "#",
      companyName: "VeriPest",
    })

    await sendEmail({
      to: opts.recipientEmail,
      subject: `Certificado de Servicio - ${execution.certificate_number || "VeriPest"}`,
      html,
    })
  }

  return finalizeService(opts.executionId, opts.serviceId)
}
