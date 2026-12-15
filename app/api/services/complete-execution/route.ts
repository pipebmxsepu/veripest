import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"
import { resolveDeviceTime, durationMinutes } from "@/lib/device-time"

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const body = await request.json()

    const {
      execution_id,
      service_id,
      work_description,
      recommendations,
      observations,
      end_latitude,
      end_longitude,
      client_name_signed,
      client_rut,
      client_position,
      certificate_number,
      certificate_sent_to,
      client_signature_url,
      photo_urls,
      completed_at_device,
    } = body

    // Verify authenticated user
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ success: false, error: "No autenticado" }, { status: 401 })
    }

    // Verify execution belongs to this user
    const { data: exec } = await supabase
      .from("service_executions")
      .select("technician_id, scheduled_service_id, started_at, original_signature_url")
      .eq("id", execution_id)
      .single()

    if (!exec || exec.technician_id !== user.id || exec.scheduled_service_id !== service_id) {
      return NextResponse.json({ success: false, error: "No autorizado" }, { status: 403 })
    }

    // La hora que vale es la del dispositivo, capturada cuando el tecnico toco
    // el boton. Si el servicio se hizo sin señal, esta peticion puede llegar
    // horas despues: usar la hora del servidor daria duracion cero.
    const t = resolveDeviceTime(completed_at_device, exec?.started_at ?? null)

    // Preserve virtual device data (JSON in work_description from area service forms)
    let finalWorkDescription = work_description ?? null
    try {
      const { data: existingExec } = await supabase
        .from("service_executions")
        .select("work_description")
        .eq("id", execution_id)
        .maybeSingle()
      if (existingExec?.work_description) {
        JSON.parse(existingExec.work_description) // if it parses, it's virtual device data
        // Prepend the auto-generated text before the JSON blob
        finalWorkDescription = work_description
          ? `${work_description}\n\n--- Datos del área ---\n${existingExec.work_description}`
          : existingExec.work_description
      }
    } catch { /* not JSON — normal text, use as-is */ }

    const { error: executionError } = await supabase
      .from("service_executions")
      .update({
        completed_at: t.effective,
        completed_at_synced_at: t.syncedAt,
        clock_drift_seconds: t.driftSeconds,
        actual_duration_minutes: durationMinutes(exec?.started_at ?? null, t.effective),
        execution_status: "completed",
        work_description: finalWorkDescription,
        recommendations,
        observations,
        end_latitude,
        end_longitude,
        client_name_signed: client_name_signed ?? null,
        client_rut: client_rut ?? null,
        ...(typeof client_position === "string" && client_position.trim()
          ? { client_position: client_position.trim().slice(0, 255) } : {}),
        certificate_generated: false,
        certificate_sent_to: certificate_sent_to ?? null,
        client_signature_url: client_signature_url ?? null,
        // Solo se graba una vez -- es la copia que el admin puede restaurar
        // despues si edita/rompe client_signature_url por error.
        ...(exec?.original_signature_url || !client_signature_url ? {} : { original_signature_url: client_signature_url }),
        after_photos: photo_urls ?? null,
      })
      .eq("id", execution_id)

    if (executionError) {
      return NextResponse.json({ success: false, error: executionError.message }, { status: 400 })
    }

    // Si la hora del dispositivo no cuadra, queda registrada para revision. No
    // se bloquea al tecnico: un reloj mal configurado no puede dejarlo sin poder
    // cerrar un servicio en terreno.
    if (t.anomaly) {
      try {
        await supabase.from("service_anomalies").insert({
          service_execution_id: execution_id,
          technician_id: user.id,
          anomaly_type: t.anomaly.type,
          severity: t.anomaly.severity,
          description: t.anomaly.description,
          anomaly_data: {
            completed_at_device,
            completed_at_synced_at: t.syncedAt,
            clock_drift_seconds: t.driftSeconds,
            started_at: exec?.started_at ?? null,
          },
          status: "pending",
        })
      } catch (_) { /* no critico: no vale la pena perder el cierre del servicio */ }
    }

    // Technician submits → pending_validation (admin must review and finalize)
    const { data: submittedService, error: statusError } = await supabase.from("scheduled_services")
      .update({ status: "pending_validation" })
      .eq("id", exec.scheduled_service_id)
      .select("id")
      .maybeSingle()
    if (statusError || !submittedService) {
      return NextResponse.json({ success: false, error: "Se guardó la ejecución, pero falta enviar el servicio a revisión." }, { status: 409 })
    }

    if (end_latitude && end_longitude) {
      try {
        await supabase.from("service_execution_route").insert({
          service_execution_id: execution_id,
          latitude: end_latitude,
          longitude: end_longitude,
          checkpoint_type: "service_end",
        })
      } catch (_) { /* table may not exist yet */ }

      // Backfill: if the location has no coordinates, copy from execution
      try {
        const { data: svc } = await supabase
          .from("scheduled_services")
          .select("location_id")
          .eq("id", service_id)
          .single()
        if (svc?.location_id) {
          const { data: loc } = await supabase
            .from("client_locations")
            .select("latitude, longitude")
            .eq("id", svc.location_id)
            .single()
          if (loc && (!loc.latitude || !loc.longitude)) {
            await supabase
              .from("client_locations")
              .update({ latitude: end_latitude, longitude: end_longitude })
              .eq("id", svc.location_id)
          }
        }
      } catch (_) { /* non-critical */ }
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error completing service:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
