"use server"

import { insectShareTotal, inspectionMaterials } from "@/lib/inspection-evidence"
import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { notifyCompanyAdmins } from "@/actions/notifications"
import type {
  ServiceExecution,
  DeviceInspection,
  DeviceFormField,
  ProductApplication,
  ServiceWithDetails,
} from "@/types/service-execution"

// Get service details for execution
export async function getServiceForExecution(serviceId: string): Promise<{
  success: boolean
  data?: ServiceWithDetails
  error?: string
}> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("scheduled_services")
    .select(`
      *,
      clients!inner (
        id,
        client_name
      ),
      client_locations!inner (
        id,
        location_name,
        address
      ),
      service_types (
        id,
        name,
        category
      ),
      technician:user_profiles!scheduled_services_technician_id_fkey (
        id,
        full_name
      ),
      service_executions (*)
    `)
    .eq("id", serviceId)
    .single()

  if (error) {
    console.error("Error fetching service for execution:", error)
    return { success: false, error: error.message }
  }

  const transformed: ServiceWithDetails = {
    id: data.id,
    scheduled_date: data.scheduled_date,
    scheduled_time: data.scheduled_time,
    status: data.status,
    service_price: data.service_price,
    special_instructions: data.special_instructions,
    client_id: data.clients.id,
    client_name: data.clients.client_name,
    location_id: data.client_locations.id,
    location_name: data.client_locations.location_name,
    location_address: data.client_locations.address,
    service_type_id: data.service_types?.id,
    service_type_name: data.service_types?.name,
    service_type_category: data.service_types?.category,
    technician_id: data.technician?.id,
    technician_name: data.technician?.full_name,
    execution: data.service_executions?.[0] || null,
  }

  return { success: true, data: transformed }
}

// Start service execution
export async function startServiceExecution(serviceId: string): Promise<{
  success: boolean
  executionId?: string
  error?: string
}> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return { success: false, error: "No autenticado" }
  }

  // Check if execution already exists
  const { data: existing } = await supabase
    .from("service_executions")
    .select("id")
    .eq("scheduled_service_id", serviceId)
    .single()

  if (existing) {
    return { success: true, executionId: existing.id }
  }

  // Create new execution
  const { data: execution, error } = await supabase
    .from("service_executions")
    .insert({
      scheduled_service_id: serviceId,
      started_at: new Date().toISOString(),
      // La columna se llama technician_id; executed_by no existe en la tabla,
      // asi que este insert fallaba siempre. El flujo del tecnico usa
      // /api/services/start-execution, que si captura la hora del dispositivo.
      technician_id: user.id,
      execution_status: "in_progress",
      payment_status: "pending",
    })
    .select()
    .single()

  if (error) {
    console.error("Error starting execution:", error)
    return { success: false, error: error.message }
  }

  // Update scheduled service status
  await supabase.from("scheduled_services").update({ status: "in_progress" }).eq("id", serviceId)

  revalidatePath("/dashboard/services")
  return { success: true, executionId: execution.id }
}

// Get devices for inspection
export async function getDevicesForInspection(
  locationId: string,
  executionId: string,
  serviceCategory?: string,
): Promise<{
  success: boolean
  data?: DeviceInspection[]
  error?: string
}> {
  const supabase = await createClient()

  // First, check if we already have inspection records for this execution
  const { data: existingInspections } = await supabase
    .from("device_inspections")
    .select(`
      *,
      device_types:device_type_id (
        id,
        name
      )
    `)
    .eq("service_execution_id", executionId)

  if (existingInspections && existingInspections.length > 0) {
    const enriched = existingInspections.map((i: any) => ({
      ...i,
      device_type: i.device_types ?? null,
    }))
    return { success: true, data: enriched }
  }

  // Get all devices from the location
  const { data: devices, error } = await supabase
    .from("client_location_devices")
    .select(`
      id,
      device_number,
      device_name,
      location_detail,
      device_types (
        id,
        name,
        service_category
      ),
      location_zones (
        id,
        name
      )
    `)
    .eq("location_id", locationId)
    .eq("is_active", true)
    .order("device_number")

  if (error) {
    console.error("Error fetching devices:", error)
    return { success: false, error: error.message }
  }

  const sc = (serviceCategory || "").toLowerCase()

  // Inject a virtual device for area-based services with no physical devices
  if ((!devices || devices.length === 0) && (sc.includes("higieniz") || sc.includes("sanitiz") || sc.includes("desinsect") || sc.includes("aves") || sc.includes("exclusion"))) {
    const virtualId = `virtual_${locationId}_${sc}`
    const areaNames: Record<string, string> = {
      higienizado: "Área de Higienizado",
      sanitizacion: "Área de Sanitización",
      desinsectacion: "Área de Desinsectación",
    }
    const areaName = areaNames[sc] || `Área de ${serviceCategory || "Servicio"}`
    const virtualDevice: DeviceInspection = {
      id: virtualId,
      service_execution_id: executionId,
      device_id: virtualId,
      device_number: "ÁREA",
      device_type: areaName,
      device_type_id: null,
      zone_name: "Área de servicio",
      status: "pending" as const,
      condition: null,
      activity_level: null,
      findings: null,
      actions_taken: null,
      bait_replaced: false,
      bait_consumed_percentage: null,
      photo_url: null,
      inspected_at: null,
      form_data: {},
      units_consumed: 0,
      bait_grams_used: 0,
      photo_urls: [],
      is_virtual: true,
    }

    return {
      success: true,
      data: [{
        ...virtualDevice,
        device_types: { id: null, name: areaName },
        device_type: { id: null, name: areaName },
      }] as any,
    }
  }

  // Create inspection records for each device
  const inspections: DeviceInspection[] = (devices || []).map((device) => ({
    id: crypto.randomUUID(),
    service_execution_id: executionId,
    device_id: device.id,
    device_number: device.device_number,
    device_type: (device.device_types as any)?.[0]?.name || "Desconocido",
    device_type_id: (device.device_types as any)?.[0]?.id || null,
    zone_name: (device.location_zones as any)?.[0]?.name || device.location_detail,
    status: "pending" as const,
    condition: null,
    activity_level: null,
    findings: null,
    actions_taken: null,
    bait_replaced: false,
    bait_consumed_percentage: null,
    photo_url: null,
    inspected_at: null,
    form_data: {},
    units_consumed: 0,
    bait_grams_used: 0,
    photo_urls: [],
  }))

  // Insert inspection records — persist device_type_id so the form fields can be loaded.
  if (inspections.length > 0) {
    const { error: insertError } = await supabase.from("device_inspections").upsert(
      inspections.map((i) => ({
        id: i.id,
        service_execution_id: i.service_execution_id,
        device_id: i.device_id,
        device_type_id: i.device_type_id,
        status: i.status,
        custom_data: {},
      })),
      { onConflict: "service_execution_id,device_id", ignoreDuplicates: true },
    )

    if (insertError) {
      console.error("Error creating inspection records:", insertError)
    }
  }

  const enriched = inspections.map((insp) => ({
    ...insp,
    device_types: {
      id: insp.device_type_id,
      name: insp.device_type,
    },
    device_type: {
      id: insp.device_type_id,
      name: insp.device_type,
    },
  }))

  return { success: true, data: enriched as any }
}

// Update device inspection
export async function updateDeviceInspection(
  inspectionId: string,
  data: Partial<DeviceInspection>,
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  const { error } = await supabase
    .from("device_inspections")
    .update({
      ...data,
      status: "inspected",
      inspected_at: new Date().toISOString(),
    })
    .eq("id", inspectionId)

  if (error) {
    console.error("Error updating inspection:", error)
    return { success: false, error: error.message }
  }

  return { success: true }
}

// ─── NEW v4 ───────────────────────────────────────────────────────────────────

// Get dynamic form fields for a device type.
// deviceName: the individual device's own name (e.g. "Captura Viva #35"),
// which is more specific than the device type name from the DB.
export async function getDeviceFormFields(
  deviceTypeId: string,
  deviceName = "",
  requiresBaitHint?: boolean, // passed from client - avoids re-querying device_types
  categoryOverride?: string,  // explicit category when deviceTypeId is empty (e.g. area services)
): Promise<{
  success: boolean
  data?: DeviceFormField[]
  error?: string
}> {
  const supabase = await createClient()

  // Area services: deviceTypeId is empty — skip DB queries, go straight to hardcoded defaults
  if (!deviceTypeId) {
    const defaults = getDefaultFormFields("", deviceName, categoryOverride || "")
    return { success: true, data: defaults }
  }

  // Only re-query device_types if the hint wasn't provided
  const [{ data: customFields, error }, dtResult] = await Promise.all([
    supabase
      .from("device_type_custom_fields")
      .select("*")
      .eq("device_type_id", deviceTypeId)
      .order("display_order", { ascending: true }),
    requiresBaitHint === undefined
      ? supabase
          .from("device_types")
          .select("name, service_category, requires_bait")
          .eq("id", deviceTypeId)
          .single()
      : Promise.resolve({ data: null, error: null }),
  ])

  if (error) {
    console.error("[v0] Error fetching form fields:", error)
    return { success: false, error: error.message }
  }

  const dt = dtResult.data as { name: string; service_category: string; requires_bait: boolean } | null

  // Parse field_options from string to array if needed
  const fields: DeviceFormField[] = (customFields || []).map((f: any) => ({
    ...f,
    field_options:
      typeof f.field_options === "string"
        ? JSON.parse(f.field_options)
        : f.field_options,
  }))

  // Only fall back to hardcoded defaults when no custom fields exist in the DB.
  // Otherwise always return the DB fields so seed data takes effect.
  if (fields.length === 0) {
    const defaults = getDefaultFormFields(deviceTypeId, `${dt?.name || ""} ${deviceName}`, categoryOverride || dt?.service_category || "")
    return { success: true, data: defaults }
  }

  // Las condiciones de visibilidad viven en device_type_custom_fields, no aca.
  // Antes habia un bloque que detectaba dispositivos de lamina por nombre
  // ("captura viva" + "lamina"/"tubo"/"adhesiv" en el texto) y les sobrescribia
  // estado_lamina, reemplazo_lamina y unidad_operativa despues de leerlos de la
  // base. Era fragil (dependia de que el nombre calzara con el patron) y
  // quedaba desactualizado respecto de la base: llego a pisar un valor
  // corregido en migraciones posteriores. Con las condiciones ya correctas en
  // device_type_custom_fields (ver 20260806000006 y 20260806000008), este
  // bloque es puro riesgo sin beneficio.

  return { success: true, data: fields }
}

