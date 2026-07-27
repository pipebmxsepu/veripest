import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

const VALID_STATUSES = ["scheduled", "in_progress", "completed", "cancelled", "pending_validation"]

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const body = await request.json()

    const { service_id, status } = body

    // Verify authenticated user
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ success: false, error: "No autenticado" }, { status: 401 })
    }

    // Validate status value
    if (!VALID_STATUSES.includes(status)) {
      return NextResponse.json({ success: false, error: `Status inválido: ${status}` }, { status: 400 })
    }

    // Verify the technician owns this service
    const { data: service } = await supabase
      .from("scheduled_services")
      .select("technician_id")
      .eq("id", service_id)
      .single()

    if (service && service.technician_id !== user.id) {
      return NextResponse.json({ success: false, error: "No autorizado" }, { status: 403 })
    }

    const { error } = await supabase.from("scheduled_services").update({ status }).eq("id", service_id)

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 400 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error updating service status:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
