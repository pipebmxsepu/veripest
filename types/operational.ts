// =====================================================
// TIPOS PARA SISTEMA OPERATIVO COMPLETO
// =====================================================

// =====================================================
// INVENTARIO Y BODEGAS
// =====================================================

export type ExpenseCategory = {
  id: string
  company_id: string
  name: string
  description?: string
  affects_inventory: boolean
  account_code?: string
  expense_type?: "direct" | "indirect"
  is_active: boolean
  created_at: string
  updated_at: string
}

export type PaymentMethod = "cash" | "transfer" | "check" | "credit_card" | "debit_card"

export type Expense = {
  id: string
  company_id: string
  category_id: string
  expense_date: string
  description: string
  supplier_name?: string
  invoice_number?: string
  amount: number
  tax_amount: number
  total_amount: number
  invoice_pdf_url?: string
  receipt_pdf_url?: string
  payment_method?: PaymentMethod
  payment_reference?: string
  affects_inventory: boolean
  inventory_processed: boolean
  notes?: string
  created_by?: string
  created_at: string
  updated_at: string
  category?: ExpenseCategory
  products?: ProductPurchase[]
}

export type StorageUnit = "kg" | "lt" | "ml" | "gr" | "unit"
export type ApplicationUnit = "gr" | "ml" | "unit"

export type InventoryProduct = {
  id: string
  company_id: string
  name: string
  internal_code?: string
  laboratory?: string
  service_categories?: ServiceCategory[]
  isp_registry?: string
  isp_link?: string
  manufacturer_link?: string
  sag_registry?: string
  active_ingredient?: string
  formulation?: string
  concentration?: string
  dose?: string
  toxicity_level?: 1 | 2 | 3 | 4
  storage_unit: StorageUnit
  application_unit: ApplicationUnit
  conversion_factor: number
  main_warehouse_stock: number
  minimum_stock: number
  average_cost_per_unit: number
  low_stock_alert: boolean
  requires_reorder: boolean
  is_active: boolean
  description?: string
  safety_instructions?: string
  storage_conditions?: string
  expiration_months?: number
  created_at: string
  updated_at: string
  total_stock?: number
  technician_stocks?: TechnicianWarehouseStock[]
}

export type TechnicianWarehouse = {
  id: string
  technician_id: string
  company_id: string
  warehouse_name: string
  is_active: boolean
  created_at: string
  updated_at: string
  technician?: {
    id: string
    full_name: string
    email: string
  }
  stock_items?: TechnicianWarehouseStock[]
}

export type TechnicianWarehouseStock = {
  id: string
  warehouse_id: string
  product_id: string
  current_stock: number
  last_updated: string
  product?: InventoryProduct
  warehouse?: TechnicianWarehouse
}

export type TransferType = "main_to_technician" | "technician_to_main" | "technician_to_technician"

export type WarehouseTransfer = {
  id: string
  company_id: string
  product_id: string
  transfer_type: TransferType
  from_warehouse_id?: string
  to_warehouse_id?: string
  quantity: number
  unit_cost?: number
  reason?: string
  authorized_by?: string
  created_at: string
  product?: InventoryProduct
  from_warehouse?: TechnicianWarehouse
  to_warehouse?: TechnicianWarehouse
  authorized_by_user?: {
    id: string
    full_name: string
  }
}

export type ProductPurchase = {
  id: string
  expense_id: string
  product_id: string
  quantity_purchased: number
  unit_price: number
  total_cost: number
  batch_number?: string
  expiration_date?: string
  created_at: string
  expense?: Expense
  product?: InventoryProduct
}

export type MovementType = "purchase" | "transfer_out" | "transfer_in" | "adjustment" | "waste" | "return_to_supplier"

export type InventoryMovement = {
  id: string
  company_id: string
  product_id: string
  movement_type: MovementType
  quantity: number
  unit_cost: number
  reference_type?: string
  reference_id?: string
  stock_after: number
  performed_by?: string
  notes?: string
  created_at: string
  product?: InventoryProduct
  user?: { full_name: string }
}

