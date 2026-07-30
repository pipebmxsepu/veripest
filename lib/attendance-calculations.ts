import type { TimeClockRecord, WorkSchedule, PermissionRequest, DailyAttendanceSummary, ClockState } from "@/types/attendance"

export function getCurrentClockState(records: TimeClockRecord[]): ClockState {
  const sorted = [...records].sort(
    (a, b) => new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime()
  )

  if (sorted.length === 0) return "idle"

  const last = sorted[sorted.length - 1]
  const today = new Date().toISOString().split("T")[0]
  const lastDate = new Date(last.recorded_at).toISOString().split("T")[0]

  if (lastDate !== today) return "idle"

  switch (last.record_type) {
    case "work_start": return "work_started"
    case "lunch_start": return "lunch_started"
    case "lunch_end": return "lunch_ended"
    case "work_end": return "work_ended"
    default: return "idle"
  }
}

export function getEnabledActions(state: ClockState): Record<string, boolean> {
  return {
    work_start: state === "idle",
    lunch_start: state === "work_started" || state === "lunch_ended",
    lunch_end: state === "lunch_started",
    work_end: state === "work_started" || state === "lunch_ended",
  }
}

export function parseTimeToMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number)
  return hours * 60 + minutes
}

export function minutesToTimeString(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`
}

function getDaySchedule(schedule: WorkSchedule, date: string): { start: string; end: string; lunchStart: string; lunchEnd: string } | null {
  const dayOfWeek = new Date(date).getDay()

  const dayEnabled = dayOfWeek === 0 ? schedule.work_sunday
    : dayOfWeek === 1 ? schedule.work_monday
    : dayOfWeek === 2 ? schedule.work_tuesday
    : dayOfWeek === 3 ? schedule.work_wednesday
    : dayOfWeek === 4 ? schedule.work_thursday
    : dayOfWeek === 5 ? schedule.work_friday
    : schedule.work_saturday

  if (!dayEnabled) return null

  const dayPrefix = dayOfWeek === 0 ? "sunday"
    : dayOfWeek === 1 ? "monday"
    : dayOfWeek === 2 ? "tuesday"
    : dayOfWeek === 3 ? "wednesday"
    : dayOfWeek === 4 ? "thursday"
    : dayOfWeek === 5 ? "friday"
    : "saturday"

  const dayStart = schedule[`${dayPrefix}_start` as keyof WorkSchedule] as string | null
  const dayEnd = schedule[`${dayPrefix}_end` as keyof WorkSchedule] as string | null
  const dayLunchStart = schedule[`${dayPrefix}_lunch_start` as keyof WorkSchedule] as string | null
  const dayLunchEnd = schedule[`${dayPrefix}_lunch_end` as keyof WorkSchedule] as string | null

  return {
    start: dayStart || schedule.start_time,
    end: dayEnd || schedule.end_time,
    lunchStart: dayLunchStart || schedule.lunch_start,
    lunchEnd: dayLunchEnd || schedule.lunch_end,
  }
}

export function isTechnicianScheduledForDate(schedule: WorkSchedule | null, date: string): boolean {
  if (!schedule) return true

  const dayOfWeek = new Date(date).getDay()

  return dayOfWeek === 0 ? schedule.work_sunday
    : dayOfWeek === 1 ? schedule.work_monday
    : dayOfWeek === 2 ? schedule.work_tuesday
    : dayOfWeek === 3 ? schedule.work_wednesday
    : dayOfWeek === 4 ? schedule.work_thursday
    : dayOfWeek === 5 ? schedule.work_friday
    : schedule.work_saturday
}

export function calculateDailySummary(
  records: TimeClockRecord[],
  schedule: WorkSchedule | null,
  permission: PermissionRequest | null,
  date: string
): DailyAttendanceSummary {
  const dayRecords = records.filter((r) => {
    const recordDate = new Date(r.recorded_at).toISOString().split("T")[0]
    return recordDate === date
  })

  const findRecord = (type: string) =>
    dayRecords.find((r) => r.record_type === type)

  const workStart = findRecord("work_start")
  const workEnd = findRecord("work_end")
  const lunchStart = findRecord("lunch_start")
  const lunchEnd = findRecord("lunch_end")

  if (permission?.status === "approved") {
    return {
      date,
      work_start: null,
      work_end: null,
      lunch_start: null,
      lunch_end: null,
      total_hours: 0,
      work_hours: 0,
      lunch_hours: 0,
      overtime_hours: 0,
      late_minutes: 0,
      early_departure_minutes: 0,
      has_permission: true,
      permission_type: permission.permission_type,
      status: "permission",
    }
  }

  if (!workStart) {
    return {
      date,
      work_start: null,
      work_end: null,
      lunch_start: null,
      lunch_end: null,
      total_hours: 0,
      work_hours: 0,
      lunch_hours: 0,
      overtime_hours: 0,
      late_minutes: 0,
      early_departure_minutes: 0,
      has_permission: false,
      permission_type: null,
      status: "absent",
    }
  }

  const startMin = new Date(workStart.recorded_at).getHours() * 60 + new Date(workStart.recorded_at).getMinutes()
  const endMin = workEnd
    ? new Date(workEnd.recorded_at).getHours() * 60 + new Date(workEnd.recorded_at).getMinutes()
    : new Date().getHours() * 60 + new Date().getMinutes()

  const lunchStartMin = lunchStart
    ? new Date(lunchStart.recorded_at).getHours() * 60 + new Date(lunchStart.recorded_at).getMinutes()
    : null
  const lunchEndMin = lunchEnd
    ? new Date(lunchEnd.recorded_at).getHours() * 60 + new Date(lunchEnd.recorded_at).getMinutes()
    : null

  const totalMinutes = endMin - startMin
  const lunchMinutes = lunchStartMin && lunchEndMin ? lunchEndMin - lunchStartMin : 0
  const workMinutes = totalMinutes - lunchMinutes

  const daySchedule = schedule ? getDaySchedule(schedule, date) : null
  const scheduleStart = daySchedule ? parseTimeToMinutes(daySchedule.start) : 480
  const scheduleEnd = daySchedule ? parseTimeToMinutes(daySchedule.end) : 1020

  const lateMinutes = Math.max(0, startMin - scheduleStart)
  const earlyDeparture = Math.max(0, scheduleEnd - endMin)

  const totalHours = totalMinutes / 60
  const workHours = workMinutes / 60
  const overtimeHours = Math.max(0, workHours - 8)

  return {
    date,
    work_start: workStart.recorded_at,
    work_end: workEnd?.recorded_at || null,
    lunch_start: lunchStart?.recorded_at || null,
    lunch_end: lunchEnd?.recorded_at || null,
    total_hours: Math.round(totalHours * 100) / 100,
    work_hours: Math.round(workHours * 100) / 100,
    lunch_hours: Math.round((lunchMinutes / 60) * 100) / 100,
    overtime_hours: Math.round(overtimeHours * 100) / 100,
    late_minutes: lateMinutes,
    early_departure_minutes: earlyDeparture,
    has_permission: false,
    permission_type: null,
    status: workEnd ? "present" : "present",
  }
}

export function calculateWeeklySummary(
  dailySummaries: DailyAttendanceSummary[]
): {
  total_hours: number
  total_overtime: number
  total_late_minutes: number
  total_early_departure: number
  days_present: number
  days_absent: number
  days_permission: number
} {
  return dailySummaries.reduce(
    (acc, day) => ({
      total_hours: acc.total_hours + day.total_hours,
      total_overtime: acc.total_overtime + day.overtime_hours,
      total_late_minutes: acc.total_late_minutes + day.late_minutes,
      total_early_departure: acc.total_early_departure + day.early_departure_minutes,
      days_present: acc.days_present + (day.status === "present" ? 1 : 0),
      days_absent: acc.days_absent + (day.status === "absent" ? 1 : 0),
      days_permission: acc.days_permission + (day.status === "permission" ? 1 : 0),
    }),
    { total_hours: 0, total_overtime: 0, total_late_minutes: 0, total_early_departure: 0, days_present: 0, days_absent: 0, days_permission: 0 }
  )
}
