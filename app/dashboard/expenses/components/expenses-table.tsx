"use client"

import { useState } from "react"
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
import { Search, CheckCircle2, MoreHorizontal, Eye, CreditCard, FileText, Trash2 } from "lucide-react"
import { RegisterPaymentDialog } from "./register-payment-dialog"
import { ViewExpenseDialog } from "./view-expense-dialog"

interface ExpensesTableProps {
  expenses: any[]
}

export function ExpensesTable({ expenses }: ExpensesTableProps) {
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [categoryFilter, setCategoryFilter] = useState<string>("all")
  const [viewExpense, setViewExpense] = useState<any | null>(null)
  const [paymentExpenseId, setPaymentExpenseId] = useState<string | null>(null)

  const filteredExpenses = expenses.filter((expense) => {
    const matchesSearch =
      expense.invoice_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      expense.suppliers?.supplier_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      expense.notes?.toLowerCase().includes(searchTerm.toLowerCase())

    const matchesStatus = statusFilter === "all" || expense.payment_status === statusFilter

    const matchesCat = categoryFilter === "all" || expense.expense_categories?.id === categoryFilter

    return matchesSearch && matchesStatus && matchesCat
  })

  const uniqueCategories = Array.from(
    new Set(expenses.filter((e) => e.expense_categories).map((e) => e.expense_categories.id)),
  ).map((id) => expenses.find((e) => e.expense_categories?.id === id)!.expense_categories)

  const getDaysOverdue = (dueDate: string | null) => {
    if (!dueDate) return null
    const today = new Date()
    const due = new Date(dueDate)
    const diffTime = today.getTime() - due.getTime()
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
    return diffDays > 0 ? diffDays : null
  }

  return (
    <div className="space-y-4 p-6">
      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar por N° factura, proveedor..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-full sm:w-[200px]">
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
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue placeholder="Estado" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            <SelectItem value="pending">Pendiente</SelectItem>
            <SelectItem value="paid">Pagado</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead>N° Factura</TableHead>
              <TableHead>Proveedor</TableHead>
              <TableHead>Categoría</TableHead>
              <TableHead>Monto</TableHead>
              <TableHead>Vencimiento</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredExpenses.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                  No hay gastos registrados
                </TableCell>
              </TableRow>
            ) : (
              filteredExpenses.map((expense) => {
                const daysOverdue = getDaysOverdue(expense.due_date)
                const isPending = expense.payment_status === "pending"
                return (
                  <TableRow key={expense.id}>
                    <TableCell>
                      {expense.invoice_date ? new Date(expense.invoice_date).toLocaleDateString("es-CL") : "-"}
                    </TableCell>
                    <TableCell className="font-medium">{expense.invoice_number || "-"}</TableCell>
                    <TableCell>{expense.suppliers?.supplier_name || "-"}</TableCell>
                    <TableCell>
                      {expense.expense_categories ? (
                        <Badge variant="outline">{expense.expense_categories.category_name}</Badge>
                      ) : (
                        "-"
                      )}
                    </TableCell>
                    <TableCell className="font-semibold">
                      ${Number(expense.total_amount).toLocaleString("es-CL")}
                    </TableCell>
                    <TableCell>
                      {expense.due_date ? (
                        <div className="flex flex-col">
                          <span>{new Date(expense.due_date).toLocaleDateString("es-CL")}</span>
                          {daysOverdue && isPending && (
                            <Badge variant="destructive" className="mt-1 w-fit text-xs">
                              {daysOverdue} días vencido
                            </Badge>
                          )}
                        </div>
                      ) : (
                        "-"
                      )}
                    </TableCell>
                    <TableCell>
                      {expense.payment_status === "paid" ? (
                        <Badge className="bg-green-500/20 text-green-500 hover:bg-green-500/30">
                          <CheckCircle2 className="mr-1 h-3 w-3" />
                          Pagado
                        </Badge>
                      ) : daysOverdue ? (
                        <Badge variant="destructive">Vencido</Badge>
                      ) : (
                        <Badge variant="secondary">Pendiente</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreHorizontal className="h-4 w-4" />
                            <span className="sr-only">Abrir menú</span>
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => setViewExpense(expense)}>
                            <Eye className="mr-2 h-4 w-4" />
                            Ver detalle
                          </DropdownMenuItem>
                          {isPending && (
                            <DropdownMenuItem onClick={() => setPaymentExpenseId(expense.id)}>
                              <CreditCard className="mr-2 h-4 w-4" />
                              Registrar pago
                            </DropdownMenuItem>
                          )}
                          {expense.invoice_document_url && (
                            <DropdownMenuItem asChild>
                              <a href={expense.invoice_document_url} target="_blank" rel="noopener noreferrer">
                                <FileText className="mr-2 h-4 w-4" />
                                Ver factura
                              </a>
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem className="text-destructive">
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
    </div>
  )
}
