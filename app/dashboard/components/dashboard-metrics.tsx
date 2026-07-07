import { createClient } from "@/lib/supabase/server"
import { Card } from "@/components/ui/card"
import { Users, MapPin, Calendar, Package } from "lucide-react"

interface DashboardMetricsProps {
  companyId: string
}

export async function DashboardMetrics({ companyId }: DashboardMetricsProps) {
  const supabase = await createClient()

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
    },
    {
      title: "Sedes Registradas",
      value: locationsResult.count || 0,
      icon: MapPin,
    },
    {
      title: "Servicios Activos",
      value: servicesResult.count || 0,
      icon: Calendar,
    },
    {
      title: "Productos en Inventario",
      value: devicesResult.count || 0,
      icon: Package,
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
              <div className="rounded-lg bg-primary/10 p-2.5 shrink-0">
                <metric.icon className="h-5 w-5 text-primary" />
              </div>
            </div>
          </div>
          {/* Franja de color inferior como acento sutil */}
          <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary/40" />
        </Card>
      ))}
    </div>
  )
}
