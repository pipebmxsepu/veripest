// ─── Types ─────────────────────────────────────────────────────────────────

export interface TravelTimeResult {
  duration_seconds: number
  duration_text: string
  distance_meters: number
  distance_text: string
  source: "google" | "haversine"
}

interface CacheEntry {
  data: TravelTimeResult
  expireAt: number
}

// ─── Cache ──────────────────────────────────────────────────────────────────

const cache = new Map<string, CacheEntry>()
const CACHE_TTL_MS = 24 * 60 * 60 * 1000 // 24h (traffic changes)

function cacheKey(origin: Coord, dest: Coord): string {
  return `${origin.lat.toFixed(5)},${origin.lng.toFixed(5)}|${dest.lat.toFixed(5)},${dest.lng.toFixed(5)}`
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

interface Coord {
  lat: number
  lng: number
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180
}

function haversineDistance(a: Coord, b: Coord): number {
  const R = 6371
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const rad =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2)
  return R * 2 * Math.atan2(Math.sqrt(rad), Math.sqrt(1 - rad))
}

function haversineTravelTime(a: Coord, b: Coord): TravelTimeResult {
  const km = haversineDistance(a, b)
  const avgSpeedKmph = 40
  const seconds = Math.round((km / avgSpeedKmph) * 3600)
  return {
    duration_seconds: seconds,
    duration_text: `${Math.round(seconds / 60)} min`,
    distance_meters: Math.round(km * 1000),
    distance_text: `${km.toFixed(1)} km`,
    source: "haversine",
  }
}

function getApiKey(): string | null {
  return process.env.GOOGLE_MAPS_API_KEY || null
}

// ─── Distance Matrix API call ────────────────────────────────────────────────

async function fetchDistanceMatrix(
  origins: Coord[],
  destinations: Coord[],
): Promise<{ rows: { elements: { duration: { value: number; text: string }; distance: { value: number; text: string } }[] }[] } | null> {
  const key = getApiKey()
  if (!key) return null

  const originStr = origins.map((c) => `${c.lat},${c.lng}`).join("|")
  const destStr = destinations.map((c) => `${c.lat},${c.lng}`).join("|")
  const url = `https://maps.googleapis.com/maps/api/distancematrix/json?origins=${encodeURIComponent(originStr)}&destinations=${encodeURIComponent(destStr)}&key=${key}`

  try {
    const res = await fetch(url, { next: { revalidate: 86400 } })
    if (!res.ok) return null
    const json = await res.json()
    if (json.status !== "OK") return null
    return json
  } catch {
    return null
  }
}

// ─── Public API ──────────────────────────────────────────────────────────────

/** Get travel time between two coordinates, with caching + fallback to haversine */
export async function getTravelTime(origin: Coord, dest: Coord): Promise<TravelTimeResult> {
  const key = cacheKey(origin, dest)
  const cached = cache.get(key)
  if (cached && Date.now() < cached.expireAt) return cached.data

  const matrix = await fetchDistanceMatrix([origin], [dest])
  if (matrix?.rows?.[0]?.elements?.[0]?.status === "OK") {
    const el = matrix.rows[0].elements[0]
    const result: TravelTimeResult = {
      duration_seconds: el.duration.value,
      duration_text: el.duration.text,
      distance_meters: el.distance.value,
      distance_text: el.distance.text,
      source: "google",
    }
    cache.set(key, { data: result, expireAt: Date.now() + CACHE_TTL_MS })
    return result
  }

  // Fallback to haversine
  const fallback = haversineTravelTime(origin, dest)
  cache.set(key, { data: fallback, expireAt: Date.now() + CACHE_TTL_MS })
  return fallback
}

/** Get a full distance matrix between two sets of coordinates, with fallbacks */
export async function getDistanceMatrix(
  origins: Coord[],
  destinations: Coord[],
): Promise<TravelTimeResult[][]> {
  // Try API batch first
  const matrix = await fetchDistanceMatrix(origins, destinations)
  if (matrix?.rows) {
    return matrix.rows.map((row, oi) =>
      row.elements.map((el, di) => {
        if (el.status === "OK") {
          const result: TravelTimeResult = {
            duration_seconds: el.duration.value,
            duration_text: el.duration.text,
            distance_meters: el.distance.value,
            distance_text: el.distance.text,
            source: "google",
          }
          // Update cache
          const ck = cacheKey(origins[oi], destinations[di])
          cache.set(ck, { data: result, expireAt: Date.now() + CACHE_TTL_MS })
          return result
        }
        return haversineTravelTime(origins[oi], destinations[di])
      })
    )
  }

  // Fallback: compute all pairs with haversine
  return origins.map((o) =>
    destinations.map((d) => haversineTravelTime(o, d))
  )
}

/** Check if haversine fallback is in use (no API key configured) */
export function hasApiKey(): boolean {
  return getApiKey() !== null
}
