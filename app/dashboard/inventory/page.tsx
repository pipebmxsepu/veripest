import { Suspense, cache } from "react"
import { getInventoryProducts, getInventoryStats, getInventoryAlerts, getServiceProductConsumption, getTechnicianSpendingReport } from "@/actions/inventory"
import { getCompanyStockRequests } from "@/actions/stock-requests"
import { InventoryStats } from "./components/inventory-stats"
import { InventoryTable } from "./components/inventory-table"
import { CreateProductDialog } from "./components/create-product-dialog"
import { InventoryAlertsCard } from "./components/inventory-alerts-card"
import { ManageWarehousesDialog } from "./components/manage-warehouses-dialog"
import { TransfersDialog } from "./components/transfers-dialog"
import { TechnicianStockDashboard } from "./components/technician-stock-dashboard"
import { InventoryAlertsPanel } from "./components/inventory-alerts-panel"
import { InventoryAlertsWithTransfer } from "./components/inventory-alerts-with-transfer"
import { StockRequestsPanel } from "./components/stock-requests-panel"
import { ServiceConsumptionPanel } from "./components/service-consumption-panel"
import { TechnicianSpendingPanel } from "./components/technician-spending-panel"
import { PackageSearch, Package, Users, Activity, DollarSign, AlertTriangle, ClipboardList } from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

const VALID_TABS = new Set(["main", "technicians", "consumption", "spending", "alerts", "requests"])

// cache() (de React, no next/cache) dedupea la consulta a nivel de request:
// tanto el boton de transferencias del encabezado como el cuerpo la piden,
// pero al estar envuelta en cache() solo pega a Supabase una vez.
const getProductsCached = cache(getInventoryProducts)

// El encabezado (titulo + los 3 botones de accion, incluido "Agregar
// Producto" que el tour de bienvenida resalta) ya no espera a Supabase --
// antes las 6 consultas de abajo bloqueaban toda la pagina. Solo
// "TransfersDialog" depende de datos (la lista de productos), asi que se
// aisla en su propio Suspense chico; el resto del cuerpo (alertas,
// estadisticas, las 6 pestañas) entra en streaming detras via InventoryBody.
export default function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>
}) {
  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">Inventario</h1>
          <p className="text-sm md:text-base text-muted-foreground">
            Gestiona productos químicos, stock y transferencias
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <ManageWarehousesDialog />
          <Suspense fallback={<TransfersDialog products={[]} />}>
            <TransfersDialogData />
          </Suspense>
          <CreateProductDialog />
        </div>
      </div>

      <Suspense
        fallback={
          <div className="grid gap-3 md:gap-4 grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-24 rounded-lg bg-muted animate-pulse" />
            ))}
          </div>
        }
      >
        <InventoryBody searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

async function TransfersDialogData() {
  const products = await getProductsCached()
  return <TransfersDialog products={products} />
}

