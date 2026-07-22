import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const body = await request.json()

    const {
      execution_id,
      device_id,
      status,
      activity_detected,
      bait_consumed_grams,
      observations,
      product_id,
      quantity_applied,
      technician_latitude,
      technician_longitude,
      gps_accuracy,
    } = body

    const { data: inspection, error: inspectionError } = await supabase
      .from("device_inspections")
      .insert({
        service_execution_id: execution_id,
        device_id,
        status,
        activity_detected,
        bait_consumed_grams,
        observations,
      })
      .select()
      .single()

    if (inspectionError) {
      return NextResponse.json({ success: false, error: inspectionError.message }, { status: 400 })
    }

    try {
      await supabase.from("device_inspection_gps").insert({
        device_inspection_id: inspection.id,
        technician_latitude,
        technician_longitude,
        gps_accuracy_meters: gps_accuracy,
      })
    } catch (_) { /* table may not exist yet */ }

    if (product_id && quantity_applied > 0) {
      await supabase.from("service_product_usage").insert({
        service_execution_id: execution_id,
        device_id,
        product_id,
        quantity_applied,
        application_method: "manual",
      })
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
