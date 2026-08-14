import type { MonthlyData } from "@/types/financial"

export interface RevenueForecast {
  projectedAmount: number
  method: "trend" | "run_rate" | "insufficient_data"
  monthOverMonthGrowth: number | null
  historyMonths: number
}

/**
 * Proyecta el ingreso del proximo mes a partir del historial mensual real.
 *
 * El mes en curso esta incompleto, asi que se normaliza a un "run rate"
 * (monto acumulado / dias transcurridos * dias del mes) antes de usarlo,
 * tanto para el calculo de tendencia como para el delta mostrado al
 * usuario -- comparar un mes a medio cerrar contra un mes completo
 * subestima sistematicamente el crecimiento.
 *
 * Con 2+ meses de historial (incluyendo el run rate del mes actual) se
 * ajusta una regresion lineal simple y se proyecta un punto hacia
 * adelante. Con menos historial, se usa el run rate del mes actual como
 * mejor estimacion disponible. Sin ingresos este mes, no hay base para
 * proyectar nada.
 */
export function forecastNextMonthRevenue(
  incomeByMonth: MonthlyData[],
  referenceDate: Date = new Date(),
): RevenueForecast {
  const sorted = [...incomeByMonth].sort((a, b) => a.month.localeCompare(b.month))

  const currentMonthKey = `${referenceDate.getFullYear()}-${String(referenceDate.getMonth() + 1).padStart(2, "0")}`
  const daysInMonth = new Date(referenceDate.getFullYear(), referenceDate.getMonth() + 1, 0).getDate()
  const daysElapsed = referenceDate.getDate()

  const currentEntry = sorted.find((m) => m.month === currentMonthKey)
  const currentAmount = currentEntry?.amount || 0

  const priorMonths = sorted.filter((m) => m.month < currentMonthKey)
  const previousAmount = priorMonths.length > 0 ? priorMonths[priorMonths.length - 1].amount : 0

  const runRateCurrent = daysElapsed > 0 ? (currentAmount / daysElapsed) * daysInMonth : 0
  const monthOverMonthGrowth = previousAmount > 0 ? ((runRateCurrent - previousAmount) / previousAmount) * 100 : null

  // Ultimos 3 meses cerrados + el run rate del mes en curso, en orden cronologico.
  const fitSeries = [...priorMonths.slice(-3).map((m) => m.amount), runRateCurrent]
  const nonZeroPoints = fitSeries.filter((v) => v > 0).length

  if (nonZeroPoints < 2) {
    if (currentAmount > 0) {
      return { projectedAmount: Math.round(runRateCurrent), method: "run_rate", monthOverMonthGrowth, historyMonths: priorMonths.length }
    }
    return { projectedAmount: 0, method: "insufficient_data", monthOverMonthGrowth: null, historyMonths: priorMonths.length }
  }

  const n = fitSeries.length
  const xs = fitSeries.map((_, i) => i)
  const sumX = xs.reduce((a, b) => a + b, 0)
  const sumY = fitSeries.reduce((a, b) => a + b, 0)
  const sumXY = xs.reduce((acc, x, i) => acc + x * fitSeries[i], 0)
  const sumX2 = xs.reduce((acc, x) => acc + x * x, 0)
  const denom = n * sumX2 - sumX * sumX

  const slope = denom !== 0 ? (n * sumXY - sumX * sumY) / denom : 0
  const intercept = (sumY - slope * sumX) / n
  const projectedAmount = Math.max(0, intercept + slope * n)

  return {
    projectedAmount: Math.round(projectedAmount),
    method: "trend",
    monthOverMonthGrowth,
    historyMonths: priorMonths.length,
  }
}
