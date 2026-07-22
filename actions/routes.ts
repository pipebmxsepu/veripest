"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

// ─── Types ─────────────────────────────────────────────────────────────────

export interface Route {
  id: string
  company_id: string
  name: string
  description?: string
  color: string
  day_of_week?: number | null
  technician_id?: string | null
  is_active: boolean
  optimized_order?: any
  total_estimated_minutes?: number
  total_distance_km?: number
  last_optimized_at?: string
  created_at: string
  updated_at: string
}

export interface RouteLocation {
  id: string
  route_id: string
  location_id: string
  visit_order: number
  estimated_travel_minutes: number
  estimated_service_minutes: number
  is_active: boolean
  location?: {
    id: string
    location_name: string
    address: string
    latitude?: number
    longitude?: number
    client_name?: string
  }
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function toRad(deg: number): number {
  return (deg * Math.PI) / 180
}

function haversineDistance(
  lat1: number, lng1: number,
  lat2: number, lng2: number
): number {
  const R = 6371 // Earth radius in km
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

// ─── CRUD Routes ────────────────────────────────────────────────────────────

export async function getRoutes() {
  const supabase = await createClient()
  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id")
    .eq("id", (await supabase.auth.getUser()).data.user?.id)
    .single()

  if (!profile) return { success: false, error: "No profile found" }

  const { data, error } = await supabase
    .from("routes")
    .select(`
      *,
      technician:technician_id (id, full_name),
      route_locations:route_locations (count)
    `)
    .eq("company_id", profile.company_id)
    .order("name")

  if (error) return { success: false, error: error.message }

  const enriched = data.map((r: any) => ({
    ...r,
    technician_name: r.technician?.full_name,
    location_count: r.route_locations?.[0]?.count || 0,
  }))

  return { success: true, data: enriched }
}

export async function getRoute(id: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("routes")
    .select(`
      *,
      technician:technician_id (id, full_name),
      route_locations:route_locations (
        *,
        location:location_id (
          id, location_name, address, latitude, longitude,
          client:client_id (client_name)
        )
      )
    `)
    .eq("id", id)
    .single()

  if (error) return { success: false, error: error.message }

  const route: any = {
    ...data,
    technician_name: data.technician?.full_name,
    locations: (data.route_locations || [])
      .filter((rl: any) => rl.is_active)
      .sort((a: any, b: any) => a.visit_order - b.visit_order)
      .map((rl: any) => ({
        ...rl,
        client_name: rl.location?.client?.client_name,
        location_name: rl.location?.location_name,
        address: rl.location?.address,
        latitude: rl.location?.latitude,
        longitude: rl.location?.longitude,
      })),
  }

  return { success: true, data: route }
}

export async function createRoute(data: {
  name: string
  description?: string
  color?: string
  day_of_week?: number | null
  technician_id?: string | null
  location_ids?: string[]
}) {
  const supabase = await createClient()
  const { data: authUser, error: authErr } = await supabase.auth.getUser()
  if (authErr) return { success: false, error: "Auth error: " + authErr.message }
  if (!authUser?.user) return { success: false, error: "No autenticado" }

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id")
    .eq("id", authUser.user.id)
    .single()

  if (!profile) return { success: false, error: "No se encontró perfil del usuario" }

  // Handle duplicate name
  let finalName = data.name
  let nameSuffix = 1
  for (let attempt = 0; attempt < 20; attempt++) {
    const { data: existing } = await supabase
      .from("routes")
      .select("id")
      .eq("company_id", profile.company_id)
      .eq("name", finalName)
      .maybeSingle()
    if (!existing) break
    nameSuffix++
    finalName = `${data.name} (${nameSuffix})`
  }

  const { data: route, error } = await supabase
    .from("routes")
    .insert({
      company_id: profile.company_id,
      name: finalName,
      description: data.description,
      color: data.color || "#3b82f6",
      day_of_week: data.day_of_week ?? null,
      technician_id: data.technician_id || null,
    })
    .select()
    .single()

  if (error) return { success: false, error: error.message }

  if (data.location_ids?.length) {
    const locs = data.location_ids.map((lid, i) => ({
      route_id: route.id,
      location_id: lid,
      visit_order: i + 1,
    }))
    await supabase.from("route_locations").insert(locs)
  }

  // Link services — solo el próximo service futuro por cada location
  if (data.location_ids?.length && route.id && data.day_of_week !== null && data.day_of_week !== undefined) {
    const today = new Date().toISOString().slice(0, 10)
    const { data: toUpdate } = await supabase
      .from("scheduled_services")
      .select("id, scheduled_date, location_id")
      .in("location_id", data.location_ids)
      .eq("company_id", profile.company_id)
      .gte("scheduled_date", today)
      .or(`route_id.is.null,route_id.neq.${route.id}`)

    if (toUpdate?.length) {
      // Solo el próximo servicio por location_id
      const latestPerLoc = new Map<string, any>()
      for (const svc of toUpdate) {
        const existing = latestPerLoc.get(svc.location_id)
        if (!existing || svc.scheduled_date < existing.scheduled_date) {
          latestPerLoc.set(svc.location_id, svc)
        }
      }

      const targetDate = new Date()
      let diff = (data.day_of_week - targetDate.getDay() + 7) % 7
      if (diff === 0) diff = 7
      targetDate.setDate(targetDate.getDate() + diff)
      const dateStr = targetDate.toISOString().slice(0, 10)

      for (const [locId, svc] of latestPerLoc) {
        const locIndex = data.location_ids.indexOf(locId)
        if (locIndex === -1) continue
        const visitHour = 8 + Math.floor(locIndex * 1.5)
        const visitMin = (locIndex * 90) % 60
        const visitTime = `${String(visitHour).padStart(2, "0")}:${String(visitMin).padStart(2, "0")}:00`

        await supabase.from("scheduled_services").update({
          route_id: route.id,
          scheduled_date: dateStr,
          scheduled_time: visitTime,
          technician_id: data.technician_id || undefined,
        }).eq("id", svc.id)
      }
    }
  }

  revalidatePath("/dashboard/services/routes")
  return { success: true, data: route }
}

export async function updateRoute(id: string, data: {
  name?: string
  description?: string
  color?: string
  day_of_week?: number | null
  technician_id?: string | null
  is_active?: boolean
}) {
  const supabase = await createClient()
  const { error } = await supabase.from("routes").update(data).eq("id", id)

  if (error) return { success: false, error: error.message }

  revalidatePath("/dashboard/services/routes")
  return { success: true }
}

export async function deleteRoute(id: string) {
  const supabase = await createClient()
  const { error } = await supabase.from("routes").delete().eq("id", id)

  if (error) return { success: false, error: error.message }

  revalidatePath("/dashboard/services/routes")
  return { success: true }
}

// ─── Apply Route to Calendar ────────────────────────────────────────────────

export async function applyRouteToCalendar(routeId: string) {
  const supabase = await createClient()

  const { data: authUser } = await supabase.auth.getUser()
  if (!authUser?.user) return { success: false, error: "No autenticado" }

  const { data: route } = await supabase
    .from("routes")
    .select(`id, name, day_of_week, technician_id, route_locations:route_locations (location_id, visit_order, is_active)`)
    .eq("id", routeId)
    .single()

  if (!route) return { success: false, error: "Ruta no encontrada" }
  if (route.day_of_week === null || route.day_of_week === undefined) {
    return { success: false, error: "La ruta debe tener un día asignado" }
  }

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id")
    .eq("id", authUser.user.id)
    .single()

  if (!profile) return { success: false, error: "No profile" }

  const today = new Date()
  let daysUntil = (route.day_of_week - today.getDay() + 7) % 7
  if (daysUntil === 0) daysUntil = 7
  const targetDate = new Date(today)
  targetDate.setDate(today.getDate() + daysUntil)
  const dateStr = targetDate.toISOString().slice(0, 10)

  const activeLocs = (route.route_locations || []).filter((rl: any) => rl.is_active !== false)

  // Pre-fetch client_id for each location
  const locIds = activeLocs.map((rl: any) => rl.location_id)
  const { data: locs } = await supabase
    .from("client_locations")
    .select("id, client_id")
    .in("id", locIds)
  const clientByLocId = new Map((locs || []).map((l: any) => [l.id, l.client_id]))

  let updatedCount = 0
  let errors: string[] = []

  for (const rl of activeLocs) {
    const visitIdx = rl.visit_order - 1
    const visitHour = 8 + Math.floor(visitIdx * 1.5)
    const visitMin = (visitIdx * 90) % 60
    const visitTime = `${String(visitHour).padStart(2, "0")}:${String(visitMin).padStart(2, "0")}:00`
    const clientId = clientByLocId.get(rl.location_id)

    const { data: existing } = await supabase
      .from("scheduled_services")
      .select("id")
      .eq("location_id", rl.location_id)
      .eq("scheduled_date", dateStr)
      .maybeSingle()

    let err: any
    if (existing) {
      const { error: e } = await supabase
        .from("scheduled_services")
        .update({ route_id: routeId, scheduled_time: visitTime, technician_id: route.technician_id || undefined })
        .eq("id", existing.id)
      err = e
    } else if (clientId) {
      const { error: e } = await supabase
        .from("scheduled_services")
        .insert({
          company_id: profile.company_id,
          client_id: clientId,
          location_id: rl.location_id,
          route_id: routeId,
          scheduled_date: dateStr,
          scheduled_time: visitTime,
          technician_id: route.technician_id || undefined,
          status: "scheduled",
          reminder_status: "pending",
        })
      err = e
    } else {
      errors.push(`Ubicación ${rl.location_id} no tiene client_id`)
      continue
    }
    if (err) errors.push(err.message)
    else updatedCount++
  }

  revalidatePath("/dashboard/services/routes")
  revalidatePath("/dashboard/services")
  if (errors.length > 0) {
    return { success: false, error: `Errores (${errors.length}): ${errors[0]}`, data: { updatedCount, errors } }
  }
  return { success: true, data: { updatedCount, date: dateStr } }
}

// ─── Route Locations ────────────────────────────────────────────────────────

export async function addLocationsToRoute(routeId: string, locationIds: string[]) {
  const supabase = await createClient()

  // Get current max order
  const { data: existing } = await supabase
    .from("route_locations")
    .select("visit_order")
    .eq("route_id", routeId)
    .order("visit_order", { ascending: false })
    .limit(1)

  const startOrder = existing?.[0]?.visit_order || 0
  const locs = locationIds.map((lid, i) => ({
    route_id: routeId,
    location_id: lid,
    visit_order: startOrder + i + 1,
  }))

  const { error } = await supabase.from("route_locations").upsert(locs, {
    onConflict: "route_id,location_id",
  })

  if (error) return { success: false, error: error.message }

  revalidatePath("/dashboard/services/routes")
  return { success: true }
}

export async function removeLocationFromRoute(routeId: string, locationId: string) {
  const supabase = await createClient()
  const { error } = await supabase
    .from("route_locations")
    .delete()
    .eq("route_id", routeId)
    .eq("location_id", locationId)

  if (error) return { success: false, error: error.message }

  revalidatePath("/dashboard/services/routes")
  return { success: true }
}

export async function reorderRouteLocations(routeId: string, locationIds: string[]) {
  const supabase = await createClient()
  const updates = locationIds.map((lid, i) => ({
    route_id: routeId,
    location_id: lid,
    visit_order: i + 1,
  }))

  const { error } = await supabase.from("route_locations").upsert(updates, {
    onConflict: "route_id,location_id",
  })

  if (error) return { success: false, error: error.message }

  revalidatePath("/dashboard/services/routes")
  return { success: true }
}

// ─── Route Optimization (Nearest Neighbor) ──────────────────────────────────

export async function optimizeRoute(routeId: string) {
  const supabase = await createClient()

  // Get route with technician
  const { data: route } = await supabase
    .from("routes")
    .select("id, technician_id")
    .eq("id", routeId)
    .single()

  if (!route) return { success: false, error: "Route not found" }

  // Get technician's max daily minutes
  let maxDailyMinutes = 420
  if (route.technician_id) {
    const { data: tech } = await supabase
      .from("user_profiles")
      .select("max_daily_minutes")
      .eq("id", route.technician_id)
      .single()
    if (tech?.max_daily_minutes) maxDailyMinutes = tech.max_daily_minutes
  }

  const { data: locs } = await supabase
    .from("route_locations")
    .select(`
      location_id,
      estimated_service_minutes,
      location:location_id (
        latitude, longitude, location_name, address
      )
    `)
    .eq("route_id", routeId)
    .eq("is_active", true)

  if (!locs || locs.length === 0) return { success: false, error: "No locations with coordinates" }

  // Filter locations that have lat/lng
  const points = locs
    .filter((rl: any) => rl.location?.latitude && rl.location?.longitude)
    .map((rl: any) => ({
      location_id: rl.location_id,
      lat: Number(rl.location.latitude),
      lng: Number(rl.location.longitude),
      minutes: rl.estimated_service_minutes || 60,
      name: rl.location.location_name,
    }))

  if (points.length < 2) return { success: false, error: "Need at least 2 locations with coordinates" }

  // Nearest neighbor algorithm: start from first point, visit nearest unvisited next
  const visited = new Set<number>()
  const order: typeof points = []
  let current = 0
  visited.add(0)
  order.push(points[0])

  while (visited.size < points.length) {
    let nearest = -1
    let nearestDist = Infinity

    for (let i = 0; i < points.length; i++) {
      if (visited.has(i)) continue

      const dist = haversineDistance(
        points[current].lat, points[current].lng,
        points[i].lat, points[i].lng
      )

      if (dist < nearestDist) {
        nearestDist = dist
        nearest = i
      }
    }

    if (nearest === -1) break
    visited.add(nearest)
    order.push(points[nearest])
    current = nearest
  }

  // Build optimized data
  let totalDist = 0
  const optimizedOrder = order.map((p, i) => {
    const travelKm = i > 0
      ? haversineDistance(order[i - 1].lat, order[i - 1].lng, p.lat, p.lng)
      : 0
    totalDist += travelKm
    return {
      location_id: p.location_id,
      visit_order: i + 1,
      estimated_travel_minutes: Math.round((travelKm / 40) * 60), // avg 40 km/h
      estimated_service_minutes: p.minutes,
      distance_km: Math.round(travelKm * 100) / 100,
    }
  })

  // Update route with optimized order
  const totalMinutes = optimizedOrder.reduce((sum, o) => sum + o.estimated_travel_minutes + o.estimated_service_minutes, 0)

  await supabase
    .from("routes")
    .update({
      optimized_order: optimizedOrder,
      total_estimated_minutes: totalMinutes,
      total_distance_km: Math.round(totalDist * 100) / 100,
      last_optimized_at: new Date().toISOString(),
    })
    .eq("id", routeId)

  // Update visit_order in route_locations
  for (const o of optimizedOrder) {
    await supabase
      .from("route_locations")
      .update({ visit_order: o.visit_order, estimated_travel_minutes: o.estimated_travel_minutes })
      .eq("route_id", routeId)
      .eq("location_id", o.location_id)
  }

  revalidatePath("/dashboard/services/routes")
  return {
    success: true,
    data: {
      optimizedOrder,
      totalMinutes,
      totalDist,
      maxDailyMinutes,
      exceedsDaily: totalMinutes > maxDailyMinutes,
      overflowMinutes: Math.max(0, totalMinutes - maxDailyMinutes),
    }
  }
}

// ─── Split route when it exceeds daily capacity ─────────────────────────────

export async function splitRoute(routeId: string) {
  const supabase = await createClient()

  const { data: route } = await supabase
    .from("routes")
    .select("id, name, color, day_of_week, technician_id, company_id, optimized_order, total_estimated_minutes")
    .eq("id", routeId)
    .single()

  if (!route) return { success: false, error: "Route not found" }
  if (!route.optimized_order?.length) return { success: false, error: "Optimiza la ruta primero" }

  // Get technician's max daily minutes
  let maxDailyMinutes = 420
  if (route.technician_id) {
    const { data: tech } = await supabase
      .from("user_profiles")
      .select("max_daily_minutes")
      .eq("id", route.technician_id)
      .single()
    if (tech?.max_daily_minutes) maxDailyMinutes = tech.max_daily_minutes
  }

  const order: any[] = route.optimized_order

  // Find split point: where cumulative time exceeds maxDailyMinutes
  let cumulative = 0
  let splitIndex = order.length
  for (let i = 0; i < order.length; i++) {
    cumulative += (order[i].estimated_travel_minutes || 0) + (order[i].estimated_service_minutes || 0)
    if (cumulative > maxDailyMinutes) {
      splitIndex = i
      break
    }
  }

  // If all fit, no need to split
  if (splitIndex >= order.length) {
    return { success: false, error: "La ruta no excede la jornada máxima" }
  }

  const firstPart = order.slice(0, splitIndex)
  const secondPart = order.slice(splitIndex)

  const firstTotal = firstPart.reduce((s: number, o: any) => s + (o.estimated_travel_minutes || 0) + (o.estimated_service_minutes || 0), 0)
  const secondTotal = secondPart.reduce((s: number, o: any) => s + (o.estimated_travel_minutes || 0) + (o.estimated_service_minutes || 0), 0)
  const firstDist = firstPart.reduce((s: number, o: any) => s + (o.distance_km || 0), 0)
  const secondDist = secondPart.reduce((s: number, o: any) => s + (o.distance_km || 0), 0)

  // Create new route for the overflow
  const newName = `${route.name} B`
  const { data: newRoute, error: createErr } = await supabase
    .from("routes")
    .insert({
      name: newName,
      color: route.color,
      day_of_week: route.day_of_week,
      technician_id: route.technician_id,
      company_id: route.company_id,
      total_estimated_minutes: secondTotal,
      total_distance_km: Math.round(secondDist * 100) / 100,
      optimized_order: secondPart.map((o: any, i: number) => ({ ...o, visit_order: i + 1 })),
    })
    .select()
    .single()

  if (createErr) return { success: false, error: "Error al crear ruta B: " + createErr.message }

  // Update original route name to A
  await supabase
    .from("routes")
    .update({
      name: `${route.name} A`,
      total_estimated_minutes: firstTotal,
      total_distance_km: Math.round(firstDist * 100) / 100,
      optimized_order: firstPart.map((o: any, i: number) => ({ ...o, visit_order: i + 1 })),
    })
    .eq("id", routeId)

  // Move second part locations to new route
  const secondIds = secondPart.map((o: any) => o.location_id)
  await supabase
    .from("route_locations")
    .update({ route_id: newRoute.id, visit_order: null })
    .eq("route_id", routeId)
    .in("location_id", secondIds)

  // Recalculate visit_order for both routes
  for (let i = 0; i < firstPart.length; i++) {
    await supabase
      .from("route_locations")
      .update({ visit_order: i + 1 })
      .eq("route_id", routeId)
      .eq("location_id", firstPart[i].location_id)
  }
  for (let i = 0; i < secondPart.length; i++) {
    await supabase
      .from("route_locations")
      .update({ visit_order: i + 1 })
      .eq("route_id", newRoute.id)
      .eq("location_id", secondPart[i].location_id)
  }

  revalidatePath("/dashboard/services/routes")
  return { success: true, data: { originalId: routeId, newRouteId: newRoute.id } }
}

// ─── Suggest route for a location ────────────────────────────────────────────

export async function suggestRouteForLocation(locationId: string) {
  const supabase = await createClient()
  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id")
    .eq("id", (await supabase.auth.getUser()).data.user?.id)
    .single()

  if (!profile) return { success: false, error: "No profile" }

  // Get location coords
  const { data: loc } = await supabase
    .from("client_locations")
    .select("latitude, longitude")
    .eq("id", locationId)
    .single()

  if (!loc?.latitude || !loc?.longitude) return { success: false, error: "Location has no coordinates" }

  // Get all routes for the company with their locations' avg coords
  const { data: routes } = await supabase
    .from("routes")
    .select(`
      id, name, color, day_of_week,
      technician:technician_id (id, full_name)
    `)
    .eq("company_id", profile.company_id)
    .eq("is_active", true)

  if (!routes?.length) return { success: false, error: "No routes available" }

  const suggestions = await Promise.all(
    routes.map(async (route: any) => {
      const { data: locs } = await supabase
        .from("route_locations")
        .select("location:location_id(latitude,longitude)")
        .eq("route_id", route.id)
        .eq("is_active", true)

      const coords = (locs || [])
        .filter((rl: any) => rl.location?.latitude && rl.location?.longitude)
        .map((rl: any) => ({
          lat: Number(rl.location.latitude),
          lng: Number(rl.location.longitude),
        }))

      if (coords.length === 0) return { ...route, avg_distance: null }

      // Calculate centroid of route locations
      const avgLat = coords.reduce((s, c) => s + c.lat, 0) / coords.length
      const avgLng = coords.reduce((s, c) => s + c.lng, 0) / coords.length

      const dist = haversineDistance(
        Number(loc.latitude), Number(loc.longitude),
        avgLat, avgLng
      )

      // Also calculate min distance to any route location
      const minDist = Math.min(
        ...coords.map((c) => haversineDistance(
          Number(loc.latitude), Number(loc.longitude),
          c.lat, c.lng
        ))
      )

      return {
        ...route,
        technician_name: route.technician?.full_name,
        centroid_distance: Math.round(dist * 10) / 10,
        min_distance: Math.round(minDist * 10) / 10,
      }
    })
  )

  // Sort by closest (min distance)
  suggestions.sort((a, b) => (a.min_distance ?? Infinity) - (b.min_distance ?? Infinity))

  return { success: true, data: suggestions.slice(0, 5) }
}

// ─── Get unassigned locations (not in any active route) ────────────────────

export async function getUnassignedLocations() {
  const supabase = await createClient()
  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id")
    .eq("id", (await supabase.auth.getUser()).data.user?.id)
    .single()

  if (!profile) return { success: false, error: "No profile" }

  const { data, error } = await supabase
    .from("client_locations")
    .select(`
      id, location_name, address, latitude, longitude, city,
      client:client_id (id, client_name)
    `)
    .eq("is_active", true)
    .not("latitude", "is", null)
    .not("longitude", "is", null)

  if (error) return { success: false, error: error.message }

  // Filter out locations already assigned to active routes
  const { data: assigned } = await supabase
    .from("route_locations")
    .select("location_id")
    .eq("is_active", true)

  const assignedIds = new Set((assigned || []).map((r: any) => r.location_id))

  const unassigned = (data || [])
    .filter((l: any) => !assignedIds.has(l.id))
    .map((l: any) => ({
      id: l.id,
      location_name: l.location_name,
      address: l.address,
      latitude: l.latitude,
      longitude: l.longitude,
      city: l.city,
      client_name: l.client?.client_name,
    }))

  return { success: true, data: unassigned }
}

// ─── Get Services for a Route ──────────────────────────────────────────────

export async function getRouteServices(routeId: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("scheduled_services")
    .select(`
      id, scheduled_date, scheduled_time, status, reminder_status, location_id,
      technician:technician_id (id, full_name)
    `)
    .eq("route_id", routeId)
    .order("scheduled_date", { ascending: true })
    .order("scheduled_time", { ascending: true })

  if (error) return { success: false, error: error.message }
  return { success: true, data }
}

// ─── Route Suggestions ─────────────────────────────────────────────────────

export async function getRouteSuggestions() {
  const supabase = await createClient()
  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id")
    .eq("id", (await supabase.auth.getUser()).data.user?.id)
    .single()

  if (!profile) return { success: false, error: "No profile" }

  // Get all scheduled services grouped by technician + day_of_week
  const { data: services } = await supabase
    .from("scheduled_services")
    .select(`
      technician_id,
      scheduled_date,
      location_id,
      location:location_id (
        id, location_name, address, latitude, longitude,
        client:client_id (client_name)
      ),
      technician:technician_id (full_name)
    `)
    .eq("company_id", profile.company_id)
    .gte("scheduled_date", new Date().toISOString().slice(0, 10))
    .order("scheduled_date")

  if (!services?.length) return { success: true, data: [] }

  // Get existing route location IDs to exclude
  const { data: assigned } = await supabase
    .from("route_locations")
    .select("location_id")
    .eq("is_active", true)

  const assignedIds = new Set((assigned || []).map((r: any) => r.location_id))

  // Group by (technician_id, day_of_week)
  const groups = new Map<string, {
    technician_id: string
    technician_name: string
    day_of_week: number
    day_label: string
    locs: Map<string, { id: string; name: string; address: string; client_name: string; lat: number; lng: number }>
  }>()

  const dayNames = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"]

  for (const s of services) {
    if (!s.location_id || !s.location?.latitude || !s.location?.longitude) continue
    const d = new Date(s.scheduled_date)
    const dow = d.getDay()
    const key = `${s.technician_id}_${dow}`

    if (!groups.has(key)) {
      groups.set(key, {
        technician_id: s.technician_id,
        technician_name: s.technician?.full_name || "Sin técnico",
        day_of_week: dow,
        day_label: dayNames[dow],
        locs: new Map(),
      })
    }

    const g = groups.get(key)!
    if (!g.locs.has(s.location_id)) {
      g.locs.set(s.location_id, {
        id: s.location_id,
        name: s.location.location_name,
        address: s.location.address,
        client_name: s.location.client?.client_name || "",
        lat: Number(s.location.latitude),
        lng: Number(s.location.longitude),
      })
    }
  }

  // ── GPS histórico: analizar ejecuciones completadas en los últimos 60 días ──
  const sixtyDaysAgo = new Date()
  sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 60)

  const { data: pastExecutions } = await supabase
    .from("service_executions")
    .select(`
      technician_id,
      started_at,
      scheduled_service_id,
      scheduled_services!inner(
        location_id,
        scheduled_date,
        location:location_id (
          id, location_name, address, latitude, longitude,
          client:client_id (client_name)
        ),
        technician:technician_id (full_name)
      )
    `)
    .gte("started_at", sixtyDaysAgo.toISOString())
    .eq("execution_status", "completed")
    .order("started_at", { ascending: false })

  if (pastExecutions?.length) {
    const techMap = new Map<string, string>()
    for (const ex of pastExecutions) {
      const ss = (ex as any).scheduled_services
      if (!ss?.location_id || !ss.location?.latitude || !ss.location?.longitude) continue
      if (assignedIds.has(ss.location_id)) continue
      if (!ex.started_at) continue

      const d = new Date(ex.started_at)
      const dow = d.getDay()
      const key = `${ex.technician_id}_${dow}`
      const techName = ss.technician?.full_name || "Técnico"

      if (!groups.has(key)) {
        groups.set(key, {
          technician_id: ex.technician_id,
          technician_name: techName,
          day_of_week: dow,
          day_label: dayNames[dow],
          locs: new Map(),
        })
      }

      techMap.set(ex.technician_id, techName)
      const g = groups.get(key)!
      if (!g.locs.has(ss.location_id)) {
        g.locs.set(ss.location_id, {
          id: ss.location_id,
          name: ss.location.location_name,
          address: ss.location.address,
          client_name: ss.location.client?.client_name || "",
          lat: Number(ss.location.latitude),
          lng: Number(ss.location.longitude),
        })
      }
    }
  }

  // Filter: solo mostrar sugerencias de lunes a viernes
  const groupsArr = Array.from(groups.entries())
  const weekdayGroups = groupsArr.filter(([, g]) => g.day_of_week >= 1 && g.day_of_week <= 5)
  const weekendGroups = groupsArr.filter(([, g]) => g.day_of_week === 0 || g.day_of_week === 6)

  const CLUSTER_RADIUS_KM = 25
  const suggestions: any[] = []

  function buildSuggestions(source: Array<[string, any]>, maxResults?: number) {
    for (const [, g] of source) {
      const locs = Array.from(g.locs.values())
      if (locs.length < 2) continue

      const unrouted = locs.filter((l) => !assignedIds.has(l.id))
      if (unrouted.length < 2) continue

      const remaining = [...unrouted]
      while (remaining.length > 0) {
        const cluster: typeof remaining = [remaining[0]]
        remaining.splice(0, 1)

        for (let i = remaining.length - 1; i >= 0; i--) {
          const dist = haversineDistance(cluster[0].lat, cluster[0].lng, remaining[i].lat, remaining[i].lng)
          if (dist <= CLUSTER_RADIUS_KM) {
            cluster.push(remaining[i])
            remaining.splice(i, 1)
          }
        }

        if (cluster.length >= 2) {
          const avgLat = cluster.reduce((s, l) => s + l.lat, 0) / cluster.length
          const avgLng = cluster.reduce((s, l) => s + l.lng, 0) / cluster.length
          const city = cluster[0].address?.split(",").pop()?.trim() || "Zona"

          cluster.sort((a, b) => {
            const da = haversineDistance(avgLat, avgLng, a.lat, a.lng)
            const db = haversineDistance(avgLat, avgLng, b.lat, b.lng)
            return da - db
          })

          suggestions.push({
            name: `Ruta ${city} (${g.day_label})`,
            technician_id: g.technician_id,
            technician_name: g.technician_name,
            day_of_week: g.day_of_week,
            day_label: g.day_label,
            location_count: cluster.length,
            location_ids: cluster.map((l) => l.id),
            locations: cluster.map((l, i) => ({ ...l, visit_order: i + 1 })),
          })
        }
      }
      if (maxResults && suggestions.length >= maxResults) break
    }
  }

  // Procesar lunes a viernes primero
  buildSuggestions(weekdayGroups)
  // Solo agregar fines de semana si hay pocas sugerencias
  if (suggestions.length < 5) buildSuggestions(weekendGroups, 5 - suggestions.length)

  // Sort by most locations first
  suggestions.sort((a, b) => b.location_count - a.location_count)

  return { success: true, data: suggestions }
}
