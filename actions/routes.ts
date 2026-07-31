"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { getDistanceMatrix } from "@/lib/google-maps"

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

  // Get scheduled_date range for each route's services
  const routeIds = data.map((r: any) => r.id)
  const { data: serviceDates } = await supabase
    .from("scheduled_services")
    .select("route_id, scheduled_date")
    .in("route_id", routeIds)
    .gte("scheduled_date", new Date().toISOString().slice(0, 10))
    .order("scheduled_date")

  const minDateByRoute = new Map<string, string>()
  const maxDateByRoute = new Map<string, string>()
  for (const svc of serviceDates || []) {
    if (!minDateByRoute.has(svc.route_id)) {
      minDateByRoute.set(svc.route_id, svc.scheduled_date)
    }
    maxDateByRoute.set(svc.route_id, svc.scheduled_date)
  }

  const enriched = data.map((r: any) => {
    // Efficiency: avg km between consecutive stops
    const locCount = r.route_locations?.[0]?.count || 0
    let efficiency: "high" | "medium" | "low" = "medium"
    if (locCount > 1 && r.total_distance_km) {
      const avgKmBetweenStops = r.total_distance_km / (locCount - 1)
      if (avgKmBetweenStops < 5) efficiency = "high"
      else if (avgKmBetweenStops > 15) efficiency = "low"
    } else if (locCount <= 1) {
      efficiency = "high" // single stop is trivially efficient
    }
    return {
      ...r,
      technician_name: r.technician?.full_name,
      location_count: locCount,
      service_date_min: minDateByRoute.get(r.id) || null,
      service_date_max: maxDateByRoute.get(r.id) || null,
      efficiency,
    }
  })

  return { success: true, data: enriched }
}

/**
 * Lightweight version for calendar — only returns id, name, color, technician.
 */
