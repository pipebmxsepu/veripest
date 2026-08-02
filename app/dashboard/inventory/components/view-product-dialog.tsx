"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Package, Loader2, ArrowRight, ArrowLeft, ArrowLeftRight as ArrowBoth, Warehouse, Layers, Shield, Beaker, FileText, Tag, Hash, Boxes } from "lucide-react"
import { getInventoryMovements } from "@/actions/inventory"
import type { InventoryProduct } from "@/types/operational"
import { formatCurrency } from "@/lib/utils/format"
import { formatDistanceToNow } from "date-fns"
import { es } from "date-fns/locale"

interface ViewProductDialogProps {
  product: InventoryProduct
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface Movement {
  id: string
  movement_type: string
  quantity: number
  notes?: string
  created_at: string
}

const SERVICE_CATEGORY_MAP: Record<string, { label: string; icon: string }> = {
  desratizacion: { label: "Desratizacion", icon: "🐀" },
  desinsectacion: { label: "Desinsectacion", icon: "🪳" },
  control_aves: { label: "Control de Aves", icon: "🐦" },
  higienizado: { label: "Higienizado", icon: "🧹" },
  sanitizacion: { label: "Sanitizacion", icon: "🧴" },
  exclusion_plagas: { label: "Exclusion de Plagas", icon: "🛡️" },
}

const TOXICITY_MAP: Record<number, { label: string; color: string }> = {
  1: { label: "Nivel 1 - Baja", color: "bg-green-500/10 text-green-600 border-green-500/20" },
  2: { label: "Nivel 2 - Media", color: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20" },
  3: { label: "Nivel 3 - Alta", color: "bg-orange-500/10 text-orange-600 border-orange-500/20" },
  4: { label: "Nivel 4 - Extrema", color: "bg-red-500/10 text-red-600 border-red-500/20" },
}

export function ViewProductDialog({ product, open, onOpenChange }: ViewProductDialogProps) {
  const [movements, setMovements] = useState<Movement[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (open) loadMovements()
  }, [open, product.id])

  const loadMovements = async () => {
    setLoading(true)
    try {
      const data = await getInventoryMovements(product.id)
      setMovements(data.slice(0, 10))
    } catch (error) {
      console.error("Error loading movements:", error)
    } finally {
      setLoading(false)
    }
  }

  const getToxicityBadge = (level?: number) => {
    if (!level) return <span className="text-muted-foreground text-xs">No especificado</span>
    const config = TOXICITY_MAP[level]
    if (!config) return null
    return <Badge className={`${config.color} text-[11px] px-1.5 py-0.5 border`}>{config.label}</Badge>
  }

  const getMovementIcon = (type: string) => {
    if (["purchase", "transfer_in", "return_to_supplier"].includes(type)) return <ArrowRight className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
    if (["transfer_out", "waste"].includes(type)) return <ArrowLeft className="h-3 w-3 text-destructive" />
    return <ArrowBoth className="h-3 w-3 text-blue-600 dark:text-blue-400" />
  }

  const getMovementLabel = (type: string) => {
    const labels: Record<string, string> = {
      purchase: "Compra", transfer_out: "Transferencia salida", transfer_in: "Transferencia entrada",
      adjustment: "Ajuste", waste: "Merma/Desecho", return_to_supplier: "Devolucion proveedor",
    }
    return labels[type] || type
  }

  const stock = product.main_warehouse_stock || 0
  const min = product.minimum_stock || 0
  const stockPercent = min > 0 ? Math.min((stock / min) * 100, 100) : 100
  const categories = (product.service_categories || []).map((c) => SERVICE_CATEGORY_MAP[c]).filter(Boolean)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="h-5 w-5 text-muted-foreground" />
            {product.name}
          </DialogTitle>
          {categories.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 mt-1">
              {categories.map((c) => (
                <span key={c.label} className="inline-flex items-center gap-1 text-xs text-muted-foreground bg-muted rounded px-1.5 py-0.5">
                  <span>{c.icon}</span> {c.label}
                </span>
              ))}
            </div>
          )}
          <DialogDescription>Detalles completos del producto en inventario.</DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="info" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="info">Informacion</TabsTrigger>
            <TabsTrigger value="stock">Stock</TabsTrigger>
            <TabsTrigger value="movements">Movimientos</TabsTrigger>
          </TabsList>

