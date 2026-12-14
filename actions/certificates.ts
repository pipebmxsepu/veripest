"use server"

import { compareInspectionUnits, inspectionEvidence, readPercentage } from "@/lib/inspection-evidence"
import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import type { CertificateData, DetailedCertificateData, DeviceInspectionRow, AreaTreatmentRow } from "@/types/certificate"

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
          address,
          requester_name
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

  if (!company?.name) return { success: false, error: "No se pudo identificar a la empresa del servicio." }

  // Ficha del tecnico (RUT y firma guardada en su perfil de RRHH). La firma
  // capturada en el momento de la ejecucion (execution.technician_signature_url)
  // tiene prioridad si existe, pero cuando el tecnico no firmo esa visita en
  // particular con el lapiz digital, el certificado no debe quedar sin firma
  // -- se usa la firma que el tecnico ya tiene guardada en su perfil.
  const { data: technicianProfile } = execution.scheduled_services.technician_id
    ? await supabase
        .from("technicians")
        .select("rut, signature_url")
        .eq("user_profile_id", execution.scheduled_services.technician_id)
        .eq("company_id", execution.scheduled_services.company_id)
        .maybeSingle()
    : { data: null }

  // Get product applications. Antes esto hacia .select("*") sobre
  // service_product_usage, una tabla que NO tiene columnas product_name/
  // active_ingredient/concentration/unit propias -- esos datos viven en
  // inventory_products (registro ISP, ingrediente activo, concentracion,
  // marca), enlazada por product_id. Sin este join, la tabla de productos
  // del certificado siempre salia con todos los campos en blanco/undefined.
  const { data: applications } = await supabase
    .from("service_product_usage")
    .select(
      `
      *,
      inventory_products (
        name, brand, isp_registry, active_ingredient, concentration, description, service_category
      )
    `,
    )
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
  // scheduled_date es un "date" de Postgres (sin hora) -- new Date(string)
  // lo parsea como medianoche UTC, y toLocaleDateString("es-CL") lo vuelve a
  // mostrar en la zona horaria local (Chile, UTC-4/-5), corriendo la fecha
  // un dia hacia atras en el certificado. Se parsean los componentes y se
  // construye la fecha en hora local para evitar el corrimiento.
  const [serviceYear, serviceMonth, serviceDay] = service.scheduled_date.split("-").map(Number)
  const serviceDate = new Date(serviceYear, serviceMonth - 1, serviceDay)
  const expirationDate = new Date(serviceDate)
  expirationDate.setMonth(expirationDate.getMonth() + 3)

  // Etiquetas de categoria para agrupar la tabla de productos por
  // tratamiento (igual que el certificado de referencia: una tabla
  // "Tratamiento de Desratización", otra "Tratamiento de Higienización").
  // inventory_products.service_category es el unico dato que vincula un
  // producto a un tratamiento -- cuando no esta cargado (dato opcional,
  // no todos los productos existentes lo tienen), el producto cae en un
  // grupo generico en vez de perderse.
  const CATEGORY_LABELS: Record<string, string> = {
    desratizacion: "Desratización",
    desratizacion_escalera: "Desratización Escalera",
    desinsectacion: "Desinsectación",
    desinsectacion_quimica: "Desinsectación Química",
    higienizacion: "Higienización",
    higienizado: "Higienización",
    sanitizacion: "Sanitización",
    aves: "Control de Aves",
    exclusion: "Exclusión",
  }
  const TREATMENT_LABELS: Record<string, string> = Object.fromEntries(
    Object.entries(CATEGORY_LABELS).map(([k, v]) => [k, `Tratamiento de ${v}`]),
  )

  const productApplications: CertificateData["productApplications"] =
    (applications || []).map((app: any) => {
      const product = app.inventory_products
      return {
        productName: product?.name || "Producto",
        brand: product?.brand || "Genérico",
        ispRegistry: product?.isp_registry || "Genérico",
        presentation: product?.description || "",
        dose: app.dilution_rate || "",
        activeIngredient: product?.active_ingredient || "Genérico",
        concentration: product?.concentration || "Genérico",
        quantity: `${app.quantity_used ?? 0} ${app.quantity_unit || ""}`.trim(),
        applicationArea: app.application_area || "",
        applicationMethod: app.application_method || "",
        targetPest: app.target_pest || "",
        _category: product?.service_category as string | null,
      }
    })

  const groupedByTreatment = new Map<string, typeof productApplications>()
  for (const p of productApplications) {
    const label = (p as any)._category ? TREATMENT_LABELS[(p as any)._category] || "Producto sin categoría asignada" : "Producto sin categoría asignada"
    if (!groupedByTreatment.has(label)) groupedByTreatment.set(label, [])
    groupedByTreatment.get(label)!.push(p)
  }
  const productApplicationsByTreatment = Array.from(groupedByTreatment.entries()).map(
    ([treatmentName, products]) => ({ treatmentName, products }),
  )

  const recordedWork = execution.work_description?.split("\n\n--- Datos del área ---\n", 1)[0]?.trim()
  const workText = recordedWork && !recordedWork.startsWith("{") ? recordedWork : ""

  const certificateData: CertificateData = {
    // Company info
    // Nombres de columna reales en "companies": name (no company_name),
    // contact_phone (no phone), contact_email (no email) -- ninguno de los
    // 3 leia el valor real antes de este fix.
    companyName: company.name,
    companyRUT: company?.rut || "",
    companyAddress: company?.address || "",
    companyPhone: company?.contact_phone || "",
    companyEmail: company?.contact_email || "",
    companyLogo: company?.logo_url || undefined,

    sanitaryResolution: company?.sanitary_resolution_number
      ? {
          number: company.sanitary_resolution_number,
          authority: company.sanitary_resolution_authority || "",
          date: company.sanitary_resolution_date
            ? new Date(company.sanitary_resolution_date).toLocaleDateString("es-CL")
            : null,
        }
      : undefined,
    technicalManager: company?.technical_manager_name
      ? {
          name: company.technical_manager_name,
          rut: company.technical_manager_rut || "",
          title: company.technical_manager_title || "Responsable Técnico",
          signature: company.technical_manager_signature_url || undefined,
        }
      : undefined,
    legalRepresentative: company?.legal_representative
      ? { name: company.legal_representative, rut: company.legal_representative_rut || "" }
      : undefined,

    // Certificate info
    folioNumber,
    serviceDate: serviceDate.toLocaleDateString("es-CL"),
    expirationDate: expirationDate.toLocaleDateString("es-CL"),

    // Client/Property info
    clientName: client.fantasy_name || client.client_name,
    clientRUT: client.client_rut || "",
    requestedByName: client.requester_name || client.client_name,
    propertyAddress: location.address,
    propertyOwner: client.client_name,
    // La direccion del certificado debe ser la de la sede tratada
    // (location.address), no la casa matriz del cliente -- antes
    // client.address (nivel empresa) tenia prioridad y el certificado
    // mostraba la direccion equivocada cuando el cliente tiene mas de una
    // sede.
    propertyOwnerAddress: location.address || client.address,
    propertyType: location.location_type || "Comercial",

    // Diagnóstico previo -- se ingresa por servicio (EditServiceModal)
    pestSpecies: service.pest_species || undefined,
    infestationGrade: service.infestation_grade || undefined,

    // Service info
    serviceType: service.service_types?.name || "Servicio de Control de Plagas",
    // service_types.category es un slug interno ("desratizacion"), nunca
    // se humanizaba para mostrarlo en el certificado -- salia tal cual en
    // la seccion "Tratamientos Realizados".
    treatmentType: CATEGORY_LABELS[service.service_types?.category] || service.service_types?.category || "Desinsectación",
    serviceCategoryNames: productApplicationsByTreatment.length > 0
      ? productApplicationsByTreatment.map((g) => g.treatmentName.replace("Tratamiento de ", ""))
      : [CATEGORY_LABELS[service.service_types?.category] || service.service_types?.category || "Desinsectación"],
    areasTreated: execution.areas_treated || [],
    treatmentDate: serviceDate.toLocaleDateString("es-CL"),

    // Products
    productApplications: productApplications.map(({ _category, ...p }: any) => p),
    productApplicationsByTreatment,

    // Observations -- "observations" es texto libre opcional que el tecnico
    // puede escribir a mano; "work_description" es el resumen autogenerado a
    // partir de las inspecciones (ver actions/service-execution.ts). Cuando
    // el tecnico no escribe nada a mano, el certificado igual debe mostrar
    // que se hizo, no un generico "sin observaciones" -- antes ignoraba
    // work_description por completo aunque tuviera contenido real.
    observations: [
      workText && `Trabajo realizado: ${workText}`,
      execution.observations?.trim() && `Observaciones: ${execution.observations.trim()}`,
    ].filter(Boolean).join("\n") || "Sin observaciones adicionales.",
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
    gpsVerificationEnd:
      execution.end_latitude != null && execution.end_longitude != null
        ? {
            latitude: execution.end_latitude,
            longitude: execution.end_longitude,
            timestamp: execution.completed_at
              ? new Date(execution.completed_at).toLocaleString("es-CL")
              : null,
          }
        : undefined,

    // Signatures. "Técnico Aplicador" es quien ejecuta el servicio en
    // terreno -- antes se le asignaba el titulo "Ingeniero Agrónomo" de
    // forma fija sin importar quien fuera, lo cual no es correcto (ese
    // titulo corresponde al Responsable Técnico, un rol de la empresa,
    // ver technicalManager arriba).
    technicianName: service.technician?.full_name || "Técnico Responsable",
    technicianTitle: "Técnico Aplicador",
    technicianRUT: technicianProfile?.rut || "",
    technicianSignature: execution.technician_signature_url || technicianProfile?.signature_url || undefined,
    // La firma de "Recibe" mostraba clientName (razon social/nombre de
    // fantasia de la empresa cliente, ej. "Supermercado El Roble") en vez
    // de quien realmente firmo (execution.client_name_signed, ej. "Carlos
    // Vega") -- nunca se leia esa columna, aunque ya se capturaba en el
    // flujo de ejecucion del tecnico.
    clientSignerName: execution.client_signature_url ? execution.client_name_signed || "Firmante sin identificar" : "Sin firma del cliente",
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

  const deviceFields = "*, client_location_devices (device_number, location_detail, device_types (name), location_zones (name))"
  const typed = await supabase.from("device_inspections")
    .select(`${deviceFields}, service_types!device_inspections_area_service_type_id_fkey (name)`)
    .eq("service_execution_id", executionId)
    .order("inspection_date", { ascending: false })
  let inspectionRows = typed.data
  if (typed.error) {
    if (typed.error.code !== "PGRST200" || !typed.error.message.includes("service_types")) {
      return { success: false, error: "No se pudieron leer las inspecciones del servicio." }
    }
    const legacy = await supabase.from("device_inspections").select(deviceFields)
      .eq("service_execution_id", executionId).order("inspection_date", { ascending: false })
    if (legacy.error) return { success: false, error: "No se pudieron leer las inspecciones del servicio." }
    inspectionRows = (legacy.data ?? []).map((row) => ({ ...row, area_service_type_id: null, service_types: null }))
  }
  const unique = new Map<string, NonNullable<typeof inspectionRows>[number]>()
  for (const row of inspectionRows ?? []) {
    const key = row.device_id ? `device:${row.device_id}` : row.area_service_type_id ? `area:${row.area_service_type_id}` : row.id
    if (!unique.has(key)) unique.set(key, row)
  }
  const inspections = [...unique.values()]

  const previousVisit = await getPreviousVisitSummary(supabase, executionId)

  // Tratamientos de area (Desinsectacion quimica / Higienizado /
  // Sanitizado) no tienen dispositivo fisico -- antes vivian mezclados en
  // esta misma tabla, con la mayoria de las columnas ("N° Cebo Repuesto",
  // "Reposicion Tubo UV", etc.) en blanco porque no les aplican. Ahora se
  // separan en dos listas desde aca: deviceInspectionsRaw solo dispositivos
  // fisicos, areaInspectionsRaw solo tratamientos de area -- cada uno con
  // su propia tabla en el PDF (ver certificate-generator.ts).
  const deviceInspectionsRaw = inspections?.filter((i) => i.client_location_devices) || []
  const areaInspectionsRaw = inspections?.filter((i) => !i.client_location_devices && i.area_service_type_id) || []

  // Especies capturadas: solo lo registran los tipos de dispositivo con
  // captura (Captura Viva, Captura Viva con Lámina, Trampa de Golpe) via
  // "especie_capturada" + "cantidad_capturada" en custom_data. Se agrupa
  // por especie sumando cantidades -- antes esta informacion no se
  // mostraba en ningun documento, quedaba enterrada en custom_data.
  const speciesCounts = new Map<string, number>()
  for (const inspection of deviceInspectionsRaw) {
    const cd = (inspection.custom_data || {}) as Record<string, unknown>
    const { species, rodentCount } = inspectionEvidence(cd)
    if (rodentCount > 0) speciesCounts.set(species, (speciesCounts.get(species) || 0) + rodentCount)
  }
  const speciesCaptured = Array.from(speciesCounts.entries())
    .map(([species, count]) => ({ species, count }))
    .sort((a, b) => b.count - a.count)

  const deviceRows: DeviceInspectionRow[] =
    deviceInspectionsRaw.map((inspection) => {
      const cd = (inspection.custom_data || {}) as Record<string, unknown>
      const device = inspection.client_location_devices as any

      const { presence, state: estado, activity, operational } = inspectionEvidence(cd)
      const consumoNum = readPercentage(cd["porcentaje_consumo"])

      const conservationState =
        estado === "Buena" || estado === "Bien" || estado === "Intacta" ? "Buen estado"
        : estado === "Dañada" || estado === "Deteriorada" || estado === "Mal estado" ? "Mal estado"
        : estado === "Extraviada" || estado === "Bloqueada" ? estado
        : estado || "Sin dato"

      // Fotos de la unidad: los campos dinamicos tipo "photo" (ver
      // device_type_custom_fields, ej. "foto_lamina") guardan la imagen
      // como data URL directamente dentro de custom_data -- no hay una
      // columna dedicada poblada por el flujo real del tecnico. Se
      // escanean los valores de custom_data buscando cualquier string que
      // parezca una imagen (data URL o URL de foto), en vez de depender
      // de nombres de campo especificos que cambian por tipo de
      // dispositivo. Se agregan tambien photo_before/photo_after/
      // device_photos por si algun otro flujo llega a poblarlos.
      const isImageValue = (v: unknown): v is string =>
        typeof v === "string" && (v.startsWith("data:image/") || /\.(jpe?g|png|webp|heic)(\?|$)/i.test(v))
      const customDataPhotos = Object.values(cd).filter(isImageValue)
      const dedicatedPhotos = [
        inspection.photo_before,
        inspection.photo_after,
        ...(Array.isArray(inspection.device_photos) ? inspection.device_photos : []),
      ].filter(isImageValue)
      const photos = Array.from(new Set([...customDataPhotos, ...dedicatedPhotos]))

      return {
        photos,
        date: new Date(inspection.inspection_date || inspection.created_at).toLocaleDateString("es-CL"),
        area: device?.location_zones?.name || device?.location_detail || "Sin zona registrada",
        perimeter: device?.location_detail || "",
        deviceCode: device?.device_number || "",
        technician: baseData.technicianName,
        stationType: device?.device_types?.name || "",
        stationPresent: presence,
        activityPresent: activity,
        consumptionPercentage: consumoNum,
        conservationState,
        baitRepositioned: cd["repone_cebo"] === true,
        baitRepositionedCount: cd["repone_cebo"] === true ? 1 : 0,
        // "Cantidad Repuesta (g)" en la tabla del PDF mostraba
        // cableReplacedCount (0 o 1, si se cambio el tubo UV) en vez de
        // los gramos de cebo reales -- el tecnico registraba
        // cantidad_cebo_gr=20 y el certificado siempre mostraba 0.
        // bait_grams_used ya es una columna real de device_inspections,
        // calculada por saveDeviceInspectionV4 a partir de
        // cantidad_cebo_gr/gramos_cebo_1/gramos_cebo_2 -- nunca se leia.
        baitGramsReplaced: Number(inspection.bait_grams_used) || 0,
        cableReplaced: cd["cambio_tubo"] === true,
        cableReplacedCount: cd["cambio_tubo"] === true ? 1 : 0,
        maintenanceType: cd["repone_unidad"] === true ? "Reposición de unidad" : "Mantención General",
        stationOperational: operational,
        notes: String(cd["observaciones"] ?? inspection.observations ?? ""),
      }
    }).sort((a, b) => compareInspectionUnits(a.deviceCode, b.deviceCode))

  // Tratamientos de area: metodologia y agente controlado se guardan bajo
  // nombres de campo distintos segun la categoria (Desinsectacion quimica
  // usa "metodologia" + "plaga_controlada", Higienizado usa
  // "metodo_aplicacion" + "tipos_control", Sanitizado usa "tipo_sanitizacion"
  // + "tipos_control") -- se intentan en orden en vez de asumir uno solo.
  const areaRows: AreaTreatmentRow[] = areaInspectionsRaw.map((inspection) => {
    const cd = (inspection.custom_data || {}) as Record<string, unknown>
    const joinIfArray = (v: unknown) => (Array.isArray(v) ? v.join(", ") : (v as string | undefined))

    const methodology =
      (cd["metodologia"] as string) || (cd["metodo_aplicacion"] as string) || (cd["tipo_sanitizacion"] as string) || "—"
    const controlledAgent =
      (cd["plaga_controlada"] as string) || joinIfArray(cd["tipos_control"]) || "—"
    const safetyMeasure =
      cd["señalizacion"] === true ? "Área señalizada"
      : cd["area_evacuada"] === true ? "Área evacuada"
      : cd["area_evacuada"] === false ? "Sin evacuar"
      : "—"

    return {
      date: new Date(inspection.inspection_date || inspection.created_at).toLocaleDateString("es-CL"),
      treatmentName: (inspection as any).service_types?.name || "Tratamiento de área",
      methodology,
      reentryMinutes: Number(cd["tiempo_reingreso_min"]) || 0,
      controlledAgent,
      safetyMeasure,
      notes: String(cd["observaciones"] ?? inspection.observations ?? ""),
    }
  })

  const detailedData: DetailedCertificateData = {
    ...baseData,
    deviceInspections: deviceRows,
    areaTreatments: areaRows,
    speciesCaptured,
    previousVisit,
  }

  return { success: true, data: detailedData }
}

