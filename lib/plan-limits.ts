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

    const limits = subscription?.plan?.limits as PlanLimits | null | undefined
    const planName = subscription?.plan?.name ?? null

    if (!limits) {
      return {
        maxAdmins: DEFAULT_LIMITS.max_admins,
        maxTechnicians: DEFAULT_LIMITS.max_technicians,
        planName,
        raw: DEFAULT_LIMITS,
      }
    }

    return {
      maxAdmins: limits.max_admins,
      maxTechnicians: limits.max_technicians,
      planName,
      raw: limits,
    }
  } catch {
    return {
      maxAdmins: DEFAULT_LIMITS.max_admins,
      maxTechnicians: DEFAULT_LIMITS.max_technicians,
      planName: null,
      raw: DEFAULT_LIMITS,
    }
  }
}