// Default form fields used when a device type has no custom fields configured.
function getDefaultFormFields(deviceTypeId: string, name: string, category: string): DeviceFormField[] {
  const n = (name || "").toLowerCase()
  const c = (category || "").toLowerCase()
  const mk = (
    field_name: string,
    field_label: string,
    field_type: string,
    display_order: number,
    field_options: string[] | null = null,
    is_required = false,
    conditional_on: string | null = null,
    conditional_value: string | null = null,
    section: string | null = null,
    auto_trigger?: string,
  ): DeviceFormField =>
    ({
      id: `default-${deviceTypeId}-${field_name}`,
      device_type_id: deviceTypeId,
      field_name,
      field_label,
      field_type,
      field_options,
      is_required,
      display_order,
      conditional_on,
      conditional_value,
      display_group: section,
      auto_trigger,
    }) as any

  // ── Helper: does the device name look like a UV / lamp / TUV? ──────
  const isUVLamp = (s: string) =>
    s.includes("tuv") || s.includes("uv") || s.includes("lampara") || s.includes("lámpara") ||
    s.includes("luz") || s.includes("electroinsectocutor") || s.includes("electrocutador") ||
    s.includes("insectocutor") || s.includes("volador") || s.includes("control de vuelo") ||
    s.includes("equipo uv") || s.includes("luz uv")

  // ── Helper: does the device name look like an adhesive trap? ───────
  const isAdhesive = (s: string) =>
    s.includes("pegamento") || s.includes("adhesiv") || s.includes("lámina") || s.includes("lamina") ||
    s.includes("tablero") || s.includes("sticky") || s.includes("glue") || s.includes("trampa insecto") ||
    s.includes("triangulo") || s.includes("triángulo")

  // ── Helper: does the device name look like chemical equipment? ─────
  const isChemical = (s: string) =>
    s.includes("mochila") || s.includes("nebuliz") || s.includes("termonebuliz") ||
    s.includes("atomizador") || s.includes("aspersor") || s.includes("aspersion") ||
    s.includes("fumig") || s.includes("insecticida") || s.includes("equipo quimico") ||
    s.includes("motopulveriz") || s.includes("rociador") || s.includes("vaporiz") ||
    s.includes("gel") || s.includes("feromona") || s.includes("pintura") || s.includes("parche") ||
    s.includes("inyeccion") || s.includes("inyección") || s.includes("espolvoreo") ||
    s.includes("aspirado") || s.includes("gases fumigantes") || s.includes("vapor") ||
    s.includes("puntual") || s.includes("espuma") || s.includes("nube de humo")

  // ── Helper: does the device name look like a bait station? ─────────
  const isBaitStation = (s: string) =>
    s.includes("ceba") || s.includes("racimo") || s.includes("tubo cebadero") ||
    s.includes("caja cebadera")

  // ── Helper: does the device name look like a live trap? ────────────
  const isLiveTrap = (s: string) =>
    s.includes("captura viva") || s.includes("trampa viva") || s.includes("live trap")

  // ── Helper: live trap with adhesive lamina (also matches tube with lamina inside) ──
  const isLiveTrapWithLamina = (s: string) =>
    // "Captura Viva con Lámina" se renombro a "Captura con Lámina Adhesiva"
    // (feedback de un tecnico) -- se agrega ese patron para no perder el match.
    (s.includes("captura viva") || s.includes("trampa viva") || s.includes("captura con lámina") || s.includes("captura con lamina")) &&
    (s.includes("lámina") || s.includes("lamina") || s.includes("adhesiv") || s.includes("tubo"))

  // ── Helper: does the device name look like a snap trap? ────────────
  const isSnapTrap = (s: string) =>
    s.includes("trampa golpe") || s.includes("trampa de golpe") || s.includes("snap") ||
    s.includes("golpe")

  // ═════════════════════════════════════════════════════════════════════
  //  CATEGORY-BASED DISPATCH (primary criterion)
  // ═════════════════════════════════════════════════════════════════════

  // ── 1. Higienizado / Sanitizado — always area service ──────────────
  if (c.includes("higieniz")) {
    return [
      mk("metodo_aplicacion",      "Método de Aplicación",        "select",  1,  ["Aspersión", "Aspersión focalizada", "Nebulización (ULV)", "Motopulverización", "Rociador", "Termonebulización", "Vaporización"], true, null, null, "tratamiento"),
      mk("metodo_aplicacion_otro", "Especificar método",          "text",    2,  null,                                                                                                  false, "metodo_aplicacion", "Otro", "tratamiento"),
      mk("tiempo_reingreso_min",   "Tiempo de Reingreso (minutos)","number",  3,  null,                                                                                                  true, null, null, "datos"),
      mk("tipos_control",          "Agentes Controlados",          "multiselect", 4, ["Virus", "Bacterias", "Esporas bacterianas", "Moho", "Hongos"],                                       true, null, null, "plagas"),
      mk("senalizacion",           "¿Se señalizó el área?",        "boolean", 5,  null,                                                                                                  true, null, null, "cierre"),
      mk("observaciones",          "Observaciones",               "text",    20, null,                                                                                                  false, null, null, "cierre"),
    ]
  }

  if (c.includes("sanitiz")) {
    return [
      mk("tipo_sanitizacion",      "Tipo de Sanitización",        "select",  1,  ["Sanitización ambiental", "Superficies", "Equipos", "Desinfección profunda", "Otro"], true, null, null, "datos"),
      mk("tipo_sanitizacion_otro", "Especificar tipo",            "text",    2,  null,                                                                                                  false, "tipo_sanitizacion", "Otro", "datos"),
      mk("metodo_aplicacion",      "Método de Aplicación",        "select",  3,  ["Nebulización ULV", "Fogging térmico", "Aspersión", "Aplicación directa", "Ozono", "Otro"],   true, null, null, "tratamiento"),
      mk("metodo_aplicacion_otro", "Especificar método",          "text",    4,  null,                                                                                                  false, "metodo_aplicacion", "Otro", "tratamiento"),
      mk("tiempo_reingreso_min",   "Tiempo de Reingreso (minutos)","number",  5,  null,                                                                                                  true, null, null, "datos"),
      mk("tipos_control",          "Agentes Controlados",          "multiselect", 6, ["Virus", "Bacterias", "Esporas bacterianas", "Moho", "Hongos"],                                       true, null, null, "plagas"),
      mk("concentracion",          "Concentración (%)",           "number",  7,  null,                                                                                                  true, null, null, "datos"),
      mk("dosis_m2",               "Dosis por m² (ml)",           "number",  8,  null,                                                                                                  false, null, null, "datos"),
      mk("area_total_m2",          "Área Total Tratada (m²)",     "number",  9,  null,                                                                                                  true, null, null, "datos"),
      mk("area_evacuada",          "¿El área fue evacuada?",      "boolean", 10, null,                                                                                                  true, null, null, "datos"),
      mk("razon_no_evacuada",      "Razón",                       "text",    11, null,                                                                                                  false, "area_evacuada", "false", "datos"),
      mk("tiempo_exposicion",      "Tiempo de Exposición (min)",  "number",  12, null,                                                                                                  true, null, null, "datos"),
      mk("tiempo_ventilacion",     "Tiempo de ventilación post-aplicación (min)", "number", 13, null,                                                                                 false, "area_evacuada", "true", "datos"),
      mk("areas_especificas",      "Áreas Específicas",           "multiselect", 14, ["Cocina", "Baño", "Comedor", "Bodega", "Habitaciones", "HVAC", "Perímetro", "Otro"],              true, null, null, "areas"),
      mk("nivel_riesgo_biologico", "Nivel de Riesgo Biológico",   "select",  15, ["Bajo", "Medio", "Alto", "Crítico"],                                                                true, null, null, "datos"),
      mk("seguimiento_riesgo",     "¿Se recomienda seguimiento?", "boolean", 16, null,                                                                                                  false, null, null, "cierre"),
      mk("muestras_validacion",    "¿Se tomaron muestras para validación?", "boolean", 17, null,                                                                                       false, null, null, "cierre"),
      mk("observaciones",          "Observaciones",               "text",    20, null,                                                                                                  false, null, null, "cierre"),
    ]
  }

  // ── 2. Desinsectación — 3 sub-tipos ────────────────────────────────
  if (c.includes("desinsect")) {
    // Sub-tipo A: UV / Lámpara / TUV — monitoreo de equipo con Unidad Presente
    if (isUVLamp(n)) {
      return [
        mk("unidad_presente",            "Unidad Presente",           "boolean", 1,  null,                                                                                  true, null, null, "presencia"),
        // ── Presente ──
        mk("estado_equipo",              "Estado del Equipo",         "select",  2,  ["Bueno", "Sucio", "Dañado", "Sin energía"],                                           true,  "unidad_presente", "true", "inspeccion"),
        mk("estado_tubo_uv",             "Estado del Tubo UV",        "select",  3,  ["Funciona", "Opaco", "Fundido"],                                                         true,  "unidad_presente", "true", "inspeccion"),
        mk("cambio_tubo",                "Se cambió el Tubo UV?",     "boolean", 4,  null,                                                                                   false, "estado_tubo_uv", "Fundido", "inspeccion"),
        mk("estado_lamina_adhesiva",     "Estado Lámina Adhesiva",    "select",  5,  ["Nueva", "25% saturada", "50% saturada", "75% saturada", "100% saturada"],              true,  "unidad_presente", "true", "lamina"),
        mk("cambio_lamina",              "Se cambió la Lámina?",      "boolean", 6,  null,                                                                                   false, "unidad_presente", "true", "lamina", "auto_true_unless:estado_lamina_adhesiva=Nueva"),
        // ── Captura de insectos ──
        mk("insectos_capturados",        "Insectos Capturados?",      "boolean", 7,  null,                                                                                   false, "unidad_presente", "true", "captura"),
        mk("moscas",                     "Moscas",                    "number",  8,  null,                                                                                   false, "insectos_capturados", "true", "captura"),
        mk("porcentaje_moscas",          "% Moscas",                  "number",  9,  null,                                                                                   false, "moscas", "gt:0", "captura"),
        mk("moscas_metalicas",           "Moscas Metálicas",          "number",  10, null,                                                                                   false, "insectos_capturados", "true", "captura"),
        mk("porcentaje_moscas_metalicas","% Moscas Metálicas",       "number",  11, null,                                                                                   false, "moscas_metalicas", "gt:0", "captura"),
        mk("moscas_cadavericas",         "Moscas Cadavéricas",        "number",  12, null,                                                                                   false, "insectos_capturados", "true", "captura"),
        mk("porcentaje_moscas_cadavericas","% Moscas Cadavéricas",   "number",  13, null,                                                                                   false, "moscas_cadavericas", "gt:0", "captura"),
        mk("drosofilas",                 "Drosófilas",                "number",  14, null,                                                                                   false, "insectos_capturados", "true", "captura"),
        mk("porcentaje_drosofilas",      "% Drosófilas",              "number",  15, null,                                                                                   false, "drosofilas", "gt:0", "captura"),
        mk("avispas",                    "Avispas",                   "number",  16, null,                                                                                   false, "insectos_capturados", "true", "captura"),
        mk("porcentaje_avispas",         "% Avispas",                 "number",  17, null,                                                                                   false, "avispas", "gt:0", "captura"),
        mk("zancudos_mosquitos",         "Zancudos / Mosquitos",      "number",  18, null,                                                                                   false, "insectos_capturados", "true", "captura"),
        mk("porcentaje_zancudos",        "% Zancudos / Mosquitos",    "number",  19, null,                                                                                   false, "zancudos_mosquitos", "gt:0", "captura"),
        mk("polillas",                   "Polillas",                  "number",  20, null,                                                                                   false, "insectos_capturados", "true", "captura"),
        mk("porcentaje_polillas",        "% Polillas",                "number",  21, null,                                                                                   false, "polillas", "gt:0", "captura"),
        mk("otros_insectos",             "Otros Insectos",            "number",  22, null,                                                                                   false, "insectos_capturados", "true", "captura"),
        mk("porcentaje_otros_insectos",  "% Otros Insectos",          "number",  23, null,                                                                                   false, "otros_insectos", "gt:0", "captura"),
        // ── Cierre ──
        mk("equipo_operativo",           "Equipo Queda Operativo?",   "boolean", 24, null,                                                                                   false, "unidad_presente", "true", "cierre"),
        mk("motivo_no_operativo",        "Motivo",                    "select",  25, ["Tubo fundido sin repuesto", "Sin energía", "Dañado físicamente", "En reparación", "Otro"], false, "equipo_operativo", "false", "cierre"),
        mk("motivo_no_operativo_otro",   "Especificar motivo",        "text",    26, null,                                                                                   false, "motivo_no_operativo", "Otro", "cierre"),
        // ── Ausente ──
        mk("estado_ausente",             "Estado",                    "select",  27, ["Extraviado", "Retirado", "Sin acceso"],                                                false, "unidad_presente", "false", "cierre"),
        mk("repone_unidad",              "Reponer Unidad?",           "boolean", 28, null,                                                                                   false, "unidad_presente", "false", "cierre"),
        // ── Siempre visible (any) ──
        mk("observaciones",              "Observaciones",             "text",    30, null,                                                                                   false, "unidad_presente", "any", "cierre"),
      ]
    }

    // Sub-tipo B: Trampa adhesiva sin lámpara (tablero de pegamento)
    if (isAdhesive(n)) {
      return [
        mk("unidad_presente",          "Unidad Presente",           "boolean", 1,  null,                                                                                   true, null, null, "presencia"),
        // ── Presente ──
        mk("estado_trampa_adhesiva",   "Estado de la Trampa",       "select",  2,  ["Limpia", "Con capturas", "Saturada", "Dañada"],                                        true,  "unidad_presente", "true", "inspeccion"),
        mk("insectos_capturados",      "Insectos Capturados?",      "boolean", 3,  null,                                                                                   false, "unidad_presente", "true", "captura"),
        mk("tipo_insecto",             "Tipo de Insecto",           "select",  4,  ["Cucaracha", "Mosca", "Mosquito", "Polilla", "Hormiga", "Otro"],                        false, "insectos_capturados", "true", "captura"),
        mk("tipo_insecto_otro",        "Especificar insecto",       "text",    5,  null,                                                                                   false, "tipo_insecto", "Otro", "captura"),
        mk("cantidad_aproximada",      "Cantidad Aproximada",       "select",  6,  ["1-5", "6-20", "21-50", "Más de 50"],                                                   false, "insectos_capturados", "true", "captura"),
        mk("cambio_tablero",           "Cambio de Tablero?",        "boolean", 7,  null,                                                                                   false, "unidad_presente", "true", "mantenimiento"),
        mk("unidad_operativa",         "Unidad Queda Operativa?",   "boolean", 8,  null,                                                                                   false, "unidad_presente", "true", "cierre"),
        mk("motivo_no_operativa",      "Motivo No Operativa",       "select",  9,  ["Sin acceso", "Dañada", "Saturada sin reposición", "Otro"],                             false, "unidad_operativa", "false", "cierre"),
        mk("motivo_no_operativa_otro", "Especificar motivo",        "text",    10, null,                                                                                   false, "motivo_no_operativa", "Otro", "cierre"),
        // ── Ausente ──
        mk("estado_ausente",           "Estado (Extraviada)",       "info",    11, ["Extraviada"],                                                                          false, "unidad_presente", "false", "cierre"),
        mk("repone_unidad",            "Reponer Unidad?",           "boolean", 12, null,                                                                                   false, "unidad_presente", "false", "cierre"),
        // ── Siempre visible (any) ──
        mk("observaciones",            "Observaciones",             "text",    15, null,                                                                                   false, "unidad_presente", "any", "cierre"),
      ]
    }

    // Sub-tipo C: Desinsectación química — servicio de área, SIN dispositivo físico
    return [
      mk("metodologia",              "Metodología",                    "multiselect",  1,  ["Aspersión", "Aspersión focalizada", "Motopulverización", "Nebulización (ULV)", "Termonebulización", "Aplicación en gel", "Nube de humo", "Feromonas", "Pintura o parche", "Inyección", "Espolvoreo", "Aspirado", "Trampa insectos", "Vapor", "Espuma", "No aplica"], true, null, null, "tratamiento"),
      mk("tiempo_reingreso_min",     "Tiempo de Reingreso (minutos)",  "number",  2,  null,                                                                                                   true, null, null, "tratamiento"),
      mk("tipo_tratamiento",         "Tipo de Tratamiento",            "select",  3,  ["Correctivo", "Preventivo", "Mantención", "No aplica"],                                              true, null, null, "tratamiento"),
      mk("plaga_controlada",         "Plaga Controlada",               "multiselect", 4, ["Insectos Voladores", "Insectos Rastreros", "Arácnidos"],                                         true, null, null, "plagas"),
      // ── Sub-campos por tipo de plaga (condicionales) ──
      mk("plaga_voladores",          "Plaga Específica (Voladores)",   "multiselect", 5,  ["Avispas", "Polillas", "Moscas", "Mosquitos", "Mariposas nocturnas", "Abejas", "Chinches voladoras", "Terciopelos", "Otro"], false, "plaga_controlada", "includes:Insectos Voladores", "plagas"),
      mk("plaga_voladores_otro",     "Especificar volador",            "text",        6,  null,                                                                                                   false, "plaga_voladores", "includes:Otro", "plagas"),
      mk("plaga_rastreros",          "Plaga Específica (Rastreros)",   "multiselect", 7,  ["Cucarachas", "Hormigas", "Chinches de cama", "Pulgas", "Termitas", "Escarabajos", "Triatominos", "Otro"], false, "plaga_controlada", "includes:Insectos Rastreros", "plagas"),
      mk("plaga_rastreros_otro",     "Especificar rastrero",           "text",        8,  null,                                                                                                   false, "plaga_rastreros", "includes:Otro", "plagas"),
      mk("plaga_aracnidos",          "Plaga Específica (Arácnidos)",   "multiselect", 9,  ["Arañas", "Garrapatas", "Ácaros", "Escorpiones", "Otro"],                                           false, "plaga_controlada", "includes:Arácnidos", "plagas"),
      mk("plaga_aracnidos_otro",     "Especificar arácnido",           "text",        10, null,                                                                                                   false, "plaga_aracnidos", "includes:Otro", "plagas"),
      // ── Observaciones de plaga ──
      mk("plaga_en_transito",        "¿Se ha visto la plaga en tránsito?",   "boolean", 11, null,                                                                                      false, null, null, "plagas"),
      mk("plaga_en_reproduccion",    "¿Se ha visto la plaga en reproducción?", "boolean", 12, null,                                                                                    false, null, null, "plagas"),
      // ── Observaciones finales ──
      mk("observaciones",            "Observaciones",                   "text",    20, null,                                                                                                  false, null, null, "observaciones"),
    ]
  }

  // ── 3. Desratización — 4 sub-tipos ─────────────────────────────────
  if (c.includes("desrat")) {
    // 3A. Cebaderos (cajas cebaderas, tubos cebaderos, racimos)
    if (isBaitStation(n)) {
      return [
        mk("unidad_presente",      "Unidad (plástico) Presente",       "boolean", 1,  null,                                                                       true,  null,                    null,                    "presencia"),
        mk("motivo_ausencia",      "Motivo de Ausencia",               "select",  2,  ["Extraviada", "Bloqueada"],                                                 true,  "unidad_presente",        "false",                  "inspeccion"),
        mk("estado_dispositivo",   "Estado del Dispositivo",           "select",  3,  ["Buena", "Deteriorada", "Dañada"],                                          true,  "unidad_presente",        "true",                   "inspeccion"),
        mk("condicion_cebo",       "Condición del Cebo (rodenticida)", "select",  4,  ["Consumo total", "Consumo parcial", "Cebo húmedo", "Cebo temperatura elevada", "Cebo en mal estado"], false, "unidad_presente&&estado_dispositivo", "true&&not_in:Dañada", "cebo"),
        mk("porcentaje_consumo",   "% Consumo de Cebo",                "select",  5,  ["0%", "25%", "50%", "75%", "100%"],                                         false, "condicion_cebo",         "in:Consumo total,Consumo parcial",         "cebo"),
        mk("repone_cebo",          "Reponer Cebo (rodenticida)",       "boolean", 6,  null,                                                                       false, "unidad_presente&&estado_dispositivo", "true&&not_in:Dañada", "cebo", "force_true_if:porcentaje_consumo_in_50%,80%,100%|force_false_if:porcentaje_consumo_in_0%,25%"),
        mk("cantidad_cebo_gr",     "Cantidad de Cebo (gramos)",        "number",  7,  null,                                                                       false, "repone_cebo",            "true",                   "cebo"),
        mk("repone_unidad",        "Reponer Dispositivo (plástico)",   "boolean", 8,  null,                                                                       false, null,                    null,                     "cierre"),
        mk("unidad_operativa",     "Dispositivo Queda Operativo",      "boolean", 9,  null,                                                                       true,  null,                    null,                     "cierre"),
        mk("motivo_no_operativa",  "Motivo No Operativo",              "select",  10, ["Dañada irreparable", "Extraviada", "Bloqueada sin acceso", "Mojada", "En reparación"], false, "unidad_operativa",       "false",                  "cierre"),
        mk("observaciones",        "Observaciones",                    "text",    11, null,                                                                       false, null,                    null,                     "cierre"),
      ]
    }

    // 3B. Captura Viva con Lámina (also covers tube with lamina) — check BEFORE generic isAdhesive
    if (isLiveTrapWithLamina(n)) {
      return [
        mk("unidad_presente",           "Unidad Presente",           "boolean", 1,  null,                                                                       true,  null, null, "presencia"),
        mk("estado_conservacion",       "Estado de la Unidad",       "select",  2,  ["Sin captura", "Captura", "Extraviada", "Bloqueada"],                      true,  "unidad_presente", "true", "inspeccion"),
        mk("cantidad_capturada",        "Cantidad de Roedores",      "number",  3,  null,                                                                       false, "estado_conservacion", "Captura", "captura"),
        mk("especie_capturada",         "Especie",                   "select",  4,  ["Rata de Alcantarilla", "Rata de Tejado", "Ratón Común", "Laucha", "Otro"],                       false, "estado_conservacion", "Captura", "captura"),
        mk("especie_otra",              "Especificar especie",       "text",    5,  null,                                                                       false, "especie_capturada", "Otro", "captura"),
        mk("trampa_reseteada",          "Trampa Operativa",          "boolean", 6,  null,                                                                       false, "unidad_presente", "true", "mantenimiento"),
        mk("estado_lamina",             "Estado de la Lámina",       "select",  7,  ["Buena", "Con polvo", "Con suciedad", "Con insectos", "Mojada", "Saturada"], true,  "unidad_presente&&estado_conservacion", "true&&not_in:Extraviada,Bloqueada", "lamina"),
        mk("reemplazo_lamina",          "Reemplazó Lámina Adhesiva", "boolean", 8,  null,                                                                       false, "unidad_presente", "true", "lamina", "auto_true_unless:estado_lamina=Buena"),
        mk("cantidad_laminas_usadas",   "Cantidad de Láminas Usadas","number",  9,  null,                                                                       true,  "reemplazo_lamina", "true", "lamina"),
        mk("cebo_en_trampa",            "Repone Cebo de Atracción",  "boolean", 10, null,                                                                       false, "unidad_presente", "true", "mantenimiento"),
        mk("tipo_cebo_atraccion",       "Tipo de Cebo de Atracción", "select",  11, ["Alimento sólido", "Pasta", "Gel", "Otro"],                               false, "cebo_en_trampa", "true", "mantenimiento"),
        mk("tipo_cebo_otro",            "Especificar cebo",          "text",    12, null,                                                                       false, "tipo_cebo_atraccion", "Otro", "mantenimiento"),
        mk("unidad_operativa",          "Unidad Queda Operativa",    "boolean", 14, null,                                                                       true,  "unidad_presente&&estado_conservacion", "true&&not_in:Extraviada,Bloqueada", "cierre"),
        mk("motivo_no_operativa",       "Motivo No Operativa",       "select",  15, ["Dañada", "Bloqueada", "Mojada", "En reparación", "Otro"],                 false, "unidad_operativa", "false", "cierre"),
        mk("motivo_no_operativa_otro",  "Especificar motivo",        "text",    16, null,                                                                       false, "motivo_no_operativa", "Otro", "cierre"),
        mk("repone_unidad",             "Reemplaza Unidad (plástico)","boolean",17, null,                                                                       false, "unidad_presente&&estado_conservacion", "true&&in:Extraviada,Bloqueada", "cierre"),
        mk("observaciones",             "Observaciones",             "text",    20, null,                                                                       false, null, null, "cierre"),
      ]
    }

    // 3C. Trampa adhesiva para desratización (lámina, tubo/caja/triángulo con lámina)
    if (isAdhesive(n)) {
      return [
        mk("unidad_presente",          "Unidad Presente",           "boolean", 1,  null,                                                                                  true, null, null, "presencia"),
        mk("estado_lamina",            "Estado",                    "select",  2,  ["Limpia", "Con capturas", "Saturada", "Dañada", "Húmeda"],                               true,  "unidad_presente", "true", "lamina"),
        mk("captura_roedores",         "Captura de Roedores?",      "boolean", 3,  null,                                                                                  false, "unidad_presente", "true", "captura"),
        mk("especie_capturada",        "Especie",                   "select",  4,  ["Rata", "Ratón", "Laucha", "No identificable"],                                             false, "captura_roedores", "true", "captura"),
        mk("cantidad_capturada",       "Cantidad",                  "number",  5,  null,                                                                                  false, "captura_roedores", "true", "captura"),
        mk("cambio_trampa",            "Se Cambia la Trampa?",      "boolean", 6,  null,                                                                                  false, "unidad_presente", "true", "mantenimiento"),
        mk("unidad_operativa",         "Unidad Queda Operativa",    "boolean", 7,  null,                                                                                  false, "unidad_presente", "true", "cierre"),
        mk("motivo_no_operativa",      "Motivo No Operativa",       "select",  8,  ["Sin acceso", "Dañada", "Saturada sin reposición", "Otro"],                           false, "unidad_operativa", "false", "cierre"),
        mk("motivo_no_operativa_otro", "Especificar motivo",        "text",    9,  null,                                                                                  false, "motivo_no_operativa", "Otro", "cierre"),
        mk("repone_unidad",            "Reponer Unidad",            "boolean", 10, null,                                                                                  false, "unidad_presente", "false", "cierre"),
        mk("observaciones",            "Observaciones",             "text",    12, null,                                                                                  false, "unidad_presente", "any", "cierre"),
      ]
    }

    // 3D. Trampa de golpe — check BEFORE generic isLiveTrap to avoid dead code
    if (isSnapTrap(n)) {
      return [
        mk("unidad_presente",           "Unidad Presente",           "boolean", 1,  null,                                                                       true, null, null, "presencia"),
        mk("estado_trampa",             "Estado de la Trampa",       "select",  2,  ["Intacta", "Disparada", "Dañada", "Bloqueada", "Extraviada"],               true,  "unidad_presente", "true", "inspeccion"),
        mk("roedor_capturado",          "Roedor Capturado",          "boolean", 3,  null,                                                                       false, "unidad_presente", "true", "captura"),
        mk("especie_capturada",         "Especie Capturada",         "select",  4,  ["Rata de Alcantarilla (Rattus norvegicus)", "Rata de Tejado (Rattus rattus)", "Ratón Común (Mus musculus)", "Laucha", "Otro roedor"], false, "roedor_capturado", "true", "captura"),
        mk("especie_otra",              "Especificar especie",       "text",    5,  null,                                                                       false, "especie_capturada", "Otro roedor", "captura"),
        mk("trampa_reseteada",          "Trampa Operativa",          "boolean", 6,  null,                                                                       false, "unidad_presente", "true", "mantenimiento"),
        mk("unidad_operativa",          "Unidad Queda Operativa",    "boolean", 7,  null,                                                                       false, "unidad_presente", "true", "cierre"),
        mk("motivo_no_operativa",       "Motivo No Operativa",       "select",  8,  ["Dañada irreparable", "Sin acceso", "Extraviada", "Otro"],                  false, "unidad_operativa", "false", "cierre"),
        mk("motivo_no_operativa_otro",  "Especificar motivo",        "text",    9,  null,                                                                       false, "motivo_no_operativa", "Otro", "cierre"),
        mk("observaciones",             "Observaciones",             "text",    10, null,                                                                       false, "unidad_presente", "any", "cierre"),
      ]
    }

    // 3E. Trampa de captura viva genérica (not lamina, not tube, not snap)
    if (isLiveTrap(n)) {
      return [
        mk("unidad_presente",           "Unidad Presente",           "boolean", 1,  null,                                                                       true, null, null, "presencia"),
        mk("estado_conservacion",       "Estado de Conservación",    "select",  2,  ["Sin captura", "Captura", "Extraviada", "Bloqueada"],                      true,  "unidad_presente", "true", "inspeccion"),
        mk("cantidad_capturada",        "Cantidad de Roedores",      "number",  3,  null,                                                                       false, "estado_conservacion", "Captura", "captura"),
        mk("especie_capturada",         "Especie",                   "select",  4,  ["Rata de Alcantarilla", "Rata de Tejado", "Ratón Común", "Laucha", "Otro"],                       false, "estado_conservacion", "Captura", "captura"),
        mk("especie_otra",              "Especificar especie",       "text",    5,  null,                                                                       false, "especie_capturada", "Otro", "captura"),
        mk("trampa_reseteada",          "Trampa Operativa",          "boolean", 6,  null,                                                                       false, "unidad_presente", "true", "mantenimiento"),
        mk("cebo_en_trampa",            "Repone Cebo de Atracción",  "boolean", 7,  null,                                                                       false, "unidad_presente", "true", "mantenimiento"),
        mk("tipo_cebo_atraccion",       "Tipo de Cebo de Atracción", "select",  8,  ["Alimento sólido", "Pasta", "Gel", "Otro"],                               false, "cebo_en_trampa", "true", "mantenimiento"),
        mk("tipo_cebo_otro",            "Especificar cebo",          "text",    9,  null,                                                                       false, "tipo_cebo_atraccion", "Otro", "mantenimiento"),
        mk("unidad_operativa",          "Unidad Queda Operativa",    "boolean", 10, null,                                                                       false, "unidad_presente", "true", "cierre"),
        mk("motivo_no_operativa",       "Motivo No Operativa",       "select",  11, ["Dañada", "Bloqueada", "Mojada", "En reparación", "Otro"],                 false, "unidad_operativa", "false", "cierre"),
        mk("motivo_no_operativa_otro",  "Especificar motivo",        "text",    12, null,                                                                       false, "motivo_no_operativa", "Otro", "cierre"),
        mk("repone_unidad",             "Reponer Unidad",            "boolean", 13, null,                                                                       false, "unidad_presente", "false", "cierre"),
        mk("observaciones",             "Observaciones",             "text",    20, null,                                                                       false, "unidad_presente", "any", "cierre"),
      ]
    }

    // 3F. Otro dispositivo de desratización — formulario genérico de captura
    return [
      mk("unidad_presente",           "Unidad Presente",           "boolean", 1,  null,                                                                                  true, null, null, "presencia"),
      mk("estado_conservacion",       "Estado de Conservación",    "select",  2,  ["Buena", "Deteriorada", "Dañada", "Bloqueada"],                                        true,  "unidad_presente", "true", "inspeccion"),
      mk("presenta_actividad",        "Presenta Actividad",        "boolean", 3,  null,                                                                                  false, "unidad_presente", "true", "cebo"),
      mk("roedor_capturado",          "Roedor Capturado",          "boolean", 4,  null,                                                                                  false, "unidad_presente", "true", "captura"),
      mk("especie_capturada",         "Especie Capturada",         "select",  5,  ["Rata de Alcantarilla (Rattus norvegicus)", "Rata de Tejado (Rattus rattus)", "Ratón Común (Mus musculus)", "Laucha", "Otro roedor"], false, "roedor_capturado", "true", "captura"),
      mk("unidad_operativa",          "Unidad Queda Operativa",    "boolean", 6,  null,                                                                                  false, "unidad_presente", "true", "cierre"),
      mk("motivo_no_operativa",       "Motivo No Operativa",       "select",  7,  ["Dañada", "Sin acceso", "Extraviada", "Otro"],                                         false, "unidad_operativa", "false", "cierre"),
      mk("observaciones",             "Observaciones",             "text",    8,  null,                                                                                  false, "unidad_presente", "any", "cierre"),
    ]
  }

  // ── 4. Control de Aves ──────────────────────────────────────────────
  if (c.includes("aves") || c.includes("paloma")) {
    return [
      mk("tipo_sistema",             "Tipo de Sistema",           "select",  1,  ["Redes", "Púas", "Espinas", "Gel repelente", "Ahuyentador eléctrico", "Otro"], true, null, null, "datos"),
      mk("tipo_otro",                "Especificar sistema",       "text",    2,  null,                                                                       false, "tipo_sistema", "Otro", "datos"),
      mk("zona_instalada",           "Zona Instalada",            "text",    3,  null,                                                                       true, null, null, "datos"),
      mk("metros_lineales",          "Metros Lineales",           "number",  4,  null,                                                                       true, null, null, "datos"),
      mk("estado_sistema",           "Estado del Sistema",        "select",  5,  ["Bueno", "Deteriorado", "Dañado", "Requiere mantención"],                 true, null, null, "inspeccion"),
      mk("presenta_actividad",       "Presenta Actividad",        "boolean", 6,  null,                                                                       true, null, null, "captura"),
      mk("especie_ave",              "Especie Detectada",         "select",  7,  ["Paloma (Columba livia)", "Gorrión (Passer domesticus)", "Tórtola (Zenaida auriculata)", "Otra"], false, "presenta_actividad", "true", "captura"),
      mk("especie_otra",             "Especificar especie",       "text",    8,  null,                                                                       false, "especie_ave", "Otra", "captura"),
      mk("nidos_detectados",         "Nidos Detectados",          "number",  9,  null,                                                                       false, "presenta_actividad", "true", "captura"),
      mk("requiere_mantencion",      "Requiere Mantención",       "boolean", 10, null,                                                                       false, null, null, "mantenimiento"),
      mk("observaciones",            "Observaciones",             "text",    11, null,                                                                       false, null, null, "cierre"),
    ]
  }

  // ── 5. Exclusión de plagas ──────────────────────────────────────────
  if (c.includes("exclusion") || c.includes("exclusión")) {
    return [
      mk("tipo_trabajo",             "Tipo de Trabajo",           "select",  1,  ["Sellado de accesos", "Instalación de barreras", "Malla metálica", "Cortina sanitaria", "Otro"], true, null, null, "datos"),
      mk("tipo_otro",                "Especificar trabajo",       "text",    2,  null,                                                                       false, "tipo_trabajo", "Otro", "datos"),
      mk("zona_trabajada",           "Zona Trabajada",            "text",    3,  null,                                                                       true, null, null, "datos"),
      mk("material_utilizado",       "Material Utilizado",        "text",    4,  null,                                                                       true, null, null, "datos"),
      mk("metros_sellados",          "Metros Sellados",           "number",  5,  null,                                                                       true, null, null, "datos"),
      mk("plaga_excluida",           "Plaga a Excluir",           "select",  6,  ["Roedores", "Insectos rastreros", "Aves", "Múltiples", "Otro"],            true, null, null, "plagas"),
      mk("plaga_otra",               "Especificar plaga",         "text",    7,  null,                                                                       false, "plaga_excluida", "Otro", "plagas"),
      mk("resultado",                "Resultado",                 "select",  8,  ["Correcto", "Parcial", "Requiere refuerzo"],                                 true, null, null, "cierre"),
      mk("observaciones",            "Observaciones",             "text",    9,  null,                                                                       false, null, null, "cierre"),
    ]
  }

  // ═════════════════════════════════════════════════════════════════════
  //  NAME-BASED FALLBACK (when category is not recognized)
  // ═════════════════════════════════════════════════════════════════════

  // ── 6. UV / Lámpara / TUV ───────────────────────────────────────────
  if (isUVLamp(n)) {
    return [
      mk("unidad_presente",            "Unidad Presente",           "boolean", 1,  null,                                                                                  true, null, null, "presencia"),
      mk("estado_equipo",              "Estado del Equipo",         "select",  2,  ["Bueno", "Sucio", "Dañado", "Sin energía"],                                           true,  "unidad_presente", "true", "inspeccion"),
      mk("estado_tubo_uv",             "Estado del Tubo UV",        "select",  3,  ["Funciona", "Opaco", "Fundido"],                                                         true,  "unidad_presente", "true", "inspeccion"),
      mk("cambio_tubo",                "Se cambió el Tubo UV?",     "boolean", 4,  null,                                                                                   false, "estado_tubo_uv", "Fundido", "inspeccion"),
      mk("estado_lamina_adhesiva",     "Estado Lámina Adhesiva",    "select",  5,  ["Nueva", "25% saturada", "50% saturada", "75% saturada", "100% saturada"],              true,  "unidad_presente", "true", "lamina"),
      mk("cambio_lamina",              "Se cambió la Lámina?",      "boolean", 6,  null,                                                                                   false, "unidad_presente", "true", "lamina", "auto_true_unless:estado_lamina_adhesiva=Nueva"),
      mk("insectos_capturados",        "Insectos Capturados?",      "boolean", 7,  null,                                                                                   false, "unidad_presente", "true", "captura"),
      mk("tipo_predominante",          "Tipo Predominante",         "select",  8,  ["Mosca", "Mosquito", "Polilla", "Coleóptero", "Otro"],                                    false, "insectos_capturados", "true", "captura"),
      mk("tipo_predominante_otro",     "Especificar tipo",          "text",    9,  null,                                                                                   false, "tipo_predominante", "Otro", "captura"),
      mk("cantidad_aproximada",        "Cantidad Aproximada",       "select",  10, ["1-5", "6-20", "21-50", "Más de 50"],                                                  false, "insectos_capturados", "true", "captura"),
      mk("equipo_operativo",           "Equipo Queda Operativo?",   "boolean", 11, null,                                                                                   false, "unidad_presente", "true", "cierre"),
      mk("motivo_no_operativo",        "Motivo",                    "select",  12, ["Tubo fundido sin repuesto", "Sin energía", "Dañado físicamente", "En reparación", "Otro"], false, "equipo_operativo", "false", "cierre"),
      mk("motivo_no_operativo_otro",   "Especificar motivo",        "text",    13, null,                                                                                   false, "motivo_no_operativo", "Otro", "cierre"),
      mk("estado_ausente",             "Estado",                    "select",  14, ["Extraviado", "Retirado", "Sin acceso"],                                                false, "unidad_presente", "false", "cierre"),
      mk("repone_unidad",              "Reponer Unidad?",           "boolean", 15, null,                                                                                   false, "unidad_presente", "false", "cierre"),
      mk("observaciones",              "Observaciones",             "text",    20, null,                                                                                   false, "unidad_presente", "any", "cierre"),
    ]
  }

  // ── 7. Trampa adhesiva (glue board) ─────────────────────────────────
  if (isAdhesive(n)) {
    return [
      mk("unidad_presente",          "Unidad Presente",           "boolean", 1,  null,                                                                                   true, null, null, "presencia"),
      mk("estado_trampa_adhesiva",   "Estado de la Trampa",       "select",  2,  ["Limpia", "Con capturas", "Saturada", "Dañada"],                                        true,  "unidad_presente", "true", "inspeccion"),
      mk("insectos_capturados",      "Insectos Capturados?",      "boolean", 3,  null,                                                                                   false, "unidad_presente", "true", "captura"),
      mk("tipo_insecto",             "Tipo de Insecto",           "select",  4,  ["Cucaracha", "Mosca", "Mosquito", "Polilla", "Hormiga", "Otro"],                        false, "insectos_capturados", "true", "captura"),
      mk("tipo_insecto_otro",        "Especificar insecto",       "text",    5,  null,                                                                                   false, "tipo_insecto", "Otro", "captura"),
      mk("cantidad_aproximada",      "Cantidad Aproximada",       "select",  6,  ["1-5", "6-20", "21-50", "Más de 50"],                                                   false, "insectos_capturados", "true", "captura"),
      mk("cambio_tablero",           "Cambio de Tablero?",        "boolean", 7,  null,                                                                                   false, "unidad_presente", "true", "mantenimiento"),
      mk("unidad_operativa",         "Unidad Queda Operativa?",   "boolean", 8,  null,                                                                                   false, "unidad_presente", "true", "cierre"),
      mk("motivo_no_operativa",      "Motivo No Operativa",       "select",  9,  ["Sin acceso", "Dañada", "Saturada sin reposición", "Otro"],                             false, "unidad_operativa", "false", "cierre"),
      mk("motivo_no_operativa_otro", "Especificar motivo",        "text",    10, null,                                                                                   false, "motivo_no_operativa", "Otro", "cierre"),
      mk("estado_ausente",           "Estado (Extraviada)",       "info",    11, ["Extraviada"],                                                                          false, "unidad_presente", "false", "cierre"),
      mk("repone_unidad",            "Reponer Unidad?",           "boolean", 12, null,                                                                                   false, "unidad_presente", "false", "cierre"),
      mk("observaciones",            "Observaciones",             "text",    15, null,                                                                                   false, "unidad_presente", "any", "cierre"),
    ]
  }

  // ── 8. Baiting stations ─────────────────────────────────────────────
  if (n.includes("tubo") || n.includes("caja") || n.includes("ceba") || n.includes("roedor") || n.includes("ratonera") || n.includes("estacion") || n.includes("racimo")) {
    return [
      mk("unidad_presente",           "Unidad Presente",           "boolean", 1,  null,                                                                                         true, null, null, "presencia"),
      mk("estado_conservacion",       "Estado de Conservación",    "select",  2,  ["Buena", "Deteriorada", "Dañada", "Bloqueada"],                                               true,  "unidad_presente", "true", "inspeccion"),
      mk("presenta_actividad",        "Presenta Actividad",        "boolean", 3,  null,                                                                                         false, "unidad_presente", "true", "cebo"),
      mk("porcentaje_consumo",        "% Consumo de Cebo",         "select",  4,  ["0%", "25%", "50%", "75%", "100%"],                                                          false, "presenta_actividad", "true", "cebo"),
      mk("repone_cebo",               "Repone Cebo",               "boolean", 5,  null,                                                                                         false, "unidad_presente", "true", "cebo"),
      mk("motivo_reposicion_cebo",    "Motivo de Reposición",      "select",  6,  ["Actividad detectada", "Cebo húmedo", "Cebo en mal estado", "Cebo vencido", "Reposición preventiva", "Otro"], false, "repone_cebo", "true", "cebo"),
      mk("motivo_reposicion_otro",    "Especificar motivo",        "text",    7,  null,                                                                                         false, "motivo_reposicion_cebo", "Otro", "cebo"),
      mk("cantidad_cebo_gr_1",        "Cantidad de Cebo (gr)",     "number",  8,  null,                                                                                         false, "repone_cebo", "true", "cebo"),
      mk("unidad_operativa",          "Unidad Queda Operativa",    "boolean", 9,  null,                                                                                         false, "unidad_presente", "true", "cierre"),
      mk("motivo_no_operativa",       "Motivo No Operativa",       "select",  10, ["Dañada irreparable", "Bloqueada sin acceso", "Mojada", "En reparación", "Otro"],             false, "unidad_operativa", "false", "cierre"),
      mk("motivo_no_operativa_otro",  "Especificar motivo",        "text",    11, null,                                                                                         false, "motivo_no_operativa", "Otro", "cierre"),
      mk("estado_ausente",            "Estado (Extraviada)",       "info",    12, ["Extraviada"],                                                                                false, "unidad_presente", "false", "cierre"),
      mk("repone_unidad",             "Reponer Unidad",            "boolean", 13, null,                                                                                         false, "unidad_presente", "false", "cierre"),
      mk("repone_cebo_ausente",       "Repone Cebo (nueva unidad)","boolean", 14, null,                                                                                         false, "repone_unidad", "true", "cebo"),
      mk("cantidad_cebo_ausente",     "Cantidad de Cebo (gr)",     "number",  15, null,                                                                                         false, "repone_cebo_ausente", "true", "cebo"),
      mk("observaciones",             "Observaciones",             "text",    18, null,                                                                                         false, "unidad_presente", "any", "cierre"),
    ]
  }

  // ── 9. Live traps ───────────────────────────────────────────────────
  if (n.includes("captura") || n.includes("trampa viva") || n.includes("live trap")) {
    return [
      mk("unidad_presente",           "Unidad Presente",           "boolean", 1,  null,                                                                       true, null, null, "presencia"),
      mk("estado_conservacion",       "Estado de Conservación",    "select",  2,  ["Sin captura", "Captura", "Extraviada", "Bloqueada"],                      true,  "unidad_presente", "true", "inspeccion"),
      mk("cantidad_capturada",        "Cantidad de Roedores",      "number",  3,  null,                                                                       false, "estado_conservacion", "Captura", "captura"),
      mk("especie_capturada",         "Especie",                   "select",  4,  ["Rata de Alcantarilla", "Rata de Tejado", "Ratón Común", "Laucha", "Otro"],                       false, "estado_conservacion", "Captura", "captura"),
      mk("especie_otra",              "Especificar especie",       "text",    5,  null,                                                                       false, "especie_capturada", "Otro", "captura"),
      mk("trampa_reseteada",          "Trampa Operativa",          "boolean", 6,  null,                                                                       false, "unidad_presente", "true", "mantenimiento"),
      mk("cebo_en_trampa",            "Repone Cebo de Atracción",  "boolean", 7,  null,                                                                       false, "unidad_presente", "true", "mantenimiento"),
      mk("tipo_cebo_atraccion",       "Tipo de Cebo de Atracción", "select",  8,  ["Alimento sólido", "Pasta atrayente", "Gel atrayente", "Otro"],             false, "cebo_en_trampa", "true", "mantenimiento"),
      mk("unidad_operativa",          "Unidad Queda Operativa",    "boolean", 9,  null,                                                                       false, "unidad_presente", "true", "cierre"),
      mk("motivo_no_operativa",       "Motivo No Operativa",       "select",  10, ["Dañada", "Bloqueada", "Mojada", "En reparación", "Otro"],                 false, "unidad_operativa", "false", "cierre"),
      mk("motivo_no_operativa_otro",  "Especificar motivo",        "text",    11, null,                                                                       false, "motivo_no_operativa", "Otro", "cierre"),
      mk("repone_unidad",             "Reponer Unidad",            "boolean", 12, null,                                                                       false, "unidad_presente", "false", "cierre"),
      mk("observaciones",             "Observaciones",             "text",    15, null,                                                                       false, "unidad_presente", "any", "cierre"),
    ]
  }

  // ── 10. Desinsectación química — fallback if category didn't match ──
  if (isChemical(n)) {
    return [
      mk("equipo_utilizado",       "Tipo de Equipo",            "select",  1,  ["Aspersión", "Aspersión focalizada", "Motopulverización", "Nebulización ULV", "Termonebulización", "Aplicación de gel", "Nube de humo", "Feromonas", "Pintura o Parche", "Inyección", "Espolvoreo", "Aspirado", "Gases fumigantes", "Vapor", "Puntual", "Trampa insectos", "Espuma", "Otro"], true, null, null, "datos"),
      mk("equipo_otro",            "Especificar equipo",        "text",    2,  null,                                                                                        false, "equipo_utilizado", "Otro", "datos"),
      mk("concentracion",          "Concentración",             "text",    3,  null,                                                                                        true, null, null, "datos"),
      mk("dosis_por_m2",           "Dosis por m²",              "text",    4,  null,                                                                                        false, null, null, "datos"),
      mk("area_tratada_m2",        "Área Tratada (m²)",         "number",  5,  null,                                                                                        true, null, null, "datos"),
      mk("tipo_insecto_objetivo",  "Tipo Insecto Objetivo",     "multiselect", 6, ["Cucarachas", "Hormigas", "Moscas", "Mosquitos", "Pulgas", "Garrapatas", "Chinches", "Arañas", "Otro"], true, null, null, "datos"),
      mk("tipo_insecto_otro",      "Especificar insecto",       "text",    7,  null,                                                                                        false, "tipo_insecto_objetivo", "Otro", "datos"),
      mk("reingreso_minutos",      "Tiempo de Reingreso (min)", "number",  8,  null,                                                                                        false, null, null, "datos"),
      mk("resultado",              "Resultado",                 "select",  9, ["Efectivo", "Parcial", "Requiere retratamiento"],                                           true, null, null, "datos"),
      mk("observaciones",          "Observaciones",             "text",    20, null,                                                                                        false, null, null, "observaciones"),
    ]
  }

  // ── 11. Aves / Exclusión — fallback name-based ──────────────────────
  if (n.includes("ave") || n.includes("paloma") || n.includes("red") || n.includes("pua") || n.includes("espina")) {
    return [
      mk("tipo_sistema",             "Tipo de Sistema",           "select",  1,  ["Redes", "Púas", "Espinas", "Gel repelente", "Ahuyentador eléctrico", "Otro"], true, null, null, "datos"),
      mk("tipo_otro",                "Especificar sistema",       "text",    2,  null,                                                                       false, "tipo_sistema", "Otro", "datos"),
      mk("zona_instalada",           "Zona Instalada",            "text",    3,  null,                                                                       true, null, null, "datos"),
      mk("metros_lineales",          "Metros Lineales",           "number",  4,  null,                                                                       true, null, null, "datos"),
      mk("estado_sistema",           "Estado del Sistema",        "select",  5,  ["Bueno", "Deteriorado", "Dañado", "Requiere mantención"],                 true, null, null, "inspeccion"),
      mk("presenta_actividad",       "Presenta Actividad",        "boolean", 6,  null,                                                                       true, null, null, "captura"),
      mk("especie_ave",              "Especie Detectada",         "select",  7,  ["Paloma (Columba livia)", "Gorrión (Passer domesticus)", "Tórtola (Zenaida auriculata)", "Otra"], false, "presenta_actividad", "true", "captura"),
      mk("especie_otra",             "Especificar especie",       "text",    8,  null,                                                                       false, "especie_ave", "Otra", "captura"),
      mk("nidos_detectados",         "Nidos Detectados",          "number",  9,  null,                                                                       false, "presenta_actividad", "true", "captura"),
      mk("requiere_mantencion",      "Requiere Mantención",       "boolean", 10, null,                                                                       false, null, null, "mantenimiento"),
      mk("observaciones",            "Observaciones",             "text",    11, null,                                                                       false, null, null, "cierre"),
    ]
  }

  if (n.includes("sello") || n.includes("barrera") || n.includes("exclusion") || n.includes("exclusión")) {
    return [
      mk("tipo_trabajo",             "Tipo de Trabajo",           "select",  1,  ["Sellado de accesos", "Instalación de barreras", "Malla metálica", "Cortina sanitaria", "Otro"], true, null, null, "datos"),
      mk("tipo_otro",                "Especificar trabajo",       "text",    2,  null,                                                                       false, "tipo_trabajo", "Otro", "datos"),
      mk("zona_trabajada",           "Zona Trabajada",            "text",    3,  null,                                                                       true, null, null, "datos"),
      mk("material_utilizado",       "Material Utilizado",        "text",    4,  null,                                                                       true, null, null, "datos"),
      mk("metros_sellados",          "Metros Sellados",           "number",  5,  null,                                                                       true, null, null, "datos"),
      mk("plaga_excluida",           "Plaga a Excluir",           "select",  6,  ["Roedores", "Insectos rastreros", "Aves", "Múltiples", "Otro"],            true, null, null, "plagas"),
      mk("plaga_otra",               "Especificar plaga",         "text",    7,  null,                                                                       false, "plaga_excluida", "Otro", "plagas"),
      mk("resultado",                "Resultado",                 "select",  8,  ["Correcto", "Parcial", "Requiere refuerzo"],                                 true, null, null, "cierre"),
      mk("observaciones",            "Observaciones",             "text",    9,  null,                                                                       false, null, null, "cierre"),
    ]
  }

  // ── 12. Generic fallback for any other device type ──────────────────
  return [
    mk("unidad_presente",         "Unidad Presente",          "boolean", 1, null,                                              true),
    mk("estado_conservacion",     "Estado de Conservación",   "select",  2, ["Buena", "Deteriorada", "Dañada", "Bloqueada"],   true,  "unidad_presente", "true"),
    mk("presenta_actividad",      "Presenta Actividad",       "boolean", 3, null,                                              false, "unidad_presente", "true"),
    mk("queda_operativo",         "Queda Operativo",          "boolean", 4, null,                                              false, "unidad_presente", "true"),
    mk("motivo_no_operativo",     "Motivo No Operativo",      "select",  5, ["Dañado", "Sin acceso", "Otro"],                  false, "queda_operativo", "false"),
    mk("motivo_no_operativo_otro","Especificar motivo",       "text",    6, null,                                              false, "motivo_no_operativo", "Otro"),
    mk("estado_ausente",          "Estado (Extraviada)",      "info",    7, ["Extraviada"],                                    false, "unidad_presente", "false"),
    mk("repone_unidad",           "Reponer Unidad",           "boolean", 8, null,                                              false, "unidad_presente", "false"),
    mk("observaciones",           "Observaciones",            "text",    9, null,                                              false, "unidad_presente", "any"),
  ]
}

