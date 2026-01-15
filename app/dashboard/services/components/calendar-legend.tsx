import { Card } from "@/components/ui/card"
import { Bell, Clock, MapPin, AlertTriangle, CheckCircle2 } from "lucide-react"

export function CalendarLegend() {
  return (
    <Card className="p-3">
      <h3 className="text-sm font-semibold mb-2">Leyenda</h3>
      <div className="space-y-2 text-xs">
        <div className="flex items-center gap-2">
          <div className="flex h-5 w-5 items-center justify-center rounded bg-blue-500/10">
            <Clock className="h-3 w-3 text-blue-500" />
          </div>
          <span>Duración del servicio</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex h-5 w-5 items-center justify-center rounded bg-amber-500/10">
            <Bell className="h-3 w-3 text-amber-500" />
          </div>
          <span>Recordatorio pendiente</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex h-5 w-5 items-center justify-center rounded bg-emerald-500/10">
            <MapPin className="h-3 w-3 text-emerald-500" />
          </div>
          <span>Ubicación de la sede</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex h-5 w-5 items-center justify-center rounded bg-red-500/10">
            <AlertTriangle className="h-3 w-3 text-red-500" />
          </div>
          <span>Requiere atención</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex h-5 w-5 items-center justify-center rounded bg-green-500/10">
            <CheckCircle2 className="h-3 w-3 text-green-500" />
          </div>
          <span>Servicio completado</span>
        </div>
      </div>
    </Card>
  )
}
