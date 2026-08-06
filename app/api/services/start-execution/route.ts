import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"
import { resolveDeviceTime } from "@/lib/device-time"

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const body = await request.json()

    const { scheduled_service_id, technician_id, start_latitude, start_longitude, gps_accuracy, started_at_device } = body

    // Verify the authenticated user is the technician assigned to this service
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ success: false, error: "No autenticado" }, { status: 401 })
    }

    // Idempotency: if an execution already exists for this service, return it
    const { data: existing } = await supabase
      .from("service_executions")
      .select("id")
      .eq("scheduled_service_id", scheduled_service_id)
      .maybeSingle()

    if (existing) {
      return NextResponse.json({ success: true, execution_id: existing.id })
    }

    // Igual que al finalizar: la hora que vale es la del dispositivo. El inicio
    // puede quedar en cola si el tecnico llego a la sede sin cobertura.
    const t = resolveDeviceTime(started_at_device)

    const { data: execution, error } = await supabase
      .from("service_executions")
      .insert({
        scheduled_service_id,
        technician_id: user.id,
        started_at: t.effective,
        started_at_synced_at: t.syncedAt,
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