// Save device inspection with dynamic form_data (v4)
export async function getSavedInspectionEvidence(executionId: string) {
  const supabase = await createClient()
  const fields = "device_id, custom_data"
  const result = await supabase.from("device_inspections")
    .select(`${fields}, area_service_type_id`)
    .eq("service_execution_id", executionId).order("inspection_date")
  if (!result.error) return result.data
  if (result.error.code !== "42703" && result.error.code !== "PGRST204") return []
  const legacy = await supabase.from("device_inspections").select(fields)
    .eq("service_execution_id", executionId).order("inspection_date")
  return (legacy.data ?? []).map((item) => ({ ...item, area_service_type_id: null }))
}

export async function saveDeviceInspectionV4(
  serviceExecutionId: string,
  deviceId: string,
  deviceTypeName: string,
  formData: Record<string, unknown>,
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  // Virtual devices (no physical device_id in the DB) — save observations into
  // the execution's work_description field keyed by service category
  if (deviceId.startsWith("virtual_")) {
    // Merge with existing work_description to avoid overwriting other virtual devices
    const { data: existingExec } = await supabase
      .from("service_executions")
      .select("work_description")
      .eq("id", serviceExecutionId)
      .maybeSingle()

    let merged: Record<string, unknown> = {}
    if (existingExec?.work_description) {
      try {
        merged = JSON.parse(existingExec.work_description)
      } catch { /* ignore malformed */ }
    }
    const previous = merged[deviceTypeName]
    merged[deviceTypeName] = { ...(previous && typeof previous === "object" && !Array.isArray(previous) ? previous : {}), ...formData, _device_type: deviceTypeName }

    const { error } = await supabase
      .from("service_executions")
      .update({
        work_description: JSON.stringify(merged),
      })
      .eq("id", serviceExecutionId)
    if (error) return { success: false, error: error.message }
    return { success: true }
  }

  const percentageError = insectShareTotal(formData).error
  if (percentageError) return { success: false, error: percentageError }

  // Derive summary counters from the form_data
  const { units: unitsConsumed, baitGrams: baitGramsUsed } = inspectionMaterials(formData)

  // Tratamientos de area (Desinsectación química / Higienizado /
  // Sanitizado): no tienen un client_location_devices real, asi que
  // device_id (uuid con FK a esa tabla) no puede guardar su identificador.
  // AreaServiceForm arma este deviceId como "area_<service_type_id>" -- se
  // guarda en area_service_type_id en vez de device_id. Antes se intentaba
  // meter el string completo en device_id, la insercion fallaba siempre
  // (invalid input syntax for type uuid) y el formulario de area nunca
  // llegaba a la base de datos.
  const areaServiceTypeId = deviceId.startsWith("area_") ? deviceId.slice("area_".length) : null

  // Check if a row already exists for this execution + device (or area) pair
  const existingQuery = supabase
    .from("device_inspections")
    .select("id")
    .eq("service_execution_id", serviceExecutionId)
  const { data: existing } = await (areaServiceTypeId
    ? existingQuery.eq("area_service_type_id", areaServiceTypeId)
    : existingQuery.eq("device_id", deviceId)
  ).maybeSingle()

  const payload = {
    service_execution_id: serviceExecutionId,
    device_id: areaServiceTypeId ? null : deviceId,
    ...(areaServiceTypeId ? { area_service_type_id: areaServiceTypeId } : {}),
    custom_data: formData,
    units_consumed: unitsConsumed,
    bait_grams_used: baitGramsUsed,
    status: "ok",
    observations: (formData["observaciones"] as string) || null,
    inspection_date: new Date().toISOString(),
  }

  let error
  if (existing?.id) {
    // Row exists — update it
    const res = await supabase
      .from("device_inspections")
      .update(payload)
      .eq("id", existing.id)
    error = res.error
  } else {
    // Row does not exist — insert
    const res = await supabase
      .from("device_inspections")
      .insert(payload)
    error = res.error
  }

  if (error) {
    console.error("[v0] Error saving inspection v4:", error)
    return { success: false, error: error.message }
  }

  return { success: true }
}

