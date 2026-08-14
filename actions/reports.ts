"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import type {
  CustomReport,
  ScheduledReport,
  ReportHistory,
  SystemMetric,
  ReportFilter,
  ReportMetrics,
  CreateReportData,
  UpdateReportData,
  CreateScheduledReportData,
  UpdateScheduledReportData,
} from "@/types/reports"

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

// Obtener métricas del dashboard de reportes
export async function obtenerMetricasReportes(): Promise<ReportMetrics> {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return {
      totalReports: 0,
      scheduledReports: 0,
      sentToday: 0,
      avgExecutionTime: 0,
    }
  }

  const supabase = await createClient()

  try {
    // Ejecutar consultas en paralelo para mejor performance
    const [{ count: totalReports }, { count: scheduledReports }, { count: sentToday }] = await Promise.all([
      supabase.from("custom_reports").select("*", { count: "exact", head: true }),
      supabase.from("scheduled_reports").select("*", { count: "exact", head: true }).eq("is_active", true),
      supabase
        .from("report_history")
        .select("*", { count: "exact", head: true })
        .gte("sent_at", `${new Date().toISOString().split("T")[0]}T00:00:00Z`)
        .lt("sent_at", `${new Date().toISOString().split("T")[0]}T23:59:59Z`)
        .eq("status", "sent"),
    ])

    return {
      totalReports: totalReports || 0,
      scheduledReports: scheduledReports || 0,
      sentToday: sentToday || 0,
      avgExecutionTime: 2.3, // Simulado por ahora
    }
  } catch (error) {
    console.error("Error al obtener métricas de reportes:", error)
    return {
      totalReports: 0,
      scheduledReports: 0,
      sentToday: 0,
      avgExecutionTime: 0,
    }
  }
}

// Obtener todos los reportes personalizados
export async function obtenerReportesPersonalizados(filtros?: ReportFilter): Promise<CustomReport[]> {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return []
  }

  const supabase = await createClient()

  try {
    let query = supabase.from("custom_reports").select("*").order("created_at", { ascending: false })

    // Aplicar filtros
    if (filtros?.reportType && filtros.reportType !== "all") {
      query = query.eq("report_type", filtros.reportType)
    }

    if (filtros?.dateRange) {
      query = query.gte("created_at", filtros.dateRange.start).lte("created_at", filtros.dateRange.end)
    }

    const { data, error } = await query

    if (error) {
      console.error("Error al obtener reportes:", error)
      return []
    }

    return data || []
  } catch (error) {
    console.error("Error al obtener reportes personalizados:", error)
    return []
  }
}

// Crear un nuevo reporte personalizado
export async function crearReportePersonalizado(
  datos: CreateReportData,
): Promise<{ success: boolean; error?: string; data?: CustomReport }> {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return { success: false, error: authCheck.message }
  }

  const supabase = await createClient()

  try {
    const { data, error } = await supabase
      .from("custom_reports")
      .insert([
        {
          ...datos,
          created_by: authCheck.user!.id,
        },
      ])
      .select()
      .single()

    if (error) {
      console.error("Error al crear reporte:", error)
      return { success: false, error: error.message }
    }

    revalidatePath("/admin/reports")
    return { success: true, data }
  } catch (error) {
    console.error("Error al crear reporte personalizado:", error)
    return { success: false, error: "Error interno del servidor" }
  }
}

// Actualizar un reporte personalizado
export async function actualizarReportePersonalizado(
  datos: UpdateReportData,
): Promise<{ success: boolean; error?: string }> {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return { success: false, error: authCheck.message }
  }

  const supabase = await createClient()

  try {
    const { id, ...updateData } = datos

    const { error } = await supabase.from("custom_reports").update(updateData).eq("id", id)

    if (error) {
      console.error("Error al actualizar reporte:", error)
      return { success: false, error: error.message }
    }

    revalidatePath("/admin/reports")
    return { success: true }
  } catch (error) {
    console.error("Error al actualizar reporte personalizado:", error)
    return { success: false, error: "Error interno del servidor" }
  }
}

