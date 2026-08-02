"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Package, Loader2, ArrowRight, ArrowLeft, ArrowLeftRight as ArrowBoth, Warehouse } from "lucide-react"
import { getTechnicianWarehouseStock, getInventoryMovements } from "@/actions/inventory"
import type { InventoryProduct } from "@/types/operational"
import { formatDistanceToNow } from "date-fns"
import { es } from "date-fns/locale"

interface ViewProductDialogProps {
  product: InventoryProduct
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface WarehouseStock {
  product_id: string
  product_name: string
  product_code: string | null
  current_stock: number
  application_unit: string
  minimum_stock: number
}

export function ViewProductDialog({ product, open, onOpenChange }: ViewProductDialogProps) {
  const [warehouseStock, setWarehouseStock] = useState<WarehouseStock[]>([])
  const [movements, setMovements] = useState<any[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (open) loadExtraData()
  }, [open, product.id])

  const loadExtraData = async () => {
    setLoading(true)
    try {
      const [stockData, movementsData] = await Promise.all([
        getInventoryMovements(product.id),
      ])
      setMovements(movementsData.slice(0, 10))
    } catch (error) {
      console.error("Error loading extra data:", error)
    } finally {
      setLoading(false)
    }
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", minimumFractionDigits: 0 }).format(amount)
  }

  const getToxicityBadge = (level?: number) => {
    if (!level) return <Badge variant="outline">No especificado</Badge>
    const colors: Record<number, string> = {
      1: "bg-green-500/10 text-green-600 border-green-500/20",
      2: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
      3: "bg-orange-500/10 text-orange-600 border-orange-500/20",
      4: "bg-red-500/10 text-red-600 border-red-500/20",
    }
    const labels: Record<number, string> = { 1: "Nivel 1 - Bajo", 2: "Nivel 2 - Moderado", 3: "Nivel 3 - Alto", 4: "Nivel 4 - Muy Alto" }
    return <Badge className={colors[level]}>{labels[level]}</Badge>
  }

  const getMovementIcon = (type: string) => {
    if (["purchase", "transfer_in", "return_to_supplier"].includes(type)) return <ArrowRight className="h-3 w-3 text-emerald-600" />
    if (["transfer_out", "waste"].includes(type)) return <ArrowLeft className="h-3 w-3 text-destructive" />
    return <ArrowBoth className="h-3 w-3 text-blue-600" />
  }

  const getMovementLabel = (type: string) => {
    const labels: Record<string, string> = {
      purchase: "Compra", transfer_out: "Transferencia salida", transfer_in: "Transferencia entrada",
      adjustment: "Ajuste", waste: "Merma/Desecho", return_to_supplier: "Devolución proveedor",
    }
    return labels[type] || type
  }

  const stock = product.main_warehouse_stock || 0
  const min = product.minimum_stock || 0
  const stockPercent = min > 0 ? Math.min((stock / min) * 100, 100) : 100

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="h-5 w-5 text-muted-foreground" />
            {product.name}
          </DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="info" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="info">Información</TabsTrigger>
            <TabsTrigger value="stock">Stock</TabsTrigger>
            <TabsTrigger value="movements">Movimientos</TabsTrigger>
          </TabsList>

          <TabsContent value="info" className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div><p className="text-muted-foreground">Código Interno</p><p className="font-medium">{product.internal_code || "-"}</p></div>
              <div><p className="text-muted-foreground">Marca</p><p className="font-medium">{product.brand || "-"}</p></div>
              <div><p className="text-muted-foreground">Categoría</p><p className="font-medium capitalize">{product.service_category || "General"}</p></div>
              <div><p className="text-muted-foreground">Registro ISP</p><p className="font-medium">{product.isp_registry || "-"}</p></div>
              <div><p className="text-muted-foreground">Registro SAG</p><p className="font-medium">{product.sag_registry || "-"}</p></div>
              <div><p className="text-muted-foreground">Ingrediente Activo</p><p className="font-medium">{product.active_ingredient || "-"}</p></div>
              <div><p className="text-muted-foreground">Concentración</p><p className="font-medium">{product.concentration || "-"}</p></div>
              <div><p className="text-muted-foreground">Toxicidad</p>{getToxicityBadge(product.toxicity_level)}</div>
            </div>
            {product.description && (
              <div><p className="text-muted-foreground text-xs mb-1">Descripción</p><p className="text-sm">{product.description}</p></div>
            )}
            {product.safety_instructions && (
              <div><p className="text-muted-foreground text-xs mb-1">Instrucciones de Seguridad</p><p className="text-sm">{product.safety_instructions}</p></div>
            )}
          </TabsContent>

