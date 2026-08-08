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
          fantasy_name,
          client_rut,
          contact_email,
          contact_phone,
          address
        ),
        client_locations!inner (
          id,
          location_name,
          address,
          location_type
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

  // Get company info. Antes se buscaba via execution.executed_by, una
  // columna que no existe en service_executions -- la lookup nunca
  // encontraba nada y el certificado siempre mostraba el nombre/RUT/
  // direccion de la empresa por defecto ("EcoSanPlagas"), sin importar cual
  // empresa emitio el servicio. company_id ya viene en scheduled_services
  // (incluido en el "*" del select principal), no hace falta un segundo viaje.
  const { data: company } = await supabase
    .from("companies")
    .select("*")
    .eq("id", execution.scheduled_services.company_id)
    .single()

  // Get product applications
  const { data: applications } = await supabase
    .from("service_product_usage")
    .select("*")
    .eq("service_execution_id", executionId)

  // Tiempo de reingreso por tratamiento de área (Desinsectación química /
  // Higienizado / Sanitizado). Guardado con area_service_type_id en vez de
  // device_id -- estos formularios no tienen un dispositivo fisico real
  // (ver migracion 20260807000007_area_inspections_storage.sql).
  const { data: areaInspections } = await supabase
    .from("device_inspections")
    .select("custom_data, service_types!device_inspections_area_service_type_id_fkey ( name )")
    .eq("service_execution_id", executionId)
    .not("area_service_type_id", "is", null)

  const reentryTimes: CertificateData["reentryTimes"] =
    (areaInspections || [])
      .map((row: any) => {
        const minutes = Number(row.custom_data?.["tiempo_reingreso_min"]) || 0
        return { treatmentName: row.service_types?.name || "Tratamiento de área", minutes }
      })
      .filter((r) => r.minutes > 0)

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
    // Nombres de columna reales en "companies": name (no company_name),
    // contact_phone (no phone), contact_email (no email) -- ninguno de los
    // 3 leia el valor real antes de este fix.
    companyName: company?.name || "EcoSanPlagas",
    companyRUT: company?.rut || "",
    companyAddress: company?.address || "",
    companyPhone: company?.contact_phone || "",
    companyEmail: company?.contact_email || "",

    // Certificate info
    folioNumber,
    serviceDate: serviceDate.toLocaleDateString("es-CL"),
    expirationDate: expirationDate.toLocaleDateString("es-CL"),

    // Client/Property info
    clientName: client.fantasy_name || client.client_name,
    propertyAddress: location.address,
    propertyOwner: client.client_name,
    propertyOwnerAddress: client.address || location.address,
    propertyType: location.location_type || "Comercial",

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

    // Tiempo de reingreso (información de seguridad para el cliente)
    reentryTimes,

    // Verificación GPS de presencia física del técnico. Se captura al
    // iniciar el servicio (start_latitude/start_longitude en
    // service_executions) pero antes nunca se mostraba en el certificado.
    gpsVerification:
      execution.start_latitude != null && execution.start_longitude != null
        ? {
            latitude: execution.start_latitude,
            longitude: execution.start_longitude,
            accuracyMeters: null,
            timestamp: execution.started_at
              ? new Date(execution.started_at).toLocaleString("es-CL")
              : null,
          }
        : undefined,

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

  // Get device inspections. Los datos reales de cada inspeccion viven en
  // custom_data (JSONB, un objeto por tipo de dispositivo -- ver
  // device_type_custom_fields), no en columnas planas: device_inspections no
  // tiene activity_level/bait_consumed_percentage/condition/bait_replaced/
  // device_type/findings/device_number como columnas propias. Antes esta
  // consulta las leia igual (siempre undefined) y "status" se comparaba
  // contra "inspected", un valor que la columna real nunca tiene (siempre es
  // "ok") -- el certificado detallado mostraba "Sin Actividad" y 0% para
  // cada dispositivo sin importar lo que reporto el tecnico.
  const { data: inspections } = await supabase
    .from("device_inspections")
    .select(
      `
      *,
      client_location_devices (
        device_number,
        location_detail,
        device_types ( name ),
        location_zones ( name )
      )
    `,
    )
    .eq("service_execution_id", executionId)
    .order("created_at")

  // Tabla pensada para estaciones de cebo de roedores (columnas como "N°
  // Cebo Repuesto", "Reposicion de Cabo"). Para los tipos que no encajan en
  // ese molde (Trampa de Golpe, Captura Viva, Equipo TUV, tratamientos de
  // area) se mapea lo que aplica y se deja en blanco lo que no -- un
  // rediseño de la tabla para reflejar cada tipo es un trabajo aparte, mas
  // grande que esta correccion de datos.
  const deviceRows: DeviceInspectionRow[] =
    inspections?.map((inspection) => {
      const cd = (inspection.custom_data || {}) as Record<string, unknown>
      const device = inspection.client_location_devices as any

      const unidadPresente = cd["unidad_presente"]
      const estado = String(cd["estado"] ?? cd["estado_dispositivo"] ?? "")
      const consumo = cd["porcentaje_consumo"]
      const consumoNum = typeof consumo === "string" ? Number.parseInt(consumo) || 0 : Number(consumo) || 0

      // "Actividad" = algo encontrado: captura de roedor, trampa disparada,
      // insectos capturados, lamina saturada -- segun el tipo de dispositivo.
      const activityPresent =
        estado === "Captura" || estado === "Disparada" || estado === "Saturada" ||
        cd["roedor_capturado"] === true || cd["insectos_capturados"] === true

      const conservationState =
        estado === "Buena" || estado === "Bien" || estado === "Intacta" ? "Buen estado"
        : estado === "Dañada" || estado === "Deteriorada" || estado === "Mal estado" ? "Mal estado"
        : estado === "Extraviada" || estado === "Bloqueada" ? estado
        : estado || "Sin dato"

      return {
        date: new Date(inspection.inspection_date || inspection.created_at).toLocaleDateString("es-CL"),
        area: device?.location_zones?.name || device?.location_detail || "Exterior",
        perimeter: device?.location_detail || "",
        deviceCode: device?.device_number || "",
        technician: baseData.technicianName,
        stationType: device?.device_types?.name || "",
        stationPresent: unidadPresente !== false,
        activityPresent,
        consumptionPercentage: consumoNum,
        conservationState,
        baitRepositioned: cd["repone_cebo"] === true,
        baitRepositionedCount: cd["repone_cebo"] === true ? 1 : 0,
        cableReplaced: cd["cambio_tubo"] === true,
        cableReplacedCount: cd["cambio_tubo"] === true ? 1 : 0,
        maintenanceType: cd["repone_unidad"] === true ? "Reposición de unidad" : "Mantención General",
        stationOperational: cd["unidad_operativa"] !== false,
        notes: String(cd["observaciones"] ?? inspection.observations ?? ""),
      }
    }) || []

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
  certificateUrl?: string,
) {
  const supabase = await createClient()

  const update: Record<string, unknown> = {
    certificate_number: certificateNumber,
    certificate_generated: true,
  }
  // certificate_url alimenta el link "Descargar Certificado" del correo al
  // cliente (sendServiceEmail mas abajo) -- antes nada lo escribia nunca,
  // asi que ese link siempre quedaba en "#".
  if (certificateUrl) update.certificate_url = certificateUrl

  const { error } = await supabase
    .from("service_executions")
    .update(update)
    .eq("id", executionId)

  if (error) return { success: false, error: error.message }

  revalidatePath("/dashboard/services")
  return { success: true }
}

// ─── Mark service as finalizado after certificate is sent ─────────────────────
export async function finalizeService(executionId: string, serviceId: string) {
  const supabase = await createClient()

  // trigger_update_technician_performance (en scheduled_services) espera
  // NEW.started_at/NEW.completed_at para calcular metricas del tecnico --
  // sin esto, "DATE_TRUNC('month', NULL)" revienta el NOT NULL de
  // technician_performance.period_start y toda la validacion fallaba
  // (ver migracion 20260808000001). scheduled_services no se actualizaba
  // nunca con esas fechas; se copian desde el execution real.
  const { data: execution } = await supabase
    .from("service_executions")
    .select("started_at, completed_at")
    .eq("id", executionId)
    .single()

  const now = new Date().toISOString()

  const [execRes, svcRes] = await Promise.all([
    supabase
      .from("service_executions")
      .update({ execution_status: "completed", completed_at: execution?.completed_at || now })
      .eq("id", executionId),
    supabase
      .from("scheduled_services")
      .update({
        status: "completed",
        started_at: execution?.started_at || now,
        completed_at: execution?.completed_at || now,
      })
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
