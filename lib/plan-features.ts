import { createClient } from "@/lib/supabase/server"

export async function hasFeature(companyId: string, feature: string): Promise<boolean> {
  try {
    const supabase = await createClient()

    const { data: subscription } = await supabase
      .from("company_subscriptions")
      .select("id, plan_id")
      .eq("company_id", companyId)
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()

    if (!subscription?.plan_id) return false

    const { data: plan } = await supabase
      .from("plans")
      .select("limits")
      .eq("id", subscription.plan_id)
      .single()

    if (!plan?.limits) return false

    const limits = plan.limits as Record<string, unknown>
    return limits[feature] === true
  } catch {
    return false
  }
}

export async function isAttendanceEnabled(companyId: string): Promise<boolean> {
  return hasFeature(companyId, "attendance_enabled")
}
