import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const { execution_id, latitude, longitude, gps_accuracy } = await request.json()

    if (!execution_id || latitude == null || longitude == null) {
      return NextResponse.json({ success: false, error: "Missing fields" }, { status: 400 })
    }

    // Patch the execution row with the recovered coordinates
    await supabase
      .from("service_executions")
      .update({ start_latitude: latitude, start_longitude: longitude })
      .eq("id", execution_id)

    // Also log a route checkpoint so the track is complete
    try {
      await supabase.from("service_execution_route").insert({
        service_execution_id: execution_id,
        latitude,
        longitude,
        accuracy_meters: gps_accuracy ?? null,
        checkpoint_type: "service_start",
        captured_at: new Date().toISOString(),
      })
    } catch (_) { /* table may not exist yet */ }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error updating execution location:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
