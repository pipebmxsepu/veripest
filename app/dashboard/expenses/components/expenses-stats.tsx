import { Card } from "@/components/ui/card"
import { DollarSign, TrendingDown, Clock, CheckCircle } from "lucide-react"

interface ExpensesStatsProps {
  expenses: any[]
}

function formatCLP(value: number): string {
  return "$" + Math.round(value).toLocaleString("es-CL")
}

export function ExpensesStats({ expenses }: ExpensesStatsProps) {
  const expensesList = Array.isArray(expenses) ? expenses : []
  // Normalize row amounts before aggregation so rounded CLP values reconcile.
  const amountInPesos = (expense: any) => Math.round(Number(expense.total_amount) || 0)

  const totalGastos = expensesList.reduce((sum, expense) => sum + amountInPesos(expense), 0)

  const gastosPagados = expensesList
    .filter((e) => e.payment_status === "paid")
    .reduce((sum, expense) => sum + amountInPesos(expense), 0)

  const gastosPendientes = expensesList
    .filter((e) => e.payment_status === "pending")
    .reduce((sum, expense) => sum + amountInPesos(expense), 0)

  const gastosVencidos = expensesList
    .filter((e) => {
      // La columna real es due_date -- "payment_due_date" no existe en
      // "expenses", asi que esta tarjeta mostraba $0 siempre aunque
      // la tabla de abajo (que si usa due_date) mostrara gastos vencidos.
      if (e.payment_status !== "pending" || !e.due_date) return false
      return new Date(e.due_date) < new Date()
    })
    .reduce((sum, expense) => sum + amountInPesos(expense), 0)

  const paidPercent = totalGastos > 0 ? (gastosPagados / totalGastos) * 100 : 0

  const stats = [
    {
      title: "Total Gastado",
      value: formatCLP(totalGastos),
      icon: DollarSign,
      description: `${expensesList.length} gasto${expensesList.length !== 1 ? "s" : ""} registrado${expensesList.length !== 1 ? "s" : ""}`,
      gradient: "from-blue-500 to-blue-600",
      lightBg: "bg-blue-50 dark:bg-blue-950/30",
      iconBg: "bg-blue-100 dark:bg-blue-900/50",
      iconColor: "text-blue-600 dark:text-blue-400",
      valueColor: "text-blue-700 dark:text-blue-300",
    },
    {
      title: "Pagado",
      value: formatCLP(gastosPagados),
      icon: CheckCircle,
      description: `${Math.round(paidPercent)}% del total`,
      gradient: "from-emerald-500 to-emerald-600",
      lightBg: "bg-emerald-50 dark:bg-emerald-950/30",
      iconBg: "bg-emerald-100 dark:bg-emerald-900/50",
      iconColor: "text-emerald-600 dark:text-emerald-400",
      valueColor: "text-emerald-700 dark:text-emerald-300",
    },
    {
      title: "Por Pagar",
      value: formatCLP(gastosPendientes),
      icon: Clock,
      description: `${expensesList.filter((e) => e.payment_status === "pending").length} pendientes`,
      gradient: "from-amber-500 to-orange-500",
      lightBg: "bg-amber-50 dark:bg-amber-950/30",
      iconBg: "bg-amber-100 dark:bg-amber-900/50",
      iconColor: "text-amber-600 dark:text-amber-400",
      valueColor: "text-amber-700 dark:text-amber-300",
    },
    {
      title: "Vencido",
      value: formatCLP(gastosVencidos),
      icon: TrendingDown,
      description: gastosVencidos > 0 ? "Requiere atención urgente" : "Sin vencimientos",
      gradient: "from-red-500 to-rose-500",
      lightBg: "bg-red-50 dark:bg-red-950/30",
      iconBg: "bg-red-100 dark:bg-red-900/50",
      iconColor: "text-red-600 dark:text-red-400",
      valueColor: "text-red-700 dark:text-red-300",
    },
  ]

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {stats.map((stat) => (
        <Card key={stat.title} className="relative overflow-hidden border-0 shadow-sm hover:shadow-md transition-shadow">
          <div className={`absolute inset-0 bg-gradient-to-br ${stat.gradient} opacity-[0.03]`} />
          <div className="relative p-5">
            <div className="flex items-start justify-between">
              <div className="space-y-2 flex-1 min-w-0">
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{stat.title}</p>
                <p className={`text-2xl lg:text-3xl font-bold tracking-tight ${stat.valueColor}`}>
                  {stat.value}
                </p>
                <p className="text-xs text-muted-foreground">{stat.description}</p>
              </div>
              <div className={`${stat.iconBg} rounded-xl p-2.5 shrink-0`}>
                <stat.icon className={`h-5 w-5 ${stat.iconColor}`} />
              </div>
            </div>
            {/* Progress bar for paid vs total */}
            {stat.title === "Total Gastado" && totalGastos > 0 && (
              <div className="mt-4">
                <div className="flex items-center justify-between text-[10px] text-muted-foreground mb-1.5">
                  <span>Pagado</span>
                  <span>{Math.round(paidPercent)}%</span>
                </div>
                <div className="h-1.5 bg-blue-100 dark:bg-blue-900/30 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 to-emerald-400 rounded-full transition-all duration-500"
                    style={{ width: `${paidPercent}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </Card>
      ))}
    </div>
  )
}
