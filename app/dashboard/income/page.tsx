import { Suspense } from "react"
import { getServiceExecutionsWithPaymentStatus } from "@/actions/income"
import { IncomeTable } from "./components/income-table"
import { IncomeStats } from "./components/income-stats"
import { Loader2 } from "lucide-react"

export const metadata = {
  title: "Ingresos | VeriPest",
  description: "Gestión de ingresos y pagos de servicios",
}

export default async function IncomePage() {
  const { data: serviceExecutions, error } = await getServiceExecutionsWithPaymentStatus()

  if (error) {
    return (
      <div className="p-6">
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-destructive">
          Error al cargar los ingresos: {error.message}
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">Ingresos</h1>
        <p className="text-muted-foreground">Gestión de pagos y servicios realizados</p>
      </div>

      <Suspense fallback={<Loader2 className="h-6 w-6 animate-spin" />}>
        <IncomeStats executions={serviceExecutions || []} />
      </Suspense>

      <Suspense fallback={<Loader2 className="h-6 w-6 animate-spin" />}>
        <IncomeTable initialData={serviceExecutions || []} />
      </Suspense>
    </div>
  )
}
