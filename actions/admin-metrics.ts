"use server"

import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import type { AdvancedMetrics, CompanyUsageStats } from "@/types/admin"

// Función auxiliar para verificar permisos de admin global
async function checkGlobalAdminRole() {
  try {
    const supabase = await createClient()

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    if (userError || !user) {
      redirect("/login?message=Sesión expirada")
    }

    const { data: profile, error: profileError } = await supabase
      .from("user_profiles")
      .select("role, company_id")
      .eq("id", user.id)
      .single()

    if (profileError || !profile || profile.role !== "global_admin") {
      return { success: false, message: "No tienes permisos para realizar esta acción." }
    }

    return { success: true }
  } catch (error) {
    console.error("Error checking admin role:", error)
    return { success: false, message: "Error interno del servidor." }
  }
}

export async function getAdvancedMetrics(): Promise<{ success: boolean; data?: AdvancedMetrics; message?: string }> {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return authCheck
  }

  try {
    const supabase = await createClient()

    // Obtener fechas para cálculos
    const now = new Date()
    const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1)
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0)
    const thisYearStart = new Date(now.getFullYear(), 0, 1)
    const lastYearStart = new Date(now.getFullYear() - 1, 0, 1)
    const lastYearEnd = new Date(now.getFullYear() - 1, 11, 31)

    // Consultas en paralelo para mejor rendimiento
    const [
      invoicesResult,
      companiesResult,
      subscriptionsResult,
      techniciansResult,
      servicesResult,
    ] = await Promise.all([
      // Facturas pagadas
      supabase
        .from("invoices")
        .select("total_amount, paid_date")
        .eq("status", "paid")
        .not("paid_date", "is", null),

      // Empresas con fechas de creación
      supabase
        .from("companies")
        .select("id, name, status, created_at"),

      // Suscripciones activas
      supabase
        .from("company_subscriptions")
        .select(`
          id,
          monthly_price,
          yearly_price,
          status,
          created_at,
          company:company_id (name)
        `),

      // Técnicos (user_profiles con role = technician)
      supabase
        .from("user_profiles")
        .select("id, company_id", { count: "exact", head: true })
        .eq("role", "technician"),

      // Total de servicios (el label es "Servicios Totales", no
      // "completados" -- ademas el valor "completado" no existe en
      // execution_status, los reales son "completed"/"in_progress", asi
      // que esta consulta nunca encontraba nada).
      supabase.from("scheduled_services").select("id", { count: "exact", head: true }),
    ])

    if (invoicesResult.error) throw invoicesResult.error
    if (companiesResult.error) throw companiesResult.error
    if (subscriptionsResult.error) throw subscriptionsResult.error

    const invoices = invoicesResult.data || []
    const companies = companiesResult.data || []
    const subscriptions = subscriptionsResult.data || []
    const totalTechnicians = techniciansResult.count || 0
    const totalServices = servicesResult.count || 0

    // Calcular métricas de ingresos
    const thisMonthRevenue = invoices
      .filter((inv) => {
        const paidDate = new Date(inv.paid_date!)
        return paidDate >= thisMonthStart
      })
      .reduce((sum, inv) => sum + inv.total_amount, 0)

    const lastMonthRevenue = invoices
      .filter((inv) => {
        const paidDate = new Date(inv.paid_date!)
        return paidDate >= lastMonthStart && paidDate <= lastMonthEnd
      })
      .reduce((sum, inv) => sum + inv.total_amount, 0)

    const thisYearRevenue = invoices
      .filter((inv) => {
        const paidDate = new Date(inv.paid_date!)
        return paidDate >= thisYearStart
      })
      .reduce((sum, inv) => sum + inv.total_amount, 0)

    const lastYearRevenue = invoices
      .filter((inv) => {
        const paidDate = new Date(inv.paid_date!)
        return paidDate >= lastYearStart && paidDate <= lastYearEnd
      })
      .reduce((sum, inv) => sum + inv.total_amount, 0)

    // Calcular métricas de empresas
    const activeCompanies = companies.filter((c) => c.status === "active").length
    const trialCompanies = companies.filter((c) => c.status === "trial").length
    const inactiveCompanies = companies.filter((c) => c.status === "inactive").length

    const newThisMonth = companies.filter((c) => {
      const createdDate = new Date(c.created_at)
      return createdDate >= thisMonthStart
    }).length

    // Calcular churn (empresas que se volvieron inactivas este mes)
    const churnThisMonth = companies.filter((c) => {
      return c.status === "inactive"
      // TODO: Necesitaríamos un campo updated_at para calcular esto correctamente
    }).length

    const churnRate = activeCompanies > 0 ? (churnThisMonth / activeCompanies) * 100 : 0

    // Calcular métricas de suscripciones
    const activeSubscriptions = subscriptions.filter((s) => s.status === "active")
    const pausedSubscriptions = subscriptions.filter((s) => s.status === "paused")
    const cancelledSubscriptions = subscriptions.filter((s) => s.status === "cancelled")

    const mrr = activeSubscriptions.reduce((sum, sub) => sum + sub.monthly_price, 0)
    const arr = mrr * 12
    const averageRevenue = activeSubscriptions.length > 0 ? mrr / activeSubscriptions.length : 0

    const metrics: AdvancedMetrics = {
      revenue: {
        thisMonth: thisMonthRevenue,
        lastMonth: lastMonthRevenue,
        thisYear: thisYearRevenue,
        lastYear: lastYearRevenue,
        growth: {
          monthly: lastMonthRevenue > 0 ? ((thisMonthRevenue - lastMonthRevenue) / lastMonthRevenue) * 100 : 0,
          yearly: lastYearRevenue > 0 ? ((thisYearRevenue - lastYearRevenue) / lastYearRevenue) * 100 : 0,
        },
      },
      companies: {
        total: companies.length,
        active: activeCompanies,
        trial: trialCompanies,
        inactive: inactiveCompanies,
        newThisMonth,
        churnThisMonth,
        churnRate,
      },
      subscriptions: {
        active: activeSubscriptions.length,
        paused: pausedSubscriptions.length,
        cancelled: cancelledSubscriptions.length,
        mrr,
        arr,
        averageRevenue,
      },
      usage: {
        totalTechnicians,
        totalServices,
        averageServicesPerCompany: activeCompanies > 0 ? totalServices / activeCompanies : 0,
        mostActiveCompany: {
          name: "N/A",
          services: 0,
        },
      },
    }

    return { success: true, data: metrics }
  } catch (error) {
    console.error("Error getting advanced metrics:", error)
    return { success: false, message: "Error al obtener métricas avanzadas." }
  }
}

