"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { DollarSign, TrendingUp, Clock, CheckCircle, AlertTriangle, FileWarning, User } from "lucide-react"
import type { FinancialSummary } from "@/types/financial"

interface IncomeStatsEnhancedProps {
  summary: FinancialSummary
}

export function IncomeStatsEnhanced({ summary }: IncomeStatsEnhancedProps) {
  const {
    totalIncome,
    pendingIncome,
    overdueIncome,
    unbilledAmount,
    unbilledCount,
    incomeByTechnician,
  } = summary
  const paidAmount = totalIncome - pendingIncome - overdueIncome
  const collectionRate = totalIncome > 0 ? (paidAmount / totalIncome) * 100 : 0

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Facturado</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${totalIncome.toLocaleString("es-CL")}</div>
            <p className="text-xs text-muted-foreground">Tasa de cobro: {collectionRate.toFixed(0)}%</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Cobrado</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">${paidAmount.toLocaleString("es-CL")}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Por Cobrar</CardTitle>
            <Clock className="h-4 w-4 text-amber-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">${pendingIncome.toLocaleString("es-CL")}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Vencido</CardTitle>
            <AlertTriangle className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">${overdueIncome.toLocaleString("es-CL")}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Sin Facturar</CardTitle>
            <FileWarning className="h-4 w-4 text-slate-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-600">${unbilledAmount.toLocaleString("es-CL")}</div>
            <p className="text-xs text-muted-foreground">{unbilledCount} servicio{unbilledCount !== 1 ? "s" : ""} sin boleta</p>
          </CardContent>
        </Card>
      </div>

      {incomeByTechnician.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <User className="h-4 w-4 text-muted-foreground" />
              Ingresos por Técnico
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {incomeByTechnician.map((t) => (
                <div key={t.technicianId} className="flex items-center justify-between rounded-lg border px-3 py-2">
                  <div>
                    <p className="text-sm font-medium">{t.technicianName}</p>
                    <p className="text-xs text-muted-foreground">{t.servicesCount} servicio{t.servicesCount !== 1 ? "s" : ""}</p>
                  </div>
                  <p className="text-sm font-semibold">${t.totalIncome.toLocaleString("es-CL")}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
