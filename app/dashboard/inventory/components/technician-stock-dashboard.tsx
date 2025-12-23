"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Package, TrendingDown, AlertTriangle, CheckCircle2, Truck, RefreshCw } from "lucide-react"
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
          <Package className="h-12 w-12 text-muted-foreground" />
          <h3 className="mt-4 text-lg font-semibold">No hay técnicos con bodegas</h3>
          <p className="mt-2 text-sm text-muted-foreground">Crea bodegas para técnicos en la configuración</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* Overview Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {techniciansStock.map((tech) => (
          <Card
            key={tech.technicianId}
            className={`cursor-pointer transition-all ${
              selectedTechnician === tech.technicianId
                ? "border-primary ring-2 ring-primary ring-offset-2"
                : "hover:border-primary/50"
            }`}
            onClick={() => setSelectedTechnician(tech.technicianId)}
          >
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <Truck className="h-5 w-5 text-muted-foreground" />
                <Badge variant={tech.lowStockProducts > 0 ? "destructive" : "outline"} className="text-xs">
                  {tech.lowStockProducts > 0 ? "Alerta" : "OK"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <p className="font-semibold truncate">{tech.technicianName}</p>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Productos:</span>
                  <span className="font-medium">{tech.totalProducts}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Stock bajo:</span>
                  <span className={`font-medium ${tech.lowStockProducts > 0 ? "text-destructive" : "text-green-600"}`}>
                    {tech.lowStockProducts}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Valor:</span>
                  <span className="font-medium">
                    ${tech.estimatedValue.toLocaleString("es-CL", { maximumFractionDigits: 0 })}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Detailed View */}
      {selectedTech && (
        <Tabs defaultValue="current" className="w-full">
          <div className="flex items-center justify-between">
            <TabsList>
              <TabsTrigger value="current">Stock Actual</TabsTrigger>
              <TabsTrigger value="predictions">Predicciones (7 días)</TabsTrigger>
            </TabsList>
            <Button variant="outline" size="sm" onClick={loadData} disabled={refreshing}>
              <RefreshCw className={`mr-2 h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
              Actualizar
            </Button>
          </div>

          <TabsContent value="current" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Stock en Bodega de {selectedTech.technicianName}</CardTitle>
                <CardDescription>{selectedTech.warehouseName}</CardDescription>
              </CardHeader>
              <CardContent>
                {selectedTech.items.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8">
                    <Package className="h-12 w-12 text-muted-foreground" />
                    <p className="mt-4 text-sm text-muted-foreground">
                      No hay productos en esta bodega. Realiza transferencias desde la bodega principal.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {selectedTech.items.map((item) => (
                      <div
                        key={item.product_id}
                        className={`flex items-center justify-between rounded-lg border p-4 ${
                          item.current_stock === 0
                            ? "border-destructive bg-destructive/5"
                            : item.low_stock
                              ? "border-yellow-500 bg-yellow-50 dark:bg-yellow-950/20"
                              : "bg-card"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          {item.current_stock === 0 ? (
                            <AlertTriangle className="h-5 w-5 text-destructive" />
                          ) : item.low_stock ? (
                            <TrendingDown className="h-5 w-5 text-yellow-600" />
                          ) : (
                            <CheckCircle2 className="h-5 w-5 text-green-600" />
                          )}
                          <div>
                            <p className="font-medium">{item.product_name}</p>
                            {item.product_code && (
                              <p className="text-xs text-muted-foreground">Código: {item.product_code}</p>
                            )}
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-lg font-semibold">
                            {item.current_stock.toLocaleString("es-CL", { maximumFractionDigits: 2 })}{" "}
                            {item.application_unit}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            ~{item.estimated_services_remaining} servicios
                          </p>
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
                <CardTitle>Predicción de Necesidades - Próximos 7 Días</CardTitle>
                <CardDescription>Basado en {predictions?.totalServices || 0} servicios programados</CardDescription>
              </CardHeader>
              <CardContent>
                {!predictions || predictions.needs.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8">
                    <CheckCircle2 className="h-12 w-12 text-green-600" />
                    <p className="mt-4 text-sm text-muted-foreground">
                      El técnico tiene stock suficiente para los próximos servicios
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="rounded-lg bg-yellow-50 p-4 dark:bg-yellow-950/20">
                      <div className="flex items-start gap-3">
                        <AlertTriangle className="h-5 w-5 text-yellow-600" />
                        <div>
                          <p className="font-medium text-yellow-900 dark:text-yellow-100">
                            Se requiere recarga de productos
                          </p>
                          <p className="text-sm text-yellow-700 dark:text-yellow-300">
                            Para completar {predictions.totalServices} servicios programados, se necesitan los
                            siguientes productos:
                          </p>
                        </div>
                      </div>
                    </div>

                    {predictions.needs.map((need: any) => (
                      <div key={need.productId} className="rounded-lg border border-yellow-500 bg-card p-4">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <p className="font-medium">{need.productName}</p>
                            <div className="mt-2 space-y-1 text-sm text-muted-foreground">
                              <div className="flex justify-between">
                                <span>Stock actual:</span>
                                <span className="font-medium">
                                  {need.currentStock.toLocaleString("es-CL")} {need.unit}
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span>Consumo estimado:</span>
                                <span className="font-medium text-red-600">
                                  -{need.estimatedConsumption.toLocaleString("es-CL")} {need.unit}
                                </span>
                              </div>
                              <div className="flex justify-between border-t pt-1">
                                <span className="font-semibold">Recargar:</span>
                                <span className="font-semibold text-green-600">
                                  +{need.recommendedRecharge.toLocaleString("es-CL")} {need.unit}
                                </span>
                              </div>
                            </div>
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
