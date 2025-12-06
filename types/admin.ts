// Tipos para métricas avanzadas del admin global
export interface AdvancedMetrics {
  // Ingresos
  revenue: {
    thisMonth: number
    lastMonth: number
    thisYear: number
    lastYear: number
    growth: {
      monthly: number
      yearly: number
    }
  }

  // Empresas
  companies: {
    total: number
    active: number
    trial: number
    inactive: number
    newThisMonth: number
    churnThisMonth: number
    churnRate: number
  }

  // Suscripciones
  subscriptions: {
    active: number
    paused: number
    cancelled: number
    mrr: number
    arr: number
    averageRevenue: number
  }

  // Uso del sistema
  usage: {
    totalTechnicians: number
    totalServices: number
    averageServicesPerCompany: number
    mostActiveCompany: {
      name: string
      services: number
    }
  }
}

export interface CompanyUsageStats {
  company_id: string
  company_name: string
  technicians_count: number
  services_count: number
  last_activity: string
  subscription_status: string
  monthly_revenue: number
}

export interface PlanUsage {
  plan_id: string
  plan_name: string
  companies_count: number
  total_revenue: number
  average_revenue: number
}

// Alertas del sistema
export interface SystemAlert {
  id: string
  type: "trial_expiring" | "payment_failed" | "inactive_company" | "high_churn"
  title: string
  description: string
  company_id?: string
  company_name?: string
  severity: "low" | "medium" | "high"
  created_at: string
  resolved: boolean
}