          <TabsContent value="info" className="space-y-5">
            {/* ── Identificacion ── */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="rounded-lg bg-blue-50 dark:bg-blue-900/30 p-1.5">
                  <Package className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                </div>
                <h3 className="text-sm font-semibold text-foreground">Identificacion</h3>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="flex items-center gap-2">
                  <Tag className="h-3.5 w-3.5 text-muted-foreground" />
                  <div>
                    <p className="text-muted-foreground text-[11px]">Nombre Comercial</p>
                    <p className="font-medium">{product.name}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Boxes className="h-3.5 w-3.5 text-muted-foreground" />
                  <div>
                    <p className="text-muted-foreground text-[11px]">Laboratorio</p>
                    <p className="font-medium">{product.laboratory || "-"}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Hash className="h-3.5 w-3.5 text-muted-foreground" />
                  <div>
                    <p className="text-muted-foreground text-[11px]">Codigo Interno</p>
                    <p className="font-medium">{product.internal_code || "-"}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Layers className="h-3.5 w-3.5 text-muted-foreground" />
                  <div>
                    <p className="text-muted-foreground text-[11px]">Servicios</p>
                    <p className="font-medium">
                      {(product.service_categories || []).length > 0
                        ? (product.service_categories || []).map((c) => SERVICE_CATEGORY_MAP[c]?.label || c).join(", ")
                        : "General"}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="h-px bg-border" />

            {/* ── Registros Sanitarios ── */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="rounded-lg bg-amber-50 dark:bg-amber-900/30 p-1.5">
                  <Shield className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                </div>
                <h3 className="text-sm font-semibold text-foreground">Registros Sanitarios</h3>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-muted-foreground text-[11px]">Registro ISP</p>
                  <p className="font-medium">{product.isp_registry || "-"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-[11px]">Registro SAG</p>
                  <p className="font-medium">{product.sag_registry || "-"}</p>
                </div>
                {product.isp_link && (
                  <div className="col-span-2">
                    <p className="text-muted-foreground text-[11px]">Link ISP</p>
                    <a href={product.isp_link} target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline text-xs break-all">{product.isp_link}</a>
                  </div>
                )}
                {product.manufacturer_link && (
                  <div className="col-span-2">
                    <p className="text-muted-foreground text-[11px]">Link del Fabricante</p>
                    <a href={product.manufacturer_link} target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline text-xs break-all">{product.manufacturer_link}</a>
                  </div>
                )}
              </div>
            </div>

            <div className="h-px bg-border" />

            {/* ── Composicion ── */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="rounded-lg bg-indigo-50 dark:bg-indigo-900/30 p-1.5">
                  <Beaker className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                </div>
                <h3 className="text-sm font-semibold text-foreground">Composicion</h3>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-muted-foreground text-[11px]">Ingrediente Activo</p>
                  <p className="font-medium">{product.active_ingredient || "-"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-[11px]">Formulacion</p>
                  <p className="font-medium">{product.formulation || "-"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-[11px]">Concentracion</p>
                  <p className="font-medium">{product.concentration || "-"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-[11px]">Dosis</p>
                  <p className="font-medium">{product.dose || "-"}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-[11px]">Clase Toxicologica</p>
                  {getToxicityBadge(product.toxicity_level)}
                </div>
                <div>
                  <p className="text-muted-foreground text-[11px]">Vencimiento</p>
                  <p className="font-medium">{product.expiration_months ? `${product.expiration_months} meses` : "-"}</p>
                </div>
              </div>
            </div>

            {/* ── Descripcion ── */}
            {(product.description || product.safety_instructions || product.storage_conditions) && (
              <>
                <div className="h-px bg-border" />
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <div className="rounded-lg bg-purple-50 dark:bg-purple-900/30 p-1.5">
                      <FileText className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                    </div>
                    <h3 className="text-sm font-semibold text-foreground">Detalles</h3>
                  </div>
                  <div className="space-y-2 text-sm">
                    {product.description && (
                      <div>
                        <p className="text-muted-foreground text-[11px] mb-0.5">Descripcion</p>
                        <p>{product.description}</p>
                      </div>
                    )}
                    {product.safety_instructions && (
                      <div>
                        <p className="text-muted-foreground text-[11px] mb-0.5">Instrucciones de Seguridad</p>
                        <p>{product.safety_instructions}</p>
                      </div>
                    )}
                    {product.storage_conditions && (
                      <div>
                        <p className="text-muted-foreground text-[11px] mb-0.5">Condiciones de Almacenamiento</p>
                        <p>{product.storage_conditions}</p>
                      </div>
                    )}
                  </div>
                </div>
              </>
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
                  <p className="text-sm font-medium">Minimo: {min} {product.storage_unit}</p>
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

            {/* Recent movements */}
            {loading ? (
              <div className="flex justify-center py-4"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
            ) : movements.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Ultimos movimientos</p>
                <div className="space-y-1.5">
                  {movements.slice(0, 5).map((m) => (
                    <div key={m.id} className="flex items-center justify-between rounded-lg border px-3 py-2 text-xs">
                      <div className="flex items-center gap-2">
                        {getMovementIcon(m.movement_type)}
                        <span>{getMovementLabel(m.movement_type)}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={`font-bold ${["purchase", "transfer_in"].includes(m.movement_type) ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}`}>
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
                      <div className={`rounded-full p-1.5 border ${["purchase", "transfer_in"].includes(m.movement_type) ? "bg-emerald-50 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-700" : "bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-700"}`}>
                        {getMovementIcon(m.movement_type)}
                      </div>
                      <div>
                        <p className="text-sm font-medium">{getMovementLabel(m.movement_type)}</p>
                        <p className="text-[11px] text-muted-foreground">{m.notes || "Sin detalle"}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={`text-sm font-bold ${["purchase", "transfer_in"].includes(m.movement_type) ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}`}>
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
