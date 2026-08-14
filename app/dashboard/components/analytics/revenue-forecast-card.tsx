"use client"

import { Card, CardContent } from "@/components/ui/card"
import { Sparkles, TrendingUp, TrendingDown, Info } from "lucide-react"
import { cn } from "@/lib/utils"
import type { RevenueForecast } from "@/lib/revenue-forecast"

interface RevenueForecastCardProps {
  forecast: RevenueForecast
}

const METHOD_LABEL: Record<RevenueForecast["method"], string> = {
  trend: "Estimado según la tendencia de los últimos meses",
  run_rate: "Estimado según el ritmo de ingresos de este mes",
  insufficient_data: "Aún no hay ingresos este mes para proyectar",
}

export function RevenueForecastCard({ forecast }: RevenueForecastCardProps) {
  const { projectedAmount, method, monthOverMonthGrowth } = forecast
  const hasProjection = method !== "insufficient_data"
  const growthIsPositive = monthOverMonthGrowth !== null && monthOverMonthGrowth > 0

  return (
    <Card className="relative overflow-hidden border border-violet-500/20 bg-gradient-to-br from-violet-500/5 via-card to-card">
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-violet-500" />
              <p className="text-sm font-medium text-muted-foreground">Proyección Próximo Mes</p>
            </div>
            <p className="mt-1 text-2xl font-bold tracking-tight text-foreground">
              {hasProjection ? `$${projectedAmount.toLocaleString("es-CL")}` : "—"}
            </p>
            {monthOverMonthGrowth !== null ? (
              <div
                className={cn(
                  "mt-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
                  growthIsPositive ? "bg-emerald-500/10 text-emerald-600" : "bg-red-500/10 text-red-600",
                )}
              >
                {growthIsPositive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                {Math.abs(monthOverMonthGrowth).toFixed(1)}% vs ritmo del mes pasado
              </div>
            ) : (
              <p className="mt-2 text-xs text-muted-foreground">Sin mes anterior para comparar</p>
            )}
          </div>
          <div className="shrink-0 rounded-lg bg-violet-500/10 p-2.5 text-violet-600">
            <Sparkles className="h-5 w-5" />
          </div>
        </div>
        <div className="mt-3 flex items-start gap-1.5 rounded-lg bg-muted/50 px-2.5 py-1.5">
          <Info className="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground" />
          <p className="text-[11px] leading-snug text-muted-foreground">{METHOD_LABEL[method]}</p>
        </div>
      </CardContent>
      <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-violet-500" />
    </Card>
  )
}
