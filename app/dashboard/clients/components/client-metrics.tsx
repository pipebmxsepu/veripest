"use client"

import { Card, CardContent } from "@/components/ui/card"
import { UsersIcon, CheckCircleIcon, XCircleIcon, MapPinIcon, DollarSignIcon } from "lucide-react"
import type { ClientStats } from "@/actions/clients"

interface ClientMetricsProps {
  stats: ClientStats
}

export function ClientMetrics({ stats }: ClientMetricsProps) {
  const cards = [
    {
      label: "Total Clientes",
      value: stats.total_clients,
      icon: UsersIcon,
      variant: "brand" as const,
    },
    {
      label: "Clientes Activos",
      value: stats.active_clients,
      icon: CheckCircleIcon,
      variant: "brand" as const,
    },
    {
      label: "Clientes Inactivos",
      value: stats.inactive_clients,
      icon: XCircleIcon,
      // Rojo solo cuando hay inactivos — señal de alerta real
      variant: stats.inactive_clients > 0 ? ("danger" as const) : ("brand" as const),
    },
    {
      label: "Total Sedes",
      value: stats.total_locations,
      icon: MapPinIcon,
      variant: "brand" as const,
    },
    {
      label: "Valor Mensual",
      value: `$${stats.total_monthly_value.toLocaleString()}`,
      icon: DollarSignIcon,
      variant: "brand" as const,
    },
  ]

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
      {cards.map((card) => (
        <Card
          key={card.label}
          className="relative overflow-hidden border border-border bg-card transition-shadow hover:shadow-md"
        >
          <CardContent className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-1 leading-relaxed">{card.label}</p>
                <p className="text-2xl font-bold tracking-tight text-foreground">{card.value}</p>
              </div>
              <div
                className={`rounded-lg p-2 shrink-0 ${
                  card.variant === "danger" ? "bg-destructive/10" : "bg-primary/10"
                }`}
              >
                <card.icon
                  className={`h-5 w-5 ${card.variant === "danger" ? "text-destructive" : "text-primary"}`}
                />
              </div>
            </div>
          </CardContent>
          <div
            className={`absolute bottom-0 left-0 right-0 h-0.5 ${
              card.variant === "danger" ? "bg-destructive/40" : "bg-primary/40"
            }`}
          />
        </Card>
      ))}
    </div>
  )
}
