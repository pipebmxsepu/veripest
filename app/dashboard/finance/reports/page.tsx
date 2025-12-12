import { Suspense } from "react"
import { generateFinancialReport } from "@/actions/financial"
import { FinancialReportView } from "./components/financial-report-view"
import { Loader2 } from "lucide-react"

export const dynamic = "force-dynamic"

export const metadata = {
  title: "Reportes Financieros | VeriPest",
  description: "Generación de reportes financieros detallados",
}

export default async function FinancialReportsPage() {
  const { data: report, error } = await generateFinancialReport({ range: "month" })

  if (error) {
    return (
      <div className="p-6">
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-destructive">
          Error al generar reporte: {error}
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-bold md:text-3xl">Reportes Financieros</h1>
        <p className="text-muted-foreground">Genera y descarga reportes detallados</p>
      </div>

      <Suspense fallback={<Loader2 className="h-6 w-6 animate-spin" />}>
        <FinancialReportView initialReport={report} />
      </Suspense>
    </div>
  )
}
