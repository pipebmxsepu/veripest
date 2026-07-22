import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const body = await request.json()

    const { scheduled_service_id, technician_id, start_latitude, start_longitude, gps_accuracy } = body

    const { data: execution, error } = await supabase
      .from("service_executions")
      .insert({
        scheduled_service_id,
        technician_id,
        started_at: new Date().toISOString(),
        start_latitude,
        start_longitude,
        execution_status: "in_progress",
      })
      .select()
      .single()

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 400 })
    }

    try {
      await supabase.from("service_execution_route").insert({
        service_execution_id: execution.id,
        latitude: start_latitude,
        longitude: start_longitude,
        accuracy_meters: gps_accuracy,
        checkpoint_type: "service_start",
        captured_at: new Date().toISOString(),
      })
    } catch (_) { /* table may not exist yet */ }

    return NextResponse.json({ success: true, execution_id: execution.id })
  } catch (error) {
    console.error("Error starting service execution:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
