export interface TechnicianSpecialty {
  id: string
  technician_id: string
  specialty_type: string
  level: "basic" | "intermediate" | "advanced" | "expert"
  years_experience?: number
  notes?: string
  created_at: string
}

export interface TechnicianCertification {
  id: string
  technician_id: string
  name: string
  issuer: string
  issue_date: string
  expiry_date?: string
  certificate_number?: string
  file_url?: string
  status: "active" | "expired" | "pending_renewal"
  created_at: string
}

export interface TechnicianAvailability {
  id: string
  technician_id: string
  day_of_week: 0 | 1 | 2 | 3 | 4 | 5 | 6
  is_available: boolean
  start_time?: string
  end_time?: string
  notes?: string
}

export interface TechnicianAbsence {
  id: string
  technician_id: string
  start_date: string
  end_date: string
  reason: "vacation" | "sick" | "personal" | "training" | "other"
  status: "pending" | "approved" | "rejected"
  notes?: string
  created_at: string
}

export interface TechnicianPerformance {
  id: string
  technician_id: string
  total_services: number
  completed_services: number
  cancelled_services: number
  average_rating?: number
  total_revenue: number
  average_service_time?: number
  last_service_date?: string
  updated_at: string
}
