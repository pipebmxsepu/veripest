export interface ServiceInvoice {
  id: string
  company_id: string
  service_execution_id: string
  scheduled_service_id: string
  client_id: string
  location_id: string | null

  invoice_number: string
  invoice_date: string
  due_date: string

  subtotal: number
  tax_amount: number
  total_amount: number
  currency: "CLP" | "UF" | "USD"

  status: "pending" | "paid" | "overdue" | "cancelled"
  days_overdue: number

  notes: string | null
  internal_notes: string | null

  pdf_url: string | null
  pdf_filename: string | null

  created_by: string | null
  created_at: string
  updated_at: string

  // Relaciones
  client?: {
    id: string
    name: string
    email: string | null
    phone: string | null
  }
  location?: {
    id: string
    name: string
    address: string
  }
  service_execution?: {
    id: string
    completed_at: string | null
  }
  scheduled_service?: {
    id: string
    service_date: string
    service_types: string[]
  }
  payments?: ServiceInvoicePayment[]
}

export interface ServiceInvoicePayment {
  id: string
  company_id: string
  invoice_id: string
  payment_date: string
  amount: number
  payment_method: "cash" | "transfer" | "check" | "credit_card" | "debit_card" | "other"
  payment_reference: string | null
  notes: string | null
  recorded_by: string | null
  created_at: string
  updated_at: string
}

export interface ServiceInvoiceReminder {
  id: string
  company_id: string
  invoice_id: string
  reminder_type: "preventive" | "due_date" | "overdue_7" | "overdue_15" | "overdue_30" | "manual"
  channel: "email" | "whatsapp" | "sms" | "phone"
  sent_to: string
  sent_at: string
  status: "sent" | "delivered" | "failed" | "opened"
  message_content: string | null
  sent_by: string | null
  created_at: string
}

export interface CollectionSummary {
  total_invoices: number
  total_amount: number
  pending_amount: number
  paid_amount: number
  overdue_amount: number
  overdue_count: number
  overdue_1_7_days: number
  overdue_8_15_days: number
  overdue_16_30_days: number
  overdue_30_plus_days: number
}