export type AlertType = "low_stock" | "out_of_stock" | "expiring_soon" | "expired"
export type AlertSeverity = "info" | "warning" | "critical"

export type InventoryAlert = {
  id: string
  product_id: string
  alert_type: AlertType
  alert_message: string
  severity: AlertSeverity
  is_resolved: boolean
  resolved_at?: string
  resolved_by?: string
  created_at: string
  product?: InventoryProduct
}

// =====================================================
// DISPOSITIVOS
// =====================================================

export type ServiceCategory =
  | "desratizacion"
  | "desinsectacion"
  | "control_aves"
  | "higienizado"
  | "sanitizacion"
  | "exclusion_plagas"

export type DeviceType = {
  id: string
  company_id?: string
  service_category: ServiceCategory
  name: string
  description?: string
  icon_name?: string
  requires_bait: boolean
  requires_product_application: boolean
  requires_inspection_only: boolean
  is_active: boolean
  created_at: string
  updated_at: string
  custom_fields?: DeviceTypeCustomField[]
}

export type FieldType = "text" | "number" | "select" | "multiselect" | "boolean" | "date"

export type DeviceTypeCustomField = {
  id: string
  device_type_id: string
  field_name: string
  field_label: string
  field_type: FieldType
  field_options?: string[]
  is_required: boolean
  default_value?: string
  display_order: number
  created_at: string
}

// =====================================================
// CLIENTES
// =====================================================

export type ClientType = "residential" | "commercial" | "industrial" | "public"

export type Client = {
  id: string
  company_id: string
  client_name: string
  client_type?: ClientType
  client_rut?: string
  legal_representative?: string
  contact_person?: string
  contact_email?: string
  contact_phone?: string
  contact_position?: string
  address?: string
  city?: string
  region?: string
  monthly_contract_value: number
  payment_terms_days: number
  payment_method?: PaymentMethod
  billing_email?: string
  requires_photos: boolean
  requires_detailed_reports: boolean
  is_public_entity: boolean
  is_active: boolean
  notes?: string
  special_instructions?: string
  created_by?: string
  created_at: string
  updated_at: string
  locations?: ClientLocation[]
  agreements?: ClientServiceAgreement[]
  documents?: ClientDocument[]
  services?: ScheduledService[]
  // Estadísticas calculadas
  total_locations?: number
  total_services?: number
  total_certificates?: number
  pending_payments?: number
  total_revenue?: number
}

export type ClientLocation = {
  id: string
  client_id: string
  location_name: string
  location_code?: string
  address: string
  city?: string
  region?: string
  contact_person?: string
  contact_phone?: string
  contact_email?: string
  location_type?: string
  square_meters?: number
  floors_count?: number
  latitude?: number
  longitude?: number
  access_instructions?: string
  access_schedule?: string
  requires_appointment: boolean
  special_instructions?: string
  is_active: boolean
  created_at: string
  updated_at: string
  // Billing fields
  flat_rate_per_visit?: number
  billing_currency?: string
  billing_frequency?: string
  payment_terms_days?: number
  client?: Client
  devices?: ClientLocationDevice[]
  contacts?: ClientLocationContact[]
  services?: ScheduledService[]
}

export type ClientLocationDevice = {
  id: string
  location_id: string
  device_type_id: string
  device_number: string
  device_name?: string
  location_detail: string
  floor_level?: string
  zone?: string
  x_coordinate?: number
  y_coordinate?: number
  installation_photo_url?: string
  location_photo_url?: string
  is_active: boolean
  installation_date?: string
  last_inspection_date?: string
  notes?: string
  created_at: string
  updated_at: string
  location?: ClientLocation
  device_type?: DeviceType
  inspections?: DeviceInspection[]
}

