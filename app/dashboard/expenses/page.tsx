import { Suspense } from "react"
import { getExpenses, getUpcomingPayments, getIncompleteSuppliersCount } from "@/actions/expenses"
import { ExpensesStats } from "./components/expenses-stats"
import { ExpensesTable } from "./components/expenses-table"
import { CreateExpenseDialog } from "./components/create-expense-dialog"
import { ManageCategoriesDialog } from "./components/manage-categories-dialog"
import { ManageSuppliersDialog } from "./components/manage-suppliers-dialog"
import { UpcomingPaymentsAlert } from "./components/upcoming-payments-alert"
import { PackageSearch } from "lucide-react"

export default async function ExpensesPage() {
  const [expenses, upcomingPayments, incompleteSuppliersCount] = await Promise.all([
    getExpenses(),
    getUpcomingPayments(),
    getIncompleteSuppliersCount(),
  ])

  const safeExpenses = expenses || []
  const safeUpcomingPayments = upcomingPayments || []

  return (
    <div className="flex flex-col gap-4 sm:gap-6 p-4 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold">Gastos</h1>
          <p className="text-sm text-muted-foreground">Gestiona y registra todos los gastos de la empresa</p>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-2 sm:pb-0 sm:overflow-visible -mx-4 px-4 sm:mx-0 sm:px-0">
          <ManageSuppliersDialog initialIncompleteCount={incompleteSuppliersCount} />
          <ManageCategoriesDialog />
          <CreateExpenseDialog />
        </div>
      </div>

      {safeUpcomingPayments.length > 0 && <UpcomingPaymentsAlert payments={safeUpcomingPayments} />}

      <Suspense fallback={<div>Cargando estadísticas...</div>}>
        <ExpensesStats expenses={safeExpenses} />
      </Suspense>

      <div className="rounded-lg border bg-card">
        <div className="border-b p-4 sm:p-6">
          <h2 className="text-lg sm:text-xl font-semibold">Registro de Gastos</h2>
        </div>
        <Suspense
          fallback={
            <div className="flex items-center justify-center p-12">
              <PackageSearch className="h-8 w-8 animate-pulse text-muted-foreground" />
            </div>
          }
        >
          <ExpensesTable expenses={safeExpenses} />
        </Suspense>
      </div>
    </div>
  )
}
