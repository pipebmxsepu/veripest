import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { isAttendanceEnabled } from "@/lib/plan-features"
import { TechnicianDashboardWrapper } from "./components/technician-dashboard-wrapper"
import { getTechnicianStock } from "@/actions/technician-stock"

export default async function TechnicianHomePage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/login")
  }

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("id, role, full_name, phone, company_id")
    .eq("id", user.id)
    .single()

  if (!profile || profile.role !== "technician") {
    redirect("/login")
  }

  const profileWithEmail = {
    ...profile,
    email: user.email || "",
    avatar_url: user.user_metadata?.avatar_url || null,
  }

  // Use local date (not UTC) so the query matches the technician's timezone (e.g. Chile UTC-4).
  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`

  const serviceFields = `
    id,
    scheduled_date,
    scheduled_time,
    status,
    client:clients(client_name),
    location:client_locations(location_name, address, latitude, longitude),
    service_type:service_types(name, category)
  `

  // Full current week (Mon–Sun) for the week grid
  const dayOfWeek = now.getDay()
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek
  const monday = new Date(now); monday.setDate(now.getDate() + mondayOffset)
  const sunday = new Date(monday); sunday.setDate(monday.getDate() + 6)
  const mondayStr = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, "0")}-${String(monday.getDate()).padStart(2, "0")}`
  const sundayStr = `${sunday.getFullYear()}-${String(sunday.getMonth() + 1).padStart(2, "0")}-${String(sunday.getDate()).padStart(2, "0")}`

  const nextWeek = new Date()
  nextWeek.setDate(nextWeek.getDate() + 7)
  const nextWeekDate = nextWeek.toISOString().split("T")[0]

  // Un servicio puede tener mas de un tecnico asignado (service_assigned_technicians
  // es la fuente de verdad -- incluye al primario tambien). Se resuelve la lista de
  // IDs de servicio asignados antes de filtrar, en vez de usar technician_id directo,
  // para que un tecnico secundario tambien vea el servicio.
  const { data: assignedRows } = await supabase
    .from("service_assigned_technicians")
    .select("scheduled_service_id")
    .eq("technician_id", user.id)
  const assignedServiceIds = (assignedRows || []).map((r) => r.scheduled_service_id)

  // Run all 5 queries in parallel on the server
  const [todayResult, inProgressResult, weekResult, upcomingResult, metricsResult] = await Promise.all([
    assignedServiceIds.length === 0 ? { data: [] } : supabase
      .from("scheduled_services")
      .select(serviceFields)
      .in("id", assignedServiceIds)
      .eq("scheduled_date", today)
      .order("scheduled_time", { ascending: true }),
    assignedServiceIds.length === 0 ? { data: [] } : supabase
      .from("scheduled_services")
      .select(serviceFields)
      .in("id", assignedServiceIds)
      .eq("status", "in_progress"),
    assignedServiceIds.length === 0 ? { data: [] } : supabase
      .from("scheduled_services")
      .select(serviceFields)
      .in("id", assignedServiceIds)
      .gte("scheduled_date", mondayStr)
      .lte("scheduled_date", sundayStr)
      .order("scheduled_date", { ascending: true }),
    assignedServiceIds.length === 0 ? { data: [] } : supabase
      .from("scheduled_services")
      .select(`
        id,
        scheduled_date,
        scheduled_time,
        status,
        client:clients(client_name),
        location:client_locations(location_name, address),
        service_type:service_types(name)
      `)
      .in("id", assignedServiceIds)
      .gt("scheduled_date", today)
      .lte("scheduled_date", nextWeekDate)
      .neq("status", "in_progress")
      .neq("status", "cancelled")
      .order("scheduled_date", { ascending: true })
      .order("scheduled_time", { ascending: true }),
    supabase
      .from("technician_performance")
      .select("total_services_completed, services_on_time, services_delayed, client_satisfaction_score")
      .eq("technician_id", user.id)
      .lte("period_start", today)
      .gte("period_end", today)
      .maybeSingle(),
  ])

  // Merge: in_progress first, then today's, deduplicated by id
  const seen = new Set<string>()
  const mergedServices: any[] = []
  for (const s of [...(inProgressResult.data || []), ...(todayResult.data || [])]) {
    if (!seen.has(s.id)) {
      seen.add(s.id)
      mergedServices.push(s)
    }
  }

  const data = {
    technician: profileWithEmail,
    todayServices: mergedServices,
    upcomingServices: upcomingResult.data || [],
    weekServices: weekResult.data || [],
    metrics: metricsResult.data || {
      total_services_completed: 0,
      services_on_time: 0,
      services_delayed: 0,
      client_satisfaction_score: 0,
    },
    stockSummary: await getTechnicianStock(user.id),
  }

  const attendanceEnabled = profile.company_id ? await isAttendanceEnabled(profile.company_id) : false

  return (
    <TechnicianDashboardWrapper
      initialData={data}
      technicianId={user.id}
      attendanceEnabled={attendanceEnabled}
    />
  )
}
