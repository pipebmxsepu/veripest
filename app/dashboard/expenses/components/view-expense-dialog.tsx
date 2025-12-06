"use client"

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { format } from "date-fns"
import { es } from "date-fns/locale"

interface ViewExpenseDialogProps {
  expense: any
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ViewExpenseDialog({ expense, open, onOpenChange }: ViewExpenseDialogProps) {
  if (!expense) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Detalle del Gasto</DialogTitle>
          <DialogDescription>Información completa del gasto</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Categoría</p>
              <p className="text-base">{expense.category_name}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Estado</p>
              <Badge variant={expense.payment_status === "paid" ? "default" : "destructive"}>
                {expense.payment_status === "paid" ? "Pagado" : "Pendiente"}
              </Badge>
            </div>
          </div>

          <div>
            <p className="text-sm font-medium text-muted-foreground">Proveedor</p>
            <p className="text-base">{expense.supplier_name}</p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm font-medium text-muted-foreground">N° Factura</p>
              <p className="text-base">{expense.invoice_number || "N/A"}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Monto Total</p>
              <p className="text-base font-semibold">${expense.total_amount?.toLocaleString("es-CL")}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Fecha de Compra</p>
              <p className="text-base">
                {expense.purchase_date && format(new Date(expense.purchase_date), "dd/MM/yyyy", { locale: es })}
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Vencimiento de Pago</p>
              <p className="text-base">
                {expense.payment_due_date && format(new Date(expense.payment_due_date), "dd/MM/yyyy", { locale: es })}
              </p>
            </div>
          </div>

          {expense.description && (
            <div>
              <p className="text-sm font-medium text-muted-foreground">Descripción</p>
              <p className="text-base">{expense.description}</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
