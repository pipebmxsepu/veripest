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
  if (isWeekend(new Date(dateStr))) return false
  return !(await isHoliday(dateStr))
}

export async function countBusinessDays(startDate: string, endDate: string): Promise<number> {
  let count = 0
  const current = new Date(startDate)
  const end = new Date(endDate)

  while (current <= end) {
    const dateStr = current.toISOString().split("T")[0]
    if (await isBusinessDay(dateStr)) {
      count++
    }
    current.setDate(current.getDate() + 1)
  }

  return count
}
