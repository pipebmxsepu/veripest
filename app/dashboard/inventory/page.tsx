import { Suspense } from "react"
import { getInventoryProducts, getInventoryStats, getInventoryAlerts } from "@/actions/inventory"
import { InventoryStats } from "./components/inventory-stats"
import { InventoryTable } from "./components/inventory-table"
import { CreateProductDialog } from "./components/create-product-dialog"
import { InventoryAlertsCard } from "./components/inventory-alerts-card"
import { ManageWarehousesDialog } from "./components/manage-warehouses-dialog"
import { TransfersDialog } from "./components/transfers-dialog"
import { TechnicianStockDashboard } from "./components/technician-stock-dashboard"
import { InventoryAlertsPanel } from "./components/inventory-alerts-panel"
import { PackageSearch } from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export default async function InventoryPage() {
  const [products, stats, alerts] = await Promise.all([
    getInventoryProducts(),
    getInventoryStats(),
    getInventoryAlerts(),
  ])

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
          <TransfersDialog products={products} />
          <CreateProductDialog />
        </div>
      </div>

      {alerts.length > 0 && <InventoryAlertsCard alerts={alerts} />}

      <Suspense fallback={<div>Cargando estadísticas...</div>}>
        <InventoryStats stats={stats} />
      </Suspense>

      <Tabs defaultValue="main" className="w-full">
        <TabsList className="grid w-full max-w-md grid-cols-3">
          <TabsTrigger value="main">Bodega Principal</TabsTrigger>
          <TabsTrigger value="technicians">Bodegas Técnicos</TabsTrigger>
          <TabsTrigger value="alerts">Alertas</TabsTrigger>
        </TabsList>

        <TabsContent value="main" className="space-y-6">
          <div className="rounded-lg border bg-card">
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
          <Suspense fallback={<div>Cargando stock de técnicos...</div>}>
            <TechnicianStockDashboard />
          </Suspense>
        </TabsContent>

        <TabsContent value="alerts" className="space-y-6">
          <Suspense fallback={<div>Cargando alertas...</div>}>
            <InventoryAlertsPanel />
          </Suspense>
        </TabsContent>
      </Tabs>
    </div>
  )
}
