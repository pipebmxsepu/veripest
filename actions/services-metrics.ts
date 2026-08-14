"use server"

import { createClient } from "@/lib/supabase/server"

// Función auxiliar para verificar permisos de admin global
async function checkGlobalAdminRole() {
  try {
    const supabase = await createClient()

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    if (userError || !user) {
      return { success: false, message: "Usuario no autenticado" }
    }

    const { data: profile, error: profileError } = await supabase
      .from("user_profiles")
      .select("role")
      .eq("id", user.id)
      .single()

    if (profileError || !profile || profile.role !== "global_admin") {
      return { success: false, message: "No tienes permisos para realizar esta acción." }
    }

    return { success: true, user }
  } catch (error) {
    console.error("Error checking admin role:", error)
    return { success: false, message: "Error interno del servidor." }
  }
}

// Interfaces para las métricas de servicios
export interface ServicesMetrics {
  totalServices: number
  completedServices: number
  pendingServices: number
  cancelledServices: number
  totalRevenue: number
  averageServiceValue: number
  completionRate: number
  activeCompanies: number
  activeTechnicians: number
  servicesThisMonth: number
  revenueThisMonth: number
  growthRate: number
}

export interface ServicesTrend {
  month: string
  services: number
  revenue: number
}

export interface TopCompany {
  id: string
  name: string
  totalServices: number
  totalRevenue: number
  activeTechnicians: number
}

export interface TopTechnician {
  id: string
  name: string
  companyName: string
  completedServices: number
  totalServices: number
  totalRevenue: number
}

// OBTENER MÉTRICAS GENERALES DE SERVICIOS
export async function getServicesMetrics(): Promise<{
  success: boolean
  data?: ServicesMetrics
  error?: string
}> {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return { success: false, error: authCheck.message }
  }

  try {
    const supabase = await createClient()

    // "services", "service_payments" y "service_reports" son de un esquema
    // anterior y ya no existen -- las tablas reales son scheduled_services
    // (servicios) y financial_incomes (ingresos efectivamente cobrados).
    const [
      { data: services, error: servicesError },
      { data: incomes, error: incomesError },
      { data: technicians, error: techniciansError },
      { data: companies, error: companiesError },
    ] = await Promise.all([
      supabase.from("scheduled_services").select("id, status, created_at"),
      supabase.from("financial_incomes").select("amount, payment_status, payment_date"),
      supabase.from("user_profiles").select("id").eq("role", "technician").eq("is_active", true),
      supabase.from("companies").select("id, status"),
    ])

    if (servicesError || incomesError || techniciansError || companiesError) {
      console.error("Error fetching services metrics:", {
        servicesError,
        incomesError,
        techniciansError,
        companiesError,
      })
      return { success: false, error: "Error al obtener métricas de servicios" }
    }

    const allServices = services || []
    const totalServices = allServices.length
    const completedServices = allServices.filter((s) => s.status === "completed").length
    const pendingServices = allServices.filter((s) => s.status === "scheduled" || s.status === "confirmed").length
    const cancelledServices = allServices.filter((s) => s.status === "cancelled").length

    const paidIncomes = (incomes || []).filter((i) => i.payment_status === "paid")
    const totalRevenue = paidIncomes.reduce((sum, i) => sum + Number(i.amount || 0), 0)

    const averageServiceValue = completedServices > 0 ? totalRevenue / completedServices : 0
    const completionRate = totalServices > 0 ? (completedServices / totalServices) * 100 : 0

    const activeCompanies = (companies || []).filter((c) => c.status === "active").length
    const activeTechnicians = technicians?.length || 0

    const now = new Date()
    const currentMonth = now.getMonth()
    const currentYear = now.getFullYear()

    const servicesThisMonth = allServices.filter((s) => {
      const serviceDate = new Date(s.created_at)
      return serviceDate.getMonth() === currentMonth && serviceDate.getFullYear() === currentYear
    }).length

    const revenueThisMonth = paidIncomes
      .filter((i) => {
        if (!i.payment_date) return false
        const paymentDate = new Date(i.payment_date)
        return paymentDate.getMonth() === currentMonth && paymentDate.getFullYear() === currentYear
      })
      .reduce((sum, i) => sum + Number(i.amount || 0), 0)

    const lastMonth = currentMonth === 0 ? 11 : currentMonth - 1
    const yearForLastMonth = currentMonth === 0 ? currentYear - 1 : currentYear
    const lastMonthServices = allServices.filter((s) => {
      const serviceDate = new Date(s.created_at)
      return serviceDate.getMonth() === lastMonth && serviceDate.getFullYear() === yearForLastMonth
    }).length

    const growthRate = lastMonthServices > 0 ? ((servicesThisMonth - lastMonthServices) / lastMonthServices) * 100 : 0

    const metrics: ServicesMetrics = {
      totalServices,
      completedServices,
      pendingServices,
      cancelledServices,
      totalRevenue,
      averageServiceValue,
      completionRate,
      activeCompanies,
      activeTechnicians,
      servicesThisMonth,
      revenueThisMonth,
      growthRate,
    }

    return { success: true, data: metrics }
  } catch (error) {
    console.error("Error in getServicesMetrics:", error)
    return { success: false, error: "Error inesperado al obtener métricas de servicios" }
  }
}

