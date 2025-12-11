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
  zone_name: string | null
  status: "pending" | "inspected" | "skipped"
  condition: "good" | "damaged" | "needs_replacement" | "missing" | null
  activity_level: 0 | 1 | 2 | 3 | 4 | 5 | null
  findings: string | null
  actions_taken: string | null
  bait_replaced: boolean
  bait_consumed_percentage: number | null
  photo_url: string | null
  inspected_at: string | null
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
