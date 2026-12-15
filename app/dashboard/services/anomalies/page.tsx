export const dynamic = "force-dynamic"

import Link from "next/link"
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
        <div className="min-w-0 space-y-1">
          <Link href="/dashboard/services" className="inline-flex min-h-9 items-center text-sm font-medium underline underline-offset-4">Volver a Servicios</Link>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Anomalías y Verificación</h1>
          <p className="text-sm text-muted-foreground">Revisa las incidencias registradas durante las visitas.</p>
        </div>
      </div>

      <AnomaliesDashboard />
    </div>
  )
}
