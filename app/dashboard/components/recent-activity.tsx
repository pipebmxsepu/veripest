import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Activity, CheckCircle, FileText, Package, UserPlus, Calendar } from "lucide-react"

interface RecentActivityProps {
  companyId: string
}

interface ActivityItem {
  id: string
  type: string
  title: string
  description: string
  time: string
  icon: typeof CheckCircle
}

export async function RecentActivity({ companyId }: RecentActivityProps) {
  const supabase = await createClient()

  const activities: ActivityItem[] = []

  // Get recent services
  const { data: recentServices } = await supabase
    .from("scheduled_services")
    .select("id, status, scheduled_date, created_at, clients(client_name), client_locations(location_name)")
    .eq("company_id", companyId)
    .order("created_at", { ascending: false })
    .limit(5)

  for (const svc of recentServices || []) {
    const clientName = (svc as any).clients?.client_name || "Cliente"
    const locName = (svc as any).client_locations?.location_name || ""
    const statusLabels: Record<string, string> = {
      scheduled: "Programado",
      confirmed: "Confirmado",
      in_progress: "En progreso",
      completed: "Completado",
      pending_validation: "Pendiente validación",
      cancelled: "Cancelado",
    }
    activities.push({
      id: svc.id,
      type: "service",
      title: `Servicio ${statusLabels[svc.status] || svc.status}`,
      description: `${clientName}${locName ? " - " + locName : ""}`,
      time: svc.created_at,
      icon: Calendar,
    })
  }

  // Get recent inventory movements (table may not exist)
  try {
    const { data: recentMovements } = await supabase
      .from("inventory_movements")
      .select("id, movement_type, quantity, created_at, product:inventory_products(name)")
      .order("created_at", { ascending: false })
      .limit(3)

    for (const mov of recentMovements || []) {
      const productName = (mov as any).product?.name || "Producto"
      const typeLabels: Record<string, string> = {
        purchase: "Compra",
        transfer_out: "Transferencia saliente",
        transfer_in: "Transferencia entrante",
        adjustment: "Ajuste",
        waste: "Merma",
      }
      activities.push({
        id: mov.id,
        type: "inventory",
        title: typeLabels[mov.movement_type] || mov.movement_type,
        description: `${productName} (${mov.quantity} uds)`,
        time: mov.created_at,
        icon: Package,
      })
    }
  } catch {
    // inventory_movements table may not exist
  }

  // Get recent clients
  const { data: recentClients } = await supabase
    .from("clients")
    .select("id, client_name, created_at")
    .eq("company_id", companyId)
    .order("created_at", { ascending: false })
    .limit(3)

  for (const cl of recentClients || []) {
    activities.push({
      id: cl.id,
      type: "client",
      title: "Nuevo cliente",
      description: cl.client_name,
      time: cl.created_at,
      icon: UserPlus,
    })
  }

  // Sort by time and take top 8
  activities.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
  const topActivities = activities.slice(0, 8)

  function timeAgo(dateStr: string): string {
    const now = new Date()
    const date = new Date(dateStr)
    const diffMs = now.getTime() - date.getTime()
    const diffMin = Math.floor(diffMs / 60000)
    if (diffMin < 1) return "Ahora"
    if (diffMin < 60) return `Hace ${diffMin}m`
    const diffH = Math.floor(diffMin / 60)
    if (diffH < 24) return `Hace ${diffH}h`
    const diffD = Math.floor(diffH / 24)
    return `Hace ${diffD}d`
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Activity className="h-5 w-5" />
          Actividad Reciente
        </CardTitle>
      </CardHeader>
      <CardContent>
        {topActivities.length === 0 ? (
          <p className="text-sm text-muted-foreground">No hay actividad reciente para mostrar</p>
        ) : (
          <div className="space-y-4">
            {topActivities.map((item) => (
              <div key={item.id} className="flex items-start gap-3">
                <div className="rounded-full bg-muted p-1.5 mt-0.5">
                  <item.icon className="h-3.5 w-3.5 text-muted-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{item.title}</p>
                  <p className="text-xs text-muted-foreground truncate">{item.description}</p>
                </div>
                <span className="text-xs text-muted-foreground whitespace-nowrap">{timeAgo(item.time)}</span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
