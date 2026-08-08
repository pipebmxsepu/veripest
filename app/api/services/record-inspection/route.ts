import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const body = await request.json()

    const {
      execution_id,
      device_id,
      device_type_name,
      custom_data,
      status,
      observations,
      technician_latitude,
      technician_longitude,
      gps_accuracy,
    } = body

    // Compute summary counters from custom_data (matching saveDeviceInspectionV4 logic)
    const formData = custom_data || {}
    const unitsConsumed = formData["repone_unidad"] === true ? 1 : 0
    const rawGrams1 = Number(formData["cantidad_cebo"] ?? formData["cantidad_cebo_gr"] ?? formData["cantidad_cebo_gr_1"] ?? formData["gramos_cebo_1"] ?? 0)
    const rawGrams2 = Number(formData["cantidad_cebo_ausente"] ?? formData["cantidad_cebo_gr_2"] ?? formData["gramos_cebo_2"] ?? 0)
    const baitGramsUsed = rawGrams1 + rawGrams2

    // Tratamientos de area: mismo caso que en saveDeviceInspectionV4 (ver
    // comentario alli) -- device_id es uuid con FK a client_location_devices,
    // asi que el id virtual "area_<service_type_id>" se guarda en
    // area_service_type_id en vez de device_id.
    const areaServiceTypeId = typeof device_id === "string" && device_id.startsWith("area_")
      ? device_id.slice("area_".length)
      : null

    // Check if a row already exists for this execution + device (or area) pair (idempotent upsert)
    const existingQuery = supabase
      .from("device_inspections")
      .select("id")
      .eq("service_execution_id", execution_id)
    const { data: existing } = await (areaServiceTypeId
      ? existingQuery.eq("area_service_type_id", areaServiceTypeId)
      : existingQuery.eq("device_id", device_id)
    ).maybeSingle()

    const payload = {
      service_execution_id: execution_id,
      device_id: areaServiceTypeId ? null : device_id,
      area_service_type_id: areaServiceTypeId,
      custom_data: formData,
      units_consumed: unitsConsumed,
      bait_grams_used: baitGramsUsed,
      status: status || "ok",
      observations: (formData["observaciones"] as string) || observations || null,
      inspection_date: new Date().toISOString(),
    }

    let inspectionError
    let inspectionId = existing?.id
    if (inspectionId) {
      const res = await supabase
        .from("device_inspections")
        .update(payload)
        .eq("id", inspectionId)
      inspectionError = res.error
    } else {
      const res = await supabase
        .from("device_inspections")
        .insert(payload)
        .select("id")
        .single()
      inspectionError = res.error
      inspectionId = res.data?.id
    }

    if (inspectionError) {
      return NextResponse.json({ success: false, error: inspectionError.message }, { status: 400 })
    }

    if (technician_latitude && technician_longitude) {
      try {
        await supabase.from("device_inspection_gps").insert({
          device_inspection_id: inspectionId,
          technician_latitude,
          technician_longitude,
          gps_accuracy_meters: gps_accuracy,
        })
      } catch (_) { /* table may not exist yet */ }
    }

    try {
      await supabase.from("service_execution_route").insert({
        service_execution_id: execution_id,
        latitude: technician_latitude,
        longitude: technician_longitude,
        accuracy_meters: gps_accuracy,
        checkpoint_type: "device_inspection",
        checkpoint_reference_id: device_id,
      })
    } catch (_) { /* table may not exist yet */ }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error recording inspection:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
