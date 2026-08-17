import { Suspense } from "react"
import { getIncomeRecords, getFinancialSummary } from "@/actions/financial"
import { IncomeTableEnhanced } from "./components/income-table-enhanced"
import { IncomeStatsEnhanced } from "./components/income-stats-enhanced"
import { CollectionAlerts } from "./components/collection-alerts"
import { Loader2Icon } from "lucide-react"

export const dynamic = "force-dynamic"

export const metadata = {
  title: "Ingresos | VeriPest",
  description: "Gestión de ingresos y pagos de servicios",
}

export default async function IncomePage() {
  const [{ data: incomeRecords, error }, { data: summary, error: summaryError }] = await Promise.all([
    getIncomeRecords({ range: "month" }),
    getFinancialSummary({ range: "month" }),
  ])

  if (error || summaryError) {
    return (
      <div className="w-full min-h-screen">
        <div className="w-full max-w-none p-3 sm:p-4 lg:p-6">
          <div className="rounded-2xl border border-destructive/50 bg-destructive/10 p-4">
            <p className="text-sm text-destructive font-medium">Error al cargar los ingresos: {error || summaryError}</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full min-h-screen">
      <div className="w-full max-w-none p-3 sm:p-4 lg:p-6 space-y-4 lg:space-y-6">
        {/* Header */}
        <div className="w-full">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="min-w-0 flex-1">
              <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-foreground">
                <span className="truncate">Ingresos</span>
              </h1>
              <p className="text-muted-foreground text-sm sm:text-base lg:text-lg mt-1">
                Todos los servicios realizados, vistos como ingreso financiero
              </p>
            </div>
          </div>
        </div>

        <div data-tour="income-stats">
          <Suspense fallback={<div className="flex items-center justify-center py-12"><Loader2Icon className="h-8 w-8 animate-spin text-muted-foreground" /></div>}>
            {summary && <IncomeStatsEnhanced summary={summary} />}
          </Suspense>
        </div>

        <Suspense fallback={<div className="flex items-center justify-center py-12"><Loader2Icon className="h-8 w-8 animate-spin text-muted-foreground" /></div>}>
          <CollectionAlerts />
        </Suspense>

        <div data-tour="income-table">
          <Suspense fallback={<div className="flex items-center justify-center py-12"><Loader2Icon className="h-8 w-8 animate-spin text-muted-foreground" /></div>}>
            <IncomeTableEnhanced initialData={incomeRecords || []} />
          </Suspense>
        </div>
      </div>
    </div>
  )
}
