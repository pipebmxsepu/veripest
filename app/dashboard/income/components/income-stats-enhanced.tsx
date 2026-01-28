"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { DollarSign, TrendingUp, Clock, CheckCircle, AlertTriangle } from "lucide-react"
import type { IncomeRecord } from "@/types/financial"

interface IncomeStatsEnhancedProps {
  records: IncomeRecord[]
}

export function IncomeStatsEnhanced({ records }: IncomeStatsEnhancedProps) {
  const totalAmount = records.reduce((sum, r) => sum + r.amount, 0)
  const paidAmount = records.filter((r) => r.paymentStatus === "paid").reduce((sum, r) => sum + r.amount, 0)
  const pendingAmount = records.filter((r) => r.paymentStatus === "pending").reduce((sum, r) => sum + r.amount, 0)
  const overdueAmount = records.filter((r) => r.paymentStatus === "overdue").reduce((sum, r) => sum + r.amount, 0)

  const paidCount = records.filter((r) => r.paymentStatus === "paid").length
  const pendingCount = records.filter((r) => r.paymentStatus === "pending").length
  const overdueCount = records.filter((r) => r.paymentStatus === "overdue").length

  const collectionRate = totalAmount > 0 ? (paidAmount / totalAmount) * 100 : 0

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Total Facturado</CardTitle>
          <DollarSign className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">${totalAmount.toLocaleString("es-CL")}</div>
          <p className="text-xs text-muted-foreground">{records.length} servicios</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Cobrado</CardTitle>
          <CheckCircle className="h-4 w-4 text-green-600" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold text-green-600">${paidAmount.toLocaleString("es-CL")}</div>
          <p className="text-xs text-muted-foreground">{paidCount} pagos recibidos</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Pendiente</CardTitle>
          <Clock className="h-4 w-4 text-amber-600" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold text-amber-600">${pendingAmount.toLocaleString("es-CL")}</div>
          <p className="text-xs text-muted-foreground">{pendingCount} por cobrar</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Vencido</CardTitle>
          <AlertTriangle className="h-4 w-4 text-red-600" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold text-red-600">${overdueAmount.toLocaleString("es-CL")}</div>
          <p className="text-xs text-muted-foreground">{overdueCount} atrasados</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Tasa de Cobro</CardTitle>
          <TrendingUp className="h-4 w-4 text-blue-600" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{collectionRate.toFixed(1)}%</div>
          <p className="text-xs text-muted-foreground">
            {paidCount} de {records.length}
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
