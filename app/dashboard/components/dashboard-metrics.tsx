import { createClient } from "@/lib/supabase/server"
import { Card } from "@/components/ui/card"
import { Users, Calendar, AlertCircle } from "lucide-react"

interface DashboardMetricsProps {
  companyId: string
}

export async function DashboardMetrics({ companyId }: DashboardMetricsProps) {
  const supabase = await createClient()

  // Parallel queries for all metrics (each wrapped to handle missing tables)
  const safeQuery = async (promise: Promise<any>) => {
    try {
      return await promise
    } catch {
      return { data: null, count: 0, error: true }
    }
  }

  const [clientsResult, servicesResult, pendingServicesResult] = await Promise.all([
    safeQuery(
      supabase
        .from("clients")
        .select("id", { count: "exact", head: true })
        .eq("company_id", companyId)
        .eq("is_active", true)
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
        .from("scheduled_services")
        .select("id", { count: "exact", head: true })
        .eq("company_id", companyId)
        .eq("status", "pending_validation")
    ),
  ])

  const metrics = [
    {
      title: "Clientes Activos",
      value: clientsResult.count || 0,
      icon: Users,
      color: "text-blue-600 bg-blue-100",
    },
    {
      title: "Servicios Programados",
      value: servicesResult.count || 0,
      icon: Calendar,
      color: "text-green-600 bg-green-100",
    },
    {
      title: "Pendientes de Validar",
      value: pendingServicesResult.count || 0,
      icon: AlertCircle,
      color: "text-orange-600 bg-orange-100",
    },
  ]

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {metrics.map((metric) => (
        <Card
          key={metric.title}
          className="relative overflow-hidden border border-border bg-card transition-shadow hover:shadow-md"
        >
          <div className="flex items-center gap-4 p-4">
            <div className={`rounded-lg p-2.5 shrink-0 ${metric.color}`}>
              <metric.icon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground leading-relaxed">{metric.title}</p>
              <p className="text-2xl font-bold tracking-tight text-foreground">{metric.value}</p>
            </div>
          </div>
        </Card>
      ))}
    </div>
  )
}