// OBTENER TENDENCIA DE SERVICIOS (ÚLTIMOS 12 MESES)
export async function getServicesTrend(): Promise<{
  success: boolean
  data?: ServicesTrend[]
  error?: string
}> {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return { success: false, error: authCheck.message }
  }

  try {
    const supabase = await createClient()

    const fechaInicio = new Date()
    fechaInicio.setMonth(fechaInicio.getMonth() - 12)

    const [{ data: services, error: servicesError }, { data: incomes, error: incomesError }] = await Promise.all([
      supabase
        .from("scheduled_services")
        .select("id, created_at, status")
        .gte("created_at", fechaInicio.toISOString()),
      supabase
        .from("financial_incomes")
        .select("amount, payment_status, payment_date")
        .eq("payment_status", "paid")
        .gte("payment_date", fechaInicio.toISOString().split("T")[0]),
    ])

    if (servicesError || incomesError) {
      console.error("Error fetching services trend:", { servicesError, incomesError })
      return { success: false, error: "Error al obtener tendencia de servicios" }
    }

    const trendData: ServicesTrend[] = []
    const ahora = new Date()

    for (let i = 11; i >= 0; i--) {
      const fecha = new Date(ahora.getFullYear(), ahora.getMonth() - i, 1)
      const mesAnio = fecha.toISOString().slice(0, 7) // YYYY-MM

      const serviciosMes = services?.filter((s) => s.created_at.startsWith(mesAnio)).length || 0

      const ingresosMes =
        incomes?.filter((inc) => inc.payment_date?.startsWith(mesAnio)).reduce((sum, inc) => sum + Number(inc.amount || 0), 0) || 0

      trendData.push({
        month: fecha.toLocaleDateString("es-ES", { month: "short", year: "numeric" }),
        services: serviciosMes,
        revenue: ingresosMes,
      })
    }

    return { success: true, data: trendData }
  } catch (error) {
    console.error("Error in getServicesTrend:", error)
    return { success: false, error: "Error inesperado al obtener tendencia de servicios" }
  }
}