// Eliminar un reporte personalizado
export async function eliminarReportePersonalizado(id: string): Promise<{ success: boolean; error?: string }> {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return { success: false, error: authCheck.message }
  }

  const supabase = await createClient()

  try {
    const { error } = await supabase.from("custom_reports").delete().eq("id", id)

    if (error) {
      console.error("Error al eliminar reporte:", error)
      return { success: false, error: error.message }
    }

    revalidatePath("/admin/reports")
    return { success: true }
  } catch (error) {
    console.error("Error al eliminar reporte personalizado:", error)
    return { success: false, error: "Error interno del servidor" }
  }
}

// Obtener reportes programados
export async function obtenerReportesProgramados(): Promise<ScheduledReport[]> {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return []
  }

  const supabase = await createClient()

  try {
    const { data, error } = await supabase
      .from("scheduled_reports")
      .select(`
        *,
        report:custom_reports(*)
      `)
      .order("created_at", { ascending: false })

    if (error) {
      console.error("Error al obtener reportes programados:", error)
      return []
    }

    return data || []
  } catch (error) {
    console.error("Error al obtener reportes programados:", error)
    return []
  }
}

// Crear un reporte programado
export async function crearReporteProgramado(
  datos: CreateScheduledReportData,
): Promise<{ success: boolean; error?: string; data?: ScheduledReport }> {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return { success: false, error: authCheck.message }
  }

  const supabase = await createClient()

  try {
    const { data, error } = await supabase
      .from("scheduled_reports")
      .insert([
        {
          ...datos,
          created_by: authCheck.user!.id,
        },
      ])
      .select()
      .single()

    if (error) {
      console.error("Error al crear reporte programado:", error)
      return { success: false, error: error.message }
    }

    revalidatePath("/admin/reports")
    return { success: true, data }
  } catch (error) {
    console.error("Error al crear reporte programado:", error)
    return { success: false, error: "Error interno del servidor" }
  }
}

// Actualizar un reporte programado
export async function actualizarReporteProgramado(
  datos: UpdateScheduledReportData,
): Promise<{ success: boolean; error?: string }> {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return { success: false, error: authCheck.message }
  }

  const supabase = await createClient()

  try {
    const { id, ...updateData } = datos

    const { error } = await supabase.from("scheduled_reports").update(updateData).eq("id", id)

    if (error) {
      console.error("Error al actualizar reporte programado:", error)
      return { success: false, error: error.message }
    }

    revalidatePath("/admin/reports")
    return { success: true }
  } catch (error) {
    console.error("Error al actualizar reporte programado:", error)
    return { success: false, error: "Error interno del servidor" }
  }
}

// Eliminar un reporte programado
export async function eliminarReporteProgramado(id: string): Promise<{ success: boolean; error?: string }> {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return { success: false, error: authCheck.message }
  }

  const supabase = await createClient()

  try {
    const { error } = await supabase.from("scheduled_reports").delete().eq("id", id)

    if (error) {
      console.error("Error al eliminar reporte programado:", error)
      return { success: false, error: error.message }
    }

    revalidatePath("/admin/reports")
    return { success: true }
  } catch (error) {
    console.error("Error al eliminar reporte programado:", error)
    return { success: false, error: "Error interno del servidor" }
  }
}

// Obtener historial de reportes
export async function obtenerHistorialReportes(limite = 50): Promise<ReportHistory[]> {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return []
  }

  const supabase = await createClient()

  try {
    const { data, error } = await supabase
      .from("report_history")
      .select(`
        *,
        report:custom_reports(*),
        scheduled_report:scheduled_reports(*)
      `)
      .order("sent_at", { ascending: false })
      .limit(limite)

    if (error) {
      console.error("Error al obtener historial de reportes:", error)
      return []
    }

    return data || []
  } catch (error) {
    console.error("Error al obtener historial de reportes:", error)
    return []
  }
}

// Obtener métricas del sistema
export async function obtenerMetricasSistema(
  tipo?: string,
  fechaInicio?: string,
  fechaFin?: string,
): Promise<SystemMetric[]> {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return []
  }

  const supabase = await createClient()

  try {
    let query = supabase.from("system_metrics").select("*").order("calculated_at", { ascending: false })

    if (tipo && tipo !== "all") {
      query = query.eq("metric_type", tipo)
    }

    if (fechaInicio) {
      query = query.gte("period_start", fechaInicio)
    }

    if (fechaFin) {
      query = query.lte("period_end", fechaFin)
    }

    const { data, error } = await query

    if (error) {
      console.error("Error al obtener métricas del sistema:", error)
      return []
    }

    return data || []
  } catch (error) {
    console.error("Error al obtener métricas del sistema:", error)
    return []
  }
}

