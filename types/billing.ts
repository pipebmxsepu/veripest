// Tipos para el sistema de facturación

export type BillingCycle = "monthly" | "yearly"

export type SubscriptionStatus = "active" | "paused" | "cancelled"

export type InvoiceStatus = "pending" | "paid" | "overdue" | "cancelled"

export interface PlanLimits {
  max_admins: number | null // null = ilimitado
  max_technicians: number | null // null = ilimitado
  attendance_enabled?: boolean // control de jornada laboral
}

export interface Plan {
  id: string
  name: string
  description: string | null
  suggested_price: number | null
  billing_cycle: BillingCycle
  features: string[] // JSON array de características (texto descriptivo)
  limits: PlanLimits | null // Límites numéricos del plan
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface CompanySubscription {
  id: string
  company_id: string
  plan_id: string

  // Precios reales
  monthly_price: number
  yearly_price: number | null
  setup_fee: number

  // Descuentos
  discount_percentage: number
  discount_reason: string | null

  // Fechas
  start_date: string
  end_date: string | null
  next_billing_date: string

  // Estado
  status: SubscriptionStatus
  notes: string | null

  created_at: string
  updated_at: string

  // Relaciones (cuando se incluyen)
  plan?: Plan
  company?: {
    id: string
    name: string
    contact_email: string
  }
}

export interface Invoice {
  id: string
  company_id: string
  subscription_id: string | null

  // Datos de la factura
  invoice_number: string | null
  amount: number
  tax_amount: number
  total_amount: number

  // Período
  period_start: string
  period_end: string

  // Fechas
  issue_date: string
  due_date: string
  paid_date: string | null

  // Archivo PDF
  sii_pdf_url: string | null
  sii_pdf_filename: string | null

  // Estado
  status: InvoiceStatus
  notes: string | null

  created_at: string
  updated_at: string

  // Relaciones (cuando se incluyen)
  company?: {
    id: string
    name: string
    contact_email: string
  }
  subscription?: CompanySubscription
}

// Tipos para dashboards y reportes
export interface BillingMetrics {
  // Ingresos
  monthlyRevenue: {
    current: number
    previous: number
    growth: number
  }

  // Facturas
  invoices: {
    total: number
    paid: number
    pending: number
    overdue: number
  }

  // Suscripciones
  subscriptions: {
    active: number
    paused: number
    cancelled: number
  }

  // Próximos cobros
  upcomingRevenue: {
    thisMonth: number
    nextMonth: number
  }
}

// Tipos para formularios
export interface CreateSubscriptionData {
  company_id: string
  plan_id: string
  monthly_price: number
  yearly_price?: number
  setup_fee?: number
  discount_percentage?: number
  discount_reason?: string
  start_date: string
  notes?: string
}

export interface CreateInvoiceData {
  company_id: string
  subscription_id?: string
  amount: number
  tax_amount?: number
  period_start: string
  period_end: string
  issue_date: string
  invoice_number?: string
  notes?: string
}

export interface UploadInvoicePDFData {
  invoice_id: string
  file: File
}
