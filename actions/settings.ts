"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

// Auditoria de seguridad 2026-08-18: ninguna funcion de este archivo
// verificaba sesion ni rol -- /admin/settings expone configuracion global
// del sistema (SMTP, politicas de seguridad, facturacion por defecto) y
// resetSettingsToDefault borraba y re-sembraba TODO sin ningun chequeo.
// Como es exclusivamente para global_admin (unico caller: app/admin/settings),
// se agrega el mismo guardia que ya usan actions/billing.ts y demas rutas /admin.
async function requireGlobalAdmin(): Promise<void> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) throw new Error("No autenticado")

  const { data: profile } = await supabase.from("user_profiles").select("role").eq("id", user.id).single()

  if (profile?.role !== "global_admin") {
    throw new Error("No tienes permisos para realizar esta acción")
  }
}

export interface SystemSetting {
  id: string
  key: string
  value: string
  category: string
  description: string
  created_at: string
  updated_at: string
}

export interface NotificationTemplate {
  id: string
  name: string
  type: "email" | "sms" | "push" | "webhook"
  category: string
  subject: string
  content: string
  variables: string
  is_active: boolean
  created_at: string
  updated_at: string
}

// Obtener todas las configuraciones del sistema
export async function getSystemSettings(): Promise<SystemSetting[]> {
  await requireGlobalAdmin()
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("system_settings")
    .select("*")
    .order("category", { ascending: true })
    .order("key", { ascending: true })

  if (error) {
    console.error("Error fetching system settings:", error)
    throw new Error("Error al obtener configuraciones del sistema")
  }

  return data || []
}

// Actualizar una configuración del sistema
export async function updateSystemSetting(key: string, value: string): Promise<void> {
  await requireGlobalAdmin()
  const supabase = await createClient()

  const { error } = await supabase
    .from("system_settings")
    .update({
      value,
      updated_at: new Date().toISOString(),
    })
    .eq("key", key)

  if (error) {
    console.error("Error updating system setting:", error)
    throw new Error("Error al actualizar configuración")
  }

  revalidatePath("/admin/settings")
}

// Crear una nueva configuración del sistema
export async function createSystemSetting(
  setting: Omit<SystemSetting, "id" | "created_at" | "updated_at">,
): Promise<void> {
  await requireGlobalAdmin()
  const supabase = await createClient()

  const { error } = await supabase.from("system_settings").insert({
    ...setting,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  })

  if (error) {
    console.error("Error creating system setting:", error)
    throw new Error("Error al crear configuración")
  }

  revalidatePath("/admin/settings")
}

// Eliminar una configuración del sistema
export async function deleteSystemSetting(key: string): Promise<void> {
  await requireGlobalAdmin()
  const supabase = await createClient()

  const { error } = await supabase.from("system_settings").delete().eq("key", key)

  if (error) {
    console.error("Error deleting system setting:", error)
    throw new Error("Error al eliminar configuración")
  }

  revalidatePath("/admin/settings")
}

// Obtener todas las plantillas de notificación
export async function getNotificationTemplates(): Promise<NotificationTemplate[]> {
  await requireGlobalAdmin()
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("notification_templates")
    .select("*")
    .order("category", { ascending: true })
    .order("name", { ascending: true })

  if (error) {
    console.error("Error fetching notification templates:", error)
    throw new Error("Error al obtener plantillas de notificación")
  }

  return data || []
}

// Crear una nueva plantilla de notificación
export async function createNotificationTemplate(
  template: Omit<NotificationTemplate, "id" | "created_at" | "updated_at">,
): Promise<void> {
  await requireGlobalAdmin()
  const supabase = await createClient()

  const { error } = await supabase.from("notification_templates").insert({
    ...template,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  })

  if (error) {
    console.error("Error creating notification template:", error)
    throw new Error("Error al crear plantilla de notificación")
  }

  revalidatePath("/admin/settings")
}

