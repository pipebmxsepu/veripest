// =====================================================
// TIPOS PARA EL SISTEMA DE SERVICIOS - CORE FINANCIERO
// =====================================================

export type ServiceStatus = "scheduled" | "in_progress" | "completed" | "cancelled"
export type PaymentStatus = "pending" | "paid" | "overdue"
export type PaymentMethod = "transfer" | "check" | "cash" | "invoice"
export type RecurrenceType = "weekly" | "monthly" | "quarterly" | "yearly"
export type ServiceCategory = "fumigacion" | "desratizacion" | "control_aves" | "desinsectacion" | "sanitizacion"

// TIPOS DE SERVICIOS (Catálogo)
export interface ServiceType {
  id: string
  name: string
  description?: string
  category: ServiceCategory
  base_price: number
  estimated_duration_minutes: number
  requires_certification: boolean
  chemical_products_required: boolean
  is_active: boolean
  created_at: string
  updated_at: string
}

// CLIENTES POR EMPRESA
export interface CompanyClient {
  id: string
  company_id: string
  client_name: string
  client_rut?: string
  contact_person?: string
  contact_email?: string
  contact_phone?: string
  address: string
  city?: string
  region?: string
  // FINANCIERO
  monthly_contract_value: number
  payment_terms: number // días
  payment_method: PaymentMethod
  is_active: boolean
  created_at: string
  updated_at: string
  // Relaciones
  company?: {
    id: string
    name: string
  }
  locations?: ClientLocation[]
}

// SEDES DE CLIENTES
export interface ClientLocation {
  id: string
  client_id: string
  location_name: string
  address: string
  contact_person?: string
  contact_phone?: string
  location_type?: string
  square_meters?: number
  special_instructions?: string
  is_active: boolean
  created_at: string
  // Relaciones
  client?: CompanyClient
}

// SERVICIOS PROGRAMADOS
export interface ScheduledService {
  id: string
  company_id: string
  client_id: string
  location_id: string
  technician_id: string
  service_type_id: string
  // Programación
  scheduled_date: string
  scheduled_time: string
  estimated_duration_minutes: number
  // Recurrencia
  is_recurring: boolean
  recurrence_type?: RecurrenceType
  recurrence_interval: number
  recurrence_day_of_week?: number
  recurrence_week_of_month?: number
  recurrence_end_date?: string
  // Financiero
  service_price: number
  additional_costs: number
  total_service_cost: number
  // Estado
  status: ServiceStatus
  special_instructions?: string
  admin_notes?: string
  // Auditoría
  created_by?: string
  created_at: string
  updated_at: string
  // Relaciones
  company?: { id: string; name: string }
  client?: CompanyClient
  location?: ClientLocation
  technician?: { id: string; full_name: string }
  service_type?: ServiceType
  execution?: ServiceExecution
}

// EJECUCIONES DE SERVICIOS
export interface ServiceExecution {
  id: string
  scheduled_service_id: string
  // Tiempos
  started_at?: string
  completed_at?: string
  actual_duration_minutes?: number
  // Trabajo
  work_description: string
  areas_treated: string[]
  techniques_used: string[]
  observations?: string
  recommendations?: string
  // Firma cliente
  client_signature_url?: string
  client_name_signed?: string
  client_position?: string
  client_satisfaction_rating?: number
  // Fotos
  before_photos: string[]
  during_photos: string[]
  after_photos: string[]
  // Financiero
  payment_status: PaymentStatus
  payment_date?: string
  payment_method?: PaymentMethod
  payment_reference?: string
  payment_proof_url?: string
  // Certificación
  certificate_generated: boolean
  certificate_url?: string
  certificate_sent_at?: string
  // Auditoría
  executed_by: string
  verified_by?: string
  verified_at?: string
  created_at: string
  updated_at: string
  // Relaciones
  scheduled_service?: ScheduledService
  service_units?: ServiceUnit[]
  product_applications?: ServiceProductApplication[]
  technician?: { id: string; full_name: string }
}

// UNIDADES TRATADAS
export interface ServiceUnit {
  id: string
  service_execution_id: string
  unit_type: string
  unit_name: string
  square_meters?: number
  treatment_applied: string
  severity_level?: number
  products_used: string[]
  observations?: string
  before_photo_url?: string
  after_photo_url?: string
  created_at: string
}

// APLICACIÓN DE PRODUCTOS
export interface ServiceProductApplication {
  id: string
  service_execution_id: string
  product_id: string
  quantity_used: number
  unit_cost: number
  total_cost: number
  application_method: string
  target_pest: string
  applied_at: string
  // Relaciones
  product?: {
    id: string
    name: string
    unit: string
  }
}

// RESUMEN FINANCIERO
export interface FinancialServicesSummary {
  company_id: string
  company_name: string
  client_name: string
  scheduled_date: string
  service_type: string
  service_revenue: number
  product_costs: number
  net_profit: number
  payment_status: PaymentStatus
  overdue_days: number
  technician_name: string
}

// MÉTRICAS FINANCIERAS
export interface ServiceFinancialMetrics {
  total_revenue: number
  total_costs: number
  net_profit: number
  pending_payments: number
  overdue_payments: number
  average_service_value: number
  services_completed: number
  services_pending: number
  top_clients_by_revenue: Array<{
    client_name: string
    total_revenue: number
    services_count: number
  }>
  technician_performance: Array<{
    technician_name: string
    services_completed: number
    total_revenue_generated: number
    average_service_cost: number
  }>
}

