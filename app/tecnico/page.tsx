import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { TechnicianDashboard } from "./components/technician-dashboard"

export default async function TechnicianHomePage() {
  const supabase = createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/login")
  }

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("id, role, full_name, email, avatar_url, company_id")
    .eq("id", user.id)
    .single()

  if (!profile) {
    redirect("/login")
  }

  console.log("[v0] Technician page - User role:", profile.role)

  const today = new Date().toISOString().split("T")[0]

  const { data: todayServices } = await supabase
    .from("scheduled_services")
    .select(
      `
      id,
      scheduled_date,
      scheduled_time,
      status,
      client:clients(client_name),
      location:client_locations(location_name, address, latitude, longitude),
      service_type:service_types(name, category)
    `,
    )
    .eq("technician_id", user.id)
    .eq("scheduled_date", today)
    .order("scheduled_time", { ascending: true })

  const nextWeek = new Date()
  nextWeek.setDate(nextWeek.getDate() + 7)
  const nextWeekDate = nextWeek.toISOString().split("T")[0]

  const { data: upcomingServices } = await supabase
    .from("scheduled_services")
    .select(
      `
      id,
      scheduled_date,
      scheduled_time,
      status,
      client:clients(client_name),
      location:client_locations(location_name, address),
      service_type:service_types(name)
    `,
    )
    .eq("technician_id", user.id)
    .gt("scheduled_date", today)
    .lte("scheduled_date", nextWeekDate)
    .order("scheduled_date", { ascending: true })
    .order("scheduled_time", { ascending: true })

  const { data: metricsData } = await supabase
    .from("technician_performance")
    .select("services_completed, services_cancelled, average_rating, total_income_generated")
    .eq("technician_id", user.id)
    .single()

  return (
    <TechnicianDashboard
      technician={profile}
      todayServices={todayServices || []}
      upcomingServices={upcomingServices || []}
      metrics={metricsData}
    />
  )
}