// Ejecutar un reporte personalizado (REAL - consulta base de datos)
export async function ejecutarReporte(reporteId: string): Promise<{ success: boolean; error?: string; data?: any }> {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return { success: false, error: authCheck.message }
  }

  const supabase = await createClient()

  try {
    // Obtener configuración del reporte
    const { data: reporte, error } = await supabase.from("custom_reports").select("*").eq("id", reporteId).single()

    if (error || !reporte) {
      return { success: false, error: "Reporte no encontrado" }
    }

    const reportType = reporte.report_type
    const startTime = Date.now()

    let reportData: any = {
      reportId: reporteId,
      reportName: reporte.name,
      reportType,
      executedAt: new Date().toISOString(),
      data: [],
      summary: {},
    }

    // Generar datos reales según tipo de reporte
    if (reportType === "financial") {
      // Reporte financiero: ingresos, gastos, margen -- la columna de monto
      // en "expenses" es total_amount, no amount (esa consulta siempre
      // devolvia "columna inexistente" y Gastos totales quedaba en $0).
      const [{ data: incomes }, { data: expenses }] = await Promise.all([
        supabase.from("financial_incomes").select("amount, payment_status, created_at").eq("payment_status", "paid"),
        supabase.from("expenses").select("total_amount, payment_status, created_at").eq("payment_status", "paid"),
      ])

      const totalIngresos = incomes?.reduce((sum, i) => sum + (i.amount || 0), 0) || 0
      const totalGastos = expenses?.reduce((sum, e) => sum + (e.total_amount || 0), 0) || 0
      const margen = totalIngresos - totalGastos
      const margenPorcentaje = totalIngresos > 0 ? ((margen / totalIngresos) * 100).toFixed(1) : "0"

      reportData.data = [
        { concepto: "Ingresos totales", valor: totalIngresos, tipo: "ingreso" },
        { concepto: "Gastos totales", valor: totalGastos, tipo: "gasto" },
        { concepto: "Margen neto", valor: margen, tipo: margen >= 0 ? "positivo" : "negativo" },
        { concepto: "Margen %", valor: `${margenPorcentaje}%`, tipo: "porcentaje" },
      ]
      reportData.summary = {
        totalRecords: reportData.data.length,
        totalIngresos,
        totalGastos,
        margen,
        executionTime: `${((Date.now() - startTime) / 1000).toFixed(2)}s`,
        lastUpdated: new Date().toISOString(),
      }
    } else if (reportType === "services") {
      // Reporte de servicios -- "pending" no es un status real de
      // scheduled_services (los valores reales son scheduled/confirmed/
      // in_progress/pending_validation/completed/cancelled), asi que
      // "Pendientes" siempre mostraba 0.
      const [{ count: totalServices }, { count: completed }, { count: pending }, { count: inProgress }] = await Promise.all([
        supabase.from("scheduled_services").select("*", { count: "exact", head: true }),
        supabase.from("scheduled_services").select("*", { count: "exact", head: true }).eq("status", "completed"),
        supabase.from("scheduled_services").select("*", { count: "exact", head: true }).in("status", ["scheduled", "confirmed"]),
        supabase.from("scheduled_services").select("*", { count: "exact", head: true }).eq("status", "in_progress"),
      ])

      reportData.data = [
        { estado: "Total programados", cantidad: totalServices || 0 },
        { estado: "Completados", cantidad: completed || 0 },
        { estado: "Pendientes", cantidad: pending || 0 },
        { estado: "En progreso", cantidad: inProgress || 0 },
      ]
      reportData.summary = {
        totalRecords: 4,
        tasaCompletacion: totalServices ? (((completed || 0) / totalServices) * 100).toFixed(1) + "%" : "0%",
        executionTime: `${((Date.now() - startTime) / 1000).toFixed(2)}s`,
        lastUpdated: new Date().toISOString(),
      }
    } else if (reportType === "clients") {
      // Reporte de clientes
      const [{ count: totalClients }, { count: totalLocations }] = await Promise.all([
        supabase.from("clients").select("*", { count: "exact", head: true }),
        supabase.from("client_locations").select("*", { count: "exact", head: true }).eq("is_active", true),
      ])

      reportData.data = [
        { metrica: "Clientes registrados", valor: totalClients || 0 },
        { metrica: "Ubicaciones / sedes", valor: totalLocations || 0 },
        { metrica: "Promedio sedes por cliente", valor: totalClients ? ((totalLocations || 0) / totalClients).toFixed(1) : "0" },
      ]
      reportData.summary = {
        totalRecords: reportData.data.length,
        executionTime: `${((Date.now() - startTime) / 1000).toFixed(2)}s`,
        lastUpdated: new Date().toISOString(),
      }
    } else {
      // Reporte genérico: contar registros de tablas principales
      const [{ count: companies }, { count: technicians }, { count: executions }] = await Promise.all([
        supabase.from("companies").select("*", { count: "exact", head: true }).eq("status", "active"),
        supabase.from("user_profiles").select("*", { count: "exact", head: true }).eq("role", "technician").eq("is_active", true),
        supabase.from("service_executions").select("*", { count: "exact", head: true }),
      ])

      reportData.data = [
        { entidad: "Empresas activas", cantidad: companies || 0 },
        { entidad: "Técnicos registrados", cantidad: technicians || 0 },
        { entidad: "Ejecuciones de servicio", cantidad: executions || 0 },
      ]
      reportData.summary = {
        totalRecords: reportData.data.length,
        executionTime: `${((Date.now() - startTime) / 1000).toFixed(2)}s`,
        lastUpdated: new Date().toISOString(),
      }
    }

    return { success: true, data: reportData }
  } catch (error) {
    console.error("Error al ejecutar reporte:", error)
    return { success: false, error: "Error interno del servidor" }
  }
}

