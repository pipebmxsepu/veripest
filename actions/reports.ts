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

// Ejecutar un reporte personalizado (simulado)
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

    // Simular ejecución del reporte
    // En una implementación real, aquí se ejecutarían las consultas según query_config
    const resultadoSimulado = {
      reportId: reporteId,
      executedAt: new Date().toISOString(),
      data: [
        { period: "2024-01", value: 15750, growth: 12.5 },
        { period: "2024-02", value: 17200, growth: 9.2 },
        { period: "2024-03", value: 18900, growth: 9.9 },
      ],
      summary: {
        totalRecords: 3,
        executionTime: "1.2s",
        lastUpdated: new Date().toISOString(),
      },
    }

    return { success: true, data: resultadoSimulado }
  } catch (error) {
    console.error("Error al ejecutar reporte:", error)
    return { success: false, error: "Error interno del servidor" }
  }
}

// Enviar reporte por email (simulado)
export async function enviarReportePorEmail(
  reporteId: string,
  destinatarios: string[],
): Promise<{ success: boolean; error?: string }> {
  const authCheck = await checkGlobalAdminRole()
  if (!authCheck.success) {
    return { success: false, error: authCheck.message }
  }

  const supabase = await createClient()

  try {
    // Registrar en el historial
    const { error } = await supabase.from("report_history").insert([
      {
        report_id: reporteId,
        sent_to: destinatarios,
        status: "sent",
        sent_at: new Date().toISOString(),
      },
    ])

    if (error) {
      console.error("Error al registrar envío:", error)
      return { success: false, error: error.message }
    }

    // En una implementación real, aquí se enviaría el email
    console.log(`Reporte ${reporteId} enviado a:`, destinatarios)

    revalidatePath("/admin/reports")
    return { success: true }
  } catch (error) {
    console.error("Error al enviar reporte por email:", error)
    return { success: false, error: "Error interno del servidor" }
  }
}
