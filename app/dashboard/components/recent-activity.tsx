import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Activity } from "lucide-react"

interface RecentActivityProps {
  companyId: string
}

export async function RecentActivity({ companyId }: RecentActivityProps) {
  // TODO: Implementar actividad reciente cuando tengamos el sistema de logs

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Activity className="h-5 w-5" />
          Actividad Reciente
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">No hay actividad reciente para mostrar</p>
      </CardContent>
    </Card>
  )
}