async function InventoryBody({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams
  const activeTab = tab && VALID_TABS.has(tab) ? tab : "main"

  const [products, stats, alerts, stockRequests, consumptionRecords, spendingRecords] = await Promise.all([
    getProductsCached(),
    getInventoryStats(),
    getInventoryAlerts(),
    getCompanyStockRequests(),
    getServiceProductConsumption(),
    getTechnicianSpendingReport(),
  ])

  const pendingRequestsCount = stockRequests.filter((r) => r.status === "pending").length

  return (
    <>
      {alerts.length > 0 && <InventoryAlertsCard alerts={alerts} />}

      <Suspense fallback={<div className="grid gap-3 md:gap-4 grid-cols-2 lg:grid-cols-4">{[1,2,3,4].map(i => <div key={i} className="h-24 rounded-lg bg-muted animate-pulse" />)}</div>}>
        <InventoryStats stats={stats} />
      </Suspense>

      <Tabs defaultValue={activeTab} className="w-full">
        <TabsList aria-label="Secciones de inventario" className="grid h-auto w-full max-w-3xl grid-cols-2 gap-1 sm:grid-cols-3 xl:grid-cols-6">
          <TabsTrigger value="main" className="gap-1.5"><Package className="h-3.5 w-3.5" /><span className="text-xs sm:text-sm">Productos</span></TabsTrigger>
          <TabsTrigger value="technicians" className="gap-1.5"><Users className="h-3.5 w-3.5" /><span className="text-xs sm:text-sm">Técnicos</span></TabsTrigger>
          <TabsTrigger value="consumption" className="gap-1.5"><Activity className="h-3.5 w-3.5" /><span className="text-xs sm:text-sm">Consumo</span></TabsTrigger>
          <TabsTrigger value="spending" className="gap-1.5"><DollarSign className="h-3.5 w-3.5" /><span className="whitespace-normal text-xs sm:text-sm">Gasto por técnico</span></TabsTrigger>
          <TabsTrigger value="alerts" className="gap-1.5"><AlertTriangle className="h-3.5 w-3.5" /><span className="text-xs sm:text-sm">Alertas</span></TabsTrigger>
          <TabsTrigger value="requests" className="relative gap-1.5">
            <ClipboardList className="h-3.5 w-3.5" />
            <span className="text-xs sm:text-sm">Solicitudes</span>
            {pendingRequestsCount > 0 && (
              <span className="absolute -top-1 -right-1 inline-flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 text-[10px] font-bold text-white">
                {pendingRequestsCount}
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="main" className="space-y-6">
          <div data-tour="inventory-table" className="rounded-lg border bg-card">
            <div className="border-b p-4 md:p-6">
              <h2 className="text-lg md:text-xl font-semibold">Productos en Inventario</h2>
            </div>
            <Suspense
              fallback={
                <div className="flex items-center justify-center p-12">
                  <PackageSearch className="h-8 w-8 animate-pulse text-muted-foreground" />
                </div>
              }
            >
              <InventoryTable products={products} />
            </Suspense>
          </div>
        </TabsContent>

        <TabsContent value="technicians" className="space-y-6">
          <Suspense fallback={<div className="space-y-4">{[1,2,3].map(i => <div key={i} className="h-32 rounded-lg bg-muted animate-pulse" />)}</div>}>
            <TechnicianStockDashboard />
          </Suspense>
        </TabsContent>

        <TabsContent value="consumption" className="space-y-6">
          <div>
            <h2 className="text-lg font-semibold mb-1">Consumo de Productos</h2>
            <p className="text-sm text-muted-foreground mb-4">
              Productos utilizados por los técnicos en servicios recientes.
            </p>
            <ServiceConsumptionPanel records={consumptionRecords} />
          </div>
        </TabsContent>

        <TabsContent value="spending" className="space-y-6">
          <div>
            <h2 className="text-lg font-semibold mb-1">Gastos por Técnico</h2>
            <p className="text-sm text-muted-foreground mb-4">
              Valor de productos consumidos por cada técnico en servicios.
            </p>
            <TechnicianSpendingPanel records={spendingRecords} />
          </div>
        </TabsContent>

        <TabsContent value="alerts" className="space-y-6">
          <Suspense fallback={<div className="space-y-4">{[1,2,3].map(i => <div key={i} className="h-20 rounded-lg bg-muted animate-pulse" />)}</div>}>
            <InventoryAlertsWithTransfer products={products} />
          </Suspense>
        </TabsContent>

        <TabsContent value="requests" className="space-y-6">
          <div>
            <h2 className="text-lg font-semibold mb-1">Solicitudes de stock de técnicos</h2>
            <p className="text-sm text-muted-foreground mb-4">
              Revisa, aprueba o rechaza las solicitudes de productos enviadas por tus técnicos.
              Al aprobar, el stock se transfiere automáticamente a la bodega del técnico.
            </p>
            <StockRequestsPanel requests={stockRequests} />
          </div>
        </TabsContent>
      </Tabs>
    </>
  )
}
