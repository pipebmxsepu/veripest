"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Separator } from "@/components/ui/separator"
import { Package, Loader2 } from "lucide-react"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import { getExpenseItems } from "@/actions/expenses"

interface ViewExpenseDialogProps {
  expense: any
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ViewExpenseDialog({ expense, open, onOpenChange }: ViewExpenseDialogProps) {
  const [items, setItems] = useState<any[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (open && expense?.id) {
      loadItems()
    }
  }, [open, expense?.id])

  const loadItems = async () => {
    setLoading(true)
    try {
      const data = await getExpenseItems(expense.id)
      setItems(data || [])
    } catch (error) {
      console.error("Error loading items:", error)
    } finally {
      setLoading(false)
    }
  }

  if (!expense) return null

  const updatesInventory = expense.expense_categories?.updates_inventory

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Detalle del Gasto</DialogTitle>
          <DialogDescription>Factura N° {expense.invoice_number || "Sin número"}</DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Info general */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Categoría</p>
              <div className="flex items-center gap-2 mt-1">
                <Badge variant="outline">{expense.expense_categories?.category_name || "-"}</Badge>
                {updatesInventory && (
                  <Badge variant="secondary" className="text-xs">
                    <Package className="w-3 h-3 mr-1" />
                    Inventario
                  </Badge>
                )}
              </div>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Proveedor</p>
              <p className="text-base mt-1">{expense.suppliers?.supplier_name || "-"}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Estado</p>
              <Badge className="mt-1" variant={expense.payment_status === "paid" ? "default" : "destructive"}>
                {expense.payment_status === "paid" ? "Pagado" : "Pendiente"}
              </Badge>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Fecha de Compra</p>
              <p className="text-base mt-1">
                {expense.invoice_date ? format(new Date(expense.invoice_date), "dd/MM/yyyy", { locale: es }) : "-"}
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Vencimiento</p>
              <p className="text-base mt-1">
                {expense.due_date ? format(new Date(expense.due_date), "dd/MM/yyyy", { locale: es }) : "-"}
              </p>
            </div>
            {expense.payment_status === "paid" && (
              <>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Fecha de Pago</p>
                  <p className="text-base mt-1">
                    {expense.payment_date ? format(new Date(expense.payment_date), "dd/MM/yyyy", { locale: es }) : "-"}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Método de Pago</p>
                  <p className="text-base mt-1 capitalize">{expense.payment_method || "-"}</p>
                </div>
              </>
            )}
          </div>

          {expense.notes && (
            <div>
              <p className="text-sm font-medium text-muted-foreground">Notas</p>
              <p className="text-base mt-1">{expense.notes}</p>
            </div>
          )}

          <Separator />

          {/* Productos/Items */}
          <div>
            <h4 className="font-semibold mb-3 flex items-center gap-2">
              <Package className="w-4 h-4" />
              Productos / Items del Gasto
            </h4>

            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : items.length === 0 ? (
              <p className="text-muted-foreground text-sm py-4 text-center">No hay items registrados para este gasto</p>
            ) : (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Producto</TableHead>
                      <TableHead className="text-center">Unidad Compra</TableHead>
                      <TableHead className="text-center">Contenido</TableHead>
                      <TableHead className="text-center">Cantidad</TableHead>
                      <TableHead className="text-right">Precio Unit.</TableHead>
                      <TableHead className="text-right">Subtotal</TableHead>
                      {updatesInventory && <TableHead className="text-right">A Inventario</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((item, index) => (
                      <TableRow key={item.id || index}>
                        <TableCell className="font-medium">
                          {item.inventory_products?.product_name || item.item_description || "Item"}
                        </TableCell>
                        <TableCell className="text-center capitalize">{item.purchase_unit || "-"}</TableCell>
                        <TableCell className="text-center">
                          {item.content_per_unit
                            ? `${item.content_per_unit} ${item.inventory_products?.storage_unit || ""}`
                            : "-"}
                        </TableCell>
                        <TableCell className="text-center">{item.quantity || 0}</TableCell>
                        <TableCell className="text-right">
                          ${Number(item.unit_price || 0).toLocaleString("es-CL")}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          ${Number(item.subtotal || 0).toLocaleString("es-CL")}
                        </TableCell>
                        {updatesInventory && (
                          <TableCell className="text-right text-green-600">
                            +{item.total_to_inventory || 0} {item.inventory_products?.storage_unit || ""}
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>

          <Separator />

          {/* Totales */}
          <div className="flex justify-end">
            <div className="w-64 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Subtotal Neto:</span>
                <span>${Math.round(Number(expense.total_amount || 0) / 1.19).toLocaleString("es-CL")}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">IVA (19%):</span>
                <span>
                  $
                  {Math.round(
                    Number(expense.total_amount || 0) - Number(expense.total_amount || 0) / 1.19,
                  ).toLocaleString("es-CL")}
                </span>
              </div>
              <Separator />
              <div className="flex justify-between font-semibold text-lg">
                <span>Total:</span>
                <span>${Number(expense.total_amount || 0).toLocaleString("es-CL")}</span>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
