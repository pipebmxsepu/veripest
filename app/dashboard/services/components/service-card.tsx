"use client"

import { Badge } from "@/components/ui/badge"
import { AlertCircle, Clock } from "lucide-react"
import { cn } from "@/lib/utils"

interface ServiceCardProps {
  service: any
  technicianColor: string
  onClick: () => void
  compact?: boolean
}

export function ServiceCard({ service, technicianColor, onClick, compact = false }: ServiceCardProps) {
  const statusColors = {
    scheduled: "bg-blue-500/10 text-blue-700 border-blue-500/20",
    confirmed: "bg-green-500/10 text-green-700 border-green-500/20",
    in_progress: "bg-yellow-500/10 text-yellow-700 border-yellow-500/20",
    pending_validation: "bg-orange-500/10 text-orange-700 border-orange-500/20",
    completed: "bg-gray-500/10 text-gray-700 border-gray-500/20",
    cancelled: "bg-red-500/10 text-red-700 border-red-500/20",
  }

  const hasPendingPayment = service.payment_status === "overdue"

  if (compact) {
    return (
      <div
        onClick={onClick}
        className={cn(
          "h-full p-2 rounded-md border-l-4 cursor-pointer hover:shadow-lg transition-all overflow-hidden",
          "bg-background text-foreground text-xs shadow-sm",
          statusColors[service.status as keyof typeof statusColors],
        )}
        style={{ borderLeftColor: technicianColor, backgroundColor: `${technicianColor}20` }}
      >
        <div className="flex items-center justify-between gap-1">
          <p className="font-bold truncate">{service.client_name}</p>
          {hasPendingPayment && <AlertCircle className="h-3 w-3 text-red-500 flex-shrink-0" />}
        </div>
      </div>
    )
  }

  return (
    <div
      onClick={onClick}
      className={cn(
        "p-3 rounded-lg border-l-4 cursor-pointer hover:shadow-lg transition-all shadow-md",
        "bg-background text-foreground",
        statusColors[service.status as keyof typeof statusColors],
      )}
      style={{ borderLeftColor: technicianColor, backgroundColor: `${technicianColor}15` }}
    >
      <div className="space-y-1.5">
        <div className="flex items-start justify-between gap-1">
          <p className="text-sm font-bold truncate">{service.client_name}</p>
          {hasPendingPayment && <AlertCircle className="h-4 w-4 text-red-500 flex-shrink-0" />}
        </div>

        <p className="text-xs text-muted-foreground truncate font-medium">{service.location_name}</p>

        {service.scheduled_time && (
          <div className="flex items-center gap-1 text-xs text-muted-foreground font-medium">
            <Clock className="h-3 w-3" />
            {service.scheduled_time}
          </div>
        )}

        {service.is_recurring && (
          <Badge variant="outline" className="text-xs font-semibold">
            Recurrente
          </Badge>
        )}
      </div>
    </div>
  )
}
