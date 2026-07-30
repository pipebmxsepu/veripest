import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { getPlanLimits } from "@/lib/plan-limits"
import { SettingsForm } from "./settings-form"
import { PlanUsageBadge } from "@/components/plans/plan-usage-badge"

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
    return <div className="p-8 text-center text-muted-foreground">Sin empresa asignada</div>
  }

  const { data: company } = await supabase
    .from("companies")
    .select("*")
    .eq("id", profile.company_id)
    .single()

  if (!company) {
    return <div className="p-8 text-center text-muted-foreground">Empresa no encontrada</div>
  }

  // Get plan limits and usage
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
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Configuración</h1>
        <p className="text-muted-foreground">Administra los datos de tu empresa</p>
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
  )
}