// OBTENER TOP EMPRESAS POR INGRESOS
export async function getTopCompaniesByServices(): Promise<{
  success: boolean
  data?: TopCompany[]
  error?: string
}> {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return { success: false, error: authCheck.message }
  }

  try {
    const supabase = await createClient()

    const [
      { data: companies, error: companiesError },
      { data: services, error: servicesError },
      { data: incomes, error: incomesError },
      { data: technicians, error: techniciansError },
    ] = await Promise.all([
      supabase.from("companies").select("id, name").eq("status", "active"),
      supabase.from("scheduled_services").select("id, company_id"),
      supabase.from("financial_incomes").select("company_id, amount, payment_status"),
      supabase.from("user_profiles").select("id, company_id").eq("role", "technician").eq("is_active", true),
    ])

    if (companiesError || servicesError || incomesError || techniciansError) {
      console.error("Error fetching top companies:", { companiesError, servicesError, incomesError, techniciansError })
      return { success: false, error: "Error al obtener ranking de empresas" }
    }

    const servicesByCompany = new Map<string, number>()
    for (const s of services || []) {
      servicesByCompany.set(s.company_id, (servicesByCompany.get(s.company_id) || 0) + 1)
    }

    const revenueByCompany = new Map<string, number>()
    for (const inc of incomes || []) {
      if (inc.payment_status !== "paid") continue
      revenueByCompany.set(inc.company_id, (revenueByCompany.get(inc.company_id) || 0) + Number(inc.amount || 0))
    }

    const techniciansByCompany = new Map<string, number>()
    for (const t of technicians || []) {
      techniciansByCompany.set(t.company_id, (techniciansByCompany.get(t.company_id) || 0) + 1)
    }

    const topCompanies: TopCompany[] = (companies || [])
      .map((company) => ({
        id: company.id,
        name: company.name,
        totalServices: servicesByCompany.get(company.id) || 0,
        totalRevenue: revenueByCompany.get(company.id) || 0,
        activeTechnicians: techniciansByCompany.get(company.id) || 0,
      }))
      .sort((a, b) => b.totalRevenue - a.totalRevenue)
      .slice(0, 10)

    return { success: true, data: topCompanies }
  } catch (error) {
    console.error("Error in getTopCompaniesByServices:", error)
    return { success: false, error: "Error inesperado al obtener ranking de empresas" }
  }
}

// OBTENER TOP TÉCNICOS POR PERFORMANCE
export async function getTopTechniciansByPerformance(): Promise<{
  success: boolean
  data?: TopTechnician[]
  error?: string
}> {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return { success: false, error: authCheck.message }
  }

  try {
    const supabase = await createClient()

    const [
      { data: technicians, error: techniciansError },
      { data: companies, error: companiesError },
      { data: services, error: servicesError },
      { data: incomes, error: incomesError },
    ] = await Promise.all([
      supabase
        .from("user_profiles")
        .select("id, full_name, company_id")
        .eq("role", "technician")
        .eq("is_active", true),
      supabase.from("companies").select("id, name"),
      supabase.from("scheduled_services").select("id, technician_id, status"),
      supabase.from("financial_incomes").select("work_order_id, amount, payment_status"),
    ])

    if (techniciansError || companiesError || servicesError || incomesError) {
      console.error("Error fetching top technicians:", { techniciansError, companiesError, servicesError, incomesError })
      return { success: false, error: "Error al obtener ranking de técnicos" }
    }

    const companyNameById = new Map((companies || []).map((c) => [c.id, c.name]))

    const revenueByServiceId = new Map<string, number>()
    for (const inc of incomes || []) {
      if (inc.payment_status !== "paid" || !inc.work_order_id) continue
      revenueByServiceId.set(inc.work_order_id, (revenueByServiceId.get(inc.work_order_id) || 0) + Number(inc.amount || 0))
    }

    const statsByTechnician = new Map<string, { total: number; completed: number; revenue: number }>()
    for (const service of services || []) {
      if (!service.technician_id) continue
      const stats = statsByTechnician.get(service.technician_id) || { total: 0, completed: 0, revenue: 0 }
      stats.total++
      if (service.status === "completed") stats.completed++
      stats.revenue += revenueByServiceId.get(service.id) || 0
      statsByTechnician.set(service.technician_id, stats)
    }

    const topTechnicians: TopTechnician[] = (technicians || [])
      .map((tech) => {
        const stats = statsByTechnician.get(tech.id) || { total: 0, completed: 0, revenue: 0 }
        return {
          id: tech.id,
          name: tech.full_name || "Sin nombre",
          companyName: companyNameById.get(tech.company_id) || "—",
          completedServices: stats.completed,
          totalServices: stats.total,
          totalRevenue: stats.revenue,
        }
      })
      .sort((a, b) => b.totalRevenue - a.totalRevenue)
      .slice(0, 10)

    return { success: true, data: topTechnicians }
  } catch (error) {
    console.error("Error in getTopTechniciansByPerformance:", error)
    return { success: false, error: "Error inesperado al obtener ranking de técnicos" }
  }
}
