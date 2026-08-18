"use server"

import { createClient } from "@/lib/supabase/server"

interface AvailabilityCheck {
  available: boolean
  worksThatDay: boolean
  timeInSchedule: boolean
  inLunchBreak: boolean
  schedule: {
    start_time: string
    end_time: string
    lunch_start: string
    lunch_end: string
  } | null
  message: string
}

export async function checkTechnicianAvailability(
  technicianId: string,
  date: string,
  time?: string
): Promise<AvailabilityCheck> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return {
      available: false,
      worksThatDay: false,
      timeInSchedule: false,
      inLunchBreak: false,
      schedule: null,
      message: "No autenticado",
    }
  }

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id, role")
    .eq("id", user.id)
    .single()

  if (!profile?.company_id) {
    return {
      available: false,
      worksThatDay: false,
      timeInSchedule: false,
      inLunchBreak: false,
      schedule: null,
      message: "No se encontró la empresa",
    }
  }

  const { data: technician } = await supabase
    .from("user_profiles")
    .select("id")
    .eq("id", technicianId)
    .eq("company_id", profile.company_id)
    .single()

  if (!technician) {
    return {
      available: false,
      worksThatDay: false,
      timeInSchedule: false,
      inLunchBreak: false,
      schedule: null,
      message: "No autorizado",
    }
  }

  const { data: schedule } = await supabase
    .from("work_schedules")
    .select("*")
    .eq("technician_id", technicianId)
    .eq("is_active", true)
    .single()

  if (!schedule) {
    return {
      available: true,
      worksThatDay: true,
      timeInSchedule: true,
      inLunchBreak: false,
      schedule: null,
      message: "Sin horario definido — se asume disponible",
    }
  }

  const targetDate = new Date(date + "T12:00:00")
  const dayOfWeek = targetDate.getDay()
  const dayEnabled =
    dayOfWeek === 0 ? schedule.work_sunday :
    dayOfWeek === 1 ? schedule.work_monday :
    dayOfWeek === 2 ? schedule.work_tuesday :
    dayOfWeek === 3 ? schedule.work_wednesday :
    dayOfWeek === 4 ? schedule.work_thursday :
    dayOfWeek === 5 ? schedule.work_friday :
    schedule.work_saturday

  const dayNames = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"]
  const dayName = dayNames[dayOfWeek]

  if (!dayEnabled) {
    return {
      available: false,
      worksThatDay: false,
      timeInSchedule: false,
      inLunchBreak: false,
      schedule: {
        start_time: schedule.start_time,
        end_time: schedule.end_time,
        lunch_start: schedule.lunch_start,
        lunch_end: schedule.lunch_end,
      },
      message: `${dayName} — el técnico no trabaja este día`,
    }
  }

  if (!time) {
    return {
      available: true,
      worksThatDay: true,
      timeInSchedule: true,
      inLunchBreak: false,
      schedule: {
        start_time: schedule.start_time,
        end_time: schedule.end_time,
        lunch_start: schedule.lunch_start,
        lunch_end: schedule.lunch_end,
      },
      message: `${dayName} — disponible según horario`,
    }
  }

  const [reqH, reqM] = time.split(":").map(Number)
  const requestMinutes = reqH * 60 + reqM

  const [startH, startM] = schedule.start_time.split(":").map(Number)
  const startMinutes = startH * 60 + startM

  const [endH, endM] = schedule.end_time.split(":").map(Number)
  const endMinutes = endH * 60 + endM

  const [lunchStartH, lunchStartM] = schedule.lunch_start.split(":").map(Number)
  const lunchStartMinutes = lunchStartH * 60 + lunchStartM

  const [lunchEndH, lunchEndM] = schedule.lunch_end.split(":").map(Number)
  const lunchEndMinutes = lunchEndH * 60 + lunchEndM

  const timeInSchedule = requestMinutes >= startMinutes && requestMinutes <= endMinutes
  const inLunchBreak = requestMinutes >= lunchStartMinutes && requestMinutes < lunchEndMinutes

  if (!timeInSchedule) {
    return {
      available: false,
      worksThatDay: true,
      timeInSchedule: false,
      inLunchBreak: false,
      schedule: {
        start_time: schedule.start_time,
        end_time: schedule.end_time,
        lunch_start: schedule.lunch_start,
        lunch_end: schedule.lunch_end,
      },
      message: `${time} está fuera de la jornada (${schedule.start_time}–${schedule.end_time})`,
    }
  }

  if (inLunchBreak) {
    return {
      available: true,
      worksThatDay: true,
      timeInSchedule: true,
      inLunchBreak: true,
      schedule: {
        start_time: schedule.start_time,
        end_time: schedule.end_time,
        lunch_start: schedule.lunch_start,
        lunch_end: schedule.lunch_end,
      },
      message: `${time} cae en horario de colación (${schedule.lunch_start}–${schedule.lunch_end})`,
    }
  }

  return {
    available: true,
    worksThatDay: true,
    timeInSchedule: true,
    inLunchBreak: false,
    schedule: {
      start_time: schedule.start_time,
      end_time: schedule.end_time,
      lunch_start: schedule.lunch_start,
      lunch_end: schedule.lunch_end,
    },
    message: `${dayName} ${time} — disponible según horario`,
  }
}
