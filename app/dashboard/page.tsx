import { createClient } from "@/lib/supabase/server"
import { DashboardMetrics } from "./components/dashboard-metrics"
import { DashboardAnalytics } from "./components/dashboard-analytics"
import { RecentActivity } from "./components/recent-activity"
import { UpcomingServices } from "./components/upcoming-services"
import { ActiveRoutes } from "./components/active-routes"
import { LayoutDashboardIcon } from "lucide-react"

export const dynamic = "force-dynamic"

export default async function DashboardPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return null
  }

  const { data: profile } = await supabase.from("user_profiles").select("company_id").eq("id", user.id).single()

  if (!profile?.company_id) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-muted-foreground">No se encontró información de la empresa</p>
      </div>
    )
  }

  return (
    <div className="w-full min-h-screen">
      <div className="w-full max-w-none p-3 sm:p-4 lg:p-6 space-y-4 lg:space-y-6">
        {/* Header */}
        <div className="w-full">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="p-2.5 lg:p-3 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 shadow-lg relative flex-shrink-0">
              <LayoutDashboardIcon className="h-5 w-5 lg:h-6 lg:w-6 text-white" />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-foreground">
                <span className="truncate">Dashboard</span>
              </h1>
              <p className="text-muted-foreground text-sm sm:text-base lg:text-lg mt-1">
                Vista general de tu sistema de control de plagas
              </p>
            </div>
          </div>
        </div>

        <DashboardMetrics companyId={profile.company_id} />

        <DashboardAnalytics companyId={profile.company_id} />

        <ActiveRoutes companyId={profile.company_id} />

        <div className="grid gap-4 lg:gap-6 lg:grid-cols-2">
          <UpcomingServices companyId={profile.company_id} />
          <RecentActivity companyId={profile.company_id} />
        </div>
      </div>
    </div>
  )
}
