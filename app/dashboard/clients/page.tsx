import { getAllClients, getClientStats } from "@/actions/clients"
import { ClientMetrics } from "./components/client-metrics"
import { ClientList } from "./components/client-list"
import { CreateClientDialog } from "./components/create-client-dialog"
import { Button } from "@/components/ui/button"
import { RefreshCwIcon, PlusIcon, UsersIcon } from "lucide-react"

export const dynamic = "force-dynamic"

export default async function ClientsPage() {
  const [clientsResult, statsResult] = await Promise.all([getAllClients(), getClientStats()])

  const clients = clientsResult.success ? clientsResult.data : []
  const stats = statsResult.success ? statsResult.data : null

  return (
    <div className="w-full min-h-screen">
      <div className="w-full max-w-none p-3 sm:p-4 lg:p-6 space-y-4 lg:space-y-6">
        {/* Header */}
        <div className="w-full">
          <div className="flex flex-col space-y-3 lg:space-y-0 lg:flex-row lg:items-start lg:justify-between lg:gap-4">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div className="p-2.5 lg:p-3 rounded-xl bg-gradient-to-br from-cyan-500 to-cyan-600 shadow-lg relative flex-shrink-0">
                <UsersIcon className="h-5 w-5 lg:h-6 lg:w-6 text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-foreground">
                  <span className="truncate">Gestión de Clientes</span>
                </h1>
                <p className="text-muted-foreground text-sm sm:text-base lg:text-lg mt-1">
                  Administra tus clientes y sus contratos
                </p>
              </div>
            </div>
            <div className="flex gap-2 flex-shrink-0 w-full sm:w-auto">
              <form className="w-full sm:w-auto">
                <Button type="submit" variant="outline" className="rounded-xl px-3 py-2 text-sm bg-transparent border-input hover:bg-muted w-full sm:w-auto">
                  <RefreshCwIcon className="h-4 w-4 mr-2" />
                  Actualizar
                </Button>
              </form>
              <CreateClientDialog>
                <Button className="bg-gradient-to-r from-cyan-500 to-cyan-600 hover:from-cyan-600 hover:to-cyan-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 rounded-xl">
                  <PlusIcon className="h-4 w-4 mr-2" />
                  <span className="hidden sm:inline">Nuevo Cliente</span>
                  <span className="sm:hidden">Nuevo</span>
                </Button>
              </CreateClientDialog>
            </div>
          </div>
        </div>

        {stats && <ClientMetrics stats={stats} />}

        <ClientList clients={clients} />
      </div>
    </div>
  )
}
