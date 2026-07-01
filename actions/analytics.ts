"use server"

import { createClient } from "@/lib/supabase/server"
import type { AnalyticsCompleto, DatosTendencia, RankingEmpresa } from "@/types/analytics"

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

// OBTENER ANALYTICS COMPLETO
export async function obtenerAnalyticsCompleto(): Promise<{
  success: boolean
  data?: AnalyticsCompleto
  error?: string
}> {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return { success: false, error: authCheck.message }
  }

  try {
    const supabase = await createClient()

    // Obtener datos en paralelo para mejor performance
    const [
      { data: companies, error: companiesError },
      { data: subscriptions, error: subscriptionsError },
      { data: invoices, error: invoicesError },
    ] = await Promise.all([
      supabase.from("companies").select("id, name, status, created_at"),
      supabase
        .from("company_subscriptions")
        .select("company_id, monthly_price, yearly_price, status, start_date")
        .eq("status", "active"),
      supabase
        .from("invoices")
        .select("amount, total_amount, status, issue_date, paid_date")
        .gte("issue_date", new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString()),
    ])

    if (companiesError || subscriptionsError || invoicesError) {
      console.error("Error fetching analytics data:", { companiesError, subscriptionsError, invoicesError })
      return { success: false, error: "Error al obtener datos de analytics" }
    }

    // Calcular métricas
    const currentYear = new Date().getFullYear()
    const lastYear = currentYear - 1
    const currentMonth = new Date().getMonth()

    // Ingresos mensuales
    const currentMonthInvoices = invoices?.filter((inv) => {
      const invoiceDate = new Date(inv.issue_date)
      return (
        invoiceDate.getFullYear() === currentYear && invoiceDate.getMonth() === currentMonth && inv.status === "paid"
      )
    })

    const lastMonthInvoices = invoices?.filter((inv) => {
      const invoiceDate = new Date(inv.issue_date)
      const lastMonth = currentMonth === 0 ? 11 : currentMonth - 1
      const yearForLastMonth = currentMonth === 0 ? currentYear - 1 : currentYear
      return (
        invoiceDate.getFullYear() === yearForLastMonth && invoiceDate.getMonth() === lastMonth && inv.status === "paid"
      )
    })

    const ingresosMensualesActual = currentMonthInvoices?.reduce((sum, inv) => sum + inv.total_amount, 0) || 0
    const ingresosMensualesAnterior = lastMonthInvoices?.reduce((sum, inv) => sum + inv.total_amount, 0) || 0

    const crecimientoMensual =
      ingresosMensualesAnterior > 0
        ? ((ingresosMensualesActual - ingresosMensualesAnterior) / ingresosMensualesAnterior) * 100
        : 0

    // Ingresos anuales
    const ingresosAnoActual =
      invoices
        ?.filter((inv) => new Date(inv.issue_date).getFullYear() === currentYear && inv.status === "paid")
        .reduce((sum, inv) => sum + inv.total_amount, 0) || 0

    const ingresosAnoAnterior =
      invoices
        ?.filter((inv) => new Date(inv.issue_date).getFullYear() === lastYear && inv.status === "paid")
        .reduce((sum, inv) => sum + inv.total_amount, 0) || 0

    const crecimientoAnual =
      ingresosAnoAnterior > 0 ? ((ingresosAnoActual - ingresosAnoAnterior) / ingresosAnoAnterior) * 100 : 0

    // Valor promedio mensual y anual
    const valorPromedioMensual = subscriptions?.reduce((sum, sub) => sum + sub.monthly_price, 0) || 0
    const valorPromedioAnual = subscriptions?.reduce((sum, sub) => sum + (sub.yearly_price || 0), 0) || 0

    // Métricas de empresas
    const totalEmpresas = companies?.length || 0
    const empresasActivas = companies?.filter((c) => c.status === "active").length || 0
    const empresasPrueba = companies?.filter((c) => c.status === "trial").length || 0

    // Nuevas empresas este mes
    const nuevasEsteMes =
      companies?.filter((c) => {
        const createdDate = new Date(c.created_at)
        return createdDate.getFullYear() === currentYear && createdDate.getMonth() === currentMonth
      }).length || 0

    // Empresas canceladas este mes (simulado por ahora)
    const canceladasEsteMes = 0

    // Tasa de cancelación
    const tasaCancelacion = totalEmpresas > 0 ? (canceladasEsteMes / totalEmpresas) * 100 : 0

    const analyticsData: AnalyticsCompleto = {
      finanzas: {
        ingresosMensuales: {
          actual: ingresosMensualesActual,
          anterior: ingresosMensualesAnterior,
          crecimiento: crecimientoMensual,
        },
        ingresosAnuales: {
          actual: ingresosAnoActual,
          anterior: ingresosAnoAnterior,
          crecimiento: crecimientoAnual,
        },
        valorPromedioMensual,
        valorPromedioAnual,
      },
      empresas: {
        total: totalEmpresas,
        activas: empresasActivas,
        prueba: empresasPrueba,
        nuevasEsteMes,
        canceladasEsteMes,
        tasaCancelacion,
      },
      ultimaActualizacion: new Date().toISOString(),
    }

    return { success: true, data: analyticsData }
  } catch (error) {
    console.error("Error in obtenerAnalyticsCompleto:", error)
    return { success: false, error: "Error inesperado al obtener analytics" }
  }
}

