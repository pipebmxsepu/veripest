import { getAllClients, getClientStats } from "@/actions/clients"
import { ClientMetrics } from "./components/client-metrics"
import { ClientList } from "./components/client-list"
import { CreateClientDialog } from "./components/create-client-dialog"
import { Button } from "@/components/ui/button"
import { RefreshCwIcon, PlusIcon } from "lucide-react"

export const dynamic = "force-dynamic"

export default async function ClientsPage() {
  const [clientsResult, statsResult] = await Promise.all([getAllClients(), getClientStats()])

  const clients = clientsResult.success ? clientsResult.data : []
  const stats = statsResult.success ? statsResult.data : null

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Gestión de Clientes</h1>
          <p className="text-sm text-muted-foreground">Administra tus clientes y sus contratos</p>
        </div>
        <div className="flex items-center gap-2">
          <form>
            <Button type="submit" variant="outline" size="sm" className="rounded-lg bg-transparent">
              <RefreshCwIcon className="h-4 w-4 mr-2" />
              Actualizar
            </Button>
          </form>
          <CreateClientDialog>
            <Button size="sm" className="rounded-lg bg-primary hover:bg-primary/90">
              <PlusIcon className="h-4 w-4 mr-2" />
              Nuevo Cliente
            </Button>
          </CreateClientDialog>
        </div>
      </div>

      {stats && <ClientMetrics stats={stats} />}

      <ClientList clients={clients} />
    </div>
  )
}
