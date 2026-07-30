import { createClient } from "@/lib/supabase/server"
import type { PlanLimits } from "@/types/billing"

const DEFAULT_LIMITS: PlanLimits = {
  max_admins: 2,
  max_technicians: 3,
}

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
      .select(`
        *,
        plan:plan_id (
          id,
          name,
          limits
        )
      `)
      .eq("company_id", companyId)
      .eq("status", "active")
      .single()

    if (!subscription) {
      return { maxAdmins: null, maxTechnicians: null, planName: null, raw: null }
    }

    const planName = subscription?.plan?.name ?? null
    const limits = subscription?.plan?.limits as PlanLimits | null | undefined

    if (!planName || !limits) {
      return { maxAdmins: null, maxTechnicians: null, planName, raw: null }
    }

    return {
      maxAdmins: limits.max_admins,
      maxTechnicians: limits.max_technicians,
      planName,
      raw: limits,
    }
  } catch {
    return { maxAdmins: null, maxTechnicians: null, planName: null, raw: null }
  }
}
