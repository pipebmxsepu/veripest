"use client"

import { useEffect, useState } from "react"
import { createBrowserClient } from "@supabase/ssr"
import { TechnicianDashboard } from "./components/technician-dashboard"

export default function TechnicianHomePage() {
  const [data, setData] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const loadData = async () => {
      const supabase = createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      )

      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        setIsLoading(false)
        return
      }

      const { data: profile } = await supabase
        .from("user_profiles")
        .select("id, role, full_name, email, avatar_url, company_id")
        .eq("id", user.id)
        .single()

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

      setData({
        technician: profile,
        todayServices: todayServices || [],
        upcomingServices: upcomingServices || [],
        metrics: metricsData,
      })
      setIsLoading(false)
    }

    loadData()
  }, [])

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent mx-auto mb-4" />
          <p className="text-muted-foreground">Cargando servicios...</p>
        </div>
      </div>
    )
  }

  if (!data) {
    return null
  }

  return (
    <TechnicianDashboard
      technician={data.technician}
      todayServices={data.todayServices}
      upcomingServices={data.upcomingServices}
      metrics={data.metrics}
    />
  )
}
