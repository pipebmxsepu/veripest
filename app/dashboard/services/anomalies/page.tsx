export const dynamic = "force-dynamic"

import { createClient } from "@/lib/supabase/server"
import { notFound } from "next/navigation"
import { AnomaliesDashboard } from "./components/anomalies-dashboard"

export default async function AnomaliesPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    notFound()
  }

  const { data: profile } = await supabase.from("user_profiles").select("role").eq("id", user.id).single()

  // Only allow admins and supervisors
  if (!profile || !["global_admin", "company_admin", "supervisor"].includes(profile.role)) {
    notFound()
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Anomalías y Verificación</h1>
        <p className="text-muted-foreground">Monitoreo de trazabilidad y control de calidad de servicios</p>
      </div>

      <AnomaliesDashboard />
    </div>
  )
}
