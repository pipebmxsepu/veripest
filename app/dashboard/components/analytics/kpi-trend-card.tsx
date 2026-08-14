"use client"

import { useId } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Area, AreaChart, ResponsiveContainer } from "recharts"
import { ArrowDownRight, ArrowUpRight, CreditCard, DollarSign, Minus, TrendingUp } from "lucide-react"
import { cn } from "@/lib/utils"

// Los iconos de lucide-react son componentes forwardRef, que no se pueden
// pasar como prop de Server a Client Component (no son serializables por
// RSC). Por eso este mapeo vive aca adentro -- el server solo manda una
// clave de texto, este componente cliente resuelve el icono el mismo.
const ICONS = {
  income: DollarSign,
  expense: CreditCard,
  profit: TrendingUp,
} as const

interface KpiTrendCardProps {
  label: string
  value: string
  deltaPercent: number | null
  deltaLabel?: string
  sparklineData: number[]
  icon: keyof typeof ICONS
  accent: "emerald" | "red" | "blue" | "violet" | "amber"
  /** true si un delta positivo es una mala noticia (ej: gastos subiendo) */
  invertDeltaColor?: boolean
}

const ACCENT_STROKE: Record<string, string> = {
  emerald: "#10b981",
  red: "#ef4444",
  blue: "#3b82f6",
  violet: "#8b5cf6",
  amber: "#f59e0b",
}

const ACCENT_BG: Record<string, string> = {
  emerald: "bg-emerald-500/10 text-emerald-600",
  red: "bg-red-500/10 text-red-600",
  blue: "bg-blue-500/10 text-blue-600",
  violet: "bg-violet-500/10 text-violet-600",
  amber: "bg-amber-500/10 text-amber-600",
}

export function KpiTrendCard({
  label,
  value,
  deltaPercent,
  deltaLabel = "vs mes anterior",
  sparklineData,
  icon,
  accent,
  invertDeltaColor = false,
}: KpiTrendCardProps) {
  const gradientId = useId()
  const Icon = ICONS[icon]
  const hasDelta = deltaPercent !== null && Number.isFinite(deltaPercent)
  const isPositive = hasDelta && (deltaPercent as number) > 0
  const isNegative = hasDelta && (deltaPercent as number) < 0
  const goodDirection = invertDeltaColor ? isNegative : isPositive
  const badDirection = invertDeltaColor ? isPositive : isNegative

  const chartData = sparklineData.map((v, i) => ({ i, v }))

  return (
    <Card className="relative overflow-hidden border border-border bg-card transition-shadow hover:shadow-md">
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-muted-foreground">{label}</p>
            <p className="mt-1 truncate text-2xl font-bold tracking-tight text-foreground">{value}</p>
            {hasDelta ? (
              <div
                className={cn(
                  "mt-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
                  goodDirection && "bg-emerald-500/10 text-emerald-600",
                  badDirection && "bg-red-500/10 text-red-600",
                  !goodDirection && !badDirection && "bg-muted text-muted-foreground",
                )}
              >
                {isPositive && <ArrowUpRight className="h-3 w-3" />}
                {isNegative && <ArrowDownRight className="h-3 w-3" />}
                {!isPositive && !isNegative && <Minus className="h-3 w-3" />}
                {Math.abs(deltaPercent as number).toFixed(1)}% {deltaLabel}
              </div>
            ) : (
              <p className="mt-2 text-xs text-muted-foreground">Sin datos del período anterior</p>
            )}
          </div>
          <div className={cn("shrink-0 rounded-lg p-2.5", ACCENT_BG[accent])}>
            <Icon className="h-5 w-5" />
          </div>
        </div>
        {chartData.length > 1 && (
          <div className="mt-3 h-10 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={ACCENT_STROKE[accent]} stopOpacity={0.35} />
                    <stop offset="100%" stopColor={ACCENT_STROKE[accent]} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Area
                  type="monotone"
                  dataKey="v"
                  stroke={ACCENT_STROKE[accent]}
                  strokeWidth={2}
                  fill={`url(#${gradientId})`}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
      <div className="absolute bottom-0 left-0 right-0 h-0.5" style={{ backgroundColor: ACCENT_STROKE[accent] }} />
    </Card>
  )
}
