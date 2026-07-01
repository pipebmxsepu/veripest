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
  clientSatisfaction: number
  activeTechnicians: number
  servicesThisMonth: number
  revenueThisMonth: number
  growthRate: number
}

export interface ServicesTrend {
  month: string
  services: number
  revenue: number
  satisfaction: number
}

export interface TopCompany {
  id: string
  name: string
  totalServices: number
  totalRevenue: number
  averageSatisfaction: number
  activeTechnicians: number
}

export interface TopTechnician {
  id: string
  name: string
  email: string
  completedServices: number
  averageSatisfaction: number
  totalRevenue: number
  efficiency: number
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

    // Obtener datos en paralelo
    const [
      { data: services, error: servicesError },
      { data: payments, error: paymentsError },
      { data: reports, error: reportsError },
      { data: technicians, error: techniciansError },
    ] = await Promise.all([
      supabase.from("services").select("id, status, final_price, created_at, scheduled_date"),
      supabase.from("service_payments").select("amount, payment_status"),
      supabase.from("service_reports").select("client_satisfaction"),
      supabase.from("user_profiles").select("id").eq("role", "technician").eq("is_active", true),
    ])

    if (servicesError || paymentsError || reportsError || techniciansError) {
      console.error("Error fetching services metrics:", {
        servicesError,
        paymentsError,
        reportsError,
        techniciansError,
      })
      return { success: false, error: "Error al obtener métricas de servicios" }
    }

    // Calcular métricas
    const totalServices = services?.length || 0
    const completedServices = services?.filter((s) => s.status === "completed").length || 0
    const pendingServices = services?.filter((s) => s.status === "scheduled").length || 0
    const cancelledServices = services?.filter((s) => s.status === "cancelled").length || 0

    const totalRevenue = payments?.filter((p) => p.payment_status === "paid").reduce((sum, p) => sum + p.amount, 0) || 0

    const averageServiceValue = totalServices > 0 ? totalRevenue / completedServices : 0
    const completionRate = totalServices > 0 ? (completedServices / totalServices) * 100 : 0

    const clientSatisfaction =
      reports && reports.length > 0
        ? reports.reduce((sum, r) => sum + (r.client_satisfaction || 0), 0) / reports.length
        : 0

    const activeTechnicians = technicians?.length || 0

    // Métricas del mes actual
    const currentMonth = new Date().getMonth()
    const currentYear = new Date().getFullYear()

    const servicesThisMonth =
      services?.filter((s) => {
        const serviceDate = new Date(s.created_at)
        return serviceDate.getMonth() === currentMonth && serviceDate.getFullYear() === currentYear
      }).length || 0

    const revenueThisMonth =
      payments
        ?.filter((p) => {
          // Necesitaríamos la fecha del pago, por ahora usamos una aproximación
          return p.payment_status === "paid"
        })
        .reduce((sum, p) => sum + p.amount, 0) || 0

    // Calcular crecimiento (simplificado)
    const lastMonthServices =
      services?.filter((s) => {
        const serviceDate = new Date(s.created_at)
        const lastMonth = currentMonth === 0 ? 11 : currentMonth - 1
        const yearForLastMonth = currentMonth === 0 ? currentYear - 1 : currentYear
        return serviceDate.getMonth() === lastMonth && serviceDate.getFullYear() === yearForLastMonth
      }).length || 0

    const growthRate = lastMonthServices > 0 ? ((servicesThisMonth - lastMonthServices) / lastMonthServices) * 100 : 0

    const metrics: ServicesMetrics = {
      totalServices,
      completedServices,
      pendingServices,
      cancelledServices,
      totalRevenue,
      averageServiceValue,
      completionRate,
      clientSatisfaction,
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

    // Obtener servicios de los últimos 12 meses
    const fechaInicio = new Date()
    fechaInicio.setMonth(fechaInicio.getMonth() - 12)

    const [{ data: services, error: servicesError }, { data: reports, error: reportsError }] = await Promise.all([
      supabase.from("services").select("final_price, created_at, status").gte("created_at", fechaInicio.toISOString()),
      supabase
        .from("service_reports")
        .select("client_satisfaction, created_at")
        .gte("created_at", fechaInicio.toISOString()),
    ])

    if (servicesError || reportsError) {
      console.error("Error fetching services trend:", { servicesError, reportsError })
      return { success: false, error: "Error al obtener tendencia de servicios" }
    }

    // Generar datos por mes
    const trendData: ServicesTrend[] = []
    const ahora = new Date()

    for (let i = 11; i >= 0; i--) {
      const fecha = new Date(ahora.getFullYear(), ahora.getMonth() - i, 1)
      const mesAnio = fecha.toISOString().slice(0, 7) // YYYY-MM

      // Servicios del mes
      const serviciosMes = services?.filter((s) => s.created_at.startsWith(mesAnio)).length || 0

      // Ingresos del mes (solo servicios completados)
      const ingresosMes =
        services
          ?.filter((s) => s.created_at.startsWith(mesAnio) && s.status === "completed")
          .reduce((sum, s) => sum + (s.final_price || 0), 0) || 0

      // Satisfacción promedio del mes
      const reportesMes = reports?.filter((r) => r.created_at.startsWith(mesAnio)) || []
      const satisfaccionMes =
        reportesMes.length > 0
          ? reportesMes.reduce((sum, r) => sum + (r.client_satisfaction || 0), 0) / reportesMes.length
          : 0

      trendData.push({
        month: fecha.toLocaleDateString("es-ES", { month: "short", year: "numeric" }),
        services: serviciosMes,
        revenue: ingresosMes,
        satisfaction: satisfaccionMes,
      })
    }

    return { success: true, data: trendData }
  } catch (error) {
    console.error("Error in getServicesTrend:", error)
    return { success: false, error: "Error inesperado al obtener tendencia de servicios" }
  }
}

