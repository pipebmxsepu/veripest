"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Loader2, ArrowUpRight, ArrowDownRight, RefreshCw } from "lucide-react"
import { getInventoryMovements } from "@/actions/inventory"
import type { InventoryProduct, InventoryMovement } from "@/types/operational"
import { formatCurrency } from "@/lib/utils/format"
import { format } from "date-fns"
import { es } from "date-fns/locale"

interface ProductMovementsDialogProps {
  product: InventoryProduct
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ProductMovementsDialog({ product, open, onOpenChange }: ProductMovementsDialogProps) {
  const [movements, setMovements] = useState<InventoryMovement[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (open && product) {
      loadMovements()
    }
  }, [open, product])

  const loadMovements = async () => {
    setLoading(true)
    try {
      const data = await getInventoryMovements(product.id)
      setMovements(data)
    } catch (error) {
      console.error("Error loading movements:", error)
    } finally {
      setLoading(false)
    }
  }

  const getMovementTypeInfo = (type: string) => {
    const types: Record<string, { label: string; color: string; icon: typeof ArrowUpRight }> = {
      purchase: { label: "Compra", color: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400", icon: ArrowUpRight },
      transfer_out: { label: "Salida", color: "bg-red-500/10 text-red-600 dark:text-red-400", icon: ArrowDownRight },
      transfer_in: { label: "Entrada", color: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400", icon: ArrowUpRight },
      adjustment: { label: "Ajuste", color: "bg-blue-500/10 text-blue-600 dark:text-blue-400", icon: RefreshCw },
      waste: { label: "Merma", color: "bg-orange-500/10 text-orange-600 dark:text-orange-400", icon: ArrowDownRight },
      return_to_supplier: { label: "Devolucion", color: "bg-purple-500/10 text-purple-600 dark:text-purple-400", icon: ArrowDownRight },
    }
    return types[type] || { label: type, color: "bg-gray-500/10 text-gray-600", icon: RefreshCw }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Movimientos de {product.name}</DialogTitle>
          <DialogDescription>Historial de movimientos de stock del producto.</DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : movements.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <RefreshCw className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold">Sin movimientos</h3>
            <p className="text-muted-foreground">Este producto no tiene movimientos registrados</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-[120px]">Fecha</TableHead>
                  <TableHead className="min-w-[100px]">Tipo</TableHead>
                  <TableHead className="min-w-[80px] text-right">Cantidad</TableHead>
                  <TableHead className="min-w-[100px] text-right">Costo Unit.</TableHead>
                  <TableHead className="min-w-[100px] text-right">Stock Después</TableHead>
                  <TableHead className="min-w-[150px]">Notas</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {movements.map((movement) => {
                  const typeInfo = getMovementTypeInfo(movement.movement_type)
                  const Icon = typeInfo.icon
                  const isPositive = ["purchase", "transfer_in"].includes(movement.movement_type)

                  return (
                    <TableRow key={movement.id}>
                      <TableCell>
                        {format(new Date(movement.created_at), "dd MMM yyyy HH:mm", { locale: es })}
                      </TableCell>
                      <TableCell>
                        <Badge className={typeInfo.color}>
                          <Icon className="mr-1 h-3 w-3" />
                          {typeInfo.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <span className={isPositive ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}>
                          {isPositive ? "+" : "-"}
                          {movement.quantity} {product.storage_unit}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">{formatCurrency(movement.unit_cost || 0)}</TableCell>
                      <TableCell className="text-right font-medium">
                        {movement.stock_after} {product.storage_unit}
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm">{movement.notes || "-"}</TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
