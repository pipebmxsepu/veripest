import { createClient } from "@/lib/supabase/server"
import { isWeekend } from "date-fns"

export async function getChileanHolidays(year?: number): Promise<{ date: string; name: string }[]> {
  try {
    const supabase = await createClient()

    let query = supabase
      .from("chilean_holidays")
      .select("holiday_date, holiday_name")

    if (year) {
      query = query
        .gte("holiday_date", `${year}-01-01`)
        .lte("holiday_date", `${year}-12-31`)
    }

    const { data } = await query.order("holiday_date")

    return (data || []).map((h) => ({
      date: h.holiday_date,
      name: h.holiday_name,
    }))
  } catch {
    return []
  }
}

export async function isHoliday(dateStr: string): Promise<boolean> {
  const holidays = await getChileanHolidays()
  return holidays.some((h) => h.date === dateStr)
}

export async function isBusinessDay(dateStr: string): Promise<boolean> {
  // new Date("YYYY-MM-DD") parsea como medianoche UTC; isWeekend (date-fns)
  // evalua el dia de la semana en hora local del servidor, asi que en un
  // timezone detras de UTC el dia calculado cae en el dia calendario
  // anterior -- un lunes podia leerse como domingo y quedar excluido del
  // conteo de dias habiles. Se construye la fecha con los componentes
  // locales para evitar el corrimiento.
  const [y, m, d] = dateStr.split("-").map(Number)
  if (isWeekend(new Date(y, m - 1, d))) return false
  return !(await isHoliday(dateStr))
}

export async function countBusinessDays(startDate: string, endDate: string): Promise<number> {
  let count = 0
  // Construidas con componentes locales (no new Date(str), que parsea UTC
  // medianoche) para que toISOString() mas abajo no arrastre el mismo
  // corrimiento de un dia hacia atras al recomponer dateStr.
  const [sy, sm, sd] = startDate.split("-").map(Number)
  const [ey, em, ed] = endDate.split("-").map(Number)
  const current = new Date(sy, sm - 1, sd)
  const end = new Date(ey, em - 1, ed)

  while (current <= end) {
    const y = current.getFullYear()
    const m = String(current.getMonth() + 1).padStart(2, "0")
    const d = String(current.getDate()).padStart(2, "0")
    const dateStr = `${y}-${m}-${d}`
    if (await isBusinessDay(dateStr)) {
      count++
    }
    current.setDate(current.getDate() + 1)
  }

  return count
}