// Busca la visita completada anterior mas reciente en la misma sede (antes
// de esta), y calcula los mismos 3 KPIs que el Resumen Visual del
// certificado (presentes / con actividad / operativas) para poder mostrar
// una comparacion -- "mejoro o empeoro respecto de la ultima vez". Si no
// hay una visita anterior con dispositivos inspeccionados (primera visita
// al local, o la anterior no tuvo dispositivos), devuelve null y el
// certificado simplemente no muestra la comparacion.
async function getPreviousVisitSummary(
  supabase: Awaited<ReturnType<typeof createClient>>,
  currentExecutionId: string,
): Promise<DetailedCertificateData["previousVisit"]> {
  const { data: currentExec } = await supabase
    .from("service_executions")
    .select("scheduled_service_id, scheduled_services ( location_id, scheduled_date )")
    .eq("id", currentExecutionId)
    .single()

  const locationId = (currentExec as any)?.scheduled_services?.location_id
  const currentDate = (currentExec as any)?.scheduled_services?.scheduled_date
  if (!locationId || !currentDate) return null

  const { data: prevService } = await supabase
    .from("scheduled_services")
    .select("scheduled_date, service_executions ( id )")
    .eq("location_id", locationId)
    .eq("status", "completed")
    .lt("scheduled_date", currentDate)
    .order("scheduled_date", { ascending: false })
    .limit(1)
    .maybeSingle()

  const prevExecutionId = (prevService as any)?.service_executions?.[0]?.id
  if (!prevExecutionId) return null

  const { data: prevInspections } = await supabase
    .from("device_inspections")
    .select("custom_data, client_location_devices ( device_number )")
    .eq("service_execution_id", prevExecutionId)

  const prevDeviceRows = (prevInspections || []).filter((i) => i.client_location_devices)
  if (prevDeviceRows.length === 0) return null

  const metrics = prevDeviceRows.map((row) => inspectionEvidence((row.custom_data || {}) as Record<string, unknown>))
  if (metrics.some(({ presence, activity, operational }) => presence === null || activity === null || operational === null)) return null
  const percent = (key: "presence" | "activity" | "operational") =>
    Math.round(metrics.filter((row) => row[key] === true).length / metrics.length * 100)

  return {
    date: new Date((prevService as any).scheduled_date).toLocaleDateString("es-CL"),
    stationsPresentPct: percent("presence"),
    activityPct: percent("activity"),
    operationalPct: percent("operational"),
  }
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
        company_id,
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

    const { data: company } = await supabase
      .from("companies")
      .select("name")
      .eq("id", svc.company_id)
      .single()

    // Antes esto usaba opts.invoiceUrl (la URL de la BOLETA/FACTURA) como
    // link de "Descargar Certificado" cuando includeInvoice estaba
    // marcado -- el boton del correo apuntaba al documento equivocado. El
    // certificado y la boleta ahora son dos links separados en el correo.
    const html = buildCertificateEmail({
      clientName: svc.clients?.client_name || "Cliente",
      serviceName: svc.service_types?.name || "Servicio",
      serviceDate: (() => {
        const [y, m, d] = svc.scheduled_date.split("-").map(Number)
        return new Date(y, m - 1, d).toLocaleDateString("es-CL")
      })(),
      locationName: svc.client_locations?.location_name || "",
      certificateNumber: execution.certificate_number || "N/A",
      certificateUrl: execution.certificate_url || "#",
      companyName: company?.name || "VeriPest",
      invoiceUrl: opts.includeInvoice ? opts.invoiceUrl : undefined,
    })

    await sendEmail({
      to: opts.recipientEmail,
      subject: `Certificado de Servicio - ${execution.certificate_number || "VeriPest"}`,
      html,
    })
  }

  return finalizeService(opts.executionId, opts.serviceId)
}
