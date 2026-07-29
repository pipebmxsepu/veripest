"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Package, TrendingDown, AlertTriangle, CheckCircle2, Truck, RefreshCw, Warehouse } from "lucide-react"
import { getAllTechniciansStock, predictTechnicianStockNeeds } from "@/actions/technician-stock"
import type { TechnicianStockSummary } from "@/actions/technician-stock"
import { toast } from "sonner"

export function TechnicianStockDashboard() {
  const [techniciansStock, setTechniciansStock] = useState<TechnicianStockSummary[]>([])
  const [selectedTechnician, setSelectedTechnician] = useState<string | null>(null)
  const [predictions, setPredictions] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const loadData = async () => {
    try {
      setRefreshing(true)
      const data = await getAllTechniciansStock()
      setTechniciansStock(data)
      if (data.length > 0 && !selectedTechnician) {
        setSelectedTechnician(data[0].technicianId)
      }
    } catch (error) {
      console.error("Error loading technician stock:", error)
      toast.error("Error al cargar inventario de técnicos")
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  const loadPredictions = async (technicianId: string) => {
    try {
      const pred = await predictTechnicianStockNeeds(technicianId, 7)
      setPredictions(pred)
    } catch (error) {
      console.error("Error loading predictions:", error)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  useEffect(() => {
    if (selectedTechnician) {
      loadPredictions(selectedTechnician)
    }
  }, [selectedTechnician])

  const selectedTech = techniciansStock.find((t) => t.technicianId === selectedTechnician)
  const activeTechs = techniciansStock.filter((t) => t.totalProducts > 0)

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="text-center">
          <RefreshCw className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />
          <p className="mt-2 text-sm text-muted-foreground">Cargando inventario...</p>
        </div>
      </div>
    )
  }

  if (techniciansStock.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <div className="rounded-full bg-muted p-4 mb-4">
            <Package className="h-8 w-8 text-muted-foreground" />
          </div>
          <h3 className="text-sm font-semibold">No hay técnicos con bodegas</h3>
          <p className="text-xs text-muted-foreground mt-1">Crea bodegas para técnicos en la configuración</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* Overview Cards */}
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
        {techniciansStock.map((tech) => {
          const hasProducts = tech.totalProducts > 0
          const isSelected = selectedTechnician === tech.technicianId
          return (
            <Card
              key={tech.technicianId}
              className={`cursor-pointer transition-all ${
                isSelected
                  ? "border-primary ring-2 ring-primary/20"
                  : "hover:border-primary/50"
              } ${!hasProducts ? "opacity-60" : ""}`}
              onClick={() => setSelectedTechnician(tech.technicianId)}
            >
              <CardContent className="p-4">
                <div className="flex items-start justify-between mb-3">
                  <div className="rounded-lg bg-muted p-2">
                    <Truck className="h-4 w-4 text-muted-foreground" />
                  </div>
                  {hasProducts ? (
                    tech.lowStockProducts > 0 ? (
                      <Badge variant="destructive" className="text-[10px] px-1.5 py-0">Alerta</Badge>
                    ) : (
                      <Badge className="bg-emerald-500/10 text-emerald-700 border-emerald-500/20 text-[10px] px-1.5 py-0">OK</Badge>
                    )
                  ) : (
                    <Badge variant="outline" className="text-[10px] px-1.5 py-0">Vacía</Badge>
                  )}
                </div>
                <p className="font-semibold text-sm truncate">{tech.technicianName}</p>
                {hasProducts ? (
                  <div className="mt-2 space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Productos</span>
                      <span className="font-bold">{tech.totalProducts}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Stock bajo</span>
                      <span className={`font-bold ${tech.lowStockProducts > 0 ? "text-destructive" : "text-emerald-600"}`}>
                        {tech.lowStockProducts}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-muted-foreground mt-1">Sin productos asignados</p>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Detailed View */}
      {selectedTech && (
        <Tabs defaultValue="current" className="w-full">
          <div className="flex items-center justify-between">
            <TabsList>
              <TabsTrigger value="current">Stock Actual</TabsTrigger>
              <TabsTrigger value="predictions">Predicciones (7d)</TabsTrigger>
            </TabsList>
            <Button variant="outline" size="sm" onClick={loadData} disabled={refreshing}>
              <RefreshCw className={`mr-2 h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
              Actualizar
            </Button>
          </div>

          <TabsContent value="current" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Warehouse className="h-4 w-4 text-muted-foreground" />
                  Stock en Bodega de {selectedTech.technicianName}
                </CardTitle>
                <CardDescription>{selectedTech.warehouseName}</CardDescription>
              </CardHeader>
              <CardContent>
                {selectedTech.items.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8">
                    <div className="rounded-full bg-muted p-3 mb-3">
                      <Package className="h-6 w-6 text-muted-foreground" />
                    </div>
                    <p className="text-sm font-medium">Bodega vacía</p>
                    <p className="text-xs text-muted-foreground mt-1">Realiza transferencias desde la bodega principal</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {selectedTech.items.map((item) => (
                      <div
                        key={item.product_id}
                        className={`flex items-center justify-between rounded-lg border p-3 ${
                          item.current_stock === 0
                            ? "border-destructive bg-destructive/5"
                            : item.low_stock
                              ? "border-amber-500/50 bg-amber-500/5"
                              : "bg-card"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {item.current_stock === 0 ? (
                            <AlertTriangle className="h-4 w-4 text-destructive shrink-0" />
                          ) : item.low_stock ? (
                            <TrendingDown className="h-4 w-4 text-amber-600 shrink-0" />
                          ) : (
                            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <p className="font-medium text-sm truncate">{item.product_name}</p>
                            {item.product_code && (
                              <p className="text-[10px] text-muted-foreground font-mono">{item.product_code}</p>
                            )}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-base font-bold tabular-nums">
                            {item.current_stock.toLocaleString("es-CL", { maximumFractionDigits: 2 })}
                            <span className="text-xs font-normal text-muted-foreground ml-0.5">{item.application_unit}</span>
                          </p>
                          {item.estimated_services_remaining > 0 && (
                            <p className="text-[10px] text-muted-foreground">
                              ~{item.estimated_services_remaining} servicios
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="predictions" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Predicción de Necesidades — 7 Días</CardTitle>
                <CardDescription>Basado en {predictions?.totalServices || 0} servicios programados</CardDescription>
              </CardHeader>
              <CardContent>
                {!predictions || predictions.needs.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8">
                    <div className="rounded-full bg-emerald-100 dark:bg-emerald-900/30 p-3 mb-3">
                      <CheckCircle2 className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <p className="text-sm font-medium">Stock suficiente</p>
                    <p className="text-xs text-muted-foreground mt-1">El técnico tiene stock para los próximos servicios</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="rounded-lg bg-amber-500/5 border border-amber-500/20 p-3">
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                        <div>
                          <p className="text-sm font-medium">Se requiere recarga</p>
                          <p className="text-xs text-muted-foreground">
                            Para {predictions.totalServices} servicios se necesitan {predictions.needs.length} producto{predictions.needs.length !== 1 ? "s" : ""}
                          </p>
                        </div>
                      </div>
                    </div>

                    {predictions.needs.map((need: any) => (
                      <div key={need.productId} className="rounded-lg border p-3">
                        <p className="font-medium text-sm mb-2">{need.productName}</p>
                        <div className="space-y-1 text-xs">
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Actual:</span>
                            <span className="font-medium">{need.currentStock.toLocaleString("es-CL")} {need.unit}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Consumo estimado:</span>
                            <span className="font-medium text-destructive">-{need.estimatedConsumption.toLocaleString("es-CL")} {need.unit}</span>
                          </div>
                          <div className="flex justify-between border-t pt-1">
                            <span className="font-semibold">Recargar:</span>
                            <span className="font-semibold text-emerald-600">+{need.recommendedRecharge.toLocaleString("es-CL")} {need.unit}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}
    </div>
  )
}
