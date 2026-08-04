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
 * Obtiene la posición GPS del navegador con estrategia resiliente para señal débil.
 *
 * Estrategia en cascada:
 * 1. Intento rápido sin alta precisión + acepta cache de hasta 60 s (cell tower / WiFi).
 *    Devuelve resultado en ~1-2 s incluso con mala señal.
 * 2. Si falla, reintenta con enableHighAccuracy pero garantizando timeout real via Promise.race.
 *
 * El parámetro `onProgress` emite mensajes de estado opcionales mientras espera.
 */
export async function getCurrentPosition(
  onProgress?: (msg: string) => void,
): Promise<GPSCoordinates> {
  if (!navigator.geolocation) {
    throw new Error("Tu navegador no soporta geolocalización")
  }

  /** Envuelve getCurrentPosition en una promesa con timeout garantizado */
  function tryGetPosition(opts: PositionOptions, hardTimeoutMs: number): Promise<GPSCoordinates> {
    return new Promise<GPSCoordinates>((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error("TIMEOUT"))
      }, hardTimeoutMs)

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          clearTimeout(timer)
          resolve({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
            timestamp: pos.timestamp,
          })
        },
        (err) => {
          clearTimeout(timer)
          reject(err)
        },
        opts,
      )
    })
  }

  // — Intento 1: rápido, sin GPS de alta precisión, acepta cache de 60 s —
  onProgress?.("Buscando señal...")
  try {
    const coords = await tryGetPosition(
      { enableHighAccuracy: false, timeout: 7000, maximumAge: 60000 },
      8000,
    )
    if (!isInChile(coords)) {
      throw new Error("La ubicación detectada está fuera de Chile. Verifica tu GPS.")
    }
    return coords
  } catch {
    // continua al intento 2
  }

  // — Intento 2: alta precisión, cache de 30 s, timeout extendido —
  onProgress?.("Señal débil, intentando GPS de alta precisión...")
  try {
    const coords = await tryGetPosition(
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 },
      14000,
    )
    if (!isInChile(coords)) {
      throw new Error("La ubicación detectada está fuera de Chile. Verifica tu GPS.")
    }
    return coords
  } catch (err) {
    const geoErr = err as GeolocationPositionError | Error
    let errorMessage = "No se pudo obtener la ubicación"

    if ("code" in geoErr) {
      switch (geoErr.code) {
        case 1: // PERMISSION_DENIED
          errorMessage = "Debes permitir el acceso a tu ubicación para usar esta función"
          break
        case 2: // POSITION_UNAVAILABLE
          errorMessage = "No se pudo determinar tu ubicación. Verifica tu señal GPS"
          break
        case 3: // TIMEOUT
          errorMessage = "Tiempo de espera agotado. Puedes omitir la verificación e iniciar igual."
          break
      }
    } else if ((geoErr as Error).message === "TIMEOUT") {
      errorMessage = "Tiempo de espera agotado. Puedes omitir la verificación e iniciar igual."
    }

    throw new Error(errorMessage)
  }
}

// Chile approximate bounds (lat -56 to -17, lng -76 to -66)
const CHILE_BOUNDS = {
  minLat: -56,
  maxLat: -17,
  minLng: -76,
  maxLng: -66,
}

export function isInChile(coords: GPSCoordinates): boolean {
  return (
    coords.latitude >= CHILE_BOUNDS.minLat &&
    coords.latitude <= CHILE_BOUNDS.maxLat &&
    coords.longitude >= CHILE_BOUNDS.minLng &&
    coords.longitude <= CHILE_BOUNDS.maxLng
  )
}
