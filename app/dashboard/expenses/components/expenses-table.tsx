"use client"

import { useState, useEffect } from "react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Search, CheckCircle2, MoreHorizontal, Eye, CreditCard, FileText, Trash2, Pencil, Receipt, X, Clock } from "lucide-react"
import { RegisterPaymentDialog } from "./register-payment-dialog"
import { ViewExpenseDialog } from "./view-expense-dialog"
import { EditExpenseDialog } from "./edit-expense-dialog"
import { deleteExpense } from "@/actions/expenses"
import { toast } from "sonner"
import { useRouter } from "next/navigation"

interface ExpensesTableProps {
  expenses: any[]
}

function formatCLP(value: number): string {
  return "$" + Math.round(value).toLocaleString("es-CL")
}

function getRelativeDate(dateStr: string | null): string {
  if (!dateStr) return "-"
  const date = new Date(dateStr)
  const today = new Date()
  const diffTime = today.getTime() - date.getTime()
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24))
  if (diffDays === 0) return "Hoy"
  if (diffDays === 1) return "Ayer"
  if (diffDays < 7) return `Hace ${diffDays} días`
  if (diffDays < 30) return `Hace ${Math.floor(diffDays / 7)} sem`
  return date.toLocaleDateString("es-CL", { day: "2-digit", month: "short" })
}

function getDueDateLabel(dateStr: string | null): { text: string; urgent: boolean; overdue: number } {
  if (!dateStr) return { text: "-", urgent: false, overdue: 0 }
  const due = new Date(dateStr)
  const today = new Date()
  const diffTime = due.getTime() - today.getTime()
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
  if (diffDays < 0) return { text: `Venció hace ${Math.abs(diffDays)}d`, urgent: true, overdue: Math.abs(diffDays) }
  if (diffDays === 0) return { text: "Vence hoy", urgent: true, overdue: 0 }
  if (diffDays <= 7) return { text: `Vence en ${diffDays}d`, urgent: false, overdue: 0 }
  return { text: due.toLocaleDateString("es-CL", { day: "2-digit", month: "short" }), urgent: false, overdue: 0 }
}

