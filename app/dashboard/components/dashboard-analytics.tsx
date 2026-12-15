import { getFinancialSummary } from "@/actions/financial"
import { getServiceStatusDistribution, getTechnicianServiceStats } from "@/actions/dashboard-analytics"
import { forecastNextMonthRevenue } from "@/lib/revenue-forecast"
import type { MonthlyData } from "@/types/financial"
import { ClientRanking } from "@/app/dashboard/finance/components/client-ranking"
import { KpiDisplaySettings } from "./analytics/kpi-display-settings"
import { KpiTrendCard } from "./analytics/kpi-trend-card"
import { RevenueForecastCard } from "./analytics/revenue-forecast-card"
import { RevenueTrendChart } from "./analytics/revenue-trend-chart"
import { ServiceStatusChart } from "./analytics/service-status-chart"
import { TechnicianPerformanceChart } from "./analytics/technician-performance-chart"

interface DashboardAnalyticsProps {
  companyId: string
  userId: string
}

function currentMonthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`
}

function monthDelta(byMonth: MonthlyData[], currentKey: string): { current: number; previous: number; delta: number | null } {
  const sorted = [...byMonth].sort((a, b) => a.month.localeCompare(b.month))
  const current = sorted.find((m) => m.month === currentKey)?.amount || 0
  const priorMonths = sorted.filter((m) => m.month < currentKey)
  const previous = priorMonths.length > 0 ? priorMonths[priorMonths.length - 1].amount : 0
  const delta = previous > 0 ? ((current - previous) / previous) * 100 : null
  return { current, previous, delta }
}

function sparkline(byMonth: MonthlyData[], currentKey: string, count = 6): number[] {
  return [...byMonth]
    .sort((a, b) => a.month.localeCompare(b.month))
    .filter((m) => m.month <= currentKey)
    .slice(-count)
    .map((m) => m.amount)
}

export async function DashboardAnalytics({ companyId, userId }: DashboardAnalyticsProps) {
  const [summaryResult, statusDistribution, technicianStats] = await Promise.all([
    getFinancialSummary({ range: "year" }),
    getServiceStatusDistribution(companyId),
    getTechnicianServiceStats(companyId),
  ])

  const summary = summaryResult.success ? summaryResult.data : undefined
  const incomeByMonth = summary?.incomeByMonth || []
  const expensesByMonth = summary?.expensesByMonth || []

  const now = new Date()
  const nowKey = currentMonthKey(now)

  const income = monthDelta(incomeByMonth, nowKey)
  const expenses = monthDelta(expensesByMonth, nowKey)
  const profitCurrent = income.current - expenses.current
  const profitPrevious = income.previous - expenses.previous
  const profitDelta = profitPrevious !== 0 ? ((profitCurrent - profitPrevious) / Math.abs(profitPrevious)) * 100 : null

  const profitByMonth: MonthlyData[] = [...new Set([...incomeByMonth, ...expensesByMonth].map((m) => m.month))].map(
    (month) => {
      const inc = incomeByMonth.find((m) => m.month === month)
      const exp = expensesByMonth.find((m) => m.month === month)
      return {
        month,
        year: inc?.year || exp?.year || now.getFullYear(),
        monthName: inc?.monthName || exp?.monthName || month,
        amount: (inc?.amount || 0) - (exp?.amount || 0),
      }
    },
  )

  const forecast = forecastNextMonthRevenue(incomeByMonth, now)

  return (
    <div className="space-y-4 lg:space-y-6">
      <KpiDisplaySettings scope={`${companyId}:${userId}`} indicators={[
        { id: "income", label: "Ingresos", card: (
          <KpiTrendCard
            label="Ingresos del Mes"
            value={`$${income.current.toLocaleString("es-CL")}`}
            deltaPercent={income.delta}
            sparklineData={sparkline(incomeByMonth, nowKey)}
            icon="income"
            accent="emerald"
          />
        ) },
        { id: "expenses", label: "Gastos", card: (
          <KpiTrendCard
            label="Gastos del Mes"
            value={`$${expenses.current.toLocaleString("es-CL")}`}
            deltaPercent={expenses.delta}
            sparklineData={sparkline(expensesByMonth, nowKey)}
            icon="expense"
            accent="red"
            invertDeltaColor
          />
        ) },
        { id: "profit", label: "Utilidad", card: (
          <KpiTrendCard
            label="Utilidad del Mes"
            value={`$${profitCurrent.toLocaleString("es-CL")}`}
            deltaPercent={profitDelta}
            sparklineData={sparkline(profitByMonth, nowKey)}
            icon="profit"
            accent={profitCurrent >= 0 ? "blue" : "red"}
          />
        ) },
        { id: "forecast", label: "Proyección de ingresos", card: <RevenueForecastCard forecast={forecast} /> },
      ]} />

      <div className="grid gap-4 lg:grid-cols-3 lg:gap-6 [&>*]:min-w-0">
        <RevenueTrendChart
          incomeData={incomeByMonth}
          expenseData={expensesByMonth}
          forecastAmount={forecast.projectedAmount}
          forecastAvailable={forecast.method !== "insufficient_data"}
        />
        <ServiceStatusChart data={statusDistribution} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2 lg:gap-6 [&>*]:min-w-0">
        <ClientRanking clients={summary?.incomeByClient || []} />
        <TechnicianPerformanceChart data={technicianStats} />
      </div>
    </div>
  )
}
