"use client"

import { useState, useEffect } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Eye, TrendingUp, TrendingDown, DollarSign, CheckCircle2 } from "lucide-react"
import { toast } from "sonner"
import { getExpenses } from "@/actions/expenses"

function formatCLP(value: number): string {
  return "$" + Math.round(value).toLocaleString("es-CL")
}

interface Category {
  id: string
  category_name: string
  category_code: string
  expense_type?: "direct" | "indirect"
}

interface CategoryHistoryDialogProps {
  category: Category
}

export function CategoryHistoryDialog({ category }: CategoryHistoryDialogProps) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [expenses, setExpenses] = useState<any[]>([])

  useEffect(() => {
    if (open) {
      loadExpenses()
    }
  }, [open])

  const loadExpenses = async () => {
    setLoading(true)
    try {
      const allExpenses = await getExpenses()
      const safeAllExpenses = Array.isArray(allExpenses) ? allExpenses : []
      const categoryExpenses = safeAllExpenses.filter((expense) => expense.category_id === category.id)
      setExpenses(categoryExpenses)
    } catch (error) {
      toast.error("Error al cargar los gastos")
    } finally {
      setLoading(false)
    }
  }

  const totalAmount = expenses.reduce((sum, expense) => sum + Number(expense.total_amount), 0)
  const paidAmount = expenses
    .filter((e) => e.payment_status === "paid")
    .reduce((sum, expense) => sum + Number(expense.total_amount), 0)
  const pendingAmount = totalAmount - paidAmount

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8">
          <Eye className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-5xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Historial de Gastos - {category.category_name}
            {category.expense_type && (
              <Badge variant={category.expense_type === "direct" ? "default" : "secondary"} className="ml-2">
                {category.expense_type === "direct" ? "Directo" : "Indirecto"}
              </Badge>
            )}
          </DialogTitle>
          <DialogDescription>Detalle completo de todos los gastos asociados a esta categoría</DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-3 gap-4 mb-4">
          <div className="p-4 rounded-lg border bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950/20 dark:to-blue-900/20">
            <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
              <DollarSign className="h-4 w-4" />
              <span>Total Gastado</span>
            </div>
            <p className="text-2xl font-bold text-blue-700 dark:text-blue-400">
              {formatCLP(totalAmount)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">{expenses.length} gastos registrados</p>
          </div>

          <div className="p-4 rounded-lg border bg-gradient-to-br from-green-50 to-green-100 dark:from-green-950/20 dark:to-green-900/20">
            <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
              <CheckCircle2 className="h-4 w-4" />
              <span>Pagado</span>
            </div>
            <p className="text-2xl font-bold text-green-700 dark:text-green-400">
              {formatCLP(paidAmount)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {expenses.filter((e) => e.payment_status === "paid").length} gastos
            </p>
          </div>

          <div className="p-4 rounded-lg border bg-gradient-to-br from-orange-50 to-orange-100 dark:from-orange-950/20 dark:to-orange-900/20">
            <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
              <TrendingUp className="h-4 w-4" />
              <span>Pendiente</span>
            </div>
            <p className="text-2xl font-bold text-orange-700 dark:text-orange-400">
              {formatCLP(pendingAmount)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {expenses.filter((e) => e.payment_status === "pending").length} gastos
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <div className="text-muted-foreground">Cargando gastos...</div>
            </div>
          ) : expenses.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
              <TrendingDown className="h-12 w-12 mb-2 opacity-50" />
              <p>No hay gastos registrados en esta categoría</p>
            </div>
          ) : (
            <div className="rounded-lg border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[100px]">Fecha</TableHead>
                    <TableHead className="min-w-[110px]">N° Factura</TableHead>
                    <TableHead className="min-w-[140px]">Proveedor</TableHead>
                    <TableHead className="min-w-[160px]">Descripción</TableHead>
                    <TableHead className="text-right min-w-[110px]">Monto</TableHead>
                    <TableHead className="text-center min-w-[100px]">Estado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {expenses.map((expense) => (
                    <TableRow key={expense.id}>
                      <TableCell className="text-sm">
                        {new Date(expense.invoice_date).toLocaleDateString("es-CL")}
                      </TableCell>
                      <TableCell className="font-medium text-sm">{expense.invoice_number}</TableCell>
                      <TableCell className="text-sm">{expense.suppliers?.supplier_name || "-"}</TableCell>
                      <TableCell className="text-sm max-w-xs truncate">{expense.notes || "-"}</TableCell>
                      <TableCell className="text-right font-semibold text-sm">
                        {formatCLP(Number(expense.total_amount))}
                      </TableCell>
                      <TableCell className="text-center">
                        {expense.payment_status === "paid" ? (
                          <Badge className="bg-green-500 text-xs">
                            <CheckCircle2 className="mr-1 h-3 w-3" />
                            Pagado
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-xs">
                            Pendiente
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
