"use server"

import { createClient } from "@/lib/supabase/server"

interface TechnicianScore {
  technician_id: string
  technician_name: string
  score: number
  distance_km: number | null
  workload_score: number
  availability_score: number
  specialization_score: number
  performance_score: number
  reasons: string[]
}

/**
 * Motor de asignación inteligente de técnicos
 * Calcula el mejor técnico para un servicio basándose en múltiples factores
 */
export async function getSuggestedTechnicians(params: {
  location_id: string
  service_date: string
  service_category: string
  top_n?: number
}): Promise<{
  success: boolean
  data?: TechnicianScore[]
  error?: string
}> {
  const supabase = await createClient()
  const { location_id, service_date, service_category, top_n = 3 } = params

  try {
    // Get location coordinates
    const { data: location, error: locationError } = await supabase
      .from("client_locations")
      .select("latitude, longitude, address")
      .eq("id", location_id)
      .single()

    if (locationError) {
      return { success: false, error: "No se pudo obtener la ubicación" }
    }

    // Get company_id from user
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return { success: false, error: "No autenticado" }
    }

    const { data: profile } = await supabase.from("user_profiles").select("company_id").eq("id", user.id).single()

    if (!profile) {
      return { success: false, error: "No se pudo obtener el perfil" }
    }

    // Get all active technicians
    const { data: technicians, error: techError } = await supabase
      .from("user_profiles")
      .select("id, full_name, phone, specializations, address_latitude, address_longitude")
      .eq("company_id", profile.company_id)
      .eq("role", "technician")
      .eq("is_active", true)

    if (techError || !technicians || technicians.length === 0) {
      return { success: false, error: "No se encontraron técnicos disponibles" }
    }

    const targetDate = new Date(service_date)

    // Batch queries instead of N+1
    const techIds = technicians.map((t) => t.id)

    const [workloadResults, scheduleResults, performanceResults] = await Promise.all([
      supabase
        .from("scheduled_services")
        .select("technician_id")
        .in("technician_id", techIds)
        .eq("scheduled_date", service_date)
        .in("status", ["scheduled", "confirmed", "in_progress"]),
      supabase
        .from("work_schedules")
        .select("technician_id, work_monday, work_tuesday, work_wednesday, work_thursday, work_friday, work_saturday, work_sunday")
        .in("technician_id", techIds)
        .eq("is_active", true),
      supabase
        .from("service_executions")
        .select("technician_id, client_satisfaction_rating")
        .in("technician_id", techIds)
        .not("client_satisfaction_rating", "is", null)
        .order("completed_at", { ascending: false })
        .limit(10 * techIds.length),
    ])

    // Build lookup maps
    const workloadMap = new Map<string, number>()
    for (const row of workloadResults.data || []) {
      workloadMap.set(row.technician_id, (workloadMap.get(row.technician_id) || 0) + 1)
    }

    const scheduleMap = new Map<string, any>()
    for (const row of scheduleResults.data || []) {
      scheduleMap.set(row.technician_id, row)
    }

    const perfMap = new Map<string, number[]>()
    for (const row of performanceResults.data || []) {
      const arr = perfMap.get(row.technician_id) || []
      arr.push(row.client_satisfaction_rating)
      perfMap.set(row.technician_id, arr)
    }

    const scores: TechnicianScore[] = []

    for (const tech of technicians) {
      const reasons: string[] = []
      let totalScore = 0

      // 1. DISTANCE SCORE (35% weight) - Distancia geográfica
      let distanceScore = 0
      let distance_km: number | null = null

      if (location.latitude && location.longitude && tech.address_latitude && tech.address_longitude) {
        distance_km = calculateDistance(
          location.latitude,
          location.longitude,
          tech.address_latitude,
          tech.address_longitude,
        )

        // Scoring: < 5km = 100, 5-10km = 80, 10-20km = 60, 20-50km = 40, >50km = 20
        if (distance_km < 5) {
          distanceScore = 100
          reasons.push(`Muy cerca (${distance_km.toFixed(1)}km)`)
        } else if (distance_km < 10) {
          distanceScore = 80
          reasons.push(`Cerca (${distance_km.toFixed(1)}km)`)
        } else if (distance_km < 20) {
          distanceScore = 60
          reasons.push(`Distancia media (${distance_km.toFixed(1)}km)`)
        } else if (distance_km < 50) {
          distanceScore = 40
          reasons.push(`Lejos (${distance_km.toFixed(1)}km)`)
        } else {
          distanceScore = 20
          reasons.push(`Muy lejos (${distance_km.toFixed(1)}km)`)
        }
      } else {
        distanceScore = 50 // Neutral if no coordinates
        reasons.push("Distancia desconocida")
      }

      totalScore += distanceScore * 0.35

      // 2. WORKLOAD SCORE (25% weight) - Carga de trabajo (batch lookup)
      const servicesOnDate = workloadMap.get(tech.id) || 0

      let workloadScore = 0
      // Scoring: 0 services = 100, 1 = 90, 2 = 70, 3 = 50, 4+ = 30
      if (servicesOnDate === 0) {
        workloadScore = 100
        reasons.push("Sin servicios ese día")
      } else if (servicesOnDate === 1) {
        workloadScore = 90
        reasons.push("1 servicio ya programado")
      } else if (servicesOnDate === 2) {
        workloadScore = 70
        reasons.push("2 servicios ya programados")
      } else if (servicesOnDate === 3) {
        workloadScore = 50
        reasons.push("3 servicios ya programados")
      } else {
        workloadScore = 30
        reasons.push(`${servicesOnDate} servicios ya programados (alta carga)`)
      }

      totalScore += workloadScore * 0.25

      // 3. SPECIALIZATION SCORE (20% weight) - Especialización
      let specializationScore = 50 // Default neutral
      const specializations = tech.specializations || []

      if (specializations.includes(service_category)) {
        specializationScore = 100
        reasons.push(`Especializado en ${service_category}`)
      } else if (specializations.length > 0) {
        specializationScore = 70
        reasons.push("Experiencia en otros servicios")
      } else {
        specializationScore = 50
        reasons.push("Sin especialización definida")
      }

      totalScore += specializationScore * 0.2

      // 4. AVAILABILITY SCORE (10% weight) - Based on work schedule (batch lookup)
      const workSchedule = scheduleMap.get(tech.id) || null

      const targetDayOfWeek = targetDate.getDay()
      const dayEnabled = targetDayOfWeek === 0 ? workSchedule?.work_sunday
        : targetDayOfWeek === 1 ? workSchedule?.work_monday
        : targetDayOfWeek === 2 ? workSchedule?.work_tuesday
        : targetDayOfWeek === 3 ? workSchedule?.work_wednesday
        : targetDayOfWeek === 4 ? workSchedule?.work_thursday
        : targetDayOfWeek === 5 ? workSchedule?.work_friday
        : workSchedule?.work_saturday

      let availabilityScore = 0
      if (!workSchedule) {
        availabilityScore = 50
        reasons.push("Sin horario definido")
      } else if (dayEnabled === false) {
        availabilityScore = 0
        reasons.push("No trabaja este día")
      } else {
        availabilityScore = 100
        reasons.push("Disponible según horario")
      }

      totalScore += availabilityScore * 0.1

      // 5. PERFORMANCE SCORE (10% weight) - Desempeño en servicios anteriores (batch lookup)
      const performanceData = perfMap.get(tech.id) || []

      let performanceScore = 70 // Default neutral

      if (performanceData.length > 0) {
        const avgRating =
          performanceData.reduce((sum, r) => sum + (r || 0), 0) / performanceData.length

        if (avgRating >= 4.5) {
          performanceScore = 100
          reasons.push(`Excelente calificación (${avgRating.toFixed(1)}/5)`)
        } else if (avgRating >= 4.0) {
          performanceScore = 85
          reasons.push(`Buena calificación (${avgRating.toFixed(1)}/5)`)
        } else if (avgRating >= 3.5) {
          performanceScore = 70
          reasons.push(`Calificación aceptable (${avgRating.toFixed(1)}/5)`)
        } else {
          performanceScore = 50
          reasons.push(`Calificación baja (${avgRating.toFixed(1)}/5)`)
        }
      } else {
        reasons.push("Sin calificaciones previas")
      }

      totalScore += performanceScore * 0.1

      scores.push({
        technician_id: tech.id,
        technician_name: tech.full_name,
        score: Math.round(totalScore),
        distance_km,
        workload_score: workloadScore,
        availability_score: availabilityScore,
        specialization_score: specializationScore,
        performance_score: performanceScore,
        reasons,
      })
    }

    // Sort by score descending
    scores.sort((a, b) => b.score - a.score)

    // Return top N
    return {
      success: true,
      data: scores.slice(0, top_n),
    }
  } catch (error) {
    console.error("[v0] Error in intelligent assignment:", error)
    return {
      success: false,
      error: "Error al calcular asignación inteligente",
    }
  }
}

