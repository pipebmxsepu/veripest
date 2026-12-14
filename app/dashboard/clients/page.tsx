import { Suspense } from "react"
import Link from "next/link"
import { getAllClients, getClientStats } from "@/actions/clients"
import { ClientMetrics } from "./components/client-metrics"
import { ClientList } from "./components/client-list"
import { CreateClientDialog } from "./components/create-client-dialog"
import { Button } from "@/components/ui/button"
import { RefreshCwIcon, PlusIcon, UploadIcon, Loader2Icon } from "lucide-react"

export const dynamic = "force-dynamic"

// El shell (encabezado + boton "Nuevo Cliente") ya no espera a Supabase --
// antes toda la pagina quedaba bloqueada detras del await de abajo, asi que
// el boton que el tour de bienvenida resalta tardaba lo mismo que la
// consulta mas lenta. Ahora el shell se renderiza al instante y la lista
// entra en streaming detras via Suspense.
export default function ClientsPage() {
  return (
    <div className="w-full min-h-screen">
      <div className="w-full max-w-none p-3 sm:p-4 lg:p-6 space-y-4 lg:space-y-6">
        {/* Header */}
        <div className="w-full">
          <div className="flex flex-col space-y-3 lg:space-y-0 lg:flex-row lg:items-start lg:justify-between lg:gap-4">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div className="min-w-0 flex-1">
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-foreground">
                  <span className="truncate">Gestión de Clientes</span>
                </h1>
                <p className="text-muted-foreground text-sm sm:text-base lg:text-lg mt-1">
                  Administra tus clientes y sus contratos
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0 w-full sm:w-auto">
              <form>
                <Button type="submit" variant="outline" className="rounded-xl px-3 py-2 text-sm bg-transparent border-input hover:bg-muted w-full sm:w-auto">
                  <RefreshCwIcon className="h-4 w-4 mr-2" />
                  Actualizar
                </Button>
              </form>
              <Button asChild variant="outline" className="rounded-xl">
                <Link href="/dashboard/clients/import">
                  <UploadIcon className="h-4 w-4 mr-2" />
                  <span className="hidden sm:inline">Importar Clientes</span>
                  <span className="sm:hidden">Importar</span>
                </Link>
              </Button>
              <CreateClientDialog>
                <Button
                  data-tour="clients-new-button"
                  className="bg-[#2c3e50] dark:bg-[#e2e8f0] dark:text-[#2c3e50] text-white shadow-md hover:shadow-lg transition-all duration-300 rounded-xl"
                >
                  <PlusIcon className="h-4 w-4 mr-2" />
                  <span className="hidden sm:inline">Nuevo Cliente</span>
                  <span className="sm:hidden">Nuevo</span>
                </Button>
              </CreateClientDialog>
            </div>
          </div>
        </div>

        <Suspense
          fallback={
            <div className="flex items-center justify-center py-12">
              <Loader2Icon className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          }
        >
          <ClientsData />
        </Suspense>
      </div>
    </div>
  )
}

async function ClientsData() {
  const [clientsResult, statsResult] = await Promise.all([getAllClients(), getClientStats()])
  if (!clientsResult.success) {
    return (
      <div role="alert" className="space-y-2 rounded-xl border bg-card p-4">
        <p className="font-medium">No pudimos cargar los clientes.</p>
        <p className="text-sm text-muted-foreground">Usa Actualizar para volver a intentarlo.</p>
      </div>
    )
  }
  const clients = clientsResult.success ? clientsResult.data : []
  const stats = statsResult.success ? statsResult.data : null

  return (
    <>
      {stats && <ClientMetrics stats={stats} />}
      <div data-tour="clients-table">
        <ClientList clients={clients} />
      </div>
    </>
  )
}
