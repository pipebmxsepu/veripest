import { createClient } from "@/lib/supabase/server"
import { Card } from "@/components/ui/card"
import { Users, MapPin, Calendar, Package, DollarSign, TrendingUp, CreditCard, AlertCircle } from "lucide-react"

interface DashboardMetricsProps {
  companyId: string
}

export async function DashboardMetrics({ companyId }: DashboardMetricsProps) {
  const supabase = await createClient()

  const today = new Date().toISOString().split("T")[0]
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split("T")[0]

  // Parallel queries for all metrics (each wrapped to handle missing tables)
  const safeQuery = async (promise: Promise<any>) => {
    try {
      return await promise
    } catch {
      return { data: null, count: 0, error: true }
    }
  }

  const [
    clientsResult,
    locationsResult,
    servicesResult,
    devicesResult,
    incomeResult,
    expenseResult,
    pendingServicesResult,
    pendingPayResult,
  ] = await Promise.all([
    safeQuery(
      supabase
        .from("clients")
        .select("id", { count: "exact", head: true })
        .eq("company_id", companyId)
        .eq("is_active", true)
    ),
    // client_locations no tiene columna company_id -- se acota por empresa a
    // traves de clients.company_id. Antes esto consultaba una columna
    // inexistente, el error quedaba atrapado por safeQuery() y la tarjeta
    // mostraba "0" siempre, para cualquier empresa.
    safeQuery(
      supabase
        .from("client_locations")
        .select("id, clients!inner(company_id)", { count: "exact", head: true })
        .eq("is_active", true)
        .eq("clients.company_id", companyId)
    ),
    safeQuery(
      supabase
        .from("scheduled_services")
        .select("id", { count: "exact", head: true })
        .eq("company_id", companyId)
        .in("status", ["scheduled", "confirmed", "in_progress"])
    ),
    safeQuery(
      supabase
        .from("inventory_products")
        .select("id", { count: "exact", head: true })
        .eq("company_id", companyId)
        .eq("is_active", true)
    ),
    // Income this month
    safeQuery(
      supabase
        .from("financial_incomes")
        .select("amount")
        .eq("company_id", companyId)
        .eq("payment_status", "paid")
        .gte("payment_date", monthStart)
    ),
    // Expenses this month -- la columna real es invoice_date (asi se guarda
    // en actions/expenses.ts), no "expense_date": esa columna no existe en
    // "expenses", asi que esta consulta tambien fallaba en silencio y la
    // tarjeta mostraba "$0" siempre.
    safeQuery(
      supabase
        .from("expenses")
        .select("total_amount")
        .eq("company_id", companyId)
        .gte("invoice_date", monthStart)
    ),
    // Services pending validation
    safeQuery(
      supabase
        .from("scheduled_services")
        .select("id", { count: "exact", head: true })
        .eq("company_id", companyId)
        .eq("status", "pending_validation")
    ),
    // Pending payments (invoiced but not paid)
    safeQuery(
      supabase
        .from("service_executions")
        .select("id", { count: "exact", head: true })
        .eq("payment_status", "invoiced")
    ),
  ])

  const totalIncome = incomeResult.data?.reduce((sum, r) => sum + (Number(r.amount) || 0), 0) || 0
  const totalExpenses = expenseResult.data?.reduce((sum, r) => sum + (Number(r.total_amount) || 0), 0) || 0
  const profit = totalIncome - totalExpenses

  const metrics = [
    {
      title: "Clientes Activos",
      value: clientsResult.count || 0,
      icon: Users,
      color: "text-blue-600 bg-blue-100",
    },
    {
      title: "Sedes Registradas",
      value: locationsResult.count || 0,
      icon: MapPin,
      color: "text-purple-600 bg-purple-100",
    },
    {
      title: "Servicios Programados",
      value: servicesResult.count || 0,
      icon: Calendar,
      color: "text-green-600 bg-green-100",
    },
    {
      title: "Productos en Inventario",
      value: devicesResult.count || 0,
      icon: Package,
      color: "text-amber-600 bg-amber-100",
    },
    {
      title: "Ingresos del Mes",
      value: `$${totalIncome.toLocaleString("es-CL")}`,
      icon: DollarSign,
      color: "text-emerald-600 bg-emerald-100",
    },
    {
      title: "Gastos del Mes",
      value: `$${totalExpenses.toLocaleString("es-CL")}`,
      icon: CreditCard,
      color: "text-red-600 bg-red-100",
    },
    {
      title: "Utilidad del Mes",
      value: `$${profit.toLocaleString("es-CL")}`,
      icon: TrendingUp,
      color: profit >= 0 ? "text-green-600 bg-green-100" : "text-red-600 bg-red-100",
    },
    {
      title: "Pendientes de Validar",
      value: pendingServicesResult.count || 0,
      icon: AlertCircle,
      color: "text-orange-600 bg-orange-100",
    },
  ]

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {metrics.map((metric) => (
        <Card
          key={metric.title}
          className="relative overflow-hidden border border-border bg-card transition-shadow hover:shadow-md"
        >
          <div className="p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-muted-foreground leading-relaxed">{metric.title}</p>
                <p className="mt-1 text-3xl font-bold tracking-tight text-foreground">{metric.value}</p>
              </div>
              <div className={`rounded-lg p-2.5 shrink-0 ${metric.color}`}>
                <metric.icon className="h-5 w-5" />
              </div>
            </div>
          </div>
          <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary/40" />
        </Card>
      ))}
    </div>
  )
}
