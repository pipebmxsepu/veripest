"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Separator } from "@/components/ui/separator"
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
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col" showCloseButton={false}>
        {/* ── Header ── */}
        <div className={`relative px-5 pt-5 pb-4 shrink-0 ${isPaid ? "bg-emerald-500/[0.04]" : "bg-amber-500/[0.04]"} -mx-6 -mt-6`}>
          {/* Close button */}
          <button
            onClick={() => onOpenChange(false)}
            className="absolute top-3 right-3 z-10 rounded-md p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
          </button>

          <div className="pr-10">
            <DialogTitle className="text-lg mb-1">Detalle del Gasto</DialogTitle>
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Receipt className="h-4 w-4 shrink-0" />
                <span>Factura N° {expense.invoice_number || "Sin número"}</span>
              </div>
              <div className="text-right shrink-0">
                <p className="text-2xl font-bold tabular-nums">{formatCLP(Number(expense.total_amount || 0))}</p>
                <Badge
                  className={`mt-1 px-2 py-0.5 text-[10px] font-medium border-0 ${
                    isPaid
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                      : "bg-amber-500/10 text-amber-700 dark:text-amber-400"
                  }`}
                >
                  {isPaid ? <CheckCircle2 className="mr-1 h-2.5 w-2.5" /> : <Clock className="mr-1 h-2.5 w-2.5" />}
                  {isPaid ? "Pagado" : "Pendiente"}
                </Badge>
              </div>
            </div>
          </div>
        </div>

        {/* ── Scrollable content ── */}
        <div className="overflow-y-auto flex-1 min-h-0 space-y-4 -mx-6 px-6 pb-6">
          {/* Info cards */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-lg border p-2.5 space-y-0.5">
              <div className="flex items-center gap-1 text-muted-foreground">
                <Package className="h-3 w-3 shrink-0" />
                <p className="text-[10px] font-medium uppercase tracking-wider">Categoría</p>
              </div>
              <p className="text-sm font-medium truncate">{expense.expense_categories?.category_name || "-"}</p>
              {updatesInventory && (
                <Badge variant="secondary" className="text-[9px] font-normal px-1 py-0 mt-0.5">
                  Inventario
                </Badge>
              )}
            </div>
            <div className="rounded-lg border p-2.5 space-y-0.5">
              <div className="flex items-center gap-1 text-muted-foreground">
                <Building2 className="h-3 w-3 shrink-0" />
                <p className="text-[10px] font-medium uppercase tracking-wider">Proveedor</p>
              </div>
              <p className="text-sm font-medium truncate">{expense.suppliers?.supplier_name || "-"}</p>
            </div>
            <div className="rounded-lg border p-2.5 space-y-0.5">
              <div className="flex items-center gap-1 text-muted-foreground">
                <Calendar className="h-3 w-3 shrink-0" />
                <p className="text-[10px] font-medium uppercase tracking-wider">Compra</p>
              </div>
              <p className="text-sm font-medium">
                {expense.invoice_date ? format(new Date(expense.invoice_date), "dd MMM yyyy", { locale: es }) : "-"}
              </p>
            </div>
            <div className="rounded-lg border p-2.5 space-y-0.5">
              <div className="flex items-center gap-1 text-muted-foreground">
                <Calendar className="h-3 w-3 shrink-0" />
                <p className="text-[10px] font-medium uppercase tracking-wider">Vencimiento</p>
              </div>
              <p className="text-sm font-medium">
                {expense.due_date ? format(new Date(expense.due_date), "dd MMM yyyy", { locale: es }) : "-"}
              </p>
            </div>
          </div>

          {/* Payment info */}
          {isPaid && (
            <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/[0.03] p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-600 mb-1.5">Pago</p>
              <div className="grid grid-cols-3 gap-2 text-sm">
                <div>
                  <p className="text-muted-foreground text-[11px]">Fecha</p>
                  <p className="font-medium text-xs">
                    {expense.payment_date ? format(new Date(expense.payment_date), "dd MMM yyyy", { locale: es }) : "-"}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground text-[11px]">Método</p>
                  <p className="font-medium text-xs capitalize">{expense.payment_method || "-"}</p>
                </div>
                {expense.payment_reference && (
                  <div>
                    <p className="text-muted-foreground text-[11px]">Referencia</p>
                    <p className="font-medium text-xs">{expense.payment_reference}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Notes */}
          {expense.notes && (
            <div className="rounded-lg border p-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-0.5">Notas</p>
              <p className="text-sm text-foreground">{expense.notes}</p>
            </div>
          )}

          {/* Products/Items */}
          <div>
            <h4 className="font-semibold text-sm mb-2 flex items-center gap-2">
              <Package className="h-4 w-4 text-muted-foreground" />
              Items
              {items.length > 0 && (
                <Badge variant="secondary" className="text-[10px] font-normal">
                  {items.length}
                </Badge>
              )}
            </h4>

            {loading ? (
              <div className="flex items-center justify-center py-6">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : items.length === 0 ? (
              <p className="text-muted-foreground text-sm py-4 text-center border border-dashed rounded-lg">
                No hay items registrados
              </p>
            ) : (
              <>
                {/* Mobile cards */}
                <div className="block sm:hidden space-y-2">
                  {items.map((item, index) => (
                    <div
                      key={item.id || index}
                      className={`p-2.5 rounded-lg border bg-card transition-colors ${
                        updatesInventory && item.product_id ? "cursor-pointer hover:bg-accent/50" : ""
                      }`}
                      onClick={() => handleProductClick(item.product_id)}
                    >
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm truncate flex items-center gap-1">
                            {item.inventory_products?.name || item.item_description || "Item"}
                            {updatesInventory && item.product_id && (
                              <ExternalLink className="h-3 w-3 text-muted-foreground shrink-0" />
                            )}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {item.quantity || 0} x {formatCLP(Number(item.unit_price || 0))} = {formatCLP(Number(item.subtotal || 0))}
                          </p>
                        </div>
                        {updatesInventory && (
                          <span className="text-[10px] text-emerald-600 font-medium shrink-0">
                            +{item.total_to_inventory || 0}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop table */}
                <div className="hidden sm:block rounded-lg border overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/30 hover:bg-muted/30">
                        <TableHead className="text-[11px] font-semibold py-2">Producto</TableHead>
                        <TableHead className="text-[11px] font-semibold text-center py-2">Unidad</TableHead>
                        <TableHead className="text-[11px] font-semibold text-center py-2 hidden md:table-cell">Contenido</TableHead>
                        <TableHead className="text-[11px] font-semibold text-center py-2">Cant.</TableHead>
                        <TableHead className="text-[11px] font-semibold text-right py-2">P.Unit</TableHead>
                        <TableHead className="text-[11px] font-semibold text-right py-2">Subtotal</TableHead>
                        {updatesInventory && (
                          <TableHead className="text-[11px] font-semibold text-right py-2 hidden lg:table-cell">A Inv.</TableHead>
                        )}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {items.map((item, index) => (
                        <TableRow
                          key={item.id || index}
                          className={`transition-colors ${updatesInventory && item.product_id ? "cursor-pointer hover:bg-accent/50" : ""}`}
                          onClick={() => handleProductClick(item.product_id)}
                        >
                          <TableCell className="font-medium text-sm py-2">
                            <div className="flex items-center gap-1">
                              <span className="truncate max-w-[180px]">{item.inventory_products?.name || item.item_description || "Item"}</span>
                              {updatesInventory && item.product_id && (
                                <ExternalLink className="h-3 w-3 text-muted-foreground shrink-0" />
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-center text-xs capitalize py-2">{item.purchase_unit || "-"}</TableCell>
                          <TableCell className="text-center text-xs py-2 hidden md:table-cell">
                            {item.content_per_unit
                              ? `${item.content_per_unit} ${item.inventory_products?.storage_unit || ""}`
                              : "-"}
                          </TableCell>
                          <TableCell className="text-center text-xs py-2">{item.quantity || 0}</TableCell>
                          <TableCell className="text-right text-xs tabular-nums py-2">{formatCLP(Number(item.unit_price || 0))}</TableCell>
                          <TableCell className="text-right text-xs font-bold tabular-nums py-2">{formatCLP(Number(item.subtotal || 0))}</TableCell>
                          {updatesInventory && (
                            <TableCell className="text-right text-xs text-emerald-600 font-medium py-2 hidden lg:table-cell">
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

          {/* Totals */}
          <div className="flex justify-end">
            <div className="w-56 rounded-lg border bg-muted/20 p-3 space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Neto</span>
                <span className="tabular-nums font-medium">{formatCLP(neto)}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">IVA (19%)</span>
                <span className="tabular-nums font-medium">{formatCLP(iva)}</span>
              </div>
              <Separator />
              <div className="flex justify-between items-baseline">
                <span className="text-xs font-semibold">Total</span>
                <span className="text-lg font-bold tabular-nums">{formatCLP(Number(expense.total_amount || 0))}</span>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
