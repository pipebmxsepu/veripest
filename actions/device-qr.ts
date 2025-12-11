"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

// Obtener código QR de un dispositivo
export async function getDeviceQRCode(deviceId: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("client_location_devices")
    .select("id, device_number, qr_code, device_types(name)")
    .eq("id", deviceId)
    .single()

  if (error) {
    return { success: false, error: error.message }
  }

  return { success: true, data }
}

// Obtener todos los QR de una ubicación para descarga masiva
export async function getLocationDevicesQR(locationId: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("client_location_devices")
    .select(`
      id,
      device_number,
      qr_code,
      location_detail,
      device_types(name),
      location_zones(name)
    `)
    .eq("location_id", locationId)
    .eq("is_active", true)
    .order("device_number", { ascending: true })

  if (error) {
    return { success: false, error: error.message }
  }

  // Ordenar numéricamente
  const sortedData = data?.sort((a, b) => {
    const numA = Number.parseInt(a.device_number.replace(/\D/g, "")) || 0
    const numB = Number.parseInt(b.device_number.replace(/\D/g, "")) || 0
    return numA - numB
  })

  return { success: true, data: sortedData }
}

// Obtener información de ubicación del cliente
export async function getLocationCoordinates(locationId: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("client_locations")
    .select("id, name, address, latitude, longitude")
    .eq("id", locationId)
    .single()

  if (error) {
    return { success: false, error: error.message }
  }

  return { success: true, data }
}

// Actualizar coordenadas de ubicación
export async function updateLocationCoordinates(locationId: string, latitude: number, longitude: number) {
  const supabase = await createClient()

  const { error } = await supabase.from("client_locations").update({ latitude, longitude }).eq("id", locationId)

  if (error) {
    return { success: false, error: error.message }
  }

  revalidatePath(`/dashboard/clients/[id]/locations/${locationId}`)
  return { success: true }
}

// Validar escaneo de QR
export async function validateQRScan(
  inspectionId: string,
  scannedQRCode: string,
  technicianLocation: {
    latitude: number
    longitude: number
    accuracy: number
  },
) {
  const supabase = await createClient()

  // Obtener el dispositivo y la ubicación esperada
  const { data: inspection, error: inspectionError } = await supabase
    .from("device_inspections")
    .select(`
      id,
      device_id,
      service_execution_id,
      client_location_devices!inner(
        qr_code,
        location_id,
        client_locations(latitude, longitude)
      )
    `)
    .eq("id", inspectionId)
    .single()

  if (inspectionError || !inspection) {
    return { success: false, error: "Inspección no encontrada" }
  }

  const device = inspection.client_location_devices as any
  const expectedQR = device.qr_code
  const locationCoords = device.client_locations

  // Verificar que el QR coincide
  const qrMatch = scannedQRCode === expectedQR

  // Calcular distancia si hay coordenadas de la ubicación
  let distanceMeters: number | null = null
  let withinRadius = false
  const ALLOWED_RADIUS_METERS = 200 // Radio permitido

  if (locationCoords?.latitude && locationCoords?.longitude) {
    distanceMeters = calculateDistance(
      technicianLocation.latitude,
      technicianLocation.longitude,
      Number.parseFloat(locationCoords.latitude),
      Number.parseFloat(locationCoords.longitude),
    )
    withinRadius = distanceMeters <= ALLOWED_RADIUS_METERS
  }

  // Determinar estado de verificación
  let verificationStatus: string
  if (!qrMatch) {
    verificationStatus = "invalid_qr"
  } else if (distanceMeters !== null && !withinRadius) {
    verificationStatus = "out_of_range"
  } else if (!technicianLocation.latitude || !technicianLocation.longitude) {
    verificationStatus = "no_gps"
  } else {
    verificationStatus = "valid"
  }

  // Obtener usuario actual
  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Guardar log de verificación
  await supabase.from("inspection_verification_logs").insert({
    device_inspection_id: inspectionId,
    technician_id: user?.id,
    qr_code_scanned: scannedQRCode,
    expected_qr_code: expectedQR,
    qr_match: qrMatch,
    latitude: technicianLocation.latitude,
    longitude: technicianLocation.longitude,
    accuracy: technicianLocation.accuracy,
    expected_latitude: locationCoords?.latitude,
    expected_longitude: locationCoords?.longitude,
    distance_meters: distanceMeters,
    within_radius: withinRadius,
    verification_status: verificationStatus,
    device_info: typeof navigator !== "undefined" ? navigator.userAgent : null,
  })

  // Actualizar la inspección con los datos de escaneo
  if (qrMatch) {
    await supabase
      .from("device_inspections")
      .update({
        qr_scanned: true,
        qr_code_scanned: scannedQRCode,
        scan_latitude: technicianLocation.latitude,
        scan_longitude: technicianLocation.longitude,
        scan_accuracy: technicianLocation.accuracy,
        scan_timestamp: new Date().toISOString(),
        distance_from_location: distanceMeters,
      })
      .eq("id", inspectionId)
  }

  return {
    success: qrMatch,
    data: {
      qrMatch,
      withinRadius,
      distanceMeters,
      verificationStatus,
      allowedRadius: ALLOWED_RADIUS_METERS,
    },
    error: !qrMatch ? "El código QR no coincide con este dispositivo" : null,
    warning:
      qrMatch && !withinRadius
        ? `Estás a ${Math.round(distanceMeters || 0)}m de la ubicación (máximo permitido: ${ALLOWED_RADIUS_METERS}m)`
        : null,
  }
}

// Función para calcular distancia en metros (Haversine)
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000 // Radio de la Tierra en metros
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

function toRad(deg: number): number {
  return deg * (Math.PI / 180)
}

// Obtener logs de verificación de un servicio para supervisores
export async function getServiceVerificationLogs(executionId: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("inspection_verification_logs")
    .select(`
      *,
      device_inspections(
        device_number,
        device_type
      ),
      user_profiles(
        first_name,
        last_name
      )
    `)
    .eq("device_inspections.service_execution_id", executionId)
    .order("created_at", { ascending: true })

  if (error) {
    return { success: false, error: error.message }
  }

  return { success: true, data }
}

// Obtener resumen de verificación para dashboard de supervisor
export async function getVerificationSummary(companyId: string, dateFrom?: string, dateTo?: string) {
  const supabase = await createClient()

  let query = supabase.from("inspection_verification_logs").select("verification_status, created_at")

  if (dateFrom) {
    query = query.gte("created_at", dateFrom)
  }
  if (dateTo) {
    query = query.lte("created_at", dateTo)
  }

  const { data, error } = await query

  if (error) {
    return { success: false, error: error.message }
  }

  // Calcular estadísticas
  const stats = {
    total: data?.length || 0,
    valid: data?.filter((d) => d.verification_status === "valid").length || 0,
    invalidQR: data?.filter((d) => d.verification_status === "invalid_qr").length || 0,
    outOfRange: data?.filter((d) => d.verification_status === "out_of_range").length || 0,
    noGPS: data?.filter((d) => d.verification_status === "no_gps").length || 0,
    suspicious: data?.filter((d) => d.verification_status === "suspicious").length || 0,
  }

  return { success: true, data: stats }
}
