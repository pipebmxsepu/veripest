import { Suspense } from "react"
import { getExpenses, getUpcomingPayments, getIncompleteSuppliersCount } from "@/actions/expenses"
import { ExpensesStats } from "./components/expenses-stats"
import { ExpensesTable } from "./components/expenses-table"
import { CreateExpenseDialog } from "./components/create-expense-dialog"
import { ManageCategoriesDialog } from "./components/manage-categories-dialog"
import { ManageSuppliersDialog } from "./components/manage-suppliers-dialog"
import { UpcomingPaymentsAlert } from "./components/upcoming-payments-alert"
import { Receipt } from "lucide-react"

export default async function ExpensesPage() {
  const [expenses, upcomingPayments, incompleteSuppliersCount] = await Promise.all([
    getExpenses(),
    getUpcomingPayments(),
    getIncompleteSuppliersCount(),
  ])

  const safeExpenses = expenses || []
  const safeUpcomingPayments = upcomingPayments || []

  return (
    <div className="flex flex-col gap-5 p-4 sm:p-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <div className="rounded-lg bg-primary/10 p-1.5">
              <Receipt className="h-4 w-4 text-primary" />
            </div>
            <span className="text-xs font-medium text-primary uppercase tracking-wider">Finanzas</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Gastos</h1>
          <p className="text-sm text-muted-foreground">Gestiona y registra todos los gastos de la empresa</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ManageSuppliersDialog initialIncompleteCount={incompleteSuppliersCount} />
          <ManageCategoriesDialog />
          <CreateExpenseDialog />
        </div>
      </div>

      {/* Upcoming payments alert */}
      {safeUpcomingPayments.length > 0 && <UpcomingPaymentsAlert payments={safeUpcomingPayments} />}

      {/* Stats */}
      <Suspense
        fallback={
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-[140px] rounded-lg border bg-card animate-pulse" />
            ))}
          </div>
        }
      >
        <ExpensesStats expenses={safeExpenses} />
      </Suspense>

      {/* Table */}
      <div data-tour="expenses-table" className="rounded-xl border bg-card shadow-sm">
        <Suspense
          fallback={
            <div className="flex items-center justify-center p-16">
              <div className="flex flex-col items-center gap-3">
                <Receipt className="h-8 w-8 animate-pulse text-muted-foreground" />
                <p className="text-sm text-muted-foreground">Cargando gastos...</p>
              </div>
            </div>
          }
        >
          <ExpensesTable expenses={safeExpenses} />
        </Suspense>
      </div>
    </div>
  )
}