// ─── END NEW v4 ───────────────────────────────────────────────────────────────

// Skip device inspection
export async function skipDeviceInspection(
  inspectionId: string,
  reason: string,
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  const { error } = await supabase
    .from("device_inspections")
    .update({
      status: "skipped",
      findings: reason,
      inspected_at: new Date().toISOString(),
    })
    .eq("id", inspectionId)

  if (error) {
    console.error("Error skipping inspection:", error)
    return { success: false, error: error.message }
  }

  return { success: true }
}

// Get products for application
export async function getProductsForApplication(technicianId: string): Promise<{
  success: boolean
  data?: Array<{
    id: string
    name: string
    internal_code: string | null
    application_unit: string
    storage_unit: string
    technician_stock: number
    average_cost_per_unit: number
  }>
  error?: string
}> {
  const supabase = await createClient()

  // Get technician's warehouse
  const { data: warehouse } = await supabase
    .from("technician_warehouses")
    .select("id")
    .eq("technician_id", technicianId)
    .eq("is_active", true)
    .single()

  if (!warehouse) {
    return { success: false, error: "Bodega del técnico no encontrada" }
  }

  // Get products with stock in technician's warehouse
  const { data, error } = await supabase
    .from("technician_warehouse_stock")
    .select(`
      product_id,
      current_stock,
      product:inventory_products!inner (
        id,
        name,
        internal_code,
        application_unit,
        storage_unit,
        average_cost_per_unit,
        is_active
      )
    `)
    .eq("warehouse_id", warehouse.id)
    .gt("current_stock", 0)

  if (error) {
    console.error("Error fetching products:", error)
    return { success: false, error: error.message }
  }

  const products = (data || [])
    .filter((item: any) => item.product?.is_active)
    .map((item: any) => ({
      id: item.product.id,
      name: item.product.name,
      internal_code: item.product.internal_code,
      application_unit: item.product.application_unit,
      storage_unit: item.product.storage_unit,
      technician_stock: item.current_stock,
      average_cost_per_unit: item.product.average_cost_per_unit || 0,
    }))

  return { success: true, data: products }
}

