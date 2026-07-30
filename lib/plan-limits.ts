import { createClient } from "@/lib/supabase/server"
import type { PlanLimits } from "@/types/billing"

export interface PlanLimitsResult {
  maxAdmins: number | null
  maxTechnicians: number | null
  planName: string | null
  raw: PlanLimits | null
}

export async function getPlanLimits(companyId: string): Promise<PlanLimitsResult> {
  try {
    const supabase = await createClient()

    const { data: subscription } = await supabase
      .from("company_subscriptions")
      .select("id, plan_id, status")
      .eq("company_id", companyId)
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()

    if (!subscription?.plan_id) {
      return { maxAdmins: null, maxTechnicians: null, planName: null, raw: null }
    }

    const { data: plan } = await supabase
      .from("plans")
      .select("name, limits")
      .eq("id", subscription.plan_id)
      .single()

    if (!plan) {
      return { maxAdmins: null, maxTechnicians: null, planName: null, raw: null }
    }

    const limits = plan.limits as PlanLimits | null

    if (!limits) {
      return { maxAdmins: null, maxTechnicians: null, planName: plan.name, raw: null }
    }

    return {
      maxAdmins: limits.max_admins,
      maxTechnicians: limits.max_technicians,
      planName: plan.name,
      raw: limits,
    }
  } catch {
    return { maxAdmins: null, maxTechnicians: null, planName: null, raw: null }
  }
}