/**
 * Calcular distancia entre dos puntos geográficos (fórmula Haversine)
 */
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371 // Radio de la Tierra en km
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

function toRad(degrees: number): number {
  return degrees * (Math.PI / 180)
}

/**
 * Auto-asignar el mejor técnico para un servicio
 */
export async function autoAssignTechnician(params: {
  service_id: string
  location_id: string
  service_date: string
  service_category: string
}): Promise<{
  success: boolean
  technician_id?: string
  technician_name?: string
  score?: number
  error?: string
}> {
  const result = await getSuggestedTechnicians({
    location_id: params.location_id,
    service_date: params.service_date,
    service_category: params.service_category,
    top_n: 1,
  })

  if (!result.success || !result.data || result.data.length === 0) {
    return { success: false, error: "No se pudo encontrar un técnico disponible" }
  }

  const bestTechnician = result.data[0]

  // Assign to service
  const supabase = await createClient()
  const { error } = await supabase
    .from("scheduled_services")
    .update({ technician_id: bestTechnician.technician_id })
    .eq("id", params.service_id)

  if (error) {
    console.error("[v0] Error assigning technician:", error)
    return { success: false, error: "Error al asignar técnico" }
  }

  return {
    success: true,
    technician_id: bestTechnician.technician_id,
    technician_name: bestTechnician.technician_name,
    score: bestTechnician.score,
  }
}