// FORMULARIOS
export interface CreateScheduledServiceData {
  client_id: string
  location_id: string
  technician_id: string
  service_type_id: string
  scheduled_date: string
  scheduled_time: string
  estimated_duration_minutes: number
  is_recurring: boolean
  recurrence_type?: RecurrenceType
  recurrence_interval: number
  recurrence_day_of_week?: number
  recurrence_week_of_month?: number
  recurrence_end_date?: string
  service_price: number
  additional_costs: number
  special_instructions?: string
  admin_notes?: string
}

export interface UpdateServiceExecutionData {
  id: string
  work_description?: string
  areas_treated?: string[]
  techniques_used?: string[]
  observations?: string
  recommendations?: string
  client_signature_url?: string
  client_name_signed?: string
  client_position?: string
  client_satisfaction_rating?: number
  before_photos?: string[]
  during_photos?: string[]
  after_photos?: string[]
  payment_status?: PaymentStatus
  payment_date?: string
  payment_method?: PaymentMethod
  payment_reference?: string
  payment_proof_url?: string
}

export interface CreateClientData {
  client_name: string
  client_rut?: string
  contact_person?: string
  contact_email?: string
  contact_phone?: string
  address: string
  city?: string
  region?: string
  monthly_contract_value: number
  payment_terms: number
  payment_method: PaymentMethod
}

export interface CreateLocationData {
  client_id: string
  location_name: string
  address: string
  contact_person?: string
  contact_phone?: string
  location_type?: string
  square_meters?: number
  special_instructions?: string
}

// FILTROS Y BÚSQUEDA
export interface ServiceFilters {
  search: string
  status: ServiceStatus | "all"
  payment_status: PaymentStatus | "all"
  technician_id: string | "all"
  client_id: string | "all"
  service_type_id: string | "all"
  date_from?: string
  date_to?: string
  overdue_only: boolean
}

// ESTADÍSTICAS DEL DASHBOARD
export interface ServiceDashboardStats {
  services_today: number
  services_this_week: number
  services_this_month: number
  pending_payments_count: number
  pending_payments_amount: number
  overdue_payments_count: number
  overdue_payments_amount: number
  certificates_pending: number
  technicians_active_today: number
  average_service_rating: number
  completion_rate_this_month: number
}

// UTILIDADES
export const SERVICE_CATEGORIES = {
  fumigacion: "Fumigación",
  desratizacion: "Desratización",
  control_aves: "Control de Aves",
  desinsectacion: "Desinsectación",
  sanitizacion: "Sanitización",
} as const

export const PAYMENT_METHODS = {
  transfer: "Transferencia",
  check: "Cheque",
  cash: "Efectivo",
  invoice: "Factura",
} as const

export const RECURRENCE_TYPES = {
  weekly: "Semanal",
  monthly: "Mensual",
  quarterly: "Trimestral",
  yearly: "Anual",
} as const

export const SERVICE_STATUSES = {
  scheduled: "Programado",
  in_progress: "En Progreso",
  completed: "Completado",
  cancelled: "Cancelado",
} as const

export const PAYMENT_STATUSES = {
  pending: "Pendiente",
  paid: "Pagado",
  overdue: "Vencido",
} as const

// Funciones utilitarias
export const getServiceStatusColor = (status: ServiceStatus): string => {
  const colors = {
    scheduled: "bg-blue-100 text-blue-800 border-blue-200",
    in_progress: "bg-yellow-100 text-yellow-800 border-yellow-200",
    completed: "bg-green-100 text-green-800 border-green-200",
    cancelled: "bg-red-100 text-red-800 border-red-200",
  }
  return colors[status] || "bg-gray-100 text-gray-800 border-gray-200"
}

export const getPaymentStatusColor = (status: PaymentStatus): string => {
  const colors = {
    pending: "bg-yellow-100 text-yellow-800 border-yellow-200",
    paid: "bg-green-100 text-green-800 border-green-200",
    overdue: "bg-red-100 text-red-800 border-red-200",
  }
  return colors[status] || "bg-gray-100 text-gray-800 border-gray-200"
}

export const calculateOverdueDays = (serviceDate: string, paymentTerms: number): number => {
  const service = new Date(serviceDate)
  const dueDate = new Date(service.getTime() + paymentTerms * 24 * 60 * 60 * 1000)
  const today = new Date()
  const diffTime = today.getTime() - dueDate.getTime()
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
  return Math.max(0, diffDays)
}

export const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    minimumFractionDigits: 0,
  }).format(amount)
}

export const calculateNextRecurrenceDate = (
  currentDate: string,
  recurrenceType: RecurrenceType,
  interval = 1,
  dayOfWeek?: number,
  weekOfMonth?: number,
): string => {
  const date = new Date(currentDate)

  switch (recurrenceType) {
    case "weekly":
      date.setDate(date.getDate() + 7 * interval)
      break
    case "monthly":
      if (dayOfWeek && weekOfMonth) {
        // Calcular el día específico del mes (ej: primer martes)
        const nextMonth = new Date(date.getFullYear(), date.getMonth() + interval, 1)
        const firstDayOfMonth = nextMonth.getDay()
        const daysToAdd = (dayOfWeek - firstDayOfMonth + 7) % 7
        const targetDate = new Date(nextMonth.getTime() + daysToAdd * 24 * 60 * 60 * 1000)
        targetDate.setDate(targetDate.getDate() + (weekOfMonth - 1) * 7)
        return targetDate.toISOString().split("T")[0]
      } else {
        date.setMonth(date.getMonth() + interval)
      }
      break
    case "quarterly":
      date.setMonth(date.getMonth() + 3 * interval)
      break
    case "yearly":
      date.setFullYear(date.getFullYear() + interval)
      break
  }

  return date.toISOString().split("T")[0]
}
