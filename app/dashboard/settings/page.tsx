import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { getPlanLimits } from "@/lib/plan-limits"
import { SettingsForm } from "./settings-form"
import { PlanUsageBadge } from "@/components/plans/plan-usage-badge"
import { SettingsIcon } from "lucide-react"

export default async function SettingsPage() {
  const supabase = await createClient()

  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (userError || !user) {
    redirect("/login")
  }

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id, role")
    .eq("id", user.id)
    .single()

  if (!profile?.company_id) {
    return (
      <div className="w-full min-h-screen">
        <div className="w-full max-w-none p-3 sm:p-4 lg:p-6">
          <div className="text-center text-muted-foreground py-12">Sin empresa asignada</div>
        </div>
      </div>
    )
  }

  const { data: company } = await supabase
    .from("companies")
    .select("*")
    .eq("id", profile.company_id)
    .single()

  if (!company) {
    return (
      <div className="w-full min-h-screen">
        <div className="w-full max-w-none p-3 sm:p-4 lg:p-6">
          <div className="text-center text-muted-foreground py-12">Empresa no encontrada</div>
        </div>
      </div>
    )
  }

  const planLimits = await getPlanLimits(profile.company_id)

  const { count: currentAdmins } = await supabase
    .from("user_profiles")
    .select("*", { count: "exact", head: true })
    .eq("company_id", profile.company_id)
    .eq("role", "company_admin")

  const { count: currentTechnicians } = await supabase
    .from("user_profiles")
    .select("*", { count: "exact", head: true })
    .eq("company_id", profile.company_id)
    .eq("role", "technician")

  return (
    <div className="w-full min-h-screen">
      <div className="w-full max-w-none p-3 sm:p-4 lg:p-6 space-y-4 lg:space-y-6">
        {/* Header */}
        <div className="w-full">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="p-2.5 lg:p-3 rounded-xl bg-gradient-to-br from-slate-500 to-slate-600 shadow-lg relative flex-shrink-0">
              <SettingsIcon className="h-5 w-5 lg:h-6 lg:w-6 text-white" />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-foreground">
                <span className="truncate">Configuración</span>
              </h1>
              <p className="text-muted-foreground text-sm sm:text-base lg:text-lg mt-1">
                Administra los datos de tu empresa
              </p>
            </div>
          </div>
        </div>

        <PlanUsageBadge
          planName={planLimits.planName}
          maxAdmins={planLimits.maxAdmins}
          maxTechnicians={planLimits.maxTechnicians}
          currentAdmins={currentAdmins ?? 0}
          currentTechnicians={currentTechnicians ?? 0}
        />

        <SettingsForm company={company} />
      </div>
    </div>
  )
}
