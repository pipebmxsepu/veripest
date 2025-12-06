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

export const SETTING_CATEGORIES = {
  system: "Sistema",
  billing: "Facturación",
  notifications: "Notificaciones",
  security: "Seguridad",
  reports: "Reportes",
} as const

export const NOTIFICATION_TYPES = {
  email: "Email",
  sms: "SMS",
  push: "Push",
  webhook: "Webhook",
} as const

export const NOTIFICATION_CATEGORIES = {
  welcome: "Bienvenida",
  invoice: "Facturación",
  service_complete: "Servicio Completado",
  service_reminder: "Recordatorio de Servicio",
  payment_reminder: "Recordatorio de Pago",
  system_alert: "Alerta del Sistema",
  user_activity: "Actividad de Usuario",
  maintenance: "Mantenimiento",
  security: "Seguridad",
  billing: "Facturación",
} as const

export type SettingCategory = keyof typeof SETTING_CATEGORIES
export type NotificationType = keyof typeof NOTIFICATION_TYPES
export type NotificationCategory = keyof typeof NOTIFICATION_CATEGORIES

// Configuraciones que son switches (boolean)
export const BOOLEAN_SETTINGS = [
  "email_notifications_enabled",
  "sms_notifications_enabled",
  "push_notifications_enabled",
  "two_factor_auth_required",
  "maintenance_mode",
  "auto_generate_reports",
  "auto_generate_invoice_number",
  "password_require_uppercase",
  "password_require_numbers",
  "password_require_symbols",
]

// Configuraciones que son números
export const NUMBER_SETTINGS = [
  "tax_rate",
  "invoice_due_days",
  "late_fee_percentage",
  "session_timeout_minutes",
  "password_min_length",
  "report_retention_days",
  "max_file_size_mb",
  "max_login_attempts",
  "lockout_duration_minutes",
  "weekly_report_day",
  "monthly_report_day",
]

// Configuraciones que son texto libre
export const TEXT_SETTINGS = [
  "system_name",
  "default_currency",
  "invoice_reminder_days",
  "system_timezone",
  "system_language",
  "invoice_prefix",
  "from_email",
  "from_name",
  "daily_report_time",
  "smtp_host",
  "smtp_port",
  "smtp_user",
  "smtp_password",
]

// Configuraciones que son selectores
export const SELECT_SETTINGS = {
  system_language: {
    es: "Español",
    en: "English",
    pt: "Português",
  },
  default_currency: {
    CLP: "Peso Chileno (CLP)",
    USD: "Dólar Americano (USD)",
    EUR: "Euro (EUR)",
    ARS: "Peso Argentino (ARS)",
    BRL: "Real Brasileño (BRL)",
  },
  system_timezone: {
    "America/Santiago": "Santiago (Chile)",
    "America/Buenos_Aires": "Buenos Aires (Argentina)",
    "America/Sao_Paulo": "São Paulo (Brasil)",
    "America/Lima": "Lima (Perú)",
    "America/Bogota": "Bogotá (Colombia)",
    "America/Mexico_City": "Ciudad de México",
    "America/New_York": "Nueva York (EST)",
    "Europe/Madrid": "Madrid (España)",
    UTC: "UTC (Tiempo Universal)",
  },
} as const

// Configuraciones sensibles que requieren confirmación para cambiar
export const SENSITIVE_SETTINGS = [
  "maintenance_mode",
  "two_factor_auth_required",
  "max_login_attempts",
  "session_timeout_minutes",
]

// Configuraciones que requieren reinicio del sistema
export const RESTART_REQUIRED_SETTINGS = ["system_timezone", "system_language", "session_timeout_minutes"]

// Validaciones para configuraciones
export const SETTING_VALIDATIONS = {
  tax_rate: { min: 0, max: 100 },
  invoice_due_days: { min: 1, max: 365 },
  late_fee_percentage: { min: 0, max: 50 },
  session_timeout_minutes: { min: 15, max: 1440 },
  password_min_length: { min: 6, max: 50 },
  report_retention_days: { min: 30, max: 3650 },
  max_file_size_mb: { min: 1, max: 100 },
  max_login_attempts: { min: 3, max: 10 },
  lockout_duration_minutes: { min: 5, max: 60 },
  weekly_report_day: { min: 1, max: 7 },
  monthly_report_day: { min: 1, max: 31 },
} as const

// Descripciones detalladas para configuraciones complejas
export const SETTING_DESCRIPTIONS = {
  invoice_reminder_days: "Días antes del vencimiento para enviar recordatorios (separados por comas). Ej: 7,3,1",
  system_timezone: "Zona horaria utilizada para mostrar fechas y horas en todo el sistema",
  tax_rate: "Porcentaje de impuesto aplicado a las facturas (IVA, GST, etc.)",
  session_timeout_minutes: "Tiempo en minutos antes de que expire una sesión inactiva",
  maintenance_mode: "Cuando está activo, solo los administradores pueden acceder al sistema",
  two_factor_auth_required: "Requiere que todos los usuarios usen autenticación de dos factores",
  password_require_uppercase: "Las contraseñas deben contener al menos una letra mayúscula",
  password_require_numbers: "Las contraseñas deben contener al menos un número",
  password_require_symbols: "Las contraseñas deben contener al menos un símbolo especial",
  auto_generate_invoice_number: "Genera automáticamente números secuenciales para las facturas",
  daily_report_time: "Hora del día para generar reportes automáticos (formato 24h: HH:MM)",
  weekly_report_day: "Día de la semana para reportes (1=Lunes, 2=Martes, ..., 7=Domingo)",
  monthly_report_day: "Día del mes para generar reportes mensuales (1-31)",
} as const

// Configuraciones por defecto para nuevas instalaciones
export const DEFAULT_SETTINGS = {
  system_name: "VeriPest",
  system_timezone: "America/Santiago",
  system_language: "es",
  maintenance_mode: "false",
  default_currency: "CLP",
  tax_rate: "19",
  invoice_due_days: "30",
  late_fee_percentage: "5",
  email_notifications_enabled: "true",
  sms_notifications_enabled: "false",
  push_notifications_enabled: "true",
  two_factor_auth_required: "false",
  password_min_length: "8",
  session_timeout_minutes: "480",
  auto_generate_reports: "true",
  report_retention_days: "365",
} as const

export type DefaultSettingKey = keyof typeof DEFAULT_SETTINGS
