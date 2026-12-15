import Link from "next/link"
import { Suspense } from "react"
import { RouteList } from "./components/route-list"

export default function RoutesPage() {
  return (
    <div className="flex flex-col gap-4 p-3 md:p-4 max-w-[2000px] mx-auto">
      <div className="flex items-center justify-between">
        <div className="min-w-0 space-y-1">
          <Link href="/dashboard/services" className="inline-flex min-h-9 items-center text-sm font-medium underline underline-offset-4">Volver a Servicios</Link>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Rutas</h1>
          <p className="text-sm text-muted-foreground">Agrupa visitas y consulta los recorridos del equipo.</p>
        </div>
      </div>

      <Suspense
        fallback={
          <div className="flex h-64 items-center justify-center rounded-xl border bg-background">
            <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
          </div>
        }
      >
        <RouteList />
      </Suspense>
    </div>
  )
}
