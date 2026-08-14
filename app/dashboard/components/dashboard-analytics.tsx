import { getFinancialSummary } from "@/actions/financial"
import { getServiceStatusDistribution, getTechnicianServiceStats } from "@/actions/dashboard-analytics"
import { IncomeExpenseChart } from "@/app/dashboard/finance/components/income-expense-chart"
import { ClientRanking } from "@/app/dashboard/finance/components/client-ranking"
import { ServiceStatusChart } from "./analytics/service-status-chart"
import { TechnicianPerformanceChart } from "./analytics/technician-performance-chart"

interface DashboardAnalyticsProps {
  companyId: string
}

export async function DashboardAnalytics({ companyId }: DashboardAnalyticsProps) {
  const [summaryResult, statusDistribution, technicianStats] = await Promise.all([
    getFinancialSummary({ range: "year" }),
    getServiceStatusDistribution(companyId),
    getTechnicianServiceStats(companyId),
  ])

  const summary = summaryResult.success ? summaryResult.data : undefined

  return (
    <div className="space-y-4 lg:space-y-6">
      <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
        <IncomeExpenseChart incomeData={summary?.incomeByMonth || []} expenseData={summary?.expensesByMonth || []} />
        <ServiceStatusChart data={statusDistribution} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
        <ClientRanking clients={summary?.incomeByClient || []} />
        <TechnicianPerformanceChart data={technicianStats} />
      </div>
    </div>
  )
}
