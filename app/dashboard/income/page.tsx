import { Suspense } from "react"
import { getIncomeRecords } from "@/actions/financial"
import { IncomeTableEnhanced } from "./components/income-table-enhanced"
import { IncomeStatsEnhanced } from "./components/income-stats-enhanced"
import { Loader2 } from "lucide-react"

export const dynamic = "force-dynamic"

export const metadata = {
  title: "Ingresos | VeriPest",
  description: "Gestión de ingresos y pagos de servicios",
}

export default async function IncomePage() {
  const { data: incomeRecords, error } = await getIncomeRecords({ range: "month" })

  if (error) {
    return (
      <div className="p-6">
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-destructive">
          Error al cargar los ingresos: {error}
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-bold md:text-3xl">Ingresos</h1>
        <p className="text-muted-foreground">Gestión de pagos y servicios realizados</p>
      </div>

      <Suspense fallback={<Loader2 className="h-6 w-6 animate-spin" />}>
        <IncomeStatsEnhanced records={incomeRecords || []} />
      </Suspense>

      <Suspense fallback={<Loader2 className="h-6 w-6 animate-spin" />}>
        <IncomeTableEnhanced initialData={incomeRecords || []} />
      </Suspense>
    </div>
  )
}
