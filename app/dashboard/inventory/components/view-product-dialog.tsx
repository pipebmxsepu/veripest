"use client"

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import type { InventoryProduct } from "@/types/operational"

interface ViewProductDialogProps {
  product: InventoryProduct
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ViewProductDialog({ product, open, onOpenChange }: ViewProductDialogProps) {
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("es-CL", {
      style: "currency",
      currency: "CLP",
      minimumFractionDigits: 0,
    }).format(amount)
  }

  const getToxicityBadge = (level?: number) => {
    if (!level) return <Badge variant="outline">No especificado</Badge>
    const colors: Record<number, string> = {
      1: "bg-green-500/10 text-green-600 border-green-500/20",
      2: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
      3: "bg-orange-500/10 text-orange-600 border-orange-500/20",
      4: "bg-red-500/10 text-red-600 border-red-500/20",
    }
    const labels: Record<number, string> = {
      1: "Nivel 1 - Bajo",
      2: "Nivel 2 - Moderado",
      3: "Nivel 3 - Alto",
      4: "Nivel 4 - Muy Alto",
    }
    return <Badge className={colors[level]}>{labels[level]}</Badge>
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{product.name}</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Información básica */}
          <div>
            <h3 className="font-semibold mb-3">Información General</h3>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground">Código Interno</p>
                <p className="font-medium">{product.internal_code || "-"}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Marca</p>
                <p className="font-medium">{product.brand || "-"}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Registro ISP</p>
                <p className="font-medium">{product.isp_registry || "-"}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Registro SAG</p>
                <p className="font-medium">{product.sag_registry || "-"}</p>
              </div>
            </div>
          </div>

          <Separator />

          {/* Composición */}
          <div>
            <h3 className="font-semibold mb-3">Composición y Toxicidad</h3>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground">Ingrediente Activo</p>
                <p className="font-medium">{product.active_ingredient || "-"}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Concentración</p>
                <p className="font-medium">{product.concentration || "-"}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Nivel de Toxicidad</p>
                {getToxicityBadge(product.toxicity_level)}
              </div>
              <div>
                <p className="text-muted-foreground">Meses hasta Vencimiento</p>
                <p className="font-medium">{product.expiration_months || "-"}</p>
              </div>
            </div>
          </div>

          <Separator />

          {/* Stock */}
          <div>
            <h3 className="font-semibold mb-3">Stock e Inventario</h3>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground">Stock en Bodega Principal</p>
                <p className="font-medium text-lg">
                  {product.main_warehouse_stock || 0} {product.storage_unit}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Stock Mínimo</p>
                <p className="font-medium">
                  {product.minimum_stock || 0} {product.storage_unit}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Costo Promedio</p>
                <p className="font-medium">{formatCurrency(product.average_cost_per_unit || 0)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Valor en Stock</p>
                <p className="font-medium">
                  {formatCurrency((product.main_warehouse_stock || 0) * (product.average_cost_per_unit || 0))}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Unidad de Almacenamiento</p>
                <p className="font-medium">{product.storage_unit}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Unidad de Aplicación</p>
                <p className="font-medium">{product.application_unit}</p>
              </div>
              <div className="col-span-2">
                <p className="text-muted-foreground">Factor de Conversión</p>
                <p className="font-medium">
                  1 {product.storage_unit} = {product.conversion_factor} {product.application_unit}
                </p>
              </div>
            </div>
          </div>

          {(product.description || product.safety_instructions || product.storage_conditions) && (
            <>
              <Separator />
              <div>
                <h3 className="font-semibold mb-3">Información Adicional</h3>
                <div className="space-y-4 text-sm">
                  {product.description && (
                    <div>
                      <p className="text-muted-foreground">Descripción</p>
                      <p>{product.description}</p>
                    </div>
                  )}
                  {product.safety_instructions && (
                    <div>
                      <p className="text-muted-foreground">Instrucciones de Seguridad</p>
                      <p>{product.safety_instructions}</p>
                    </div>
                  )}
                  {product.storage_conditions && (
                    <div>
                      <p className="text-muted-foreground">Condiciones de Almacenamiento</p>
                      <p>{product.storage_conditions}</p>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