// OBTENER TENDENCIA MENSUAL
export async function obtenerTendenciaMensual(): Promise<{
  success: boolean
  data?: DatosTendencia[]
  error?: string
}> {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return { success: false, error: authCheck.message }
  }

  try {
    const supabase = await createClient()

    // Obtener datos de los últimos 12 meses
    const fechaInicio = new Date()
    fechaInicio.setMonth(fechaInicio.getMonth() - 12)

    const [{ data: invoices, error: invoicesError }, { data: companies, error: companiesError }] = await Promise.all([
      supabase
        .from("invoices")
        .select("total_amount, issue_date, status")
        .gte("issue_date", fechaInicio.toISOString())
        .eq("status", "paid"),
      supabase.from("companies").select("created_at, status").gte("created_at", fechaInicio.toISOString()),
    ])

    if (invoicesError || companiesError) {
      console.error("Error fetching trend data:", { invoicesError, companiesError })
      return { success: false, error: "Error al obtener datos de tendencia" }
    }

    // Generar datos por mes
    const tendenciaData: DatosTendencia[] = []
    const ahora = new Date()

    for (let i = 11; i >= 0; i--) {
      const fecha = new Date(ahora.getFullYear(), ahora.getMonth() - i, 1)
      const mesAnio = fecha.toISOString().slice(0, 7) // YYYY-MM

      // Ingresos del mes
      const ingresosMes =
        invoices?.filter((inv) => inv.issue_date.startsWith(mesAnio)).reduce((sum, inv) => sum + inv.total_amount, 0) ||
        0

      // Empresas activas al final del mes
      const empresasActivasMes =
        companies?.filter((comp) => {
          const createdDate = new Date(comp.created_at)
          return createdDate <= fecha && comp.status === "active"
        }).length || 0

      tendenciaData.push({
        mes: fecha.toLocaleDateString("es-ES", { month: "short", year: "numeric" }),
        ingresos: ingresosMes,
        empresasActivas: empresasActivasMes,
      })
    }

    return { success: true, data: tendenciaData }
  } catch (error) {
    console.error("Error in obtenerTendenciaMensual:", error)
    return { success: false, error: "Error inesperado al obtener tendencia mensual" }
  }
}

// OBTENER RANKING DE EMPRESAS
export async function obtenerRankingEmpresas(): Promise<{
  success: boolean
  data?: RankingEmpresa[]
  error?: string
}> {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return { success: false, error: authCheck.message }
  }

  try {
    const supabase = await createClient()

    // Obtener empresas con sus suscripciones
    const { data: empresasConSuscripciones, error } = await supabase
      .from("companies")
      .select(
        `
        id,
        name,
        status,
        created_at,
        company_subscriptions!inner (
          monthly_price,
          status
        )
      `,
      )
      .eq("company_subscriptions.status", "active")
      .order("company_subscriptions.monthly_price", { ascending: false })

    if (error) {
      console.error("Error fetching company ranking:", error)
      return { success: false, error: "Error al obtener ranking de empresas" }
    }

    // Transformar datos
    const ranking: RankingEmpresa[] =
      empresasConSuscripciones?.map((empresa) => ({
        id: empresa.id,
        nombre: empresa.name,
        estado: empresa.status as "activa" | "prueba" | "inactiva",
        plan: "Plan Estándar", // Por ahora simulado
        ingresoMensual: empresa.company_subscriptions[0]?.monthly_price || 0,
        tecnicosActivos: Math.floor(Math.random() * 10) + 1, // Simulado
        serviciosRealizados: Math.floor(Math.random() * 50) + 10, // Simulado
        ultimaActividad: new Date().toISOString(),
      })) || []

    return { success: true, data: ranking }
  } catch (error) {
    console.error("Error in obtenerRankingEmpresas:", error)
    return { success: false, error: "Error inesperado al obtener ranking de empresas" }
  }
}
