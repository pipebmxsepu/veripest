"use client"

import { useEffect, useState } from "react"
import { createBrowserClient } from "@supabase/ssr"
import { TechnicianDashboard } from "./technician-dashboard"

interface Props {
  initialData: {
    technician: any
    todayServices: any[]
    upcomingServices: any[]
    weekServices: any[]
    metrics: any
  }
  technicianId: string
  attendanceEnabled?: boolean
}

export function TechnicianDashboardWrapper({ initialData, technicianId, attendanceEnabled = false }: Props) {
  const [data, setData] = useState(initialData)

  useEffect(() => {
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    )

    // Subscribe to realtime changes scoped to this technician only
    const channel = supabase
      .channel("technician-services")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "scheduled_services",
          filter: `technician_id=eq.${technicianId}`,
        },
        async () => {
          // Re-fetch only the data that changes (today + in-progress)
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

          const [todayResult, inProgressResult] = await Promise.all([
            supabase
              .from("scheduled_services")
              .select(serviceFields)
              .eq("technician_id", technicianId)
              .eq("scheduled_date", today)
              .order("scheduled_time", { ascending: true }),
            supabase
              .from("scheduled_services")
              .select(serviceFields)
              .eq("technician_id", technicianId)
              .eq("status", "in_progress"),
          ])

          const seen = new Set<string>()
          const mergedServices: any[] = []
          for (const s of [...(inProgressResult.data || []), ...(todayResult.data || [])]) {
            if (!seen.has(s.id)) {
              seen.add(s.id)
              mergedServices.push(s)
            }
          }

          setData((prev) => ({ ...prev, todayServices: mergedServices }))
        },
      )
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [technicianId])

  return (
    <TechnicianDashboard
      technician={data.technician}
      todayServices={data.todayServices}
      upcomingServices={data.upcomingServices}
      weekServices={data.weekServices}
      metrics={data.metrics}
      attendanceEnabled={attendanceEnabled}
    />
  )
}