export async function getCompanyUsageStats(): Promise<{
  success: boolean
  data?: CompanyUsageStats[]
  message?: string
}> {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return authCheck
  }

  try {
    const supabase = await createClient()

    // Obtener estadísticas de uso por empresa
    const { data: companies, error } = await supabase
      .from("companies")
      .select(`
        id,
        name,
        status,
        created_at,
        company_subscriptions!inner (
          monthly_price,
          status
        )
      `)
      .order("name")

    if (error) throw error

    // Obtener conteo de técnicos por empresa
    const { data: techCounts } = await supabase
      .from("user_profiles")
      .select("company_id")
      .eq("role", "technician")

    const techCountByCompany = new Map<string, number>()
    techCounts?.forEach((t) => {
      techCountByCompany.set(t.company_id, (techCountByCompany.get(t.company_id) || 0) + 1)
    })

    // Conteo de servicios por empresa -- antes esto contaba filas de
    // service_executions (ejecuciones), no servicios, asi que una empresa
    // con 9 servicios programados y solo 3 ejecuciones registradas mostraba
    // "3 servicios".
    const { data: serviceCounts } = await supabase.from("scheduled_services").select("company_id")

    const serviceCountByCompany = new Map<string, number>()
    serviceCounts?.forEach((s) => {
      if (s.company_id) {
        serviceCountByCompany.set(s.company_id, (serviceCountByCompany.get(s.company_id) || 0) + 1)
      }
    })

    const stats: CompanyUsageStats[] = companies.map((company) => ({
      company_id: company.id,
      company_name: company.name,
      technicians_count: techCountByCompany.get(company.id) || 0,
      services_count: serviceCountByCompany.get(company.id) || 0,
      last_activity: company.created_at,
      subscription_status: company.company_subscriptions[0]?.status || "none",
      monthly_revenue: company.company_subscriptions[0]?.monthly_price || 0,
    }))

    return { success: true, data: stats }
  } catch (error) {
    console.error("Error getting company usage stats:", error)
    return { success: false, message: "Error al obtener estadísticas de uso." }
  }
}