// Add product application and deduct from inventory
export async function addProductApplication(
  executionId: string,
  productId: string,
  quantity: number,
  applicationMethod: string,
  targetPest: string,
  areasApplied: string[],
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return { success: false, error: "No autenticado" }
  }

  // Get service execution to find technician
  const { data: execution, error: execError } = await supabase
    .from("service_executions")
    .select("id, technician_id")
    .eq("id", executionId)
    .single()

  if (execError || !execution) {
    return { success: false, error: "Ejecución no encontrada" }
  }

  const technicianId = execution.technician_id

  // Get technician's warehouse
  const { data: warehouse } = await supabase
    .from("technician_warehouses")
    .select("id")
    .eq("technician_id", technicianId)
    .eq("is_active", true)
    .single()

  if (!warehouse) {
    return { success: false, error: "Bodega del técnico no encontrada" }
  }

  // Get product details and technician stock
  const { data: product, error: productError } = await supabase
    .from("inventory_products")
    .select("*")
    .eq("id", productId)
    .single()

  if (productError || !product) {
    return { success: false, error: "Producto no encontrado" }
  }

  // Check technician warehouse stock
  const { data: techStock } = await supabase
    .from("technician_warehouse_stock")
    .select("current_stock")
    .eq("warehouse_id", warehouse.id)
    .eq("product_id", productId)
    .single()

  const currentTechStock = techStock?.current_stock || 0

  if (currentTechStock < quantity) {
    return {
      success: false,
      error: `Stock insuficiente en bodega del técnico. Disponible: ${currentTechStock}${product.application_unit}, Necesario: ${quantity}${product.application_unit}`,
    }
  }

  // Get company_id
  const { data: profile } = await supabase.from("user_profiles").select("company_id").eq("id", user.id).single()

  // Create product usage record (this will trigger automatic stock deduction via DB trigger)
  const { error: usageError } = await supabase.from("service_product_usage").insert({
    service_execution_id: executionId,
    product_id: productId,
    warehouse_id: warehouse.id,
    quantity_used: quantity,
    quantity_unit: product.application_unit,
    unit_cost: product.average_cost_per_unit || 0,
    total_cost: quantity * (product.average_cost_per_unit || 0),
    application_method: applicationMethod,
    target_pest: targetPest,
    application_area: areasApplied.join(", "),
    applied_at: new Date().toISOString(),
  })

  if (usageError) {
    console.error("Error creating product usage:", usageError)
    return { success: false, error: usageError.message }
  }

  console.log("[v0] Product usage recorded, DB trigger will deduct from technician warehouse")

  revalidatePath("/dashboard/inventory")
  return { success: true }
}

