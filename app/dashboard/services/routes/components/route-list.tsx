"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { toast } from "sonner"
import { Plus, Route, MapPin, User, Calendar, Clock, RefreshCw, Trash2, Loader2, Map, CalendarDays } from "lucide-react"
import { getRoutes, createRoute, deleteRoute, optimizeRoute, getRoute, getUnassignedLocations, getRouteSuggestions, applyRouteToCalendar } from "@/actions/routes"
import { RouteSuggestions } from "./route-suggestions"
import { MonthlyOptimization } from "./monthly-optimization"
import { getTechnicians } from "@/actions/users"

const DAY_LABELS: Record<number, string> = {
  0: "Domingo", 1: "Lunes", 2: "Martes", 3: "Miércoles",
  4: "Jueves", 5: "Viernes", 6: "Sábado",
}

export function RouteList() {
  const router = useRouter()
  const [routes, setRoutes] = useState<any[]>([])
  const [technicians, setTechnicians] = useState<any[]>([])
  const [unassignedCount, setUnassignedCount] = useState(0)
  const [suggestions, setSuggestions] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [createOpen, setCreateOpen] = useState(false)
  const [optimizing, setOptimizing] = useState<string | null>(null)
  const [applying, setApplying] = useState<string | null>(null)
  const [form, setForm] = useState({ name: "", description: "", color: "#3b82f6", day_of_week: "", technician_id: "" })

  useEffect(() => { loadData() }, [])

  async function loadData() {
    setLoading(true)
    const [rRes, tRes, uRes, sugRes] = await Promise.all([getRoutes(), getTechnicians(), getUnassignedLocations(), getRouteSuggestions()])
    if (rRes.success && rRes.data) setRoutes(rRes.data)
    if (tRes.success && tRes.data) setTechnicians(tRes.data)
    if (uRes.success && uRes.data) setUnassignedCount(uRes.data.length)
    if (sugRes.success && sugRes.data) setSuggestions(sugRes.data)
    setLoading(false)
  }

  async function handleCreate() {
    if (!form.name.trim()) { toast.error("El nombre es obligatorio"); return }
    const res = await createRoute({
      name: form.name.trim(),
      description: form.description,
      color: form.color,
      day_of_week: form.day_of_week && form.day_of_week !== "all" ? Number(form.day_of_week) : null,
      technician_id: form.technician_id && form.technician_id !== "all" ? form.technician_id : null,
    })
    if (res.success) {
      toast.success("Ruta creada")
      setCreateOpen(false)
      setForm({ name: "", description: "", color: "#3b82f6", day_of_week: "", technician_id: "" })
      loadData()
    } else {
      toast.error(res.error || "Error al crear")
    }
  }

  async function handleOptimize(id: string) {
    setOptimizing(id)
    const res = await optimizeRoute(id)
    setOptimizing(null)
    if (res.success) {
      toast.success(`Ruta optimizada: ${res.data?.totalMinutes} min estimados`)
      loadData()
    } else {
      toast.error(res.error || "Error al optimizar")
    }
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`¿Eliminar la ruta "${name}"?`)) return
    const res = await deleteRoute(id)
    if (res.success) { toast.success("Ruta eliminada"); loadData() }
    else { toast.error(res.error || "Error al eliminar") }
  }

  async function handleApplyRoute(id: string) {
    setApplying(id)
    const res = await applyRouteToCalendar(id)
    setApplying(null)
    if (res.success) {
      toast.success(`Ruta programada: ${res.data?.updatedCount} servicios · ${res.data?.date}`)
      loadData()
    } else {
      toast.error(res.error || "Error al programar")
    }
  }

  function getStatusColor(color: string) {
    return { backgroundColor: color, borderColor: color }
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{routes.length} ruta{routes.length !== 1 ? "s" : ""}</p>
        <div className="flex items-center gap-2">
          {unassignedCount > 0 && (
            <Badge variant="outline" className="gap-1 text-amber-700 border-amber-300 bg-amber-50">
              <MapPin className="h-3 w-3" />
              {unassignedCount} sede{unassignedCount !== 1 ? "s" : ""} sin ruta
            </Badge>
          )}
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="h-4 w-4 mr-2" />
              Nueva Ruta
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Crear Ruta</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Nombre *</Label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ej: Ruta Rancagua" />
              </div>
              <div className="space-y-2">
                <Label>Descripción</Label>
                <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Opcional" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Color</Label>
                  <input type="color" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} className="h-9 w-full rounded-md border bg-background px-1" />
                </div>
                <div className="space-y-2">
                  <Label>Día de semana</Label>
                  <Select value={form.day_of_week} onValueChange={(v) => setForm({ ...form, day_of_week: v })}>
                    <SelectTrigger><SelectValue placeholder="Flexible" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Flexible</SelectItem>
                      {Object.entries(DAY_LABELS).map(([k, v]) => (
                        <SelectItem key={k} value={k}>{v}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Técnico (opcional)</Label>
                <Select value={form.technician_id} onValueChange={(v) => setForm({ ...form, technician_id: v })}>
                  <SelectTrigger><SelectValue placeholder="Sin asignar" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Sin asignar</SelectItem>
                    {technicians.map((t) => (
                      <SelectItem key={t.id} value={t.id}>{t.full_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={handleCreate} className="w-full">Crear Ruta</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
      </div>

      <RouteSuggestions suggestions={suggestions} onRefresh={loadData} />

      {/* MonthlyOptimization deshabilitado — se retomará en futura iteración */}
      {/*
      <MonthlyOptimization onRefresh={loadData} />
      */}

      {routes.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Route className="h-12 w-12 text-muted-foreground mb-4" />
            <p className="text-lg font-medium">Sin rutas aún</p>
            <p className="text-sm text-muted-foreground mt-1">Crea tu primera ruta para agrupar sedes</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {routes.map((route) => (
            <Card key={route.id} className="hover:shadow-md transition-shadow cursor-pointer" onClick={() => router.push(`/dashboard/services/routes/${route.id}`)}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-4 h-4 rounded-full flex-shrink-0" style={getStatusColor(route.color)} />
                    <div>
                      <CardTitle className="text-base">{route.name}</CardTitle>
                      {route.description && (
                        <p className="text-xs text-muted-foreground mt-0.5">{route.description}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => handleApplyRoute(route.id)} disabled={applying === route.id || route.day_of_week === null}>
                      {applying === route.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <CalendarDays className="h-3 w-3 mr-1" />}
                      Programar
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleOptimize(route.id)} disabled={optimizing === route.id}>
                      {optimizing === route.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleDelete(route.id, route.name)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                  {route.technician_name && (
                    <Badge variant="secondary" className="text-[10px] gap-1">
                      <User className="h-3 w-3" />
                      {route.technician_name}
                    </Badge>
                  )}
                  {route.service_date_min ? (
                    <Badge variant="secondary" className="text-[10px] gap-1">
                      <CalendarDays className="h-3 w-3" />
                      {route.service_date_min === route.service_date_max
                        ? new Date(route.service_date_min).toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "short" })
                        : `${new Date(route.service_date_min).toLocaleDateString("es-CL", { day: "numeric", month: "short" })} – ${new Date(route.service_date_max).toLocaleDateString("es-CL", { day: "numeric", month: "short" })}`
                      }
                    </Badge>
                  ) : route.day_of_week !== null && route.day_of_week !== undefined ? (
                    <Badge variant="secondary" className="text-[10px] gap-1">
                      <Calendar className="h-3 w-3" />
                      {DAY_LABELS[route.day_of_week]}
                    </Badge>
                  ) : null}
                  <Badge variant="secondary" className="text-[10px] gap-1">
                    <MapPin className="h-3 w-3" />
                    {route.location_count} sede{route.location_count !== 1 ? "s" : ""}
                  </Badge>
                  {route.efficiency === "high" && (
                    <Badge className="text-[10px] gap-1 bg-green-100 text-green-800 border-green-200 hover:bg-green-100">
                      <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                      Compacta
                    </Badge>
                  )}
                  {route.efficiency === "medium" && (
                    <Badge variant="secondary" className="text-[10px] gap-1 bg-yellow-100 text-yellow-800 border-yellow-200">
                      <span className="w-1.5 h-1.5 rounded-full bg-yellow-500" />
                      Normal
                    </Badge>
                  )}
                  {route.efficiency === "low" && (
                    <Badge variant="secondary" className="text-[10px] gap-1 bg-red-100 text-red-800 border-red-200">
                      <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                      Dispersa
                    </Badge>
                  )}
                  {route.total_estimated_minutes && (
                    <Badge variant="secondary" className="text-[10px] gap-1">
                      <Clock className="h-3 w-3" />
                      {Math.round(route.total_estimated_minutes / 60)}h{route.total_estimated_minutes % 60}m
                    </Badge>
                  )}
                  {route.total_distance_km && (
                    <Badge variant="secondary" className="text-[10px] gap-1">
                      <Map className="h-3 w-3" />
                      {route.total_distance_km} km
                    </Badge>
                  )}
                </div>

                {route.last_optimized_at && (
                  <p className="text-[10px] text-muted-foreground mt-2">
                    Optimizada: {new Date(route.last_optimized_at).toLocaleDateString()}
                  </p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