export async function getRoutesForCalendar() {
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
      id, name, color,
      technician:technician_id (id, full_name)
    `)
    .eq("company_id", profile.company_id)
    .order("name")

  if (error) return { success: false, error: error.message }

  const enriched = data.map((r: any) => ({
    id: r.id,
    name: r.name,
    color: r.color,
    technician_name: r.technician?.full_name,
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
  scheduled_date?: string | null   // fecha destino sugerida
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

  // Link services — mueve a scheduled_date si se especifica, sino solo asigna route_id
  if (data.location_ids?.length && route.id) {
    const today = new Date().toISOString().slice(0, 10)
    const { data: toUpdate } = await supabase
      .from("scheduled_services")
      .select("id, location_id, scheduled_date, time_window_start, time_window_end, client_id, service_type_id")
      .in("location_id", data.location_ids)
      .eq("company_id", profile.company_id)
      .gte("scheduled_date", today)
      .is("route_id", null)

    // Un servicio por locación, priorizando los que ya están en la fecha destino
    const svcByLoc = new Map<string, any>()
    for (const svc of toUpdate || []) {
      const existing = svcByLoc.get(svc.location_id)
      const isTargetDate = data.scheduled_date && svc.scheduled_date === data.scheduled_date
      const existingIsTarget = existing && data.scheduled_date && existing.scheduled_date === data.scheduled_date
      if (!existing || (isTargetDate && !existingIsTarget)) {
        svcByLoc.set(svc.location_id, svc)
      }
    }

    const linkedLocIds = new Set<string>()
    for (const svc of svcByLoc.values()) {
      const updateData: any = { route_id: route.id }
      if (data.scheduled_date && svc.scheduled_date !== data.scheduled_date) {
        updateData.scheduled_date = data.scheduled_date
        if (svc.time_window_start) {
          updateData.scheduled_time = svc.time_window_start
        } else {
          const locIndex = data.location_ids.indexOf(svc.location_id)
          const visitHour = 8 + Math.floor((locIndex || 0) * 1.5)
          const visitMin = ((locIndex || 0) * 90) % 60
          updateData.scheduled_time = `${String(visitHour).padStart(2, "0")}:${String(visitMin).padStart(2, "0")}:00`
        }
        if (data.technician_id) updateData.technician_id = data.technician_id
      }
      await supabase.from("scheduled_services").update(updateData).eq("id", svc.id)
      linkedLocIds.add(svc.location_id)
    }

    // For locations without an unassigned service, create one
    const missingLocIds = data.location_ids.filter((lid) => !linkedLocIds.has(lid))
    for (const lid of missingLocIds) {
      // Get the client for this location
      const { data: loc } = await supabase
        .from("client_locations")
        .select("client_id")
        .eq("id", lid)
        .single()
      if (!loc) continue
      // Get a service type for this company
      const { data: st } = await supabase
        .from("service_types")
        .select("id")
        .eq("company_id", profile.company_id)
        .limit(1)
        .maybeSingle()
      if (!st) continue

      const locIndex = data.location_ids.indexOf(lid)
      const visitHour = 8 + Math.floor((locIndex || 0) * 1.5)
      const visitMin = ((locIndex || 0) * 90) % 60

      await supabase.from("scheduled_services").insert({
        company_id: profile.company_id,
        client_id: loc.client_id,
        location_id: lid,
        service_type_id: st.id,
        technician_id: data.technician_id || null,
        route_id: route.id,
        scheduled_date: data.scheduled_date || today,
        scheduled_time: `${String(visitHour).padStart(2, "0")}:${String(visitMin).padStart(2, "0")}:00`,
        estimated_duration_minutes: 60,
        status: "scheduled",
        reminder_status: "pending",
        created_by: authUser.user.id,
      })
    }
  }

  revalidatePath("/dashboard/services/routes")
  revalidatePath("/dashboard/services")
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

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id")
    .eq("id", authUser.user.id)
    .single()
  if (!profile) return { success: false, error: "No profile" }

  const activeLocs = (route.route_locations || []).filter((rl: any) => rl.is_active !== false)
  const locIds = activeLocs.map((rl: any) => rl.location_id)

  // Buscar servicios futuros no asignados a ruta para estas locaciones
  const { data: services } = await supabase
    .from("scheduled_services")
    .select("id, location_id, scheduled_date")
    .in("location_id", locIds)
    .gte("scheduled_date", new Date().toISOString().slice(0, 10))
    .is("route_id", null)
    .order("scheduled_date")

  if (!services?.length) return { success: false, error: "No hay servicios sin ruta para estas locaciones" }

  // Un servicio por locación (el más próximo)
  const nextByLoc = new Map<string, any>()
  for (const svc of services) {
    if (!nextByLoc.has(svc.location_id)) nextByLoc.set(svc.location_id, svc)
  }

  let updatedCount = 0
  for (const svc of nextByLoc.values()) {
    const { error: e } = await supabase
      .from("scheduled_services")
      .update({ route_id: routeId })
      .eq("id", svc.id)
    if (!e) updatedCount++
  }

  revalidatePath("/dashboard/services/routes")
  revalidatePath("/dashboard/services")
  return { success: true, data: { updatedCount } }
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

  // Build travel time matrix (Google Distance Matrix with haversine fallback)
  const matrix = await getDistanceMatrix(points, points)

  // Nearest neighbor algorithm using real travel times
  const visited = new Set<number>()
  const order: typeof points = []
  let current = 0
  visited.add(0)
  order.push(points[0])

  while (visited.size < points.length) {
    let nearest = -1
    let nearestTime = Infinity

    for (let i = 0; i < points.length; i++) {
      if (visited.has(i)) continue
      const t = matrix[current][i].duration_seconds
      if (t < nearestTime) {
        nearestTime = t
        nearest = i
      }
    }

    if (nearest === -1) break
    visited.add(nearest)
    order.push(points[nearest])
    current = nearest
  }

  // Build optimized data with real travel times
  let totalDistKm = 0
  const optimizedOrder = order.map((p, i) => {
    if (i === 0) {
      return {
        location_id: p.location_id,
        visit_order: 1,
        estimated_travel_minutes: 0,
        estimated_service_minutes: p.minutes,
        distance_km: 0,
      }
    }
    const prev = order[i - 1]
    const prevIdx = points.indexOf(prev)
    const currIdx = points.indexOf(p)
    const travelSec = matrix[prevIdx][currIdx].duration_seconds
    const travelKm = matrix[prevIdx][currIdx].distance_meters / 1000
    totalDistKm += travelKm
    return {
      location_id: p.location_id,
      visit_order: i + 1,
      estimated_travel_minutes: Math.round(travelSec / 60),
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
      total_distance_km: Math.round(totalDistKm * 100) / 100,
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
      totalDist: totalDistKm,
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

  const origin = { lat: Number(loc.latitude), lng: Number(loc.longitude) }

  // Get all routes for the company with their locations' coords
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

      if (coords.length === 0) return { ...route, technician_name: route.technician?.full_name, avg_distance_km: null, travel_minutes: null }

      // Calculate centroid of route locations
      const centroid = {
        lat: coords.reduce((s, c) => s + c.lat, 0) / coords.length,
        lng: coords.reduce((s, c) => s + c.lng, 0) / coords.length,
      }

      // Use real travel time to centroid (with haversine fallback)
      const tt = await getDistanceMatrix([origin], [centroid])
      const travelMinutes = Math.round(tt[0][0].duration_seconds / 60)
      const travelKm = tt[0][0].distance_meters / 1000

      return {
        ...route,
        technician_name: route.technician?.full_name,
        avg_distance_km: Math.round(travelKm * 10) / 10,
        travel_minutes: travelMinutes,
        source: tt[0][0].source,
      }
    })
  )

  // Sort by real travel time
  suggestions.sort((a, b) => (a.travel_minutes ?? Infinity) - (b.travel_minutes ?? Infinity))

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
      estimated_duration_minutes,
      is_date_locked,
      time_window_start,
      time_window_end,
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

  // Get technician daily limits
  const techIds = [...new Set(services.map((s: any) => s.technician_id).filter(Boolean))]
  const { data: techProfiles } = await supabase
    .from("user_profiles")
    .select("id, max_daily_minutes")
    .in("id", techIds)
  const maxMinutesByTech = new Map<string, number>()
  for (const tp of techProfiles || []) {
    maxMinutesByTech.set(tp.id, tp.max_daily_minutes ?? 420)
  }

  // Get existing route location IDs to exclude
  const { data: assigned } = await supabase
    .from("route_locations")
    .select("location_id")
    .eq("is_active", true)
  const assignedIds = new Set((assigned || []).map((r: any) => r.location_id))

  function getWeekStart(date: Date): string {
    const d = new Date(date)
    const day = d.getDay()
    const diff = d.getDate() - day + (day === 0 ? -6 : 1) // Monday
    d.setDate(diff)
    return d.toISOString().slice(0, 10)
  }

  // Group by (technician_id, week_start)
  const groups = new Map<string, {
    technician_id: string
    technician_name: string
    week_start: string
    locs: Map<string, { id: string; name: string; address: string; client_name: string; lat: number; lng: number; scheduled_date: string; estimated_duration_minutes: number; is_date_locked: boolean; time_window_start: string | null; time_window_end: string | null }>
    dates: Set<string>
  }>()

  const dayNames = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"]

  for (const s of services) {
    if (!s.location_id || !s.location?.latitude || !s.location?.longitude) continue
    const weekStart = getWeekStart(new Date(s.scheduled_date))
    const key = `${s.technician_id}_${weekStart}`

    if (!groups.has(key)) {
      groups.set(key, {
        technician_id: s.technician_id,
        technician_name: s.technician?.full_name || "Sin técnico",
        week_start: weekStart,
        locs: new Map(),
        dates: new Set(),
      })
    }

    const g = groups.get(key)!
    g.dates.add(s.scheduled_date)
    if (!g.locs.has(s.location_id)) {
      g.locs.set(s.location_id, {
        id: s.location_id,
        name: s.location.location_name,
        address: s.location.address,
        client_name: s.location.client?.client_name || "",
        lat: Number(s.location.latitude),
        lng: Number(s.location.longitude),
        scheduled_date: s.scheduled_date,
        estimated_duration_minutes: s.estimated_duration_minutes || 60,
        is_date_locked: s.is_date_locked || false,
        time_window_start: s.time_window_start || null,
        time_window_end: s.time_window_end || null,
      })
    }
  }

  const CLUSTER_RADIUS_KM = 25
  const suggestions: any[] = []

  for (const g of groups.values()) {
    const techLocs = Array.from(g.locs.values())
    const unrouted = techLocs.filter((l) => !assignedIds.has(l.id))
    if (unrouted.length < 2) continue

    // Separar servicios con fecha fija (locked) — no se agrupan
    const locked = unrouted.filter((l) => l.is_date_locked)
    const flexible = unrouted.filter((l) => !l.is_date_locked)

    // Agregar sugerencias individuales para locked (fecha fija)
    for (const l of locked) {
      suggestions.push({
        name: `📌 ${l.name}`,
        technician_id: g.technician_id,
        technician_name: g.technician_name,
        day_of_week: new Date(l.scheduled_date).getDay(),
        day_label: dayNames[new Date(l.scheduled_date).getDay()],
        scheduled_date: l.scheduled_date,
        week_start: g.week_start,
        location_count: 1,
        total_minutes: l.estimated_duration_minutes || 60,
        is_date_locked: true,
        time_window_start: l.time_window_start,
        time_window_end: l.time_window_end,
        location_ids: [l.id],
        locations: [{ ...l, visit_order: 1 }],
      })
    }

    if (flexible.length < 2) continue

    // Helper to check if two locations have compatible time windows
    function windowsOverlap(a: typeof flexible[0], b: typeof flexible[0]): boolean {
      if (!a.time_window_start || !a.time_window_end) return true
      if (!b.time_window_start || !b.time_window_end) return true
      return a.time_window_start < b.time_window_end && b.time_window_start < a.time_window_end
    }

    function isCompatibleWithCluster(candidate: typeof flexible[0], cluster: typeof flexible): boolean {
      return cluster.every((m) => windowsOverlap(candidate, m))
    }

    const remaining = [...flexible]
    while (remaining.length > 0) {
      const cluster = [remaining[0]]
      remaining.splice(0, 1)

      for (let i = remaining.length - 1; i >= 0; i--) {
        const dist = haversineDistance(cluster[0].lat, cluster[0].lng, remaining[i].lat, remaining[i].lng)
        if (dist <= CLUSTER_RADIUS_KM && isCompatibleWithCluster(remaining[i], cluster)) {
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

        // Check technician daily limit and split if needed
        const maxMin = maxMinutesByTech.get(g.technician_id) ?? 420
        const totalMin = cluster.reduce((s, l) => s + (l.estimated_duration_minutes || 60), 0)
        const chunks = Math.ceil(totalMin / maxMin)
        const daySpan = Math.min(chunks, 5) // max 5 weekdays

        for (let chunkIdx = 0; chunkIdx < daySpan; chunkIdx++) {
          const start = Math.floor((cluster.length / daySpan) * chunkIdx)
          const end = Math.floor((cluster.length / daySpan) * (chunkIdx + 1))
          const subCluster = cluster.slice(start, end)
          if (subCluster.length < 2) continue

          // Pick most common original day, or Lunes as default
          const dayCount: Record<number, number> = {}
          let bestDay = 1
          for (const l of subCluster) {
            const d = new Date(l.scheduled_date).getDay()
            if (d >= 1 && d <= 5) {
              dayCount[d] = (dayCount[d] || 0) + 1
              if (!dayCount[bestDay] || dayCount[d] > dayCount[bestDay]) bestDay = d
            }
          }

          // Shift each chunk to a different weekday
          const targetDay = ((bestDay - 1 + chunkIdx) % 5) + 1

          // Compute target date within this week
          const ws = new Date(g.week_start)
          const dayOffset = targetDay === 0 ? 6 : targetDay - 1
          ws.setDate(ws.getDate() + dayOffset)
          const dateStr = ws.toISOString().slice(0, 10)

          const subTotalMin = subCluster.reduce((s, l) => s + (l.estimated_duration_minutes || 60), 0)

          // Compute best time window for the cluster
          const twServices = subCluster.filter((l) => l.time_window_start && l.time_window_end)
          const twStart = twServices.length > 0
            ? twServices.reduce((earliest, l) => l.time_window_start < earliest ? l.time_window_start : earliest, twServices[0].time_window_start!)
            : null
          const twEnd = twServices.length > 0
            ? twServices.reduce((latest, l) => l.time_window_end > latest ? l.time_window_end : latest, twServices[0].time_window_end!)
            : null

          // Compute efficiency: average km from centroid
          const subAvgLat = subCluster.reduce((s, l) => s + l.lat, 0) / subCluster.length
          const subAvgLng = subCluster.reduce((s, l) => s + l.lng, 0) / subCluster.length
          const avgDistFromCenter = subCluster.reduce((s, l) => s + haversineDistance(subAvgLat, subAvgLng, l.lat, l.lng), 0) / subCluster.length
          const efficiency = avgDistFromCenter < 5 ? "high" : avgDistFromCenter > 15 ? "low" : "medium"

          suggestions.push({
            name: chunks > 1 ? `Ruta ${city} (${chunkIdx + 1}/${daySpan})` : `Ruta ${city}`,
            technician_id: g.technician_id,
            technician_name: g.technician_name,
            day_of_week: targetDay,
            day_label: dayNames[targetDay],
            scheduled_date: dateStr,
            week_start: g.week_start,
            location_count: subCluster.length,
            total_minutes: subTotalMin,
            is_date_locked: false,
            time_window_start: twStart,
            time_window_end: twEnd,
            efficiency,
            location_ids: subCluster.map((l) => l.id),
            locations: subCluster.map((l, i) => ({ ...l, visit_order: i + 1 })),
          })
        }
      }
    }
  }

  suggestions.sort((a, b) => b.location_count - a.location_count)
  return { success: true, data: suggestions }
}

// ─── Monthly Optimization ────────────────────────────────────────────────────

export async function getMonthlyOptimization() {
  const supabase = await createClient()
  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id")
    .eq("id", (await supabase.auth.getUser()).data.user?.id)
    .single()

  if (!profile) return { success: false, error: "No profile" }

  const monthEnd = new Date()
  monthEnd.setMonth(monthEnd.getMonth() + 1)
  monthEnd.setDate(0)

  const { data: services } = await supabase
    .from("scheduled_services")
    .select(`
      id, technician_id, scheduled_date, estimated_duration_minutes,
      is_date_locked, location_id,
      location:location_id (
        id, location_name, address, latitude, longitude,
        client:client_id (client_name)
      ),
      technician:technician_id (full_name)
    `)
    .eq("company_id", profile.company_id)
    .gte("scheduled_date", new Date().toISOString().slice(0, 10))
    .lte("scheduled_date", monthEnd.toISOString().slice(0, 10))
    .is("route_id", null)
    .order("scheduled_date")

  if (!services?.length) return { success: true, data: [] }

  // Group by technician
  const byTech = new Map<string, {
    technician_name: string
    services: typeof services
  }>()
  for (const s of services) {
    const tid = s.technician_id || "unassigned"
    if (!byTech.has(tid)) {
      byTech.set(tid, {
        technician_name: s.technician?.full_name || "Sin técnico",
        services: [],
      })
    }
    byTech.get(tid)!.services.push(s)
  }

  function getWeekStart(date: Date): string {
    const d = new Date(date)
    const day = d.getDay()
    const diff = d.getDate() - day + (day === 0 ? -6 : 1)
    d.setDate(diff)
    return d.toISOString().slice(0, 10)
  }

  const CLUSTER_RADIUS_KM = 25
  const dayNames = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"]

  const monthlyPlan: any[] = []

  for (const [techId, group] of byTech) {
    // Group services by their original week
    const weekGroups = new Map<string, any[]>()
    for (const s of group.services) {
      if (!s.location_id || !s.location?.latitude || !s.location?.longitude) continue
      const ws = getWeekStart(new Date(s.scheduled_date))
      if (!weekGroups.has(ws)) weekGroups.set(ws, [])
      weekGroups.get(ws)!.push(s)
    }

    // For each week, create optimal clusters
    for (const [weekStart, weekSvcs] of weekGroups) {
      if (weekSvcs.length < 2) continue

      // Build points array
      const points = weekSvcs.map((s: any) => ({
        id: s.id,
        location_id: s.location_id,
        name: s.location.location_name,
        address: s.location.address,
        client_name: s.location.client?.client_name || "",
        lat: Number(s.location.latitude),
        lng: Number(s.location.longitude),
        scheduled_date: s.scheduled_date,
        estimated_duration_minutes: s.estimated_duration_minutes || 60,
        is_date_locked: s.is_date_locked || false,
      }))

      // Cluster by proximity
      const remaining = [...points]
      while (remaining.length > 0) {
        const cluster = [remaining[0]]
        remaining.splice(0, 1)

        for (let i = remaining.length - 1; i >= 0; i--) {
          const dist = haversineDistance(cluster[0].lat, cluster[0].lng, remaining[i].lat, remaining[i].lng)
          if (dist <= CLUSTER_RADIUS_KM) {
            cluster.push(remaining[i])
            remaining.splice(i, 1)
          }
        }

        if (cluster.length < 2) {
          // Single isolated service — suggest as individual
          const s = cluster[0]
          monthlyPlan.push({
            week_start: weekStart,
            technician_id: techId,
            technician_name: group.technician_name,
            suggestion_name: s.name,
            location_count: 1,
            total_minutes: s.estimated_duration_minutes || 60,
            efficiency: "high" as const,
            service_count: 1,
            days_used: 1,
            location_ids: [s.location_id],
            locations: [{ ...s, visit_order: 1 }],
          })
          continue
        }

        // Sort by distance from centroid
        const cLat = cluster.reduce((s, l) => s + l.lat, 0) / cluster.length
        const cLng = cluster.reduce((s, l) => s + l.lng, 0) / cluster.length
        cluster.sort((a, b) => {
          const da = haversineDistance(cLat, cLng, a.lat, a.lng)
          const db = haversineDistance(cLat, cLng, b.lat, b.lng)
          return da - db
        })

        // Compute efficiency
        const avgDistFromCenter = cluster.reduce((s, l) => s + haversineDistance(cLat, cLng, l.lat, l.lng), 0) / cluster.length
        const efficiency: "high" | "medium" | "low" = avgDistFromCenter < 5 ? "high" : avgDistFromCenter > 15 ? "low" : "medium"

        // Pick best day (most common original day)
        const dayCount: Record<number, number> = {}
        let bestDay = 1
        for (const l of cluster) {
          const d = new Date(l.scheduled_date).getDay()
          if (d >= 1 && d <= 5) {
            dayCount[d] = (dayCount[d] || 0) + 1
            if (!dayCount[bestDay] || dayCount[d] > dayCount[bestDay]) bestDay = d
          }
        }

        const ws = new Date(weekStart)
        const dayOffset = bestDay === 0 ? 6 : bestDay - 1
        ws.setDate(ws.getDate() + dayOffset)

        monthlyPlan.push({
          week_start: weekStart,
          scheduled_date: ws.toISOString().slice(0, 10),
          technician_id: techId,
          technician_name: group.technician_name,
          suggestion_name: `Ruta ${cluster[0].address?.split(",").pop()?.trim() || "Zona"}`,
          location_count: cluster.length,
          total_minutes: cluster.reduce((s, l) => s + (l.estimated_duration_minutes || 60), 0),
          efficiency,
          day_label: dayNames[bestDay],
          service_count: cluster.length,
          days_used: 1,
          location_ids: cluster.map((l) => l.location_id),
          locations: cluster.map((l, i) => ({ ...l, visit_order: i + 1 })),
        })
      }
    }
  }

  // Sort by week_start
  monthlyPlan.sort((a, b) => a.week_start.localeCompare(b.week_start))

  return { success: true, data: monthlyPlan }
}