// Get product applications for execution
export async function getProductApplications(executionId: string): Promise<{
  success: boolean
  data?: ProductApplication[]
  error?: string
}> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("service_product_usage")
    .select("*")
    .eq("service_execution_id", executionId)
    .order("applied_at", { ascending: false })

  if (error) {
    console.error("Error fetching applications:", error)
    return { success: false, error: error.message }
  }

  return { success: true, data: data || [] }
}

// Remove product application
export async function removeProductApplication(applicationId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  // Get application details first
  const { data: application } = await supabase
    .from("service_product_usage")
    .select("*")
    .eq("id", applicationId)
    .single()

  if (!application) {
    return { success: false, error: "Aplicación no encontrada" }
  }

  // Delete application
  const { error } = await supabase.from("service_product_usage").delete().eq("id", applicationId)

  if (error) {
    console.error("Error removing application:", error)
    return { success: false, error: error.message }
  }

  // Restore inventory to the technician's warehouse (where it was deducted from)
  if (application.warehouse_id) {
    const { data: techStock } = await supabase
      .from("technician_warehouse_stock")
      .select("current_stock")
      .eq("warehouse_id", application.warehouse_id)
      .eq("product_id", application.product_id)
      .maybeSingle()

    if (techStock) {
      await supabase
        .from("technician_warehouse_stock")
        .update({
          current_stock: (techStock.current_stock || 0) + application.quantity_used,
          updated_at: new Date().toISOString(),
        })
        .eq("warehouse_id", application.warehouse_id)
        .eq("product_id", application.product_id)
    }
  }

  revalidatePath("/dashboard/inventory")
  return { success: true }
}