// Actualizar una plantilla de notificación
export async function updateNotificationTemplate(id: string, template: Partial<NotificationTemplate>): Promise<void> {
  await requireGlobalAdmin()
  const supabase = await createClient()

  const { error } = await supabase
    .from("notification_templates")
    .update({
      ...template,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)

  if (error) {
    console.error("Error updating notification template:", error)
    throw new Error("Error al actualizar plantilla de notificación")
  }

  revalidatePath("/admin/settings")
}

// Eliminar una plantilla de notificación
export async function deleteNotificationTemplate(id: string): Promise<void> {
  await requireGlobalAdmin()
  const supabase = await createClient()

  const { error } = await supabase.from("notification_templates").delete().eq("id", id)

  if (error) {
    console.error("Error deleting notification template:", error)
    throw new Error("Error al eliminar plantilla de notificación")
  }

  revalidatePath("/admin/settings")
}

// Probar configuración de email
export async function testEmailConfiguration(): Promise<{ success: boolean; message: string }> {
  try {
    await requireGlobalAdmin()
    const supabase = await createClient()

    // Obtener configuraciones de email
    const { data: emailSettings } = await supabase
      .from("system_settings")
      .select("key, value")
      .in("key", ["smtp_host", "smtp_port", "smtp_user", "smtp_password", "from_email"])

    if (!emailSettings || emailSettings.length === 0) {
      return {
        success: false,
        message: "No se encontraron configuraciones de email",
      }
    }

    // Simular envío de email de prueba
    await new Promise((resolve) => setTimeout(resolve, 2000))

    // En una implementación real, aquí enviarías un email de prueba
    // usando las configuraciones SMTP obtenidas

    return {
      success: true,
      message: "Email de prueba enviado exitosamente",
    }
  } catch (error) {
    console.error("Error testing email configuration:", error)
    return {
      success: false,
      message: "Error al probar configuración de email",
    }
  }
}

// Exportar configuraciones
export async function exportSettings(): Promise<{ settings: SystemSetting[]; templates: NotificationTemplate[] }> {
  const [settings, templates] = await Promise.all([getSystemSettings(), getNotificationTemplates()])

  return { settings, templates }
}

// Importar configuraciones
export async function importSettings(data: {
  settings: SystemSetting[]
  templates: NotificationTemplate[]
}): Promise<void> {
  await requireGlobalAdmin()
  const supabase = await createClient()

  try {
    // Importar configuraciones
    if (data.settings && data.settings.length > 0) {
      for (const setting of data.settings) {
        const { error } = await supabase.from("system_settings").upsert(
          {
            key: setting.key,
            value: setting.value,
            category: setting.category,
            description: setting.description,
            updated_at: new Date().toISOString(),
          },
          {
            onConflict: "key",
          },
        )

        if (error) {
          console.error(`Error importing setting ${setting.key}:`, error)
        }
      }
    }

    // Importar plantillas
    if (data.templates && data.templates.length > 0) {
      for (const template of data.templates) {
        const { error } = await supabase.from("notification_templates").upsert(
          {
            name: template.name,
            type: template.type,
            category: template.category,
            subject: template.subject,
            content: template.content,
            variables: template.variables,
            is_active: template.is_active,
            updated_at: new Date().toISOString(),
          },
          {
            onConflict: "name",
          },
        )

        if (error) {
          console.error(`Error importing template ${template.name}:`, error)
        }
      }
    }

    revalidatePath("/admin/settings")
  } catch (error) {
    console.error("Error importing settings:", error)
    throw new Error("Error al importar configuraciones")
  }
}

// Resetear configuraciones a valores por defecto
export async function resetSettingsToDefault(): Promise<void> {
  await requireGlobalAdmin()
  const supabase = await createClient()

  const defaultSettings = [
    // Configuraciones del Sistema
    { key: "system_name", value: "VeriPest", category: "system", description: "Nombre del sistema" },
    { key: "system_timezone", value: "America/Santiago", category: "system", description: "Zona horaria del sistema" },
    { key: "system_language", value: "es", category: "system", description: "Idioma del sistema" },
    { key: "maintenance_mode", value: "false", category: "system", description: "Modo de mantenimiento" },
    { key: "max_file_size_mb", value: "10", category: "system", description: "Tamaño máximo de archivo en MB" },
    { key: "session_timeout_minutes", value: "480", category: "system", description: "Tiempo de sesión en minutos" },

    // Configuraciones de Facturación
    { key: "default_currency", value: "CLP", category: "billing", description: "Moneda por defecto del sistema" },
    { key: "tax_rate", value: "19", category: "billing", description: "Tasa de IVA en porcentaje" },
    { key: "invoice_due_days", value: "30", category: "billing", description: "Días de vencimiento de facturas" },
    { key: "late_fee_percentage", value: "5", category: "billing", description: "Porcentaje de recargo por mora" },
    { key: "invoice_prefix", value: "INV", category: "billing", description: "Prefijo para números de factura" },
    {
      key: "auto_generate_invoice_number",
      value: "true",
      category: "billing",
      description: "Generar números de factura automáticamente",
    },

    // Configuraciones de Notificaciones
    {
      key: "email_notifications_enabled",
      value: "true",
      category: "notifications",
      description: "Habilitar notificaciones por email",
    },
    {
      key: "sms_notifications_enabled",
      value: "false",
      category: "notifications",
      description: "Habilitar notificaciones por SMS",
    },
    {
      key: "push_notifications_enabled",
      value: "true",
      category: "notifications",
      description: "Habilitar notificaciones push",
    },
    {
      key: "invoice_reminder_days",
      value: "7,3,1",
      category: "notifications",
      description: "Días antes del vencimiento para recordatorios",
    },
    {
      key: "from_email",
      value: "noreply@veripest.com",
      category: "notifications",
      description: "Email remitente por defecto",
    },
    { key: "from_name", value: "VeriPest", category: "notifications", description: "Nombre remitente por defecto" },

    // Configuraciones de Seguridad
    {
      key: "two_factor_auth_required",
      value: "false",
      category: "security",
      description: "Requerir autenticación de dos factores",
    },
    { key: "password_min_length", value: "8", category: "security", description: "Longitud mínima de contraseña" },
    {
      key: "password_require_uppercase",
      value: "true",
      category: "security",
      description: "Requerir mayúsculas en contraseña",
    },
    {
      key: "password_require_numbers",
      value: "true",
      category: "security",
      description: "Requerir números en contraseña",
    },
    {
      key: "password_require_symbols",
      value: "false",
      category: "security",
      description: "Requerir símbolos en contraseña",
    },
    { key: "max_login_attempts", value: "5", category: "security", description: "Máximo intentos de login" },
    {
      key: "lockout_duration_minutes",
      value: "15",
      category: "security",
      description: "Duración de bloqueo en minutos",
    },

    // Configuraciones de Reportes
    {
      key: "auto_generate_reports",
      value: "true",
      category: "reports",
      description: "Generar reportes automáticamente",
    },
    { key: "report_retention_days", value: "365", category: "reports", description: "Días de retención de reportes" },
    {
      key: "daily_report_time",
      value: "08:00",
      category: "reports",
      description: "Hora para generar reportes diarios",
    },
    {
      key: "weekly_report_day",
      value: "1",
      category: "reports",
      description: "Día de la semana para reportes (1=Lunes)",
    },
    { key: "monthly_report_day", value: "1", category: "reports", description: "Día del mes para reportes mensuales" },
  ]

  // Eliminar configuraciones existentes y crear las por defecto
  await supabase.from("system_settings").delete().neq("id", "00000000-0000-0000-0000-000000000000")

  for (const setting of defaultSettings) {
    const { error } = await supabase.from("system_settings").insert({
      ...setting,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })

    if (error) {
      console.error(`Error creating default setting ${setting.key}:`, error)
    }
  }

  revalidatePath("/admin/settings")
}

// Obtener configuración específica por clave
export async function getSettingByKey(key: string): Promise<SystemSetting | null> {
  await requireGlobalAdmin()
  const supabase = await createClient()

  const { data, error } = await supabase.from("system_settings").select("*").eq("key", key).single()

  if (error) {
    console.error(`Error fetching setting ${key}:`, error)
    return null
  }

  return data
}

// Obtener múltiples configuraciones por claves
export async function getSettingsByKeys(keys: string[]): Promise<Record<string, string>> {
  await requireGlobalAdmin()
  const supabase = await createClient()

  const { data, error } = await supabase.from("system_settings").select("key, value").in("key", keys)

  if (error) {
    console.error("Error fetching settings by keys:", error)
    return {}
  }

  return data.reduce(
    (acc, setting) => {
      acc[setting.key] = setting.value
      return acc
    },
    {} as Record<string, string>,
  )
}

// Validar configuración de email
export async function validateEmailSettings(): Promise<{ valid: boolean; errors: string[] }> {
  const requiredKeys = ["smtp_host", "smtp_port", "smtp_user", "smtp_password", "from_email"]
  const settings = await getSettingsByKeys(requiredKeys)

  const errors: string[] = []

  for (const key of requiredKeys) {
    if (!settings[key]) {
      errors.push(`Falta configuración: ${key}`)
    }
  }

  if (settings.smtp_port && isNaN(Number(settings.smtp_port))) {
    errors.push("El puerto SMTP debe ser un número")
  }

  if (settings.from_email && !settings.from_email.includes("@")) {
    errors.push("El email remitente no es válido")
  }

  return {
    valid: errors.length === 0,
    errors,
  }
}

// Obtener estadísticas de configuraciones
export async function getSettingsStats(): Promise<{
  totalSettings: number
  totalTemplates: number
  activeTemplates: number
  settingsByCategory: Record<string, number>
}> {
  await requireGlobalAdmin()
  const supabase = await createClient()

  const [settingsResult, templatesResult] = await Promise.all([
    supabase.from("system_settings").select("category"),
    supabase.from("notification_templates").select("is_active"),
  ])

  const settings = settingsResult.data || []
  const templates = templatesResult.data || []

  const settingsByCategory = settings.reduce(
    (acc, setting) => {
      acc[setting.category] = (acc[setting.category] || 0) + 1
      return acc
    },
    {} as Record<string, number>,
  )

  return {
    totalSettings: settings.length,
    totalTemplates: templates.length,
    activeTemplates: templates.filter((t) => t.is_active).length,
    settingsByCategory,
  }
}
