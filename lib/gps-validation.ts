"use server"

// Utilidades para validación GPS en el cliente y servidor

export interface GPSCoordinates {
  latitude: number
  longitude: number
  accuracy?: number
  timestamp?: number
}

export interface GPSValidationResult {
  isValid: boolean
  distanceMeters?: number
  warning?: string
  error?: string
}

// Constantes de validación
export const GPS_VALIDATION_LIMITS = {
  MAX_DISTANCE_FROM_LOCATION: 500, // 500 metros de la sede
  MAX_DISTANCE_FROM_DEVICE: 50, // 50 metros del dispositivo
  MAX_GPS_ACCURACY: 50, // Precisión máxima aceptable en metros
  MIN_GPS_ACCURACY: 10, // Precisión mínima recomendada en metros
}

/**
 * Calcula distancia entre dos coordenadas GPS usando fórmula Haversine
 */
export function calculateDistance(coord1: GPSCoordinates, coord2: GPSCoordinates): number {
  const R = 6371000 // Radio de la Tierra en metros
  const dLat = toRad(coord2.latitude - coord1.latitude)
  const dLon = toRad(coord2.longitude - coord1.longitude)

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(coord1.latitude)) * Math.cos(toRad(coord2.latitude)) * Math.sin(dLon / 2) * Math.sin(dLon / 2)

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  const distance = R * c

  return Math.round(distance * 100) / 100 // Redondear a 2 decimales
}

function toRad(degrees: number): number {
  return (degrees * Math.PI) / 180
}

/**
 * Valida que el técnico esté cerca de la ubicación de la sede
 */
export function validateLocationProximity(
  technicianCoords: GPSCoordinates,
  locationCoords: GPSCoordinates,
): GPSValidationResult {
  if (!locationCoords.latitude || !locationCoords.longitude) {
    return {
      isValid: true,
      warning: "La sede no tiene coordenadas GPS configuradas. No se puede validar ubicación.",
    }
  }

  const distance = calculateDistance(technicianCoords, locationCoords)

  if (distance > GPS_VALIDATION_LIMITS.MAX_DISTANCE_FROM_LOCATION) {
    return {
      isValid: false,
      distanceMeters: distance,
      error: `Estás a ${Math.round(distance)} metros de la sede. Debes estar a menos de ${GPS_VALIDATION_LIMITS.MAX_DISTANCE_FROM_LOCATION}m para iniciar el servicio.`,
    }
  }

  if (distance > GPS_VALIDATION_LIMITS.MAX_DISTANCE_FROM_LOCATION * 0.8) {
    return {
      isValid: true,
      distanceMeters: distance,
      warning: `Estás a ${Math.round(distance)} metros de la sede. Asegúrate de estar en el lugar correcto.`,
    }
  }

  return {
    isValid: true,
    distanceMeters: distance,
  }
}

/**
 * Valida que el técnico esté cerca de un dispositivo específico
 */
export function validateDeviceProximity(
  technicianCoords: GPSCoordinates,
  deviceCoords: GPSCoordinates | null,
): GPSValidationResult {
  if (!deviceCoords || !deviceCoords.latitude || !deviceCoords.longitude) {
    return {
      isValid: true,
      warning: "Este dispositivo no tiene coordenadas GPS. Se validará solo la ubicación de la sede.",
    }
  }

  const distance = calculateDistance(technicianCoords, deviceCoords)

  if (distance > GPS_VALIDATION_LIMITS.MAX_DISTANCE_FROM_DEVICE) {
    return {
      isValid: false,
      distanceMeters: distance,
      error: `Estás a ${Math.round(distance)} metros del dispositivo. Debes estar a menos de ${GPS_VALIDATION_LIMITS.MAX_DISTANCE_FROM_DEVICE}m para inspeccionarlo.`,
    }
  }

  if (distance > GPS_VALIDATION_LIMITS.MAX_DISTANCE_FROM_DEVICE * 0.7) {
    return {
      isValid: true,
      distanceMeters: distance,
      warning: `Estás a ${Math.round(distance)} metros del dispositivo. Acércate más para mejor precisión.`,
    }
  }

  return {
    isValid: true,
    distanceMeters: distance,
  }
}

/**
 * Valida la precisión del GPS
 */
export function validateGPSAccuracy(coords: GPSCoordinates): GPSValidationResult {
  if (!coords.accuracy) {
    return {
      isValid: true,
      warning: "No se pudo obtener la precisión del GPS.",
    }
  }

  if (coords.accuracy > GPS_VALIDATION_LIMITS.MAX_GPS_ACCURACY) {
    return {
      isValid: false,
      error: `La precisión del GPS es muy baja (${Math.round(coords.accuracy)}m). Intenta moverte a un lugar con mejor señal.`,
    }
  }

  if (coords.accuracy > GPS_VALIDATION_LIMITS.MIN_GPS_ACCURACY) {
    return {
      isValid: true,
      warning: `Precisión del GPS: ${Math.round(coords.accuracy)}m. Intenta mejorar la señal si es posible.`,
    }
  }

  return {
    isValid: true,
  }
}

/**
 * Hook para obtener ubicación GPS del navegador
 */
export async function getCurrentPosition(): Promise<GPSCoordinates> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Tu navegador no soporta geolocalización"))
      return
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          timestamp: position.timestamp,
        })
      },
      (error) => {
        let errorMessage = "Error al obtener ubicación GPS"
        switch (error.code) {
          case error.PERMISSION_DENIED:
            errorMessage = "Debes permitir el acceso a tu ubicación para usar esta función"
            break
          case error.POSITION_UNAVAILABLE:
            errorMessage = "No se pudo determinar tu ubicación. Verifica tu señal GPS"
            break
          case error.TIMEOUT:
            errorMessage = "Tiempo de espera agotado. Intenta nuevamente"
            break
        }
        reject(new Error(errorMessage))
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      },
    )
  })
}