// Upload photo
export async function uploadExecutionPhoto(
  executionId: string,
  photoType: "before" | "during" | "after",
  photoUrl: string,
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  // Get current photos
  const { data: execution } = await supabase
    .from("service_executions")
    .select("before_photos, during_photos, after_photos")
    .eq("id", executionId)
    .single()

  if (!execution) {
    return { success: false, error: "Ejecución no encontrada" }
  }

  const fieldName = `${photoType}_photos` as keyof typeof execution
  const currentPhotos = (execution[fieldName] as string[]) || []
  const updatedPhotos = [...currentPhotos, photoUrl]

  const { error } = await supabase
    .from("service_executions")
    .update({ [fieldName]: updatedPhotos })
    .eq("id", executionId)

  if (error) {
    console.error("Error uploading photo:", error)
    return { success: false, error: error.message }
  }

  return { success: true }
}

// Save execution summary
export async function saveExecutionSummary(
  executionId: string,
  data: {
    work_description: string
    areas_treated: string[]
    techniques_used: string[]
    observations: string
    recommendations: string
  },
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  const { error } = await supabase
    .from("service_executions")
    .update({
      work_description: data.work_description,
      areas_treated: data.areas_treated,
      techniques_used: data.techniques_used,
      observations: data.observations,
      recommendations: data.recommendations,
      updated_at: new Date().toISOString(),
    })
    .eq("id", executionId)

  if (error) {
    console.error("Error saving summary:", error)
    return { success: false, error: error.message }
  }

  return { success: true }
}

