"use client"

import { useState, useEffect } from "react"
import dynamic from "next/dynamic"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { toast } from "sonner"
import {
  ArrowLeft, RefreshCw, Loader2, MapPin, Clock, Map, User, Calendar,
  GripVertical, Plus, Trash2, ArrowUpDown, CalendarDays,
} from "lucide-react"
import { getRoute, optimizeRoute, splitRoute, addLocationsToRoute, removeLocationFromRoute, reorderRouteLocations, getUnassignedLocations, getRouteServices, applyRouteToCalendar } from "@/actions/routes"

const RouteMap = dynamic(() => import("./route-map").then((m) => m.RouteMap), { ssr: false })

const DAY_LABELS: Record<number, string> = {
  0: "Domingo", 1: "Lunes", 2: "Martes", 3: "Miércoles",
  4: "Jueves", 5: "Viernes", 6: "Sábado",
}

export function RouteDetail({ id }: { id: string }) {
  const router = useRouter()
  const [route, setRoute] = useState<any>(null)
  const [unassigned, setUnassigned] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [optimizing, setOptimizing] = useState(false)
  const [splitting, setSplitting] = useState(false)
  const [exceedsDaily, setExceedsDaily] = useState<{ total: number; max: number; overflow: number } | null>(null)
  const [adding, setAdding] = useState(false)
  const [services, setServices] = useState<any[]>([])
  const [applying, setApplying] = useState(false)

  useEffect(() => { loadRoute() }, [id])

  async function loadRoute() {
    setLoading(true)
    setExceedsDaily(null)
    const [rRes, uRes, sRes] = await Promise.all([getRoute(id), getUnassignedLocations(), getRouteServices(id)])
    if (rRes.success && rRes.data) setRoute(rRes.data)
    else toast.error("Error al cargar ruta")
    if (uRes.success && uRes.data) setUnassigned(uRes.data)
    if (sRes.success && sRes.data) setServices(sRes.data)
    setLoading(false)
  }

  async function handleOptimize() {
    setOptimizing(true)
    const res = await optimizeRoute(id)
    setOptimizing(false)
    if (res.success) {
      const d = res.data!
      const h = Math.round(d.totalMinutes / 60)
      const m = d.totalMinutes % 60
      toast.success(`Ruta optimizada: ~${h}h${m}m`)
      if (d.exceedsDaily) {
        setExceedsDaily({ total: d.totalMinutes, max: d.maxDailyMinutes, overflow: d.overflowMinutes })
      } else {
        setExceedsDaily(null)
      }
      loadRoute()
    } else {
      toast.error(res.error || "Error")
    }
  }

  async function handleSplit() {
    if (!confirm("¿Dividir ruta? Las sedes que exceden la jornada pasarán a una nueva ruta.")) return
    setSplitting(true)
    const res = await splitRoute(id)
    setSplitting(false)
    if (res.success) {
      toast.success("Ruta dividida en A y B")
      setExceedsDaily(null)
      router.push("/dashboard/services/routes")
    } else {
      toast.error(res.error || "Error al dividir")
    }
  }

  async function handleAddLocation(locationId: string) {
    setAdding(true)
    const res = await addLocationsToRoute(id, [locationId])
    setAdding(false)
    if (res.success) { toast.success("Sede agregada"); loadRoute() }
    else toast.error(res.error || "Error")
  }

  async function handleRemoveLocation(locationId: string) {
    if (!confirm("¿Quitar esta sede de la ruta?")) return
    const res = await removeLocationFromRoute(id, locationId)
    if (res.success) { toast.success("Sede eliminada"); loadRoute() }
    else toast.error(res.error || "Error")
  }

  async function handleMoveUp(index: number) {
    if (!route?.locations || index === 0) return
    const locs = [...route.locations]
    ;[locs[index - 1], locs[index]] = [locs[index], locs[index - 1]]
    const newLocs = locs.map((l: any, i: number) => ({ ...l, visit_order: i + 1 }))
    setRoute({ ...route, locations: newLocs })
    const order = newLocs.map((l: any) => l.location_id)
    await reorderRouteLocations(id, order)
  }

  async function handleMoveDown(index: number) {
    if (!route?.locations || index === route.locations.length - 1) return
    const locs = [...route.locations]
    ;[locs[index], locs[index + 1]] = [locs[index + 1], locs[index]]
    const newLocs = locs.map((l: any, i: number) => ({ ...l, visit_order: i + 1 }))
    setRoute({ ...route, locations: newLocs })
    const order = newLocs.map((l: any) => l.location_id)
    await reorderRouteLocations(id, order)
  }

  async function handleApplyToCalendar() {
    setApplying(true)
    try {
      console.log("applyRouteToCalendar - iniciando para ruta:", id)
      const res = await applyRouteToCalendar(id)
      console.log("applyRouteToCalendar - resultado:", res)
      if (res.success) {
        toast.success(`Ruta programada: ${res.data?.updatedCount} servicios · ${res.data?.date}`)
        loadRoute()
      } else {
        toast.error(res.error || "Error al programar")
      }
    } catch (e: any) {
      console.error("applyRouteToCalendar - excepción:", e)
      toast.error(e?.message || "Error inesperado")
    } finally {
      setApplying(false)
    }
  }

  if (loading) {
    return <div className="flex h-64 items-center justify-center"><Loader2 className="h-8 w-8 animate-spin" /></div>
  }

  if (!route) {
    return <div className="text-center py-12 text-muted-foreground">Ruta no encontrada</div>
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => router.push("/dashboard/services/routes")}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex items-center gap-3">
          <div className="w-4 h-4 rounded-full" style={{ backgroundColor: route.color }} />
          <h1 className="text-xl font-bold">{route.name}</h1>
        </div>
        <Button variant="outline" size="sm" onClick={handleOptimize} disabled={optimizing}>
          {optimizing ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <RefreshCw className="h-4 w-4 mr-2" />}
          Optimizar
        </Button>
        <Button variant="default" size="sm" onClick={handleApplyToCalendar} disabled={applying || !route.day_of_week}>
          {applying ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <CalendarDays className="h-4 w-4 mr-2" />}
          Programar en calendario
        </Button>
      </div>

      {/* Info badges */}
      <div className="flex flex-wrap gap-2">
        {route.technician_name && (
          <Badge variant="secondary" className="gap-1"><User className="h-3 w-3" />{route.technician_name}</Badge>
        )}
        {route.day_of_week !== null && route.day_of_week !== undefined && (
          <Badge variant="secondary" className="gap-1"><Calendar className="h-3 w-3" />{DAY_LABELS[route.day_of_week]}</Badge>
        )}
        {route.total_estimated_minutes && (
          <Badge variant="secondary" className="gap-1"><Clock className="h-3 w-3" />{Math.round(route.total_estimated_minutes / 60)}h{route.total_estimated_minutes % 60}m</Badge>
        )}
        {route.total_distance_km && (
          <Badge variant="secondary" className="gap-1"><Map className="h-3 w-3" />{route.total_distance_km} km</Badge>
        )}
        <Badge variant="secondary" className="gap-1"><MapPin className="h-3 w-3" />{route.locations?.length || 0} sedes</Badge>
      </div>

      {/* Daily capacity warning */}
      {exceedsDaily && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/20 p-3 flex items-start gap-3">
          <div className="flex-1">
            <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
              Esta ruta excede la jornada del técnico
            </p>
            <p className="text-xs text-amber-700 dark:text-amber-400 mt-1">
              Tiempo estimado: {Math.floor(exceedsDaily.total / 60)}h {exceedsDaily.total % 60}m
              · Jornada máxima: {Math.floor(exceedsDaily.max / 60)}h {exceedsDaily.max % 60}m
              · Excede por: {Math.floor(exceedsDaily.overflow / 60)}h {exceedsDaily.overflow % 60}m
            </p>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="shrink-0 border-amber-300 text-amber-800 hover:bg-amber-100"
            onClick={handleSplit}
            disabled={splitting}
          >
            {splitting ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : null}
            Dividir ruta
          </Button>
        </div>
      )}

      {/* Map */}
      {route.locations?.length > 0 && (
        <RouteMap locations={route.locations.map((l: any) => ({
          location_id: l.location_id,
          location_name: l.location_name,
          client_name: l.client_name,
          address: l.address,
          latitude: Number(l.latitude),
          longitude: Number(l.longitude),
          visit_order: l.visit_order,
        })).filter((l: any) => l.latitude && l.longitude)} />
      )}

      {/* Optimized route order */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Orden de Visita</CardTitle>
        </CardHeader>
        <CardContent>
          {route.optimized_order && (
            <p className="text-xs text-muted-foreground mb-3">
              Última optimización: {new Date(route.last_optimized_at).toLocaleString()}
            </p>
          )}

          {!route.locations?.length ? (
            <div className="text-center py-8 text-muted-foreground">
              <MapPin className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No hay sedes en esta ruta</p>
              <p className="text-xs mt-1">Agrega sedes desde la sección de abajo</p>
            </div>
          ) : (
            <div className="space-y-2">
              {route.locations.map((loc: any, i: number) => (
                <div key={loc.id} className="flex items-center gap-3 rounded-lg border p-3 bg-background hover:bg-accent/30 transition-colors">
                  <div className="flex flex-col gap-0.5">
                    <button onClick={() => handleMoveUp(i)} disabled={i === 0} className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground disabled:opacity-20">
                      ▲
                    </button>
                    <button onClick={() => handleMoveDown(i)} disabled={i === route.locations.length - 1} className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground disabled:opacity-20">
                      ▼
                    </button>
                  </div>
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary flex-shrink-0">
                    {i + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{loc.location_name}</p>
                    <p className="text-xs text-muted-foreground truncate">{loc.client_name} · {loc.address}</p>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground shrink-0">
                    {loc.estimated_travel_minutes > 0 && (
                      <Badge variant="outline" className="text-[10px] gap-1">
                        <Clock className="h-3 w-3" />{loc.estimated_travel_minutes} min
                      </Badge>
                    )}
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleRemoveLocation(loc.location_id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Scheduled services for this route */}
      {services.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <CalendarDays className="h-4 w-4" />
              Servicios vinculados
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Servicios agendados asignados a esta ruta. Los que no coincidan con el día ({DAY_LABELS[route.day_of_week]}) serán movidos al próximo {DAY_LABELS[route.day_of_week]} al programar.
            </p>
          </CardHeader>
          <CardContent>
            <div className="space-y-1">
              {services.map((svc: any) => {
                const svcDay = new Date(svc.scheduled_date).getDay()
                const matchesDay = svcDay === route.day_of_week
                return (
                  <div key={svc.id} className={`flex items-center gap-3 rounded-lg border p-2.5 text-sm ${matchesDay ? '' : 'opacity-50'}`}>
                    <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary shrink-0">
                      {new Date(svc.scheduled_date).getDate()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium">
                        {new Date(svc.scheduled_date).toLocaleDateString("es-CL", { weekday: "short", day: "numeric", month: "short" })}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {svc.scheduled_time?.slice(0, 5) || "—"} · {svc.technician?.full_name || "Sin técnico"}
                        {!matchesDay && <span className="ml-2 text-amber-600">(otro día)</span>}
                      </p>
                    </div>
                    <Badge variant={svc.status === "scheduled" ? "outline" : "secondary"} className="text-[10px]">
                      {svc.status === "scheduled" ? "Programado" : svc.status}
                    </Badge>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Add locations */}
      {unassigned.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Agregar Sedes</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {unassigned.map((loc) => (
                <div key={loc.id} className="flex items-start justify-between rounded-lg border p-3 gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">{loc.location_name}</p>
                    <p className="text-xs text-muted-foreground truncate">{loc.client_name}</p>
                    <p className="text-[10px] text-muted-foreground truncate">{loc.address}</p>
                  </div>
                  <Button variant="outline" size="sm" className="h-7 shrink-0 text-xs" onClick={() => handleAddLocation(loc.id)} disabled={adding}>
                    <Plus className="h-3 w-3" />
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