          <TabsContent value="stock" className="space-y-4">
            {/* Main warehouse stock */}
            <div className="rounded-lg border p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Warehouse className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm font-semibold">Bodega Principal</span>
                </div>
                <Badge variant={stock === 0 ? "destructive" : stock <= min ? "outline" : "default"} className="text-xs">
                  {stock === 0 ? "Sin stock" : stock <= min ? "Stock bajo" : "Normal"}
                </Badge>
              </div>
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-3xl font-bold tabular-nums">{stock}</p>
                  <p className="text-xs text-muted-foreground">{product.storage_unit} disponibles</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-medium">Mínimo: {min} {product.storage_unit}</p>
                  <p className="text-xs text-muted-foreground">Valor: {formatCurrency(stock * (product.average_cost_per_unit || 0))}</p>
                </div>
              </div>
              <div className="mt-3 h-2 bg-muted rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${stock === 0 ? "bg-destructive" : stock <= min ? "bg-amber-500" : "bg-emerald-500"}`}
                  style={{ width: `${Math.min(stockPercent, 100)}%` }}
                />
              </div>
            </div>

            {/* Movements */}
            {loading ? (
              <div className="flex justify-center py-4"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
            ) : movements.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Últimos movimientos</p>
                <div className="space-y-1.5">
                  {movements.slice(0, 5).map((m) => (
                    <div key={m.id} className="flex items-center justify-between rounded-lg border px-3 py-2 text-xs">
                      <div className="flex items-center gap-2">
                        {getMovementIcon(m.movement_type)}
                        <span>{getMovementLabel(m.movement_type)}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={`font-bold ${["purchase", "transfer_in"].includes(m.movement_type) ? "text-emerald-600" : "text-destructive"}`}>
                          {["purchase", "transfer_in"].includes(m.movement_type) ? "+" : "-"}{m.quantity} {product.storage_unit}
                        </span>
                        <span className="text-muted-foreground">{formatDistanceToNow(new Date(m.created_at), { addSuffix: true, locale: es })}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="movements" className="space-y-4">
            {loading ? (
              <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
            ) : movements.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <Package className="h-8 w-8 text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground">Sin movimientos registrados</p>
              </div>
            ) : (
              <div className="space-y-1.5">
                {movements.map((m) => (
                  <div key={m.id} className="flex items-center justify-between rounded-lg border px-3 py-2.5 hover:bg-muted/30 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className={`rounded-full p-1.5 border ${["purchase", "transfer_in"].includes(m.movement_type) ? "bg-emerald-50 border-emerald-200" : "bg-red-50 border-red-200"}`}>
                        {getMovementIcon(m.movement_type)}
                      </div>
                      <div>
                        <p className="text-sm font-medium">{getMovementLabel(m.movement_type)}</p>
                        <p className="text-[11px] text-muted-foreground">{m.notes || "Sin detalle"}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={`text-sm font-bold ${["purchase", "transfer_in"].includes(m.movement_type) ? "text-emerald-600" : "text-destructive"}`}>
                        {["purchase", "transfer_in"].includes(m.movement_type) ? "+" : "-"}{m.quantity} {product.storage_unit}
                      </p>
                      <p className="text-[10px] text-muted-foreground">{formatDistanceToNow(new Date(m.created_at), { addSuffix: true, locale: es })}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
