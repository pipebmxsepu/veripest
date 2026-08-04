"use client"

import { useEffect, useState } from "react"
import { createBrowserClient } from "@supabase/ssr"
import { TechnicianDashboard } from "./technician-dashboard"
import { cacheServiceData, getCachedServiceData } from "@/lib/offline-db"

interface Props {
  initialData: {
    technician: any
    todayServices: any[]
    upcomingServices: any[]
    weekServices: any[]
    metrics: any
    stockSummary?: {
      lowStockProducts: number
      outOfStockProducts: number
      totalProducts: number
    } | null
  }
  technicianId: string
  attendanceEnabled?: boolean
}

const CACHE_KEY = "dashboard-data"

export function TechnicianDashboardWrapper({ initialData, technicianId, attendanceEnabled = false }: Props) {
  const [data, setData] = useState(initialData)
  const [refreshing, setRefreshing] = useState(false)

  // Cache initial data for offline fallback
  useEffect(() => {
    cacheServiceData(CACHE_KEY, initialData).catch(() => {})
  }, [initialData])

  // Try loading cached data if offline on mount
  useEffect(() => {
    if (navigator.onLine) return
    getCachedServiceData(CACHE_KEY).then((cached) => {
      if (cached) setData(cached as typeof initialData)
    }).catch(() => {})
  }, [])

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
          setRefreshing(true)
          // Re-fetch all service lists on any change
          const now = new Date()
          const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`

          const dayOfWeek = now.getDay()
          const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek
          const monday = new Date(now); monday.setDate(now.getDate() + mondayOffset)
          const sunday = new Date(monday); sunday.setDate(monday.getDate() + 6)
          const mondayStr = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, "0")}-${String(monday.getDate()).padStart(2, "0")}`
          const sundayStr = `${sunday.getFullYear()}-${String(sunday.getMonth() + 1).padStart(2, "0")}-${String(sunday.getDate()).padStart(2, "0")}`

          const nextWeek = new Date()
          nextWeek.setDate(nextWeek.getDate() + 7)
          const nextWeekDate = nextWeek.toISOString().split("T")[0]

          const serviceFields = `
            id,
            scheduled_date,
            scheduled_time,
            status,
            client:clients(client_name),
            location:client_locations(location_name, address, latitude, longitude),
            service_type:service_types(name, category)
          `

          const [todayResult, inProgressResult, weekResult, upcomingResult] = await Promise.all([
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
            supabase
              .from("scheduled_services")
              .select(serviceFields)
              .eq("technician_id", technicianId)
              .gte("scheduled_date", mondayStr)
              .lte("scheduled_date", sundayStr)
              .order("scheduled_date", { ascending: true }),
            supabase
              .from("scheduled_services")
              .select(serviceFields)
              .eq("technician_id", technicianId)
              .gt("scheduled_date", today)
              .lte("scheduled_date", nextWeekDate)
              .neq("status", "in_progress")
              .order("scheduled_date", { ascending: true })
              .order("scheduled_time", { ascending: true }),
          ])

          // Also re-fetch metrics on realtime events
          const now2 = new Date()
          const today2 = `${now2.getFullYear()}-${String(now2.getMonth() + 1).padStart(2, "0")}-${String(now2.getDate()).padStart(2, "0")}`
          const { data: metricsData } = await supabase
            .from("technician_performance")
            .select("total_services_completed, services_on_time, services_delayed, client_satisfaction_score")
            .eq("technician_id", technicianId)
            .lte("period_start", today2)
            .gte("period_end", today2)
            .maybeSingle()

          const seen = new Set<string>()
          const mergedServices: any[] = []
          for (const s of [...(inProgressResult.data || []), ...(todayResult.data || [])]) {
            if (!seen.has(s.id)) {
              seen.add(s.id)
              mergedServices.push(s)
            }
          }

          setData((prev) => {
            const next = {
              ...prev,
              todayServices: mergedServices,
              weekServices: weekResult.data || [],
              upcomingServices: upcomingResult.data || [],
              metrics: metricsData || prev.metrics,
            }
            cacheServiceData(CACHE_KEY, next).catch(() => {})
            return next
          })
          setRefreshing(false)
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
      stockSummary={data.stockSummary}
      attendanceEnabled={attendanceEnabled}
      refreshing={refreshing}
    />
  )
}
