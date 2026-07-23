"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Loader2, CalendarDays, User, MapPin, Clock, Lightbulb } from "lucide-react"
import { createRoute } from "@/actions/routes"
import { format, parseISO } from "date-fns"
import { es } from "date-fns/locale"
import { toast } from "sonner"

interface MonthlyItem {
  week_start: string
  scheduled_date: string
  technician_id: string
  technician_name: string
  suggestion_name: string
  location_count: number
  total_minutes: number
  efficiency: "high" | "medium" | "low"
  day_label: string
  service_count: number
  days_used: number
  location_ids: string[]
  locations: any[]
}

interface MonthlyOptimizationProps {
  onRefresh: () => void
}

export function MonthlyOptimization({ onRefresh }: MonthlyOptimizationProps) {
  const [data, setData] = useState<MonthlyItem[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [creating, setCreating] = useState<string | null>(null)
  const [expandedWeek, setExpandedWeek] = useState<string | null>(null)

  async function load() {
    setLoading(true)
    try {
      const { getMonthlyOptimization } = await import("@/actions/routes")
      const res = await getMonthlyOptimization()
      if (res.success) setData(res.data || [])
      else toast.error(res.error || "Error al cargar")
    } catch {
      toast.error("Error al cargar optimización mensual")
    } finally {
      setLoading(false)
    }
  }

  // Group by week
  const weekGroups: { week: string; items: MonthlyItem[] }[] = []
  if (data) {
    const map = new Map<string, MonthlyItem[]>()
    for (const item of data) {
      if (!map.has(item.week_start)) map.set(item.week_start, [])
      map.get(item.week_start)!.push(item)
    }
    for (const [week, items] of map) {
      weekGroups.push({ week, items })
    }
    weekGroups.sort((a, b) => a.week.localeCompare(b.week))
  }

  async function handleCreate(item: MonthlyItem) {
    setCreating(item.week_start + item.suggestion_name)
    try {
      const res = await createRoute({
        name: item.suggestion_name,
        technician_id: item.technician_id,
        location_ids: item.location_ids,
        scheduled_date: item.scheduled_date,
      })
      if (res.success) {
        toast.success(`Ruta "${item.suggestion_name}" creada con ${item.location_count} sedes`)
        onRefresh()
        load()
      } else {
        toast.error(res.error || "Error al crear ruta")
      }
    } catch {
      toast.error("Error inesperado")
    } finally {
      setCreating(null)
    }
  }

  const totalServices = data?.reduce((s, i) => s + i.service_count, 0) || 0

  return (
    <Card className="border-primary/20 bg-primary/5">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-primary" />
            Optimización Mensual
          </CardTitle>
          <div className="flex items-center gap-2">
            {data && (
              <Badge variant="secondary" className="text-xs">
                {totalServices} servicios · {weekGroups.length} semanas
              </Badge>
            )}
            <Button variant="outline" size="sm" className="h-7 text-xs" onClick={load} disabled={loading}>
              {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Lightbulb className="h-3 w-3 mr-1" />}
              {data ? "Recalcular" : "Calcular"}
            </Button>
          </div>
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          Distribuye los servicios sin ruta en las próximas 8 semanas, agrupados por técnico y cercanía geográfica
        </p>
      </CardHeader>
      {data && (
        <CardContent className="space-y-4">
          {weekGroups.map(({ week, items }) => {
            const weekTotal = items.reduce((s, i) => s + i.service_count, 0)
            const weekMinutes = items.reduce((s, i) => s + i.total_minutes, 0)
            const expanded = expandedWeek === week
            return (
              <div key={week} className="rounded-lg border bg-background overflow-hidden">
                <button
                  className="w-full flex items-center justify-between p-3 hover:bg-muted/50 transition-colors text-left"
                  onClick={() => setExpandedWeek(expanded ? null : week)}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full bg-primary" />
                    <span className="text-sm font-semibold">
                      {format(parseISO(week), "d MMM", { locale: es })} — {format(parseISO(week), "d MMM", { locale: es })}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span>{weekTotal} servicios</span>
                    <span>·</span>
                    <span>{Math.round(weekMinutes / 60)}h{weekMinutes % 60}m</span>
                    <span>·</span>
                    <span>{items.length} sugerencia{items.length !== 1 ? "s" : ""}</span>
                  </div>
                </button>
                {expanded && (
                  <div className="border-t divide-y">
                    {items.map((item) => (
                      <div key={item.suggestion_name + item.technician_id} className="p-3 flex items-start justify-between gap-3 hover:bg-muted/30">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-medium">{item.suggestion_name}</p>
                            <Badge variant="secondary" className="text-[10px] gap-1">
                              <MapPin className="h-3 w-3" />
                              {item.location_count} sedes
                            </Badge>
                            <Badge variant="outline" className="text-[10px] gap-1">
                              <Clock className="h-3 w-3" />
                              {Math.round(item.total_minutes / 60)}h {item.total_minutes % 60}m
                            </Badge>
                            {item.efficiency === "high" && (
                              <Badge className="text-[10px] gap-1 bg-green-100 text-green-800 border-green-200 hover:bg-green-100">
                                <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                                Compacta
                              </Badge>
                            )}
                            {item.efficiency === "low" && (
                              <Badge variant="secondary" className="text-[10px] gap-1 bg-red-100 text-red-800 border-red-200">
                                <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                                Dispersa
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <User className="h-3 w-3" />
                              {item.technician_name}
                            </span>
                            <span className="flex items-center gap-1">
                              <CalendarDays className="h-3 w-3" />
                              {item.day_label}
                            </span>
                          </div>
                        </div>
                        <Button size="sm" className="h-7 text-xs shrink-0" onClick={() => handleCreate(item)} disabled={creating === item.week_start + item.suggestion_name}>
                          {creating === item.week_start + item.suggestion_name ? <Loader2 className="h-3 w-3 animate-spin" /> : <MapPin className="h-3 w-3 mr-1" />}
                          Crear
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </CardContent>
      )}
    </Card>
  )
}
