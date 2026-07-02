import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const body = await request.json()

    const {
      execution_id,
      service_id,
      recommendations,
      observations,
      end_latitude,
      end_longitude,
      client_representative_name,
      client_representative_rut,
      client_representative_email,
      client_signature,
    } = body

    const { error: executionError } = await supabase
      .from("service_executions")
      .update({
        completed_at: new Date().toISOString(),
        execution_status: "completed",
        recommendations,
        observations,
        end_latitude,
        end_longitude,
        client_representative_name: client_representative_name ?? null,
        client_representative_rut: client_representative_rut ?? null,
        client_representative_email: client_representative_email ?? null,
        client_signature: client_signature ?? null,
      })
      .eq("id", execution_id)

    if (executionError) {
      return NextResponse.json({ success: false, error: executionError.message }, { status: 400 })
    }

    await supabase.from("scheduled_services").update({ status: "completed" }).eq("id", service_id)

    if (end_latitude && end_longitude) {
      await supabase.from("service_execution_route").insert({
        service_execution_id: execution_id,
        latitude: end_latitude,
        longitude: end_longitude,
        checkpoint_type: "service_end",
      })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error completing service:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
