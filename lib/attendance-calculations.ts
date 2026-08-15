import type { TimeClockRecord, WorkSchedule, PermissionRequest, DailyAttendanceSummary, ClockState } from "@/types/attendance"

// El servidor (Vercel/Node) corre en UTC, no en hora de Chile. Comparar
// horas de marcaje contra un horario de turno (ej. "09:00") usando
// Date.getHours()/toISOString() -- como hacia este archivo antes -- toma la
// hora UTC, no la de Chile: cada marcaje aparecia con ~3-4 horas de atraso
// falso, y un marcaje despues de las ~20:00 hora Chile quedaba bucketeado en
// el dia UTC siguiente. Mismo tipo de bug que ya se corrigio para
// started_at/completed_at en actions/services.ts.
const CHILE_TZ = "America/Santiago"

export function toChileDateString(iso: string): string {
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: CHILE_TZ })
}

export function toChileMinutesOfDay(iso: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CHILE_TZ,
    hourCycle: "h23",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(new Date(iso))
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0") % 24
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0")
  return hour * 60 + minute
}

// Offset (en minutos) de America/Santiago respecto a UTC para el instante
// dado -- calculado en vivo (no hardcodeado) porque Chile cambia entre
// UTC-3/UTC-4 segun horario de verano.
function chileOffsetMinutes(instant: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CHILE_TZ,
    hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(instant)
  const map: Record<string, string> = {}
  for (const p of parts) map[p.type] = p.value
  const asUTC = Date.UTC(
    Number(map.year), Number(map.month) - 1, Number(map.day),
    Number(map.hour), Number(map.minute), Number(map.second),
  )
  return (asUTC - instant.getTime()) / 60000
}

// Convierte un dia calendario en hora de Chile ("YYYY-MM-DD") al rango de
// instantes UTC que hay que usar en un filtro .gte/.lte contra una columna
// timestamptz, para que "el dia X" signifique el dia X en Chile y no en UTC.
export function chileDayRangeToUtc(dateStr: string): { startUtc: string; endUtc: string } {
  const offsetMin = chileOffsetMinutes(new Date(`${dateStr}T12:00:00Z`))
  const startUtcMs = Date.parse(`${dateStr}T00:00:00Z`) - offsetMin * 60000
  const endUtcMs = Date.parse(`${dateStr}T23:59:59.999Z`) - offsetMin * 60000
  return { startUtc: new Date(startUtcMs).toISOString(), endUtc: new Date(endUtcMs).toISOString() }
}

export function getCurrentClockState(records: TimeClockRecord[]): ClockState {
  const sorted = [...records].sort(
    (a, b) => new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime()
  )

  if (sorted.length === 0) return "idle"

  const last = sorted[sorted.length - 1]
  const today = toChileDateString(new Date().toISOString())
  const lastDate = toChileDateString(last.recorded_at)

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
  const dayRecords = records.filter((r) => toChileDateString(r.recorded_at) === date)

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

  // startMin/endMin son minutos-del-dia (0-1439) -- sirven para comparar
  // contra el horario ("¿llego despues de las 08:00?"), pero NO sirven para
  // calcular horas trabajadas: si un work_start quedo abierto (sin
  // work_end) de un dia anterior, restar minutos-del-dia contra "ahora" en
  // un dia distinto puede dar negativo (ej. entro a las 20:50 y "ahora" son
  // las 01:24 del dia siguiente -> 84 - 1250 = -1166 min = -19.4h). Las
  // horas trabajadas se calculan aparte con la diferencia real de timestamps.
  const startMin = toChileMinutesOfDay(workStart.recorded_at)
  const endMin = workEnd ? toChileMinutesOfDay(workEnd.recorded_at) : toChileMinutesOfDay(new Date().toISOString())

  const startInstant = new Date(workStart.recorded_at).getTime()
  const endInstant = workEnd ? new Date(workEnd.recorded_at).getTime() : Date.now()
  const totalMinutes = Math.max(0, (endInstant - startInstant) / 60000)

  const lunchStartInstant = lunchStart ? new Date(lunchStart.recorded_at).getTime() : null
  const lunchEndInstant = lunchEnd ? new Date(lunchEnd.recorded_at).getTime() : null
  const lunchMinutes =
    lunchStartInstant && lunchEndInstant ? Math.max(0, (lunchEndInstant - lunchStartInstant) / 60000) : 0
  const workMinutes = Math.max(0, totalMinutes - lunchMinutes)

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