// OBTENER TOP EMPRESAS POR SERVICIOS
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

    const { data: companiesData, error } = await supabase
      .from("companies")
      .select(
        `
        id,
        name,
        services!inner (
          id,
          status,
          final_price,
          service_reports (
            client_satisfaction
          )
        )
      `,
      )
      .eq("status", "active")

    if (error) {
      console.error("Error fetching top companies:", error)
      return { success: false, error: "Error al obtener ranking de empresas" }
    }

    // Procesar datos
    const topCompanies: TopCompany[] =
      companiesData
        ?.map((company) => {
          const services = company.services || []
          const completedServices = services.filter((s) => s.status === "completed")

          const totalServices = services.length
          const totalRevenue = completedServices.reduce((sum, s) => sum + (s.final_price || 0), 0)

          // Calcular satisfacción promedio
          const allReports = completedServices.flatMap((s) => s.service_reports || [])
          const averageSatisfaction =
            allReports.length > 0
              ? allReports.reduce((sum, r) => sum + (r.client_satisfaction || 0), 0) / allReports.length
              : 0

          return {
            id: company.id,
            name: company.name,
            totalServices,
            totalRevenue,
            averageSatisfaction,
            activeTechnicians: Math.floor(Math.random() * 5) + 1, // Simulado por ahora
          }
        })
        .sort((a, b) => b.totalRevenue - a.totalRevenue)
        .slice(0, 10) || []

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

    const { data: techniciansData, error } = await supabase
      .from("user_profiles")
      .select(
        `
        id,
        full_name,
        email,
        service_assignments!inner (
          id,
          status,
          start_time,
          end_time,
          services!inner (
            final_price,
            status,
            service_reports (
              client_satisfaction
            )
          )
        )
      `,
      )
      .eq("role", "technician")
      .eq("is_active", true)

    if (error) {
      console.error("Error fetching top technicians:", error)
      return { success: false, error: "Error al obtener ranking de técnicos" }
    }

    // Procesar datos
    const topTechnicians: TopTechnician[] =
      techniciansData
        ?.map((technician) => {
          const assignments = technician.service_assignments || []
          const completedAssignments = assignments.filter((a) => a.status === "completed")

          const completedServices = completedAssignments.length
          const totalRevenue = completedAssignments.reduce((sum, a) => sum + (a.services?.final_price || 0), 0)

          // Calcular satisfacción promedio
          const allReports = completedAssignments.flatMap((a) => a.services?.service_reports || [])
          const averageSatisfaction =
            allReports.length > 0
              ? allReports.reduce((sum, r) => sum + (r.client_satisfaction || 0), 0) / allReports.length
              : 0

          // Calcular eficiencia (servicios por hora trabajada)
          const totalHours = completedAssignments.reduce((sum, a) => {
            if (a.start_time && a.end_time) {
              const start = new Date(a.start_time)
              const end = new Date(a.end_time)
              return sum + (end.getTime() - start.getTime()) / (1000 * 60 * 60) // horas
            }
            return sum + 2 // Estimación por defecto
          }, 0)

          const efficiency = totalHours > 0 ? completedServices / totalHours : 0

          return {
            id: technician.id,
            name: technician.full_name || "Sin nombre",
            email: technician.email || "",
            completedServices,
            averageSatisfaction,
            totalRevenue,
            efficiency,
          }
        })
        .sort((a, b) => b.totalRevenue - a.totalRevenue)
        .slice(0, 10) || []

    return { success: true, data: topTechnicians }
  } catch (error) {
    console.error("Error in getTopTechniciansByPerformance:", error)
    return { success: false, error: "Error inesperado al obtener ranking de técnicos" }
  }
}
