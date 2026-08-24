"use server"

import { createClient } from "@/lib/supabase/server"

export interface CompanyMetrics {
  company_id: string
  company_name: string

  // Métricas de servicios
  total_services: number
  completed_services: number
  pending_services: number
  cancelled_services: number
  completion_rate: number

  // Métricas financieras -- ingresos reales cobrados (financial_incomes),
  // no el precio cotizado del servicio
  total_revenue: number
  monthly_revenue: number
  average_service_value: number

  // Métricas de técnicos
  active_technicians: number
  total_technicians: number

  // Tendencias mensuales
  monthly_trends: {
    month: string
    services: number
    revenue: number
  }[]

  // Top servicios
  top_services: {
    service_type: string
    count: number
    revenue: number
  }[]

  // Técnicos más activos
  top_technicians: {
    technician_name: string
    services_completed: number
    revenue: number
  }[]
}

async function checkGlobalAdmin(supabase: Awaited<ReturnType<typeof createClient>>) {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()
  if (userError || !user) throw new Error("Usuario no autenticado")

  const { data: profile } = await supabase.from("user_profiles").select("role").eq("id", user.id).single()
  if (!profile || profile.role !== "global_admin") throw new Error("Sin permisos para ver métricas de empresa")
}

export async function getCompanyMetrics(companyId: string): Promise<CompanyMetrics | null> {
  try {
    const supabase = await createClient()
    await checkGlobalAdmin(supabase)

    const { data: company } = await supabase.from("companies").select("id, name").eq("id", companyId).single()
    if (!company) return null

    // La tabla real es scheduled_services (con service_type_id, no un texto
    // "service_type"), y los ingresos reales cobrados viven en
    // financial_incomes -- "services"/"service_cost"/"client_satisfaction_rating"
    // son de un esquema anterior que ya no existe.
    const [
      { data: services },
      { data: incomes },
      { data: serviceTypes },
      { data: techniciansData },
    ] = await Promise.all([
      supabase
        .from("scheduled_services")
        .select("id, status, service_type_id, technician_id, created_at")
        .eq("company_id", companyId),
      supabase
        .from("financial_incomes")
        .select("amount, payment_status, payment_date, work_order_id")
        .eq("company_id", companyId),
      supabase.from("service_types").select("id, name"),
      supabase
        .from("user_profiles")
        .select("id, full_name, is_active")
        .eq("company_id", companyId)
        .eq("role", "technician"),
    ])

    // Un servicio con varios tecnicos asignados le cuenta completo a cada
    // uno (credito completo, no dividido) -- service_assigned_technicians
    // es la fuente de verdad, incluye al primario tambien.
    const serviceIdsForCompany = (services || []).map((s) => s.id)
    const { data: assignmentRows } = serviceIdsForCompany.length > 0
      ? await supabase
          .from("service_assigned_technicians")
          .select("technician_id, scheduled_service_id")
          .in("scheduled_service_id", serviceIdsForCompany)
      : { data: [] as { technician_id: string; scheduled_service_id: string }[] }
    const statusByServiceId = new Map((services || []).map((s) => [s.id, s.status]))

    const allServices = services || []
    const totalServices = allServices.length
    const completedServices = allServices.filter((s) => s.status === "completed").length
    const pendingServices = allServices.filter((s) => s.status === "scheduled" || s.status === "confirmed").length
    const cancelledServices = allServices.filter((s) => s.status === "cancelled").length
    const completionRate = totalServices > 0 ? (completedServices / totalServices) * 100 : 0

    const paidIncomes = (incomes || []).filter((i) => i.payment_status === "paid")
    const totalRevenue = paidIncomes.reduce((sum, i) => sum + Number(i.amount || 0), 0)
    const averageServiceValue = completedServices > 0 ? totalRevenue / completedServices : 0

    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
    const monthlyRevenue = paidIncomes
      .filter((i) => i.payment_date && new Date(i.payment_date) >= thirtyDaysAgo)
      .reduce((sum, i) => sum + Number(i.amount || 0), 0)

    const totalTechnicians = techniciansData?.length || 0
    const activeTechnicians = techniciansData?.filter((t) => t.is_active === true).length || 0

    // Ingreso pagado por servicio (work_order_id -> scheduled_services.id)
    const revenueByServiceId = new Map<string, number>()
    for (const income of paidIncomes) {
      if (!income.work_order_id) continue
      revenueByServiceId.set(
        income.work_order_id,
        (revenueByServiceId.get(income.work_order_id) || 0) + Number(income.amount || 0),
      )
    }

    // Tendencias mensuales (últimos 6 meses)
    const monthlyTrends = []
    for (let i = 5; i >= 0; i--) {
      const date = new Date()
      date.setMonth(date.getMonth() - i)
      const monthStart = new Date(date.getFullYear(), date.getMonth(), 1)
      const monthEnd = new Date(date.getFullYear(), date.getMonth() + 1, 0)

      const monthServices = allServices.filter((s) => {
        const serviceDate = new Date(s.created_at)
        return serviceDate >= monthStart && serviceDate <= monthEnd
      })

      const monthRevenue = paidIncomes
        .filter((inc) => inc.payment_date && new Date(inc.payment_date) >= monthStart && new Date(inc.payment_date) <= monthEnd)
        .reduce((sum, inc) => sum + Number(inc.amount || 0), 0)

      monthlyTrends.push({
        month: date.toLocaleDateString("es-ES", { month: "short", year: "numeric" }),
        services: monthServices.length,
        revenue: monthRevenue,
      })
    }

    // Top tipos de servicio
    const serviceTypeNameById = new Map((serviceTypes || []).map((t) => [t.id, t.name]))
    const serviceTypeStats: Record<string, { count: number; revenue: number }> = {}
    for (const service of allServices) {
      const typeName = (service.service_type_id && serviceTypeNameById.get(service.service_type_id)) || "Otros"
      if (!serviceTypeStats[typeName]) serviceTypeStats[typeName] = { count: 0, revenue: 0 }
      serviceTypeStats[typeName].count++
      serviceTypeStats[typeName].revenue += revenueByServiceId.get(service.id) || 0
    }
    const topServices = Object.entries(serviceTypeStats)
      .map(([service_type, data]) => ({ service_type, count: data.count, revenue: data.revenue }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5)

    // Top técnicos
    const technicianStats: Record<string, { completed: number; revenue: number }> = {}
    for (const row of assignmentRows || []) {
      const techId = row.technician_id
      if (!technicianStats[techId]) technicianStats[techId] = { completed: 0, revenue: 0 }
      if (statusByServiceId.get(row.scheduled_service_id) === "completed") technicianStats[techId].completed++
      technicianStats[techId].revenue += revenueByServiceId.get(row.scheduled_service_id) || 0
    }
    const technicianNameById = new Map((techniciansData || []).map((t) => [t.id, t.full_name]))
    const topTechnicians = Object.entries(technicianStats)
      .map(([techId, stats]) => ({
        technician_name: technicianNameById.get(techId) || "Técnico Desconocido",
        services_completed: stats.completed,
        revenue: stats.revenue,
      }))
      .sort((a, b) => b.services_completed - a.services_completed)
      .slice(0, 5)

    return {
      company_id: companyId,
      company_name: company.name,
      total_services: totalServices,
      completed_services: completedServices,
      pending_services: pendingServices,
      cancelled_services: cancelledServices,
      completion_rate: completionRate,
      total_revenue: totalRevenue,
      monthly_revenue: monthlyRevenue,
      average_service_value: averageServiceValue,
      active_technicians: activeTechnicians,
      total_technicians: totalTechnicians,
      monthly_trends: monthlyTrends,
      top_services: topServices,
      top_technicians: topTechnicians,
    }
  } catch (error) {
    console.error("Error getting company metrics:", error)
    return null
  }
}

export async function getAllCompaniesMetrics() {
  try {
    const supabase = await createClient()
    await checkGlobalAdmin(supabase)

    const { data: companies } = await supabase.from("companies").select("id, name").eq("status", "active")
    if (!companies) return []

    const companyIds = companies.map((c) => c.id)
    const [{ data: allServices }, { data: allIncomes }] = await Promise.all([
      supabase.from("scheduled_services").select("id, company_id, status").in("company_id", companyIds),
      supabase.from("financial_incomes").select("company_id, amount, payment_status").in("company_id", companyIds),
    ])

    const servicesByCompany = new Map<string, { total: number; completed: number }>()
    for (const s of allServices || []) {
      const entry = servicesByCompany.get(s.company_id) || { total: 0, completed: 0 }
      entry.total++
      if (s.status === "completed") entry.completed++
      servicesByCompany.set(s.company_id, entry)
    }

    const revenueByCompany = new Map<string, number>()
    for (const inc of allIncomes || []) {
      if (inc.payment_status !== "paid") continue
      revenueByCompany.set(inc.company_id, (revenueByCompany.get(inc.company_id) || 0) + Number(inc.amount || 0))
    }

    const companiesWithMetrics = companies.map((company) => {
      const stats = servicesByCompany.get(company.id) || { total: 0, completed: 0 }
      const completionRate = stats.total > 0 ? (stats.completed / stats.total) * 100 : 0
      return {
        id: company.id,
        name: company.name,
        total_services: stats.total,
        completed_services: stats.completed,
        completion_rate: completionRate,
        total_revenue: revenueByCompany.get(company.id) || 0,
      }
    })

    return companiesWithMetrics.sort((a, b) => b.total_revenue - a.total_revenue)
  } catch (error) {
    console.error("Error getting all companies metrics:", error)
    return []
  }
}
