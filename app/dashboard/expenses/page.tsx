import { Suspense } from "react"
import { getExpenses, getUpcomingPayments } from "@/actions/expenses"
import { ExpensesStats } from "./components/expenses-stats"
import { ExpensesTable } from "./components/expenses-table"
import { CreateExpenseDialog } from "./components/create-expense-dialog"
import { ManageCategoriesDialog } from "./components/manage-categories-dialog"
import { ManageSuppliersDialog } from "./components/manage-suppliers-dialog"
import { UpcomingPaymentsAlert } from "./components/upcoming-payments-alert"
import { PackageSearch } from "lucide-react"

export default async function ExpensesPage() {
  const [expenses, upcomingPayments] = await Promise.all([getExpenses(), getUpcomingPayments()])

  const safeExpenses = expenses || []
  const safeUpcomingPayments = upcomingPayments || []

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Gastos</h1>
          <p className="text-muted-foreground">Gestiona y registra todos los gastos de la empresa</p>
        </div>
        <div className="flex gap-2">
          <ManageSuppliersDialog />
          <ManageCategoriesDialog />
          <CreateExpenseDialog />
        </div>
      </div>

      {safeUpcomingPayments.length > 0 && <UpcomingPaymentsAlert payments={safeUpcomingPayments} />}

      <Suspense fallback={<div>Cargando estadísticas...</div>}>
        <ExpensesStats expenses={safeExpenses} />
      </Suspense>

      <div className="rounded-lg border bg-card">
        <div className="border-b p-6">
          <h2 className="text-xl font-semibold">Registro de Gastos</h2>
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