// Enviar reporte por email (genera contenido real + registra historial)
export async function enviarReportePorEmail(
  reporteId: string,
  destinatarios: string[],
): Promise<{ success: boolean; error?: string; emailContent?: string }> {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return { success: false, error: authCheck.message }
  }

  const supabase = await createClient()

  try {
    // Obtener datos del reporte para generar contenido real
    const { data: reporte } = await supabase.from("custom_reports").select("*").eq("id", reporteId).single()

    // Ejecutar el reporte para obtener datos reales
    const ejecucion = await ejecutarReporte(reporteId)
    const reportData = ejecucion.success ? ejecucion.data : null

    // Generar contenido HTML del email (resumen real)
    const emailHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #1a1a1a;">Reporte: ${reporte?.name || reporteId}</h2>
        <p style="color: #666;">Tipo: ${reporte?.report_type || "general"}</p>
        <p style="color: #666;">Generado: ${new Date().toLocaleString("es-CL")}</p>
        
        <h3 style="color: #333; margin-top: 24px;">Resumen Ejecutivo</h3>
        <pre style="background: #f5f5f5; padding: 16px; border-radius: 8px; overflow-x: auto; font-size: 13px;">
${reportData ? JSON.stringify(reportData.summary || reportData.data, null, 2) : "No hay datos disponibles"}
        </pre>

        <p style="color: #999; font-size: 12px; margin-top: 32px;">
          Este es un reporte automático generado por VeriPest. 
          Para ver el detalle completo, ingresa al panel de administración.
        </p>
      </div>
    `

    // Registrar en el historial con más detalle
    const { error } = await supabase.from("report_history").insert([
      {
        report_id: reporteId,
        sent_to: destinatarios,
        status: "sent",
        sent_at: new Date().toISOString(),
        metadata: {
          report_name: reporte?.name,
          report_type: reporte?.report_type,
          recipient_count: destinatarios.length,
          generated_at: new Date().toISOString(),
        },
      },
    ])

    if (error) {
      console.error("Error al registrar envío:", error)
      return { success: false, error: error.message }
    }

    revalidatePath("/admin/reports")
    return { success: true, emailContent: emailHtml }
  } catch (error) {
    console.error("Error al enviar reporte por email:", error)
    return { success: false, error: "Error interno del servidor" }
  }
}
