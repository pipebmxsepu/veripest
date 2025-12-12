import { Suspense } from "react"
import { getFinancialSummary } from "@/actions/financial"
import { FinanceDashboard } from "./components/finance-dashboard"
import { Loader2 } from "lucide-react"

export const dynamic = "force-dynamic"

export const metadata = {
  title: "Finanzas | VeriPest",
  description: "Dashboard financiero y análisis de rentabilidad",
}

export default async function FinancePage() {
  const { data: summary, error } = await getFinancialSummary({ range: "month" })

  if (error) {
    return (
      <div className="p-6">
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-destructive">
          Error al cargar datos financieros: {error}
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-bold md:text-3xl">Finanzas</h1>
        <p className="text-muted-foreground">Dashboard financiero y análisis de rentabilidad</p>
      </div>

      <Suspense fallback={<Loader2 className="h-6 w-6 animate-spin" />}>
        <FinanceDashboard initialSummary={summary} />
      </Suspense>
    </div>
  )
}
