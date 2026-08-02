// Types for service execution module

export interface ServiceExecution {
  id: string
  scheduled_service_id: string
  started_at: string | null
  completed_at: string | null
  actual_duration_minutes: number | null
  work_description: string | null
  areas_treated: string[] | null
  techniques_used: string[] | null
  observations: string | null
  recommendations: string | null
  client_signature_url: string | null
  client_name_signed: string | null
  client_position: string | null
  client_satisfaction_rating: number | null
  before_photos: string[] | null
  during_photos: string[] | null
  after_photos: string[] | null
  payment_status: "pending" | "paid" | "overdue"
  payment_date: string | null
  certificate_generated: boolean
  certificate_url: string | null
  executed_by: string
  created_at: string
  updated_at: string
}

export interface DeviceInspection {
  id: string
  service_execution_id: string
  device_id: string
  device_number: string
  device_type: string
  device_type_id: string | null
  zone_name: string | null
  status: "pending" | "inspected" | "skipped" | "ok"
  condition: "good" | "damaged" | "needs_replacement" | "missing" | null
  activity_level: 0 | 1 | 2 | 3 | 4 | 5 | null
  findings: string | null
  actions_taken: string | null
  bait_replaced: boolean
  bait_consumed_percentage: number | null
  photo_url: string | null
  inspected_at: string | null
  form_data: Record<string, unknown>
  units_consumed: number
  bait_grams_used: number
  photo_urls: string[]
  qr_scanned?: boolean
  qr_code?: string
  is_virtual?: boolean
}

// A single field definition from device_type_custom_fields
export interface DeviceFormField {
  id: string
  device_type_id: string
  field_name: string
  field_label: string
  field_type: "boolean" | "select" | "multiselect" | "number" | "text" | "photo" | "info"
  is_required: boolean
  field_options: string[] | null // parsed from JSON string in DB
  conditional_on: string | null
  conditional_value: string | null
  auto_trigger: string | null    // e.g. 'force_true_if:porcentaje_consumo=100%'
  display_group: string | null
  input_hint: string | null
  display_order: number           // real column name in device_type_custom_fields
}

// A single product usage entry tracked per inspection
export interface ProductUsageEntry {
  product_id: string
  product_name: string
  quantity: number
  unit: string
  material_type: "bait" | "unit" | "plate" | "tube"
}

// Accumulated materials during an inspection session (client-side state)
export interface AccumulatedMaterials {
  // key: device type name, value: count of units replaced
  units_by_type: Record<string, number>
  // total bait grams across all devices (to be assigned to products in summary)
  total_bait_grams: number
  // TUV-specific counters
  adhesive_plates: number
  uv_tubes: number
  // Captura Viva con Lámina — separate from TUV plates
  cv_plates: number
  product_usages?: ProductUsageEntry[]
}

// A product entry in the summary step (before assigning to bodega)
export interface MaterialProductEntry {
  material_type: "bait" | "unit" | "plate" | "cv_plate" | "tube"
  device_type_name: string
  total_quantity: number
  unit: string // "gr", "u", "placa", "tubo"
  product_id: string | null
  product_name: string | null
  // If split into 2 products for bait
  split: boolean
  product_id_2: string | null
  product_name_2: string | null
  quantity_2: number | null
}

export interface ProductApplication {
  id: string
  service_execution_id: string
  product_id: string
  product_name: string
  quantity_used: number
  unit: string
  application_method: string | null
  target_pest: string | null
  areas_applied: string[] | null
  dilution_ratio: string | null
  applied_at: string
}

export interface ExecutionStep {
  id: string
  title: string
  description: string
  status: "pending" | "in_progress" | "completed"
}

export interface ServiceWithDetails {
  id: string
  scheduled_date: string
  scheduled_time: string | null
  status: string
  service_price: number
  special_instructions: string | null
  client_id: string
  client_name: string
  location_id: string
  location_name: string
  location_address: string
  service_type_id: string
  service_type_name: string
  service_type_category: string
  technician_id: string
  technician_name: string
  execution?: ServiceExecution | null
}

export interface ExecutionFormData {
  work_description: string
  areas_treated: string[]
  techniques_used: string[]
  observations: string
  recommendations: string
}

export interface SignatureData {
  signature_url: string
  client_name: string
  client_position: string
  satisfaction_rating: number
}

export interface DetectedPest {
  name: string
  count: number | null
  source: "inspection" | "area_form"
  zone: string
}

export interface EquipmentCondition {
  device_id: string
  device_name: string
  zone: string
  condition: string
  details: string[]
}

export interface ZoneSummary {
  zone: string
  categories: Record<string, { device_count: number; details: string[] }>
}
