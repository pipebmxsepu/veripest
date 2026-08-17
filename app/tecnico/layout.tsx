import type React from "react"
import { createClient } from "@/lib/supabase/server"
import { isAttendanceEnabled } from "@/lib/plan-features"
import TechnicianLayoutContent from "./layout-content"

export const metadata = {
  title: "VeriPest Técnico",
  description: "Portal operativo para técnicos",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "VeriPest Técnico",
  },
}

export const viewport = {
  themeColor: "#2c3e50",
}

export default async function TechnicianLayout({ children }: { children: React.ReactNode }) {
  let attendanceEnabled = false
  let hasSeenTecnicoTour = false

  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      const { data: profile } = await supabase
        .from("user_profiles")
        .select("company_id, has_seen_tecnico_tour")
        .eq("id", user.id)
        .single()
      if (profile?.company_id) {
        attendanceEnabled = await isAttendanceEnabled(profile.company_id)
      }
      hasSeenTecnicoTour = profile?.has_seen_tecnico_tour ?? false
    }
  } catch {}

  return (
    <TechnicianLayoutContent attendanceEnabled={attendanceEnabled} hasSeenTecnicoTour={hasSeenTecnicoTour}>
      {children}
    </TechnicianLayoutContent>
  )
}
