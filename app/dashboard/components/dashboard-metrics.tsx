import { createClient } from "@/lib/supabase/server"
import { Card } from "@/components/ui/card"
import { Users, MapPin, Calendar, Package } from "lucide-react"

interface DashboardMetricsProps {
  companyId: string
}

export async function DashboardMetrics({ companyId }: DashboardMetricsProps) {
  const supabase = createClient()

  // Obtener métricas
  const [clientsResult, locationsResult, servicesResult, devicesResult] = await Promise.all([
    supabase
      .from("clients")
      .select("id", { count: "exact", head: true })
      .eq("company_id", companyId)
      .eq("is_active", true),
    supabase
      .from("client_locations")
      .select("id", { count: "exact", head: true })
      .eq("company_id", companyId)
      .eq("is_active", true),
    supabase
      .from("client_services")
      .select("id", { count: "exact", head: true })
      .eq("company_id", companyId)
      .eq("status", "active"),
    supabase.from("inventory_products").select("id", { count: "exact", head: true }).eq("company_id", companyId),
  ])

  const metrics = [
    {
      title: "Clientes Activos",
      value: clientsResult.count || 0,
      icon: Users,
      gradient: "from-emerald-500/20 to-emerald-600/20",
      iconBg: "bg-emerald-500/20",
      iconColor: "text-emerald-600",
    },
    {
      title: "Sedes Registradas",
      value: locationsResult.count || 0,
      icon: MapPin,
      gradient: "from-blue-500/20 to-blue-600/20",
      iconBg: "bg-blue-500/20",
      iconColor: "text-blue-600",
    },
    {
      title: "Servicios Activos",
      value: servicesResult.count || 0,
      icon: Calendar,
      gradient: "from-violet-500/20 to-violet-600/20",
      iconBg: "bg-violet-500/20",
      iconColor: "text-violet-600",
    },
    {
      title: "Productos en Inventario",
      value: devicesResult.count || 0,
      icon: Package,
      gradient: "from-amber-500/20 to-amber-600/20",
      iconBg: "bg-amber-500/20",
      iconColor: "text-amber-600",
    },
  ]

  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
      {metrics.map((metric) => (
        <Card key={metric.title} className={`relative overflow-hidden border-2 bg-gradient-to-br ${metric.gradient}`}>
          <div className="p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{metric.title}</p>
                <p className="mt-2 text-3xl font-bold">{metric.value}</p>
              </div>
              <div className={`rounded-full p-3 ${metric.iconBg}`}>
                <metric.icon className={`h-6 w-6 ${metric.iconColor}`} />
              </div>
            </div>
          </div>
        </Card>
      ))}
    </div>
  )
}
