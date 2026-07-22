import { createClient } from "@/lib/supabase/server"
import { DashboardMetrics } from "./components/dashboard-metrics"
import { RecentActivity } from "./components/recent-activity"
import { UpcomingServices } from "./components/upcoming-services"
import { ActiveRoutes } from "./components/active-routes"

export const dynamic = "force-dynamic"

export default async function DashboardPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return null
  }

  // Obtener el perfil del usuario
  const { data: profile } = await supabase.from("user_profiles").select("company_id").eq("id", user.id).single()

  if (!profile?.company_id) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-muted-foreground">No se encontró información de la empresa</p>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">Vista general de tu sistema de control de plagas</p>
      </div>

      <DashboardMetrics companyId={profile.company_id} />

      <ActiveRoutes companyId={profile.company_id} />

      <div className="grid gap-6 lg:grid-cols-2">
        <UpcomingServices companyId={profile.company_id} />
        <RecentActivity companyId={profile.company_id} />
      </div>
    </div>
  )
}
