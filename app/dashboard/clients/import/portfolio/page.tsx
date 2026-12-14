import Link from "next/link"
import { PortfolioForm } from "./portfolio-form"

export default function PortfolioImportPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-5 p-3 sm:p-6">
      <Link href="/dashboard/clients/import" className="text-sm underline">Volver a importación de clientes</Link>
      <div>
        <h1 className="text-xl font-bold sm:text-2xl">Migración de cartera y operación</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Incorpora clientes, sedes, zonas, unidades, documentos y pagos históricos desde una sola planilla.
        </p>
      </div>
      <PortfolioForm />
    </div>
  )
}