export type ClientLocationContact = {
  id: string
  location_id: string
  contact_name: string
  contact_position?: string
  contact_phone?: string
  contact_email?: string
  is_primary: boolean
  can_sign_services: boolean
  created_at: string
}

export type ClientServiceAgreement = {
  id: string
  client_id: string
  agreement_name: string
  start_date: string
  end_date?: string
  services_included: string[]
  frequency_description?: string
  monthly_value: number
  contract_pdf_url?: string
  is_active: boolean
  created_at: string
  updated_at: string
}

export type ClientDocument = {
  id: string
  client_id: string
  document_name: string
  document_type?: string
  document_url: string
  uploaded_by?: string
  uploaded_at: string
}

// =====================================================
// SERVICIOS
// =====================================================

export type ServiceType = {
  id: string
  company_id: string
  name: string
  category: ServiceCategory
  description?: string
  estimated_duration_minutes: number
  requires_certification: boolean
  is_active: boolean
  created_at: string
  updated_at: string
}

export type ServiceStatus = "scheduled" | "confirmed" | "in_progress" | "completed" | "cancelled" | "rescheduled"

export type ScheduledService = {
  id: string
  company_id: string
  client_id: string
  location_id: string
  service_type_id: string
  technician_id?: string
  scheduled_date: string
  scheduled_time?: string
  estimated_duration_minutes: number
  status: ServiceStatus
  is_recurring: boolean
  parent_service_id?: string
  recurrence_instance_number: number
  service_price: number
  additional_costs: number
  special_instructions?: string
  admin_notes?: string
  cancellation_reason?: string
  created_by?: string
  created_at: string
  updated_at: string
  client?: Client
  location?: ClientLocation
  service_type?: ServiceType
  technician?: { id: string; full_name: string }
  recurrence_config?: ServiceRecurrenceConfig
  execution?: ServiceExecution
}

export type RecurrenceType = "weekly" | "biweekly" | "monthly" | "quarterly" | "yearly"
export type EndType = "never" | "after_occurrences" | "on_date"

export type ServiceRecurrenceConfig = {
  id: string
  scheduled_service_id: string
  recurrence_type: RecurrenceType
  week_of_month?: 1 | 2 | 3 | 4
  day_of_week?: 0 | 1 | 2 | 3 | 4 | 5 | 6
  interval_value: number
  end_type: EndType
  end_date?: string
  max_occurrences?: number
  current_occurrence: number
  next_occurrence_date?: string
  is_active: boolean
  created_at: string
  updated_at: string
}

// =====================================================
// EJECUCIÓN DE SERVICIOS
// =====================================================

export type ExecutionStatus = "draft" | "in_progress" | "completed" | "pending_validation" | "validated" | "rejected"
export type PaymentStatus = "pending" | "paid" | "overdue"

export type ServiceExecution = {
  id: string
  scheduled_service_id: string
  technician_id: string
  started_at?: string
  completed_at?: string
  actual_duration_minutes?: number
  start_latitude?: number
  start_longitude?: number
  end_latitude?: number
  end_longitude?: number
  work_description?: string
  areas_treated: string[]
  techniques_used: string[]
  observations?: string
  recommendations?: string
  before_photos: string[]
  during_photos: string[]
  after_photos: string[]
  client_signature_url?: string
  client_name_signed?: string
  client_position?: string
  client_rut?: string
  client_satisfaction_rating?: 1 | 2 | 3 | 4 | 5
  client_feedback?: string
  execution_status: ExecutionStatus
  validated_by?: string
  validated_at?: string
  validation_notes?: string
  certificate_generated: boolean
  certificate_url?: string
  certificate_number?: string
  certificate_sent_at?: string
  certificate_sent_to?: string
  total_product_cost: number
  payment_status: PaymentStatus
  payment_date?: string
  payment_reference?: string
  created_at: string
  updated_at: string
  scheduled_service?: ScheduledService
  technician?: { id: string; full_name: string }
  device_inspections?: DeviceInspection[]
  products_used?: ServiceProductUsage[]
}

