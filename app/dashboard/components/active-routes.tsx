import Link from "next/link"
import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { MapPin, User, Calendar, ArrowRight } from "lucide-react"

const DAY_LABELS: Record<number, string> = {
  0: "Domingo", 1: "Lunes", 2: "Martes", 3: "Miércoles",
  4: "Jueves", 5: "Viernes", 6: "Sábado",
}

export async function ActiveRoutes({ companyId }: { companyId: string }) {
  const supabase = await createClient()

  const today = new Date()
  const todayDow = today.getDay()
  const todayStr = today.toISOString().slice(0, 10)

  let routes: any[] | null = null

  try {
    const result = await supabase
      .from("routes")
      .select(`
        *,
        technician:technician_id (full_name),
        route_locations (count)
      `)
      .eq("company_id", companyId)
      .eq("is_active", true)
      .or(`day_of_week.eq.${todayDow},day_of_week.is.null`)
      .order("name")

    routes = result.data
  } catch {
    return null
  }

  if (!routes?.length) return null

  const routeIds = routes.map((r: any) => r.id)
  const { data: todayServices } = await supabase
    .from("scheduled_services")
    .select("route_id, status, id")
    .in("route_id", routeIds)
    .eq("scheduled_date", todayStr)

  const serviceCountByRoute = new Map<string, { total: number; completed: number; inProgress: number }>()
  for (const s of todayServices || []) {
    if (!serviceCountByRoute.has(s.route_id)) {
      serviceCountByRoute.set(s.route_id, { total: 0, completed: 0, inProgress: 0 })
    }
    const c = serviceCountByRoute.get(s.route_id)!
    c.total++
    if (s.status === "completed") c.completed++
    if (s.status === "in_progress") c.inProgress++
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <MapPin className="h-4 w-4" />
            Rutas de Hoy
          </CardTitle>
          <Link href="/dashboard/services/routes">
            <Button variant="ghost" size="sm" className="h-7 text-xs gap-1">
              Ver todas <ArrowRight className="h-3 w-3" />
            </Button>
          </Link>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {routes.map((route: any) => {
          const counts = serviceCountByRoute.get(route.id) || { total: 0, completed: 0, inProgress: 0 }
          const pct = counts.total > 0 ? Math.round((counts.completed / counts.total) * 100) : 0
          const locCount = route.route_locations?.[0]?.count || 0

          return (
            <Link
              key={route.id}
              href={`/dashboard/services/routes/${route.id}`}
              className="flex items-center gap-3 rounded-lg border p-3 hover:bg-accent/50 transition-colors"
            >
              <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: route.color }} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium truncate">{route.name}</p>
                  {counts.total > 0 && (
                    <Badge variant={pct === 100 ? "default" : "secondary"} className="text-[10px] h-5">
                      {counts.completed}/{counts.total}
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                  {route.technician?.full_name && (
                    <span className="flex items-center gap-1">
                      <User className="h-3 w-3" />
                      {route.technician.full_name}
                    </span>
                  )}
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    {locCount} sede{locCount !== 1 ? "s" : ""}
                  </span>
                </div>
                {counts.total > 0 && (
                  <div className="mt-2 h-1.5 w-full bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: pct === 100 ? "#22c55e" : route.color,
                      }}
                    />
                  </div>
                )}
              </div>
            </Link>
          )
        })}
      </CardContent>
    </Card>
  )
}
