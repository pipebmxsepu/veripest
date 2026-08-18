"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

// Record GPS tracking point
export async function recordGPSTracking(
  executionId: string,
  location: {
    latitude: number
    longitude: number
    accuracy: number
    altitude?: number
    speed?: number
    heading?: number
  },
  batteryLevel?: number,
) {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return { success: false, error: "No autenticado" }
  }

  const { error } = await supabase.from("service_gps_tracking").insert({
    service_execution_id: executionId,
    technician_id: user.id,
    latitude: location.latitude,
    longitude: location.longitude,
    accuracy: location.accuracy,
    altitude: location.altitude,
    speed: location.speed,
    heading: location.heading,
    battery_level: batteryLevel,
    is_moving: (location.speed || 0) > 0.5, // Moving if speed > 0.5 m/s
  })

  if (error) {
    console.error("[v0] Error recording GPS:", error)
    return { success: false, error: error.message }
  }

  return { success: true }
}

// Upload device photo
export async function uploadDevicePhoto(
  inspectionId: string,
  photoUrl: string,
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return { success: false, error: "No autenticado" }
  }

  // Get current photos
  const { data: inspection } = await supabase
    .from("device_inspections")
    .select("device_photos, photos_count")
    .eq("id", inspectionId)
    .single()

  if (!inspection) {
    return { success: false, error: "Inspección no encontrada" }
  }

  const currentPhotos = inspection.device_photos || []
  const updatedPhotos = [...currentPhotos, photoUrl]

  const { error } = await supabase
    .from("device_inspections")
    .update({
      device_photos: updatedPhotos,
      photos_count: updatedPhotos.length,
    })
    .eq("id", inspectionId)

  if (error) {
    console.error("[v0] Error uploading device photo:", error)
    return { success: false, error: error.message }
  }

  return { success: true }
}

// Get GPS tracking for execution
export async function getGPSTracking(executionId: string) {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return { success: false, error: "No autenticado" }
  }

  const { data, error } = await supabase
    .from("service_gps_tracking")
    .select("*")
    .eq("service_execution_id", executionId)
    .order("timestamp", { ascending: true })

  if (error) {
    console.error("[v0] Error fetching GPS tracking:", error)
    return { success: false, error: error.message }
  }

  return { success: true, data: data || [] }
}

// Create anomaly
export async function createAnomaly(
  executionId: string,
  type: string,
  severity: string,
  description: string,
  deviceInspectionId?: string,
  anomalyData?: any,
) {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return { success: false, error: "No autenticado" }
  }

  // Get technician from execution
  const { data: execution } = await supabase
    .from("service_executions")
    .select("technician_id")
    .eq("id", executionId)
    .single()

  const technicianId = execution?.technician_id

  const { error } = await supabase.from("service_anomalies").insert({
    service_execution_id: executionId,
    technician_id: technicianId,
    anomaly_type: type,
    severity,
    description,
    device_inspection_id: deviceInspectionId,
    anomaly_data: anomalyData,
  })

  if (error) {
    console.error("[v0] Error creating anomaly:", error)
    return { success: false, error: error.message }
  }

  return { success: true }
}

// Get anomalies for execution
export async function getAnomalies(executionId: string) {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return { success: false, error: "No autenticado" }
  }

  const { data, error } = await supabase
    .from("service_anomalies")
    .select(`
      *,
      device_inspections (
        device_number,
        device_type
      )
    `)
    .eq("service_execution_id", executionId)
    .order("detected_at", { ascending: false })

  if (error) {
    console.error("[v0] Error fetching anomalies:", error)
    return { success: false, error: error.message }
  }

  return { success: true, data: data || [] }
}

// Get all anomalies for supervisor dashboard
export async function getAllAnomalies(filters?: {
  status?: string
  severity?: string
  technicianId?: string
  startDate?: string
  endDate?: string
}) {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return { success: false, error: "No autenticado" }
  }

  let query = supabase.from("service_anomalies").select(`
      *,
      service_executions (
        scheduled_services (
          scheduled_date,
          clients (client_name),
          client_locations (location_name)
        )
      ),
      technician:user_profiles!service_anomalies_technician_id_fkey (
        id,
        full_name
      )
    `)

  if (filters?.status) {
    query = query.eq("status", filters.status)
  }

  if (filters?.severity) {
    query = query.eq("severity", filters.severity)
  }

  if (filters?.technicianId) {
    query = query.eq("technician_id", filters.technicianId)
  }

  if (filters?.startDate) {
    query = query.gte("detected_at", filters.startDate)
  }

  if (filters?.endDate) {
    query = query.lte("detected_at", filters.endDate)
  }

  const { data, error } = await query.order("detected_at", { ascending: false })

  if (error) {
    console.error("[v0] Error fetching all anomalies:", error)
    return { success: false, error: error.message }
  }

  return { success: true, data: data || [] }
}

// Review anomaly
export async function reviewAnomaly(anomalyId: string, status: string, notes: string) {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return { success: false, error: "No autenticado" }
  }

  const { error } = await supabase
    .from("service_anomalies")
    .update({
      status,
      reviewed_by: user.id,
      reviewed_at: new Date().toISOString(),
      review_notes: notes,
    })
    .eq("id", anomalyId)

  if (error) {
    console.error("[v0] Error reviewing anomaly:", error)
    return { success: false, error: error.message }
  }

  revalidatePath("/dashboard/services/anomalies")
  return { success: true }
}

// Get verification summary
export async function getVerificationSummary(executionId: string) {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return { success: false, error: "No autenticado" }
  }

  const { data, error } = await supabase
    .from("service_verification_summary")
    .select("*")
    .eq("execution_id", executionId)
    .single()

  if (error) {
    console.error("[v0] Error fetching verification summary:", error)
    return { success: false, error: error.message }
  }

  return { success: true, data }
}