export type InspectionStatus = "ok" | "needs_attention" | "needs_replacement" | "removed" | "relocated"

export type DeviceInspection = {
  id: string
  service_execution_id: string
  device_id: string
  inspection_date: string
  status: InspectionStatus
  custom_data: Record<string, any>
  actions_taken: string[]
  photo_before?: string
  photo_after?: string
  observations?: string
  created_at: string
  device?: ClientLocationDevice
  service_execution?: ServiceExecution
}

export type ServiceProductUsage = {
  id: string
  service_execution_id: string
  product_id: string
  warehouse_id: string
  quantity_used: number
  quantity_unit: string
  quantity_in_storage_unit?: number
  unit_cost?: number
  total_cost?: number
  application_method?: string
  target_pest?: string
  dilution_rate?: string
  application_area?: string
  applied_at: string
  product?: InventoryProduct
  warehouse?: TechnicianWarehouse
  service_execution?: ServiceExecution
}

// =====================================================
// SOLICITUDES DE STOCK
// =====================================================

export type StockRequestStatus = "pending" | "approved" | "rejected"

export type StockRequest = {
  id: string
  company_id: string
  technician_id: string
  product_id: string
  quantity_requested: number
  reason?: string
  status: StockRequestStatus
  admin_notes?: string
  reviewed_by?: string
  reviewed_at?: string
  created_at: string
  updated_at: string
  // Relaciones
  product?: InventoryProduct
  technician?: {
    id: string
    full_name: string
    email: string
  }
  reviewed_by_user?: {
    id: string
    full_name: string
  }
}

export const STOCK_REQUEST_STATUSES: Record<StockRequestStatus, string> = {
  pending: "Pendiente",
  approved: "Aprobada",
  rejected: "Rechazada",
}

// =====================================================
// CONSTANTES
// =====================================================

export const SERVICE_CATEGORIES = {
  desratizacion: "Desratización",
  desinsectacion: "Desinsectación",
  control_aves: "Control de Aves",
  higienizado: "Higienizado",
  sanitizacion: "Sanitización",
  exclusion_plagas: "Exclusión de Plagas",
} as const

export const SERVICE_STATUSES = {
  scheduled: "Programado",
  confirmed: "Confirmado",
  in_progress: "En Progreso",
  completed: "Completado",
  cancelled: "Cancelado",
  rescheduled: "Reprogramado",
} as const

export const EXECUTION_STATUSES = {
  draft: "Borrador",
  in_progress: "En Progreso",
  completed: "Completado",
  pending_validation: "Pendiente de Validación",
  validated: "Validado",
  rejected: "Rechazado",
} as const

export const PAYMENT_STATUSES = {
  pending: "Pendiente",
  paid: "Pagado",
  overdue: "Vencido",
} as const

export const TRANSFER_TYPES = {
  main_to_technician: "Bodega Principal → Técnico",
  technician_to_main: "Técnico → Bodega Principal (Devolución)",
  technician_to_technician: "Entre Técnicos",
} as const

export const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    minimumFractionDigits: 0,
  }).format(amount)
}

export const getServiceCategoryColor = (category: ServiceCategory): string => {
  const colors = {
    desratizacion: "bg-orange-100 text-orange-800 border-orange-200",
    desinsectacion: "bg-green-100 text-green-800 border-green-200",
    control_aves: "bg-blue-100 text-blue-800 border-blue-200",
    higienizado: "bg-purple-100 text-purple-800 border-purple-200",
    sanitizacion: "bg-pink-100 text-pink-800 border-pink-200",
    exclusion_plagas: "bg-yellow-100 text-yellow-800 border-yellow-200",
  }
  return colors[category] || "bg-gray-100 text-gray-800 border-gray-200"
}
