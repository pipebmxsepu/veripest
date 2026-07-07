import { Card } from "@/components/ui/card"
import { Bell, Clock, CheckCircle2, AlertCircle } from "lucide-react"

export function CalendarLegend() {
  return (
    <Card className="p-3">
      <h3 className="text-sm font-semibold mb-2">Leyenda</h3>
      <div className="space-y-2 text-xs">
        <div className="flex items-center gap-2">
          <div className="h-5 w-1.5 rounded-full bg-blue-500" />
          <span className="text-muted-foreground">Programado</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="h-5 w-1.5 rounded-full bg-orange-500" />
          <span className="text-muted-foreground">En progreso</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="h-5 w-1.5 rounded-full bg-violet-500" />
          <span className="text-muted-foreground">Por validar</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="h-5 w-1.5 rounded-full bg-green-600" />
          <span className="text-muted-foreground">Completado</span>
        </div>
        <div className="flex items-center gap-2">
          <Bell className="h-3 w-3 text-amber-500" />
          <span className="text-muted-foreground">Recordatorio pendiente</span>
        </div>
      </div>
    </Card>
  )
}