export function ExpensesTable({ expenses: initialExpenses }: ExpensesTableProps) {
  const router = useRouter()
  const safeInitialExpenses = Array.isArray(initialExpenses) ? initialExpenses : []
  const [expenses, setExpenses] = useState<any[]>(safeInitialExpenses)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [categoryFilter, setCategoryFilter] = useState<string>("all")
  const [viewExpense, setViewExpense] = useState<any | null>(null)
  const [paymentExpenseId, setPaymentExpenseId] = useState<string | null>(null)
  const [editExpenseId, setEditExpenseId] = useState<string | null>(null)
  const [deleteExpenseId, setDeleteExpenseId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (Array.isArray(initialExpenses)) {
      setExpenses(initialExpenses)
    }
  }, [initialExpenses])

  const safeExpenses = Array.isArray(expenses) ? expenses : []

  const filteredExpenses = safeExpenses.filter((expense) => {
    const matchesSearch =
      expense.invoice_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      expense.suppliers?.supplier_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      expense.notes?.toLowerCase().includes(searchTerm.toLowerCase())

    const matchesStatus = statusFilter === "all" || expense.payment_status === statusFilter

    const matchesCat = categoryFilter === "all" || expense.expense_categories?.id === categoryFilter

    return matchesSearch && matchesStatus && matchesCat
  })

  const uniqueCategories = Array.from(
    new Set(safeExpenses.filter((e) => e.expense_categories).map((e) => e.expense_categories.id)),
  ).map((id) => safeExpenses.find((e) => e.expense_categories?.id === id)!.expense_categories)

  const handleDelete = async () => {
    if (!deleteExpenseId) return

    setDeleting(true)
    const expenseIdToDelete = deleteExpenseId

    try {
      const result = await deleteExpense(expenseIdToDelete)

      if (result.success) {
        toast.success("Gasto eliminado exitosamente")
        setExpenses((prev) => prev.filter((e) => e.id !== expenseIdToDelete))
        router.refresh()
      } else {
        toast.error(result.message || "Error al eliminar el gasto")
      }
    } catch (error) {
      toast.error("Error al eliminar el gasto")
    } finally {
      setDeleting(false)
      setDeleteExpenseId(null)
    }
  }

  const activeFilters = (statusFilter !== "all" ? 1 : 0) + (categoryFilter !== "all" ? 1 : 0) + (searchTerm ? 1 : 0)

  return (
    <div className="space-y-4 p-4 sm:p-6">
      {/* Search and Filters */}
      <div className="flex flex-col gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar por factura, proveedor o notas..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 h-10 bg-background"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-full sm:w-[200px] h-9">
              <SelectValue placeholder="Categoría" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas las categorías</SelectItem>
              {uniqueCategories.map((cat) => (
                <SelectItem key={cat.id} value={cat.id}>
                  {cat.category_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full sm:w-[160px] h-9">
              <SelectValue placeholder="Estado" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="pending">
                <span className="flex items-center gap-1.5">
                  <Clock className="h-3 w-3" />
                  Pendiente
                </span>
              </SelectItem>
              <SelectItem value="paid">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3 w-3" />
                  Pagado
                </span>
              </SelectItem>
            </SelectContent>
          </Select>
          {activeFilters > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchTerm("")
                setStatusFilter("all")
                setCategoryFilter("all")
              }}
              className="h-9 text-xs text-muted-foreground"
            >
              <X className="h-3 w-3 mr-1" />
              Limpiar ({activeFilters})
            </Button>
          )}
          <span className="text-xs text-muted-foreground ml-auto hidden sm:block">
            {filteredExpenses.length} resultado{filteredExpenses.length !== 1 ? "s" : ""}
          </span>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/30 hover:bg-muted/30">
              <TableHead className="text-xs font-semibold">Fecha</TableHead>
              <TableHead className="text-xs font-semibold">N° Factura</TableHead>
              <TableHead className="text-xs font-semibold">Proveedor</TableHead>
              <TableHead className="text-xs font-semibold hidden md:table-cell">Categoría</TableHead>
              <TableHead className="text-xs font-semibold text-right">Monto</TableHead>
              <TableHead className="text-xs font-semibold hidden lg:table-cell">Vencimiento</TableHead>
              <TableHead className="text-xs font-semibold">Estado</TableHead>
              <TableHead className="text-xs font-semibold text-right w-10"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredExpenses.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="py-16">
                  <div className="flex flex-col items-center justify-center text-center">
                    <div className="rounded-full bg-muted p-4 mb-4">
                      <Receipt className="h-8 w-8 text-muted-foreground" />
                    </div>
                    <p className="text-sm font-medium text-foreground mb-1">
                      {searchTerm || activeFilters > 0 ? "No se encontraron gastos" : "No hay gastos registrados"}
                    </p>
                    <p className="text-xs text-muted-foreground max-w-[280px]">
                      {searchTerm || activeFilters > 0
                        ? "Intenta con otros filtros o términos de búsqueda"
                        : "Registra tu primer gasto haciendo clic en el botón de arriba"}
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              filteredExpenses.map((expense) => {
                const due = getDueDateLabel(expense.due_date)
                const isPending = expense.payment_status === "pending"
                return (
                  <TableRow
                    key={expense.id}
                    className="group cursor-pointer hover:bg-muted/40 transition-colors"
                    onClick={() => setViewExpense(expense)}
                  >
                    <TableCell className="text-sm">
                      <span className="text-muted-foreground">{getRelativeDate(expense.invoice_date)}</span>
                    </TableCell>
                    <TableCell className="font-medium text-sm">{expense.invoice_number || "-"}</TableCell>
                    <TableCell className="text-sm">
                      <span className="truncate max-w-[150px] block">{expense.suppliers?.supplier_name || "-"}</span>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      {expense.expense_categories ? (
                        <Badge variant="outline" className="text-[10px] font-normal">
                          {expense.expense_categories.category_name}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground text-xs">-</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <span className="text-sm font-bold tabular-nums">{formatCLP(Number(expense.total_amount))}</span>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                      {expense.due_date ? (
                        <div className="flex flex-col">
                          <span className={`text-xs ${due.urgent && isPending ? "text-red-600 font-medium" : "text-muted-foreground"}`}>
                            {due.text}
                          </span>
                          {due.overdue > 0 && isPending && (
                            <Badge variant="destructive" className="mt-1 w-fit text-[10px] px-1.5 py-0">
                              {due.overdue}d vencido
                            </Badge>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted-foreground text-xs">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {expense.payment_status === "paid" ? (
                        <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/25 border-0 px-2 py-0.5 text-[10px] font-medium">
                          <CheckCircle2 className="mr-1 h-3 w-3" />
                          Pagado
                        </Badge>
                      ) : due.overdue > 0 ? (
                        <Badge variant="destructive" className="px-2 py-0.5 text-[10px] font-medium">
                          Vencido
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="bg-amber-500/10 text-amber-700 dark:text-amber-400 hover:bg-amber-500/20 border-0 px-2 py-0.5 text-[10px] font-medium">
                          Pendiente
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                          <Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity">
                            <MoreHorizontal className="h-4 w-4" />
                            <span className="sr-only">Abrir menú</span>
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          <DropdownMenuItem onClick={(e) => { e.stopPropagation(); setViewExpense(expense) }}>
                            <Eye className="mr-2 h-4 w-4" />
                            Ver detalle
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={(e) => { e.stopPropagation(); setEditExpenseId(expense.id) }}>
                            <Pencil className="mr-2 h-4 w-4" />
                            Editar
                          </DropdownMenuItem>
                          {isPending && (
                            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); setPaymentExpenseId(expense.id) }}>
                              <CreditCard className="mr-2 h-4 w-4" />
                              Registrar pago
                            </DropdownMenuItem>
                          )}
                          {expense.invoice_document_url && (
                            <DropdownMenuItem asChild onClick={(e) => e.stopPropagation()}>
                              <a href={expense.invoice_document_url} target="_blank" rel="noopener noreferrer">
                                <FileText className="mr-2 h-4 w-4" />
                                Ver factura
                              </a>
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onClick={(e) => { e.stopPropagation(); setDeleteExpenseId(expense.id) }}
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Eliminar
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* View Expense Dialog */}
      {viewExpense && (
        <ViewExpenseDialog
          expense={viewExpense}
          open={!!viewExpense}
          onOpenChange={(open) => !open && setViewExpense(null)}
        />
      )}

      {/* Register Payment Dialog */}
      {paymentExpenseId && (
        <RegisterPaymentDialog
          expenseId={paymentExpenseId}
          open={!!paymentExpenseId}
          onOpenChange={(open) => !open && setPaymentExpenseId(null)}
        />
      )}

      {editExpenseId && (
        <EditExpenseDialog
          expenseId={editExpenseId}
          open={!!editExpenseId}
          onOpenChange={(open) => !open && setEditExpenseId(null)}
          onSuccess={() => router.refresh()}
        />
      )}

      <AlertDialog open={!!deleteExpenseId} onOpenChange={(open) => !open && !deleting && setDeleteExpenseId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar este gasto?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. Si este gasto actualizó el inventario, los cambios serán revertidos
              automáticamente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
            <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
              {deleting ? "Eliminando..." : "Eliminar"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
