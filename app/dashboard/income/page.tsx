import Link from "next/link"
import { Suspense, use } from "react"
import { getIncomePage, getFinancialSummary } from "@/actions/financial"
import { IncomeTableEnhanced } from "./components/income-table-enhanced"
import { IncomeStatsEnhanced } from "./components/income-stats-enhanced"
import { CollectionAlerts } from "./components/collection-alerts"
import { TopDebtors } from "./components/top-debtors"
import { Skeleton } from "@/components/ui/skeleton"

export const dynamic = "force-dynamic"

export const metadata = {
  title: "Ingresos | VeriPest",
  description: "Gestión de ingresos y pagos de servicios",
}

export default function IncomePage() {
  const records = getIncomePage({ range: "month" })
  const summary = getFinancialSummary({ range: "month" })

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

        <nav aria-label="Reportes de cobranza" className="flex flex-wrap gap-2">
          <Link href="/dashboard/income/portfolio" className="rounded-lg border px-3 py-2 text-sm font-medium hover:bg-muted">Cartera histórica</Link>
          <Link href="/dashboard/income/portfolio#pagos" className="rounded-lg border px-3 py-2 text-sm font-medium hover:bg-muted">Distribución de abonos</Link>
        </nav>

        <Suspense fallback={<IncomePlaceholder label="Cargando resumen de ingresos" compact />}>
          <IncomeSummary result={summary} />
        </Suspense>

        <Suspense fallback={<IncomePlaceholder label="Cargando registro de ingresos" />}>
          <IncomeData result={records} />
        </Suspense>

        <TopDebtors />
        <CollectionAlerts />
      </div>
    </div>
  )
}

function IncomePlaceholder({ label, compact = false }: { label: string; compact?: boolean }) {
  return (
    <div role="status" className="space-y-3 rounded-xl border bg-card p-4">
      <p className="text-sm font-medium text-muted-foreground">{label}…</p>
      <div aria-hidden="true" className={compact ? "grid grid-cols-2 gap-3 sm:grid-cols-4" : "grid gap-2"}>
        <Skeleton className="h-12 motion-reduce:animate-none" />
        <Skeleton className="h-12 motion-reduce:animate-none" />
        <Skeleton className="h-12 motion-reduce:animate-none" />
        {compact && <Skeleton className="h-12 motion-reduce:animate-none" />}
      </div>
    </div>
  )
}

function IncomeSummary({ result }: { result: ReturnType<typeof getFinancialSummary> }) {
  const { data } = use(result)
  if (!data) return <p role="alert" className="rounded-lg border p-3 text-sm">No se pudo cargar el resumen de ingresos.</p>
  return <div data-tour="income-stats"><IncomeStatsEnhanced summary={data} /></div>
}

function IncomeData({ result }: { result: ReturnType<typeof getIncomePage> }) {
  const response = use(result)
  return (
    <div data-tour="income-table">
      <IncomeTableEnhanced initialData={response.success ? response.data : undefined} />
    </div>
  )
}
