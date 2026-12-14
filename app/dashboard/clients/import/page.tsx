import Link from "next/link"
import { ImportClientsFlow } from "./components/import-clients-flow"

export default function ImportClientsPage() {
  return (
    <div className="w-full min-h-screen">
      <div className="w-full max-w-3xl mx-auto p-3 sm:p-4 lg:p-6 space-y-4 lg:space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-foreground">Importar clientes</h1>
          <p className="text-muted-foreground text-sm sm:text-base mt-1">
            Sube tus clientes, sedes y dispositivos desde una planilla Excel al migrar desde otro sistema
          </p>
        </div>

        <Link href="/dashboard/clients/import/portfolio" className="block rounded-lg border bg-card p-4 hover:bg-muted/50">
          <span className="block font-semibold">Migración de cartera y operación</span>
          <span className="text-sm text-muted-foreground">Carga deuda, pagos distribuidos, metros cuadrados, zonas, unidades y costos históricos.</span>
        </Link>
        <ImportClientsFlow />
      </div>
    </div>
  )
}
