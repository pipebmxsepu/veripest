"use client"

import { useEffect, useRef, useState } from "react"
import { createBrowserClient } from "@supabase/ssr"
import { TechnicianDashboard } from "./components/technician-dashboard"

export default function TechnicianHomePage() {
  const [data, setData] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(true)
  const userIdRef = useRef<string | null>(null)
  const loadingRef = useRef(false)

  useEffect(() => {
    if (loadingRef.current) return
    loadingRef.current = true

    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    )

    const loadData = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        setIsLoading(false)
        return
      }
      userIdRef.current = user.id

      const { data: profile } = await supabase
        .from("user_profiles")
        .select("id, role, full_name, phone, company_id")
        .eq("id", user.id)
        .single()

      const profileWithEmail = profile
        ? {
            ...profile,
            email: user.email || "",
            avatar_url: user.user_metadata?.avatar_url || null,
          }
        : null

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

      // Run all 4 data queries in PARALLEL instead of sequentially
      const [todayResult, inProgressResult, weekResult, upcomingResult, metricsResult] = await Promise.all([
        supabase
          .from("scheduled_services")
          .select(serviceFields)
          .eq("technician_id", user.id)
          .eq("scheduled_date", today)
          .order("scheduled_time", { ascending: true }),
        supabase
          .from("scheduled_services")
          .select(serviceFields)
          .eq("technician_id", user.id)
          .eq("status", "in_progress"),
        supabase
          .from("scheduled_services")
          .select("id, scheduled_date, status")
          .eq("technician_id", user.id)
          .gte("scheduled_date", mondayStr)
          .lte("scheduled_date", sundayStr)
          .order("scheduled_date", { ascending: true }),
        supabase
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
          .eq("technician_id", user.id)
          .gt("scheduled_date", today)
          .lte("scheduled_date", nextWeekDate)
          .neq("status", "in_progress")
          .order("scheduled_date", { ascending: true })
          .order("scheduled_time", { ascending: true }),
        supabase
          .from("technician_performance")
          .select("total_services_completed, services_on_time, services_delayed, client_satisfaction_score")
          .eq("technician_id", user.id)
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

      setData({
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
      })
      setIsLoading(false)
    }

    loadData()

    // Subscribe to realtime changes on scheduled_services so a newly assigned
    // service appears immediately without the technician refreshing the page.
    const channel = supabase
      .channel("technician-services")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "scheduled_services" },
        () => { loadData() },
      )
      .subscribe()

    return () => {
      loadingRef.current = false
      supabase.removeChannel(channel)
    }
  }, [])

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#1b263b]">
        <div className="text-center">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-white/20 border-t-white mx-auto mb-3" />
          <p className="text-white/60 text-sm">Cargando...</p>
        </div>
      </div>
    )
  }

  if (!data) return null

  return (
    <TechnicianDashboard
      technician={data.technician}
      todayServices={data.todayServices}
      upcomingServices={data.upcomingServices}
      weekServices={data.weekServices}
      metrics={data.metrics}
    />
  )
}