// Complete service with signature
export async function completeServiceExecution(
  executionId: string,
  serviceId: string,
  signatureData: {
    signature_url: string
    client_name: string
    client_position: string
    satisfaction_rating: number
  },
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  const completedAt = new Date().toISOString()

  // Get start time to calculate duration
  const { data: execution } = await supabase
    .from("service_executions")
    .select("started_at, original_signature_url")
    .eq("id", executionId)
    .single()

  let duration = null
  if (execution?.started_at) {
    const start = new Date(execution.started_at)
    const end = new Date(completedAt)
    duration = Math.round((end.getTime() - start.getTime()) / 60000) // minutes
  }

  // Update execution
  const { error: execError } = await supabase
    .from("service_executions")
    .update({
      completed_at: completedAt,
      actual_duration_minutes: duration,
      client_signature_url: signatureData.signature_url,
      // La firma original del cliente se guarda una sola vez, en la primera
      // finalizacion, y nunca se vuelve a tocar aqui -- es la copia que el
      // admin puede restaurar despues si edita/rompe client_signature_url
      // por error.
      ...(execution?.original_signature_url ? {} : { original_signature_url: signatureData.signature_url }),
      client_name_signed: signatureData.client_name,
      client_position: signatureData.client_position,
      client_satisfaction_rating: signatureData.satisfaction_rating,
      updated_at: completedAt,
    })
    .eq("id", executionId)

  if (execError) {
    console.error("Error completing execution:", execError)
    return { success: false, error: execError.message }
  }

  // Update scheduled service status to pending_validation
  // (admin must review and validate before it becomes "completed")
  const { error: serviceError } = await supabase
    .from("scheduled_services")
    .update({ status: "pending_validation" })
    .eq("id", serviceId)

  if (serviceError) {
    console.error("Error updating service status:", serviceError)
    return { success: false, error: serviceError.message }
  }

  // Notifica a los admins de la empresa: hay un servicio recien completado
  // por un tecnico esperando su revision antes de poder certificarse.
  const { data: svc } = await supabase
    .from("scheduled_services")
    .select("company_id, clients(client_name), client_locations(location_name)")
    .eq("id", serviceId)
    .single()

  if (svc?.company_id) {
    const clientName = (svc.clients as any)?.client_name || "Cliente"
    const locationName = (svc.client_locations as any)?.location_name || ""
    await notifyCompanyAdmins(svc.company_id, {
      type: "service_pending_validation",
      title: "Servicio pendiente de validar",
      body: `${clientName}${locationName ? " · " + locationName : ""}`,
      link: `/dashboard/services/${serviceId}`,
    })
  }

  // Certificate is generated manually by admin after validation — not auto-generated here
  revalidatePath("/dashboard/services")
  return { success: true }
}

// Get execution summary
export async function getExecutionSummary(executionId: string): Promise<{
  success: boolean
  data?: {
    execution: ServiceExecution
    inspections: DeviceInspection[]
    applications: ProductApplication[]
    service: ServiceWithDetails
  }
  error?: string
}> {
  const supabase = await createClient()

  const { data: execution, error } = await supabase
    .from("service_executions")
    .select(`
      *,
      scheduled_services (
        *,
        clients (id, client_name),
        client_locations (id, location_name, address),
        service_types (id, name, category),
        technician:user_profiles!scheduled_services_technician_id_fkey (id, full_name)
      )
    `)
    .eq("id", executionId)
    .single()

  if (error) {
    console.error("Error fetching execution summary:", error)
    return { success: false, error: error.message }
  }

  // Get inspections
  const { data: inspections } = await supabase
    .from("device_inspections")
    .select("*")
    .eq("service_execution_id", executionId)
    .order("device_number")

  // Get applications
  const { data: applications } = await supabase
    .from("service_product_usage")
    .select("*")
    .eq("service_execution_id", executionId)

  const service = execution.scheduled_services
  const transformedService: ServiceWithDetails = {
    id: service.id,
    scheduled_date: service.scheduled_date,
    scheduled_time: service.scheduled_time,
    status: service.status,
    service_price: service.service_price,
    special_instructions: service.special_instructions,
    client_id: service.clients.id,
    client_name: service.clients.client_name,
    location_id: service.client_locations.id,
    location_name: service.client_locations.location_name,
    location_address: service.client_locations.address,
    service_type_id: service.service_types?.id,
    service_type_name: service.service_types?.name,
    service_type_category: service.service_types?.category,
    technician_id: service.technician?.id,
    technician_name: service.technician?.full_name,
    execution: execution,
  }

  return {
    success: true,
    data: {
      execution,
      inspections: inspections || [],
      applications: applications || [],
      service: transformedService,
    },
  }
}

// ─── Admin: fetch inspections with device info for a given execution ──────────
export async function getExecutionInspectionsForAdmin(executionId: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("device_inspections")
    .select(`
      id,
      device_id,
      area_service_type_id,
      status,
      custom_data,
      observations,
      bait_grams_used,
      units_consumed,
      inspection_date,
      photo_before,
      photo_after,
      device_photos,
      client_location_devices!device_id (
        device_number,
        device_name,
        location_detail,
        device_types (
          id,
          name,
          service_category,
          requires_bait
        ),
        location_zones (
          name
        )
      ),
      service_types!device_inspections_area_service_type_id_fkey (
        id,
        name,
        category
      )
    `)
    .eq("service_execution_id", executionId)
    .order("inspection_date")

  if (error) return { success: false, error: error.message, data: [] }
  return { success: true, data: data || [] }
}

// ─── Admin: update an inspection's custom_data and observations ───────────────
export async function updateDeviceInspectionAdmin(
  inspectionId: string,
  fields: {
    custom_data?: Record<string, unknown>
    observations?: string
    bait_grams_used?: number
    units_consumed?: number
    status?: string
    // Reasigna a que tipo de servicio pertenece este registro -- solo valido
    // para tratamientos de area (sin device_id), que es donde el tecnico
    // puede haber elegido el tipo equivocado al registrar.
    area_service_type_id?: string
  },
) {
  const supabase = await createClient()

  const { error } = await supabase
    .from("device_inspections")
    .update({
      ...fields,
      ...(fields.custom_data && {
        observations: (fields.custom_data["observaciones"] as string) || fields.observations || null,
      }),
    })
    .eq("id", inspectionId)

  if (error) return { success: false, error: error.message }

  revalidatePath("/dashboard/services")
  return { success: true }
}

// ─── Admin: crear una inspección para un dispositivo que quedó sin
// inspeccionar (device_id ya existe en client_location_devices pero no
// tiene fila en device_inspections para esta ejecución) ───────────────────
export async function createDeviceInspectionForDevice(
  executionId: string,
  deviceId: string,
  fields: {
    custom_data?: Record<string, unknown>
    observations?: string
    bait_grams_used?: number
    units_consumed?: number
    status?: string
  },
) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("device_inspections")
    .insert({
      service_execution_id: executionId,
      device_id: deviceId,
      status: fields.status ?? "ok",
      custom_data: fields.custom_data ?? {},
      observations: fields.observations ?? null,
      bait_grams_used: fields.bait_grams_used ?? 0,
      units_consumed: fields.units_consumed ?? 0,
    })
    .select("id")
    .single()

  if (error) return { success: false, error: error.message }

  revalidatePath("/dashboard/services")
  return { success: true, id: data.id }
}

export async function addManualDeviceInspection(
  executionId: string,
  fields: {
    device_name: string
    device_number?: string
    zone?: string
    observations?: string
    bait_grams_used?: number
    status?: string
    custom_data?: Record<string, unknown>
    // device_inspections exige exactamente uno de device_id/area_service_type_id
    // (constraint device_inspections_device_or_area_chk). Una unidad agregada
    // manualmente no tiene un device_id real, asi que necesita un tipo de
    // servicio de area -- sin esto el insert siempre fallaba con un 23514 que
    // ademas quedaba silencioso en la UI (el toast de error nunca llegaba a
    // dispararse de forma confiable).
    area_service_type_id: string
  },
) {
  "use server"
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("device_inspections")
    .insert({
      service_execution_id: executionId,
      area_service_type_id: fields.area_service_type_id,
      status: fields.status ?? "inspected",
      observations: fields.observations ?? null,
      bait_grams_used: fields.bait_grams_used ?? 0,
      custom_data: {
        device_name: fields.device_name,
        device_number: fields.device_number ?? "",
        zone: fields.zone ?? "",
        ...(fields.custom_data ?? {}),
      },
    })
    .select("id")
    .single()

  if (error) return { success: false, error: error.message }

  revalidatePath("/dashboard/services")
  return { success: true, id: data.id }
}

// Paso separado de "Completar Servicio" -- antes el sistema marcaba el
// servicio como terminado en el mismo momento en que el tecnico enviaba
// el reporte a administracion, aunque siguiera fisicamente en la sede
// (revisando algo, conversando, etc.). Ahora el tecnico marca esto
// explicitamente cuando ya se fue, y ese es el momento real que se usa
// para la duracion de la visita y para avisarle al cliente por correo.
export async function markTechnicianDeparture(executionId: string): Promise<{
  success: boolean
  error?: string
}> {
  const supabase = await createClient()

  const { data: execution, error: execError } = await supabase
    .from("service_executions")
    .select(`
      started_at,
      departed_at,
      scheduled_services!inner (
        company_id,
        technician_id,
        clients!inner ( client_name, contact_email ),
        client_locations!inner ( location_name ),
        service_types ( name )
      )
    `)
    .eq("id", executionId)
    .single()

  if (execError || !execution) {
    return { success: false, error: "No se encontró la ejecución del servicio" }
  }

  if (execution.departed_at) {
    return { success: true }
  }

  const departedAt = new Date()
  const { error: updateError } = await supabase
    .from("service_executions")
    .update({ departed_at: departedAt.toISOString() })
    .eq("id", executionId)

  if (updateError) {
    return { success: false, error: updateError.message }
  }

  const svc = execution.scheduled_services as any
  const clientEmail: string | undefined = svc?.clients?.contact_email

  // El correo al cliente es "mejor esfuerzo" -- si falla, la salida ya
  // quedo registrada igual, no se bloquea al tecnico por un problema de
  // envio de correo.
  if (clientEmail && execution.started_at) {
    try {
      const [{ data: company }, { data: technician }] = await Promise.all([
        supabase.from("companies").select("name").eq("id", svc.company_id).single(),
        svc.technician_id
          ? supabase.from("user_profiles").select("full_name").eq("id", svc.technician_id).single()
          : Promise.resolve({ data: null }),
      ])

      const durationMinutes = Math.max(
        0,
        Math.round((departedAt.getTime() - new Date(execution.started_at).getTime()) / 60000),
      )

      const { sendEmail, buildServiceCompletedEmail } = await import("@/lib/email")
      const html = buildServiceCompletedEmail({
        clientName: svc.clients?.client_name || "Cliente",
        technicianName: technician?.full_name || "El técnico",
        serviceName: svc.service_types?.name || "Servicio",
        locationName: svc.client_locations?.location_name || "",
        departureTime: departedAt.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" }),
        durationMinutes,
        companyName: company?.name || "VeriPest",
      })

      await sendEmail({
        to: clientEmail,
        subject: `Servicio finalizado - ${svc.client_locations?.location_name || ""}`,
        html,
      })
    } catch (error) {
      console.error("Error sending departure email:", error)
    }
  }

  revalidatePath("/dashboard/services")
  return { success: true }
}
