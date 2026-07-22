"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { toast } from "sonner"
import { Lightbulb, MapPin, User, Calendar, Plus, Loader2, Check, X } from "lucide-react"
import { createRoute } from "@/actions/routes"

interface Suggestion {
  name: string
  technician_id: string
  technician_name: string
  day_of_week: number
  day_label: string
  location_count: number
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

  if (suggestions.length === 0) return null

  const visible = suggestions.filter((s) => !dismissed.has(s.name + s.technician_id + s.day_of_week))

  if (visible.length === 0) return null

  async function handleCreate(s: Suggestion) {
    setCreating(s.name)
    const res = await createRoute({
      name: s.name,
      technician_id: s.technician_id,
      day_of_week: s.day_of_week,
      location_ids: s.location_ids,
    })
    setCreating(null)
    if (res.success) {
      toast.success(`Ruta "${s.name}" creada con ${s.location_count} sedes`)
      setDismissed((prev) => new Set(prev).add(s.name + s.technician_id + s.day_of_week))
      onRefresh()
    } else {
      toast.error(res.error || "Error al crear")
    }
  }

  return (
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
          Basado en los servicios agendados y la cercanía geográfica de las sedes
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
              </div>
              <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <User className="h-3 w-3" />
                  {s.technician_name}
                </span>
                <span className="flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  {s.day_label}
                </span>
              </div>
              <div className="flex flex-wrap gap-1 mt-2">
                {s.locations.slice(0, 5).map((l) => (
                  <Badge key={l.id} variant="outline" className="text-[10px] max-w-[180px] truncate">
                    {l.name}
                  </Badge>
                ))}
                {s.locations.length > 5 && (
                  <Badge variant="outline" className="text-[10px]">
                    +{s.locations.length - 5} más
                  </Badge>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <Button size="sm" className="h-7 text-xs" onClick={() => handleCreate(s)} disabled={creating === s.name}>
                {creating === s.name ? <Loader2 className="h-3 w-3 animate-spin" /> : <Plus className="h-3 w-3 mr-1" />}
                Crear
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => setDismissed((prev) => new Set(prev).add(s.name + s.technician_id + s.day_of_week))}
              >
                <X className="h-3 w-3" />
              </Button>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
