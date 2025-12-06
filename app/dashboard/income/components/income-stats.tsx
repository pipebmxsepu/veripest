"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { DollarSign, TrendingUp, Clock, CheckCircle } from "lucide-react"

interface IncomeStatsProps {
  executions: any[]
}

export function IncomeStats({ executions }: IncomeStatsProps) {
  const totalPaid = executions
    .filter((e) => e.payment_status === "paid")
    .reduce((sum, e) => sum + Number(e.scheduled_services?.total_service_cost || 0), 0)

  const totalPending = executions
    .filter((e) => e.payment_status === "pending")
    .reduce((sum, e) => sum + Number(e.scheduled_services?.total_service_cost || 0), 0)

  const totalOverdue = executions
    .filter((e) => e.payment_status === "overdue")
    .reduce((sum, e) => sum + Number(e.scheduled_services?.total_service_cost || 0), 0)

  const paidCount = executions.filter((e) => e.payment_status === "paid").length
  const totalCount = executions.length
  const paymentRate = totalCount > 0 ? (paidCount / totalCount) * 100 : 0

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Total Cobrado</CardTitle>
          <CheckCircle className="h-4 w-4 text-green-600" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">${totalPaid.toLocaleString("es-CL")}</div>
          <p className="text-xs text-muted-foreground">{paidCount} servicios pagados</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Por Cobrar</CardTitle>
          <Clock className="h-4 w-4 text-yellow-600" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">${totalPending.toLocaleString("es-CL")}</div>
          <p className="text-xs text-muted-foreground">Pagos pendientes</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Vencido</CardTitle>
          <DollarSign className="h-4 w-4 text-red-600" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold text-red-600">${totalOverdue.toLocaleString("es-CL")}</div>
          <p className="text-xs text-muted-foreground">Requiere atención</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Tasa de Cobro</CardTitle>
          <TrendingUp className="h-4 w-4 text-blue-600" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{paymentRate.toFixed(1)}%</div>
          <p className="text-xs text-muted-foreground">
            {paidCount} de {totalCount} servicios
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
