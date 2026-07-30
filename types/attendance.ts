export type ClockRecordType = "work_start" | "lunch_start" | "lunch_end" | "work_end"

export type PermissionType = "half_day" | "full_day" | "vacation"

export type PermissionStatus = "pending" | "approved" | "rejected"

export interface TimeClockRecord {
  id: string
  technician_id: string
  company_id: string
  record_type: ClockRecordType
  recorded_at: string
  latitude: number | null
  longitude: number | null
  gps_accuracy_meters: number | null
  recorded_by: string
  notes: string | null
  created_at: string
}

export interface DaySchedule {
  enabled: boolean
  start: string | null
  end: string | null
  lunch_start: string | null
  lunch_end: string | null
}

export interface WorkSchedule {
  id: string
  technician_id: string
  company_id: string
  schedule_name: string
  start_time: string
  end_time: string
  lunch_start: string
  lunch_end: string
  work_monday: boolean
  work_tuesday: boolean
  work_wednesday: boolean
  work_thursday: boolean
  work_friday: boolean
  work_saturday: boolean
  work_sunday: boolean
  monday_start: string | null
  monday_end: string | null
  monday_lunch_start: string | null
  monday_lunch_end: string | null
  tuesday_start: string | null
  tuesday_end: string | null
  tuesday_lunch_start: string | null
  tuesday_lunch_end: string | null
  wednesday_start: string | null
  wednesday_end: string | null
  wednesday_lunch_start: string | null
  wednesday_lunch_end: string | null
  thursday_start: string | null
  thursday_end: string | null
  thursday_lunch_start: string | null
  thursday_lunch_end: string | null
  friday_start: string | null
  friday_end: string | null
  friday_lunch_start: string | null
  friday_lunch_end: string | null
  saturday_start: string | null
  saturday_end: string | null
  saturday_lunch_start: string | null
  saturday_lunch_end: string | null
  sunday_start: string | null
  sunday_end: string | null
  sunday_lunch_start: string | null
  sunday_lunch_end: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface PermissionRequest {
  id: string
  technician_id: string
  company_id: string
  permission_type: PermissionType
  status: PermissionStatus
  permission_date: string | null
  start_time: string | null
  end_time: string | null
  start_date: string | null
  end_date: string | null
  total_days: number
  reason: string
  admin_notes: string | null
  approved_by: string | null
  reviewed_at: string | null
  created_at: string
  updated_at: string
  // Joined fields
  technician?: { full_name: string; email?: string }
  reviewer?: { full_name: string }
}

export interface ChileanHoliday {
  id: string
  holiday_date: string
  holiday_name: string
  is_recurring: boolean
}

export interface AttendanceCorrection {
  id: string
  record_id: string
  corrected_by: string
  original_value: string
  corrected_value: string
  reason: string
  created_at: string
  // Joined
  record?: TimeClockRecord
  corrector?: { full_name: string }
}

export type ClockState = "idle" | "work_started" | "lunch_started" | "lunch_ended" | "work_ended"

export interface DailyAttendanceSummary {
  date: string
  work_start: string | null
  work_end: string | null
  lunch_start: string | null
  lunch_end: string | null
  total_hours: number
  work_hours: number
  lunch_hours: number
  overtime_hours: number
  late_minutes: number
  early_departure_minutes: number
  has_permission: boolean
  permission_type: PermissionType | null
  status: "present" | "absent" | "permission" | "partial"
}

export interface AttendanceMetrics {
  total_technicians: number
  present_today: number
  absent_today: number
  on_permission: number
  total_hours_today: number
  total_overtime_today: number
  pending_permissions: number
}
