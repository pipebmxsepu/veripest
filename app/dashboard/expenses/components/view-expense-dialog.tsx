"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Separator } from "@/components/ui/separator"
import { Button } from "@/components/ui/button"
import { Package, Loader2, ExternalLink, Receipt, Calendar, Building2, CheckCircle2, Clock } from "lucide-react"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import { getExpenseItems } from "@/actions/expenses"

function formatCLP(value: number): string {
  return "$" + Math.round(value).toLocaleString("es-CL")
}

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
  const isPaid = expense.payment_status === "paid"
  const neto = Math.round(Number(expense.total_amount || 0) / 1.19)
  const iva = Math.round(Number(expense.total_amount || 0) - neto)

  const handleProductClick = (productId: string | null) => {
    if (productId && updatesInventory) {
      onOpenChange(false)
      router.push(`/dashboard/inventory?product=${productId}`)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-4xl max-h-[90vh] overflow-y-auto p-0">
        {/* ── Header with amount ── */}
        <div className={`relative px-6 pt-6 pb-5 ${isPaid ? "bg-emerald-500/[0.04]" : "bg-amber-500/[0.04]"}`}>
          <DialogHeader className="space-y-3">
            <div className="flex items-start justify-between gap-4 pr-10">
              <div className="space-y-1.5 min-w-0">
                <DialogTitle className="text-xl">Detalle del Gasto</DialogTitle>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Receipt className="h-4 w-4 shrink-0" />
                  <span>Factura N° {expense.invoice_number || "Sin número"}</span>
                </div>
              </div>
              <div className="text-right shrink-0">
                <p className="text-2xl sm:text-3xl font-bold tabular-nums">{formatCLP(Number(expense.total_amount || 0))}</p>
                <Badge
                  className={`mt-1.5 px-2.5 py-0.5 text-xs font-medium border-0 ${
                    isPaid
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                      : "bg-amber-500/10 text-amber-700 dark:text-amber-400"
                  }`}
                >
                  {isPaid ? <CheckCircle2 className="mr-1 h-3 w-3" /> : <Clock className="mr-1 h-3 w-3" />}
                  {isPaid ? "Pagado" : "Pendiente"}
                </Badge>
              </div>
            </div>
          </DialogHeader>
        </div>

        <div className="px-6 pb-6 space-y-5">
          {/* ── Info cards row ── */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-lg border p-3 space-y-1 min-w-0">
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <Package className="h-3.5 w-3.5 shrink-0" />
                <p className="text-[10px] font-medium uppercase tracking-wider">Categoría</p>
              </div>
              <p className="text-sm font-medium truncate">{expense.expense_categories?.category_name || "-"}</p>
              {updatesInventory && (
                <Badge variant="secondary" className="text-[9px] font-normal px-1.5 py-0 mt-0.5">
                  Actualiza Inventario
                </Badge>
              )}
            </div>
            <div className="rounded-lg border p-3 space-y-1 min-w-0">
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <Building2 className="h-3.5 w-3.5 shrink-0" />
                <p className="text-[10px] font-medium uppercase tracking-wider">Proveedor</p>
              </div>
              <p className="text-sm font-medium truncate">{expense.suppliers?.supplier_name || "-"}</p>
            </div>
            <div className="rounded-lg border p-3 space-y-1 min-w-0">
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <Calendar className="h-3.5 w-3.5 shrink-0" />
                <p className="text-[10px] font-medium uppercase tracking-wider">Fecha Compra</p>
              </div>
              <p className="text-sm font-medium">
                {expense.invoice_date ? format(new Date(expense.invoice_date), "dd MMM yyyy", { locale: es }) : "-"}
              </p>
            </div>
            <div className="rounded-lg border p-3 space-y-1 min-w-0">
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <Calendar className="h-3.5 w-3.5 shrink-0" />
                <p className="text-[10px] font-medium uppercase tracking-wider">Vencimiento</p>
              </div>
              <p className="text-sm font-medium">
                {expense.due_date ? format(new Date(expense.due_date), "dd MMM yyyy", { locale: es }) : "-"}
              </p>
            </div>
          </div>

          {/* ── Payment info (if paid) ── */}
          {isPaid && (
            <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/[0.03] p-4">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-600 mb-2">Información de Pago</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
                <div>
                  <p className="text-muted-foreground text-xs">Fecha de pago</p>
                  <p className="font-medium">
                    {expense.payment_date ? format(new Date(expense.payment_date), "dd MMM yyyy", { locale: es }) : "-"}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs">Método</p>
                  <p className="font-medium capitalize">{expense.payment_method || "-"}</p>
                </div>
                {expense.payment_reference && (
                  <div>
                    <p className="text-muted-foreground text-xs">Referencia</p>
                    <p className="font-medium">{expense.payment_reference}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── Notes ── */}
          {expense.notes && (
            <div className="rounded-lg border p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">Notas</p>
              <p className="text-sm text-foreground">{expense.notes}</p>
            </div>
          )}

          {/* ── Products/Items ── */}
          <div>
            <h4 className="font-semibold text-sm mb-3 flex items-center gap-2">
              <Package className="h-4 w-4 text-muted-foreground" />
              Productos / Items
              {items.length > 0 && (
                <Badge variant="secondary" className="text-[10px] font-normal ml-1">
                  {items.length}
                </Badge>
              )}
            </h4>

            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : items.length === 0 ? (
              <p className="text-muted-foreground text-sm py-6 text-center border border-dashed rounded-lg">
                No hay items registrados
              </p>
            ) : (
              <>
                {/* Mobile cards */}
                <div className="block sm:hidden space-y-2">
                  {items.map((item, index) => (
                    <div
                      key={item.id || index}
                      className={`p-3 rounded-lg border bg-card transition-colors ${
                        updatesInventory && item.product_id ? "cursor-pointer hover:bg-accent/50" : ""
                      }`}
                      onClick={() => handleProductClick(item.product_id)}
                    >
                      <div className="flex items-start justify-between gap-2 mb-1.5">
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm truncate flex items-center gap-1">
                            {item.inventory_products?.name || item.item_description || "Item"}
                            {updatesInventory && item.product_id && (
                              <ExternalLink className="h-3 w-3 text-muted-foreground shrink-0" />
                            )}
                          </p>
                          <p className="text-xs text-muted-foreground capitalize">
                            {item.purchase_unit || "-"} · {item.content_per_unit || "-"} {item.inventory_products?.storage_unit || ""}
                          </p>
                        </div>
                        <p className="font-bold text-sm tabular-nums">{formatCLP(Number(item.subtotal || 0))}</p>
                      </div>
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>Cant: {item.quantity || 0}</span>
                        <span>{formatCLP(Number(item.unit_price || 0))}/u</span>
                        {updatesInventory && (
                          <span className="text-emerald-600 font-medium">+{item.total_to_inventory || 0} al inventario</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop table */}
                <div className="hidden sm:block rounded-xl border overflow-x-auto">
                  <Table className="min-w-[500px]">
                    <TableHeader>
                      <TableRow className="bg-muted/30 hover:bg-muted/30">
                        <TableHead className="text-xs font-semibold">Producto</TableHead>
                        <TableHead className="text-xs font-semibold text-center">Unidad</TableHead>
                        <TableHead className="text-xs font-semibold text-center hidden md:table-cell">Contenido</TableHead>
                        <TableHead className="text-xs font-semibold text-center">Cant.</TableHead>
                        <TableHead className="text-xs font-semibold text-right">P.Unit</TableHead>
                        <TableHead className="text-xs font-semibold text-right">Subtotal</TableHead>
                        {updatesInventory && <TableHead className="text-xs font-semibold text-right hidden lg:table-cell">A Inv.</TableHead>}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {items.map((item, index) => (
                        <TableRow
                          key={item.id || index}
                          className={`transition-colors ${updatesInventory && item.product_id ? "cursor-pointer hover:bg-accent/50" : ""}`}
                          onClick={() => handleProductClick(item.product_id)}
                        >
                          <TableCell className="font-medium text-sm">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate max-w-[200px]">{item.inventory_products?.name || item.item_description || "Item"}</span>
                              {updatesInventory && item.product_id && (
                                <ExternalLink className="h-3 w-3 text-muted-foreground shrink-0" />
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-center text-xs capitalize">{item.purchase_unit || "-"}</TableCell>
                          <TableCell className="text-center text-xs hidden md:table-cell">
                            {item.content_per_unit
                              ? `${item.content_per_unit} ${item.inventory_products?.storage_unit || ""}`
                              : "-"}
                          </TableCell>
                          <TableCell className="text-center text-xs">{item.quantity || 0}</TableCell>
                          <TableCell className="text-right text-xs tabular-nums">{formatCLP(Number(item.unit_price || 0))}</TableCell>
                          <TableCell className="text-right text-xs font-bold tabular-nums">{formatCLP(Number(item.subtotal || 0))}</TableCell>
                          {updatesInventory && (
                            <TableCell className="text-right text-xs text-emerald-600 font-medium hidden lg:table-cell">
                              +{item.total_to_inventory || 0} {item.inventory_products?.storage_unit || ""}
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

          {/* ── Totals ── */}
          <div className="flex justify-end">
            <div className="w-full sm:w-64 rounded-xl border bg-muted/20 p-4 space-y-2.5">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Subtotal Neto</span>
                <span className="tabular-nums font-medium">{formatCLP(neto)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">IVA (19%)</span>
                <span className="tabular-nums font-medium">{formatCLP(iva)}</span>
              </div>
              <Separator />
              <div className="flex justify-between items-baseline">
                <span className="text-sm font-semibold">Total</span>
                <span className="text-xl font-bold tabular-nums">{formatCLP(Number(expense.total_amount || 0))}</span>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
