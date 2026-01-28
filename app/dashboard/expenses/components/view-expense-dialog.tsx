"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Separator } from "@/components/ui/separator"
import { Package, Loader2, ExternalLink } from "lucide-react"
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
  const router = useRouter()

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

  const handleProductClick = (productId: string | null) => {
    if (productId && updatesInventory) {
      onOpenChange(false)
      router.push(`/dashboard/inventory?product=${productId}`)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Detalle del Gasto</DialogTitle>
          <DialogDescription>Factura N° {expense.invoice_number || "Sin número"}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 sm:space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
            <div>
              <p className="text-xs sm:text-sm font-medium text-muted-foreground">Categoría</p>
              <div className="flex flex-wrap items-center gap-1.5 mt-1">
                <Badge variant="outline" className="text-xs">
                  {expense.expense_categories?.category_name || "-"}
                </Badge>
                {updatesInventory && (
                  <Badge variant="secondary" className="text-[10px] sm:text-xs">
                    <Package className="w-3 h-3 mr-1" />
                    Inventario
                  </Badge>
                )}
              </div>
            </div>
            <div>
              <p className="text-xs sm:text-sm font-medium text-muted-foreground">Proveedor</p>
              <p className="text-sm sm:text-base mt-1 truncate">{expense.suppliers?.supplier_name || "-"}</p>
            </div>
            <div>
              <p className="text-xs sm:text-sm font-medium text-muted-foreground">Estado</p>
              <Badge className="mt-1 text-xs" variant={expense.payment_status === "paid" ? "default" : "destructive"}>
                {expense.payment_status === "paid" ? "Pagado" : "Pendiente"}
              </Badge>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
            <div>
              <p className="text-xs sm:text-sm font-medium text-muted-foreground">Fecha de Compra</p>
              <p className="text-sm sm:text-base mt-1">
                {expense.invoice_date ? format(new Date(expense.invoice_date), "dd/MM/yyyy", { locale: es }) : "-"}
              </p>
            </div>
            <div>
              <p className="text-xs sm:text-sm font-medium text-muted-foreground">Vencimiento</p>
              <p className="text-sm sm:text-base mt-1">
                {expense.due_date ? format(new Date(expense.due_date), "dd/MM/yyyy", { locale: es }) : "-"}
              </p>
            </div>
            {expense.payment_status === "paid" && (
              <>
                <div>
                  <p className="text-xs sm:text-sm font-medium text-muted-foreground">Fecha de Pago</p>
                  <p className="text-sm sm:text-base mt-1">
                    {expense.payment_date ? format(new Date(expense.payment_date), "dd/MM/yyyy", { locale: es }) : "-"}
                  </p>
                </div>
                <div>
                  <p className="text-xs sm:text-sm font-medium text-muted-foreground">Método de Pago</p>
                  <p className="text-sm sm:text-base mt-1 capitalize">{expense.payment_method || "-"}</p>
                </div>
              </>
            )}
          </div>

          {expense.notes && (
            <div>
              <p className="text-xs sm:text-sm font-medium text-muted-foreground">Notas</p>
              <p className="text-sm sm:text-base mt-1">{expense.notes}</p>
            </div>
          )}

          <Separator />

          {/* Products/Items */}
          <div>
            <h4 className="font-semibold text-sm sm:text-base mb-3 flex items-center gap-2">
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
              <>
                <div className="block sm:hidden space-y-3">
                  {items.map((item, index) => (
                    <div
                      key={item.id || index}
                      className={`p-3 rounded-lg border bg-card ${
                        updatesInventory && item.product_id ? "cursor-pointer hover:bg-accent/50 transition-colors" : ""
                      }`}
                      onClick={() => handleProductClick(item.product_id)}
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm truncate flex items-center gap-1">
                            {item.inventory_products?.name || item.item_description || "Item"}
                            {updatesInventory && item.product_id && (
                              <ExternalLink className="w-3 h-3 text-muted-foreground" />
                            )}
                          </p>
                          <p className="text-xs text-muted-foreground capitalize">
                            {item.purchase_unit || "-"} • {item.content_per_unit || "-"}{" "}
                            {item.inventory_products?.unit_of_measure || ""}
                          </p>
                        </div>
                        <p className="font-semibold text-sm">${Number(item.subtotal || 0).toLocaleString("es-CL")}</p>
                      </div>
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>Cantidad: {item.quantity || 0}</span>
                        <span>P.Unit: ${Number(item.unit_price || 0).toLocaleString("es-CL")}</span>
                        {updatesInventory && <span className="text-green-600">+{item.total_to_inventory || 0}</span>}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="hidden sm:block rounded-md border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-xs">Producto</TableHead>
                        <TableHead className="text-xs text-center">Unidad</TableHead>
                        <TableHead className="text-xs text-center">Contenido</TableHead>
                        <TableHead className="text-xs text-center">Cant.</TableHead>
                        <TableHead className="text-xs text-right">P.Unit</TableHead>
                        <TableHead className="text-xs text-right">Subtotal</TableHead>
                        {updatesInventory && <TableHead className="text-xs text-right">A Inv.</TableHead>}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {items.map((item, index) => (
                        <TableRow
                          key={item.id || index}
                          className={updatesInventory && item.product_id ? "cursor-pointer hover:bg-accent/50" : ""}
                          onClick={() => handleProductClick(item.product_id)}
                        >
                          <TableCell className="font-medium text-sm">
                            <div className="flex items-center gap-1">
                              {item.inventory_products?.name || item.item_description || "Item"}
                              {updatesInventory && item.product_id && (
                                <ExternalLink className="w-3 h-3 text-muted-foreground" />
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-center text-xs capitalize">{item.purchase_unit || "-"}</TableCell>
                          <TableCell className="text-center text-xs">
                            {item.content_per_unit
                              ? `${item.content_per_unit} ${item.inventory_products?.unit_of_measure || ""}`
                              : "-"}
                          </TableCell>
                          <TableCell className="text-center text-xs">{item.quantity || 0}</TableCell>
                          <TableCell className="text-right text-xs">
                            ${Number(item.unit_price || 0).toLocaleString("es-CL")}
                          </TableCell>
                          <TableCell className="text-right text-xs font-medium">
                            ${Number(item.subtotal || 0).toLocaleString("es-CL")}
                          </TableCell>
                          {updatesInventory && (
                            <TableCell className="text-right text-xs text-green-600">
                              +{item.total_to_inventory || 0} {item.inventory_products?.unit_of_measure || ""}
                            </TableCell>
                          )}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </>
            )}
          </div>

          <Separator />

          <div className="flex justify-end">
            <div className="w-full sm:w-64 space-y-2">
              <div className="flex justify-between text-xs sm:text-sm">
                <span className="text-muted-foreground">Subtotal Neto:</span>
                <span>${Math.round(Number(expense.total_amount || 0) / 1.19).toLocaleString("es-CL")}</span>
              </div>
              <div className="flex justify-between text-xs sm:text-sm">
                <span className="text-muted-foreground">IVA (19%):</span>
                <span>
                  $
                  {Math.round(
                    Number(expense.total_amount || 0) - Number(expense.total_amount || 0) / 1.19,
                  ).toLocaleString("es-CL")}
                </span>
              </div>
              <Separator />
              <div className="flex justify-between font-semibold text-base sm:text-lg">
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
