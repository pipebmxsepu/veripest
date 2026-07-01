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

  // Métricas financieras
  total_revenue: number
  monthly_revenue: number
  average_service_value: number

  // Métricas de satisfacción
  average_rating: number
  total_ratings: number

  // Métricas de técnicos
  active_technicians: number
  total_technicians: number

  // Tendencias mensuales
  monthly_trends: {
    month: string
    services: number
    revenue: number
    satisfaction: number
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
    average_rating: number
  }[]
}

export async function getCompanyMetrics(companyId: string): Promise<CompanyMetrics | null> {
  try {
    const supabase = await createClient()

    // Verificar permisos
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()
    if (userError || !user) {
      throw new Error("Usuario no autenticado")
    }

    const { data: profile } = await supabase.from("user_profiles").select("role, company_id").eq("id", user.id).single()

    if (!profile || profile.role !== "global_admin") {
      throw new Error("Sin permisos para ver métricas de empresa")
    }

    // Obtener información básica de la empresa
    const { data: company } = await supabase.from("companies").select("id, name").eq("id", companyId).single()

    if (!company) {
      return null
    }

    // Métricas de servicios
    const { data: servicesData } = await supabase
      .from("services")
      .select(`
        id,
        status,
        service_cost,
        created_at,
        service_type,
        technician_id,
        client_satisfaction_rating
      `)
      .eq("company_id", companyId)

    const totalServices = servicesData?.length || 0
    const completedServices = servicesData?.filter((s) => s.status === "completed").length || 0
    const pendingServices =
      servicesData?.filter((s) => s.status === "scheduled" || s.status === "in_progress").length || 0
    const cancelledServices = servicesData?.filter((s) => s.status === "cancelled").length || 0
    const completionRate = totalServices > 0 ? (completedServices / totalServices) * 100 : 0

    // Métricas financieras
    const completedServicesData = servicesData?.filter((s) => s.status === "completed") || []
    const totalRevenue = completedServicesData.reduce((sum, s) => sum + (s.service_cost || 0), 0)
    const averageServiceValue = completedServicesData.length > 0 ? totalRevenue / completedServicesData.length : 0

    // Revenue mensual (últimos 30 días)
    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
    const monthlyRevenue = completedServicesData
      .filter((s) => new Date(s.created_at) >= thirtyDaysAgo)
      .reduce((sum, s) => sum + (s.service_cost || 0), 0)

    // Métricas de satisfacción
    const ratingsData = servicesData?.filter((s) => s.client_satisfaction_rating !== null) || []
    const averageRating =
      ratingsData.length > 0
        ? ratingsData.reduce((sum, s) => sum + (s.client_satisfaction_rating || 0), 0) / ratingsData.length
        : 0
    const totalRatings = ratingsData.length

    // Métricas de técnicos
    const { data: techniciansData } = await supabase
      .from("user_profiles")
      .select("id, full_name, is_active")
      .eq("company_id", companyId)
      .eq("role", "technician")

    const totalTechnicians = techniciansData?.length || 0
    const activeTechnicians = techniciansData?.filter((t) => t.is_active === true).length || 0

    // Tendencias mensuales (últimos 6 meses)
    const monthlyTrends = []
    for (let i = 5; i >= 0; i--) {
      const date = new Date()
      date.setMonth(date.getMonth() - i)
      const monthStart = new Date(date.getFullYear(), date.getMonth(), 1)
      const monthEnd = new Date(date.getFullYear(), date.getMonth() + 1, 0)

      const monthServices =
        servicesData?.filter((s) => {
          const serviceDate = new Date(s.created_at)
          return serviceDate >= monthStart && serviceDate <= monthEnd
        }) || []

      const monthCompletedServices = monthServices.filter((s) => s.status === "completed")
      const monthRevenue = monthCompletedServices.reduce((sum, s) => sum + (s.service_cost || 0), 0)
      const monthRatings = monthServices.filter((s) => s.client_satisfaction_rating !== null)
      const monthSatisfaction =
        monthRatings.length > 0
          ? monthRatings.reduce((sum, s) => sum + (s.client_satisfaction_rating || 0), 0) / monthRatings.length
          : 0

      monthlyTrends.push({
        month: date.toLocaleDateString("es-ES", { month: "short", year: "numeric" }),
        services: monthServices.length,
        revenue: monthRevenue,
        satisfaction: monthSatisfaction,
      })
    }

    // Top servicios
    const serviceTypes =
      servicesData?.reduce(
        (acc, service) => {
          const type = service.service_type || "Otros"
          if (!acc[type]) {
            acc[type] = { count: 0, revenue: 0 }
          }
          acc[type].count++
          if (service.status === "completed") {
            acc[type].revenue += service.service_cost || 0
          }
          return acc
        },
        {} as Record<string, { count: number; revenue: number }>,
      ) || {}

    const topServices = Object.entries(serviceTypes)
      .map(([service_type, data]) => ({
        service_type,
        count: data.count,
        revenue: data.revenue,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5)

    // Top técnicos
    const technicianStats =
      servicesData?.reduce(
        (acc, service) => {
          if (!service.technician_id) return acc

          if (!acc[service.technician_id]) {
            acc[service.technician_id] = {
              services_completed: 0,
              ratings: [],
            }
          }

          if (service.status === "completed") {
            acc[service.technician_id].services_completed++
          }

          if (service.client_satisfaction_rating !== null) {
            acc[service.technician_id].ratings.push(service.client_satisfaction_rating)
          }

          return acc
        },
        {} as Record<string, { services_completed: number; ratings: number[] }>,
      ) || {}

    const topTechnicians = await Promise.all(
      Object.entries(technicianStats).map(async ([techId, stats]) => {
        const { data: tech } = await supabase.from("user_profiles").select("full_name").eq("id", techId).single()

        const averageRating =
          stats.ratings.length > 0 ? stats.ratings.reduce((sum, r) => sum + r, 0) / stats.ratings.length : 0

        return {
          technician_name: tech?.full_name || "Técnico Desconocido",
          services_completed: stats.services_completed,
          average_rating: averageRating,
        }
      }),
    )

    const sortedTopTechnicians = topTechnicians.sort((a, b) => b.services_completed - a.services_completed).slice(0, 5)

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
      average_rating: averageRating,
      total_ratings: totalRatings,
      active_technicians: activeTechnicians,
      total_technicians: totalTechnicians,
      monthly_trends: monthlyTrends,
      top_services: topServices,
      top_technicians: sortedTopTechnicians,
    }
  } catch (error) {
    console.error("Error getting company metrics:", error)
    return null
  }
}

export async function getAllCompaniesMetrics() {
  try {
    const supabase = await createClient()

    // Verificar permisos
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()
    if (userError || !user) {
      throw new Error("Usuario no autenticado")
    }

    const { data: profile } = await supabase.from("user_profiles").select("role, company_id").eq("id", user.id).single()

    if (!profile || profile.role !== "global_admin") {
      throw new Error("Sin permisos para ver métricas")
    }

    // Obtener todas las empresas
    const { data: companies } = await supabase.from("companies").select("id, name").eq("status", "active")

    if (!companies) {
      return []
    }

    // Obtener métricas básicas para cada empresa
    const companiesWithMetrics = await Promise.all(
      companies.map(async (company) => {
        const { data: servicesData } = await supabase
          .from("services")
          .select("id, status, service_cost, client_satisfaction_rating")
          .eq("company_id", company.id)

        const totalServices = servicesData?.length || 0
        const completedServices = servicesData?.filter((s) => s.status === "completed").length || 0
        const completionRate = totalServices > 0 ? (completedServices / totalServices) * 100 : 0

        const completedServicesData = servicesData?.filter((s) => s.status === "completed") || []
        const totalRevenue = completedServicesData.reduce((sum, s) => sum + (s.service_cost || 0), 0)

        const ratingsData = servicesData?.filter((s) => s.client_satisfaction_rating !== null) || []
        const averageRating =
          ratingsData.length > 0
            ? ratingsData.reduce((sum, s) => sum + (s.client_satisfaction_rating || 0), 0) / ratingsData.length
            : 0

        return {
          id: company.id,
          name: company.name,
          total_services: totalServices,
          completed_services: completedServices,
          completion_rate: completionRate,
          total_revenue: totalRevenue,
          average_rating: averageRating,
        }
      }),
    )

    return companiesWithMetrics.sort((a, b) => b.total_revenue - a.total_revenue)
  } catch (error) {
    console.error("Error getting all companies metrics:", error)
    return []
  }
}
