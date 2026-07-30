"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Users, Shield } from "lucide-react"

interface PlanUsageBadgeProps {
  planName: string | null
  maxAdmins: number | null
  maxTechnicians: number | null
  currentAdmins: number
  currentTechnicians: number
}

function UsageBar({ current, max, label }: { current: number; max: number | null; label: string }) {
  if (max === null) {
    return (
      <div className="space-y-1">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">{label}</span>
          <span className="font-medium tabular-nums">{current} <span className="text-muted-foreground font-normal">/ ∞</span></span>
        </div>
      </div>
    )
  }

  const pct = max > 0 ? Math.min((current / max) * 100, 100) : 0
  const isAtLimit = current >= max
  const isNearLimit = current >= max - 1 && !isAtLimit

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className={`font-medium tabular-nums ${isAtLimit ? "text-destructive" : isNearLimit ? "text-amber-600" : ""}`}>
          {current} <span className="text-muted-foreground font-normal">/ {max}</span>
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${isAtLimit ? "bg-destructive" : isNearLimit ? "bg-amber-500" : "bg-emerald-500"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}

export function PlanUsageBadge({
  planName,
  maxAdmins,
  maxTechnicians,
  currentAdmins,
  currentTechnicians,
}: PlanUsageBadgeProps) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold">
            <Shield className="h-4 w-4 text-muted-foreground" />
            Tu Plan
          </CardTitle>
          <Badge variant="secondary" className="text-xs font-normal">
            {planName || "Sin plan"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {planName ? (
          <>
            <UsageBar current={currentAdmins} max={maxAdmins} label="Administradores" />
            <UsageBar current={currentTechnicians} max={maxTechnicians} label="Técnicos" />
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Asigna un plan para ver los límites de usuarios.</p>
        )}
      </CardContent>
    </Card>
  )
}
