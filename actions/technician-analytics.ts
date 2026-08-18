"use server"

import { createClient } from "@/lib/supabase/server"

async function assertTechnicianAccess(supabase: Awaited<ReturnType<typeof createClient>>, technicianId: string) {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return false

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id, role")
    .eq("id", user.id)
    .single()

  if (!profile?.company_id) return false

  const { data: technician } = await supabase
    .from("user_profiles")
    .select("id")
    .eq("id", technicianId)
    .eq("company_id", profile.company_id)
    .single()

  return !!technician
}

export async function getTechnicianServiceHistory(technicianId: string, limit = 20) {
  const supabase = await createClient()

  if (!(await assertTechnicianAccess(supabase, technicianId))) {
    return { success: false, error: "No autorizado" }
  }

  const { data, error } = await supabase
    .from("service_execution")
    .select(
      `
      *,
      scheduled_services (
        id,
        scheduled_date,
        service_types,
        location:client_locations (
          name,
          client:clients (
            name
          )
        )
      )
    `,
    )
    .eq("technician_id", technicianId)
    .order("completed_at", { ascending: false })
    .limit(limit)

  if (error) {
    return { success: false, error: error.message }
  }

  return { success: true, data: data || [] }
}

export async function getTechnicianEfficiencyMetrics(technicianId: string) {
  const supabase = await createClient()

  if (!(await assertTechnicianAccess(supabase, technicianId))) {
    return { success: false, error: "No autorizado" }
  }

  const { data: services, error } = await supabase
    .from("service_execution")
    .select(
      `
      id,
      started_at,
      completed_at,
      scheduled_services (
        id,
        scheduled_date
      )
    `,
    )
    .eq("technician_id", technicianId)
    .eq("status", "completed")
    .not("started_at", "is", null)
    .not("completed_at", "is", null)

  if (error) {
    return { success: false, error: error.message }
  }

  if (!services || services.length === 0) {
    return {
      success: true,
      data: {
        totalServices: 0,
        averageTimeMinutes: 0,
        onTimePercentage: 0,
        punctualityScore: 0,
      },
    }
  }

  // Calcular tiempo promedio de servicio
  const serviceTimes = services
    .filter((s) => s.started_at && s.completed_at)
    .map((s) => {
      const start = new Date(s.started_at).getTime()
      const end = new Date(s.completed_at).getTime()
      return (end - start) / (1000 * 60) // minutos
    })

  const averageTimeMinutes = serviceTimes.length > 0 ? serviceTimes.reduce((a, b) => a + b, 0) / serviceTimes.length : 0

  // Calcular puntualidad (servicios iniciados dentro de 1 hora de la fecha programada)
  const onTimeServices = services.filter((s) => {
    if (!s.started_at || !s.scheduled_services?.scheduled_date) return false
    const scheduled = new Date(s.scheduled_services.scheduled_date).getTime()
    const actual = new Date(s.started_at).getTime()
    const diffHours = Math.abs(actual - scheduled) / (1000 * 60 * 60)
    return diffHours <= 1 // Dentro de 1 hora
  }).length

  const onTimePercentage = (onTimeServices / services.length) * 100
  const punctualityScore = Math.min(10, (onTimePercentage / 10).toFixed(1))

  return {
    success: true,
    data: {
      totalServices: services.length,
      averageTimeMinutes: Math.round(averageTimeMinutes),
      onTimePercentage: Math.round(onTimePercentage),
      punctualityScore: Number(punctualityScore),
    },
  }
}

export async function getTechnicianProfitabilityMetrics(technicianId: string) {
  const supabase = await createClient()

  if (!(await assertTechnicianAccess(supabase, technicianId))) {
    return { success: false, error: "No autorizado" }
  }

  // Obtener servicios completados con sus ingresos
  const { data: services, error } = await supabase
    .from("service_execution")
    .select(
      `
      id,
      scheduled_service_id,
      completed_at
    `,
    )
    .eq("technician_id", technicianId)
    .eq("status", "completed")

  if (error) {
    return { success: false, error: error.message }
  }

  if (!services || services.length === 0) {
    return {
      success: true,
      data: {
        totalRevenue: 0,
        totalCosts: 0,
        grossProfit: 0,
        profitMargin: 0,
        averageRevenuePerService: 0,
      },
    }
  }

  // Obtener costos de productos usados
  const { data: productUsage, error: usageError } = await supabase
    .from("service_product_usage")
    .select(
      `
      quantity_used,
      inventory_products (
        unit_cost
      )
    `,
    )
    .in(
      "service_execution_id",
      services.map((s) => s.id),
    )

  const totalCosts =
    productUsage?.reduce((sum, usage) => {
      const cost = (usage.inventory_products?.unit_cost || 0) * usage.quantity_used
      return sum + cost
    }, 0) || 0

  // Obtener ingresos de facturas relacionadas
  const { data: invoices, error: invoicesError } = await supabase
    .from("service_invoices")
    .select("total_amount")
    .in(
      "service_id",
      services.map((s) => s.scheduled_service_id),
    )

  const totalRevenue = invoices?.reduce((sum, inv) => sum + inv.total_amount, 0) || 0

  const grossProfit = totalRevenue - totalCosts
  const profitMargin = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0
  const averageRevenuePerService = services.length > 0 ? totalRevenue / services.length : 0

  return {
    success: true,
    data: {
      totalRevenue: Math.round(totalRevenue),
      totalCosts: Math.round(totalCosts),
      grossProfit: Math.round(grossProfit),
      profitMargin: Math.round(profitMargin * 10) / 10,
      averageRevenuePerService: Math.round(averageRevenuePerService),
    },
  }
}

export async function getTechnicianProductivityTrend(technicianId: string, months = 6) {
  const supabase = await createClient()

  if (!(await assertTechnicianAccess(supabase, technicianId))) {
    return { success: false, error: "No autorizado" }
  }

  const startDate = new Date()
  startDate.setMonth(startDate.getMonth() - months)

  const { data, error } = await supabase
    .from("service_execution")
    .select("completed_at, status")
    .eq("technician_id", technicianId)
    .gte("completed_at", startDate.toISOString())
    .order("completed_at", { ascending: true })

  if (error) {
    return { success: false, error: error.message }
  }

  // Agrupar por mes
  const monthlyData: Record<string, { completed: number; total: number }> = {}

  data?.forEach((service) => {
    const month = new Date(service.completed_at || service.created_at).toISOString().slice(0, 7) // YYYY-MM
    if (!monthlyData[month]) {
      monthlyData[month] = { completed: 0, total: 0 }
    }
    monthlyData[month].total++
    if (service.status === "completed") {
      monthlyData[month].completed++
    }
  })

  const trend = Object.entries(monthlyData).map(([month, data]) => ({
    month,
    completed: data.completed,
    total: data.total,
    completionRate: (data.completed / data.total) * 100,
  }))

  return { success: true, data: trend }
}
