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

  const totalGastos = expensesList.reduce((sum, expense) => sum + Number(expense.total_amount), 0)

  const gastosPagados = expensesList
    .filter((e) => e.payment_status === "paid")
    .reduce((sum, expense) => sum + Number(expense.total_amount), 0)

  const gastosPendientes = expensesList
    .filter((e) => e.payment_status === "pending")
    .reduce((sum, expense) => sum + Number(expense.total_amount), 0)

  const gastosVencidos = expensesList
    .filter((e) => {
      if (e.payment_status !== "pending" || !e.payment_due_date) return false
      return new Date(e.payment_due_date) < new Date()
    })
    .reduce((sum, expense) => sum + Number(expense.total_amount), 0)

  const stats = [
    {
      title: "Total Gastado",
      value: formatCLP(totalGastos),
      icon: DollarSign,
      description: "Total de gastos registrados",
      color: "text-blue-600",
      bgColor: "bg-blue-100",
    },
    {
      title: "Pagado",
      value: formatCLP(gastosPagados),
      icon: CheckCircle,
      description: "Gastos pagados",
      color: "text-green-600",
      bgColor: "bg-green-100",
    },
    {
      title: "Por Pagar",
      value: formatCLP(gastosPendientes),
      icon: Clock,
      description: "Gastos pendientes",
      color: "text-yellow-600",
      bgColor: "bg-yellow-100",
    },
    {
      title: "Vencido",
      value: formatCLP(gastosVencidos),
      icon: TrendingDown,
      description: "Gastos vencidos",
      color: "text-red-600",
      bgColor: "bg-red-100",
    },
  ]

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {stats.map((stat) => (
        <Card key={stat.title} className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">{stat.title}</p>
              <p className="text-2xl font-bold">{stat.value}</p>
              <p className="text-xs text-muted-foreground">{stat.description}</p>
            </div>
            <div className={`rounded-full p-3 ${stat.bgColor}`}>
              <stat.icon className={`h-5 w-5 ${stat.color}`} />
            </div>
          </div>
        </Card>
      ))}
    </div>
  )
}
