"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { toast } from "sonner"
import { Lightbulb, MapPin, User, Calendar, Clock, Plus, Loader2, X, Eye } from "lucide-react"
import { createRoute } from "@/actions/routes"

interface Suggestion {
  name: string
  technician_id: string
  technician_name: string
  day_of_week: number
  day_label: string
  scheduled_date: string
  week_start: string
  location_count: number
  total_minutes?: number
  is_date_locked?: boolean
  time_window_start?: string | null
  time_window_end?: string | null
  efficiency?: "high" | "medium" | "low"
  location_ids: string[]
  locations: { id: string; name: string; address: string; client_name: string; lat: number; lng: number }[]
}

interface RouteSuggestionsProps {
  suggestions: Suggestion[]
  onRefresh: () => void
}

export function RouteSuggestions({ suggestions, onRefresh }: RouteSuggestionsProps) {
  const [creating, setCreating] = useState<string | null>(null)
  const [dismissed, setDismissed] = useState<Set<string>>(new Set())
  const [detailSuggestion, setDetailSuggestion] = useState<Suggestion | null>(null)

  if (suggestions.length === 0) return null

  const visible = suggestions.filter((s) => !dismissed.has(s.name + s.technician_id + s.day_of_week))

  if (visible.length === 0) return null

  async function handleCreate(s: Suggestion) {
    setCreating(s.name)
    try {
      console.log("Creando ruta:", s.name, s.technician_id, s.day_of_week, s.location_ids?.length)
      const res = await createRoute({
        name: s.name,
        technician_id: s.technician_id,
        day_of_week: s.day_of_week,
        location_ids: s.location_ids,
        scheduled_date: s.scheduled_date,
      })
      console.log("Resultado createRoute:", res)
      if (res.success) {
        toast.success(`Ruta creada con ${s.location_count} sedes`)
        setDismissed((prev) => new Set(prev).add(s.name + s.technician_id + s.day_of_week))
        onRefresh()
      } else {
        console.error("Error createRoute:", res.error)
        toast.error(res.error || "Error al crear ruta")
      }
    } catch (e: any) {
      console.error("Excepción createRoute:", e)
      toast.error(e?.message || "Error inesperado")
    } finally {
      setCreating(null)
    }
  }

  return (
    <>
      <Card className="border-primary/20 bg-primary/5">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-amber-500" />
              Rutas Sugeridas
            </CardTitle>
            <Badge variant="secondary" className="text-xs">
              {visible.length} sugerencia{visible.length !== 1 ? "s" : ""}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Agrupa locaciones por cercanía para un técnico en un día específico
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          {visible.map((s) => (
            <div key={s.name + s.technician_id + s.day_of_week} className="flex items-start justify-between rounded-lg border bg-background p-3 gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-semibold">{s.name}</p>
                  <Badge variant="secondary" className="text-[10px] gap-1">
                    <MapPin className="h-3 w-3" />
                    {s.location_count} sedes
                  </Badge>
                  {s.efficiency === "high" && (
                    <Badge className="text-[10px] gap-1 bg-green-100 text-green-800 border-green-200 hover:bg-green-100">
                      <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                      Compacta
                    </Badge>
                  )}
                  {s.efficiency === "low" && (
                    <Badge variant="secondary" className="text-[10px] gap-1 bg-red-100 text-red-800 border-red-200">
                      <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                      Dispersa
                    </Badge>
                  )}
                  {s.total_minutes && (
                    <Badge variant="outline" className="text-[10px] gap-1">
                      <Clock className="h-3 w-3" />
                      {Math.round(s.total_minutes / 60)}h {s.total_minutes % 60}m
                    </Badge>
                  )}
                  {s.time_window_start && s.time_window_end && (
                    <Badge variant="secondary" className="text-[10px] gap-1 text-amber-700 bg-amber-50 border-amber-200">
                      <Clock className="h-3 w-3" />
                      {s.time_window_start.slice(0, 5)}–{s.time_window_end.slice(0, 5)}
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <User className="h-3 w-3" />
                    {s.technician_name}
                  </span>
                <span className="flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  {new Date(s.scheduled_date).toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "short" })}
                </span>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => setDetailSuggestion(s)}>
                  <Eye className="h-3 w-3 mr-1" />
                  Ver
                </Button>
                {s.is_date_locked ? (
                  <Badge variant="outline" className="h-7 text-[10px] gap-1 text-muted-foreground">
                    <span className="text-[11px]">🔒</span>
                    Fecha fija
                  </Badge>
                ) : (
                  <Button size="sm" className="h-7 text-xs" onClick={() => handleCreate(s)} disabled={creating === s.name}>
                    {creating === s.name ? <Loader2 className="h-3 w-3 animate-spin" /> : <Plus className="h-3 w-3 mr-1" />}
                    Crear
                  </Button>
                )}
                {!s.is_date_locked && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => setDismissed((prev) => new Set(prev).add(s.name + s.technician_id + s.day_of_week))}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Detail dialog */}
      <Dialog open={!!detailSuggestion} onOpenChange={(o) => !o && setDetailSuggestion(null)}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MapPin className="h-4 w-4" />
              {detailSuggestion?.name}
            </DialogTitle>
          </DialogHeader>
          {detailSuggestion && (
            <div className="space-y-4">
              <div className="flex gap-3 text-sm text-muted-foreground">
                <span className="flex items-center gap-1"><User className="h-3.5 w-3.5" />{detailSuggestion.technician_name}</span>
                <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />{new Date(detailSuggestion.scheduled_date).toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "short" })}</span>
                <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{detailSuggestion.location_count} sedes</span>
              </div>

              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">Orden de visita:</p>
                <ol className="list-decimal list-inside space-y-1.5">
                  {detailSuggestion.locations.map((l, i) => (
                    <li key={l.id} className="text-sm rounded-lg border p-2.5 list-decimal list-inside">
                      <span className="font-medium">{l.client_name ? `${l.client_name} - ${l.name}` : l.name}</span>
                      {l.address && <p className="text-xs text-muted-foreground ml-5">{l.address}</p>}
                    </li>
                  ))}
                </ol>
              </div>

              <Button className="w-full" onClick={() => { handleCreate(detailSuggestion); setDetailSuggestion(null) }} disabled={creating === detailSuggestion.name}>
                {creating === detailSuggestion.name ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Plus className="h-4 w-4 mr-2" />}
                Crear esta ruta
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
