"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ArrowUpRight, ArrowDownRight, Minus } from "lucide-react"
import type { FinancialSummary } from "@/types/financial"

interface CashFlowCardProps {
  summary: FinancialSummary
}

export function CashFlowCard({ summary }: CashFlowCardProps) {
  const paidIncome = summary.totalIncome - summary.pendingIncome
  const paidExpenses = summary.totalExpenses - summary.unpaidExpenses
  const netCashFlow = paidIncome - paidExpenses

  const items = [
    {
      label: "Ingresos Cobrados",
      amount: paidIncome,
      icon: ArrowUpRight,
      color: "text-green-600",
      bgColor: "bg-green-100 dark:bg-green-900/20",
    },
    {
      label: "Gastos Pagados",
      amount: paidExpenses,
      icon: ArrowDownRight,
      color: "text-red-600",
      bgColor: "bg-red-100 dark:bg-red-900/20",
    },
  ]

  return (
    <Card>
      <CardHeader>
        <CardTitle>Flujo de Caja</CardTitle>
        <CardDescription>Movimientos efectivos del período</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {items.map((item) => (
          <div key={item.label} className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`rounded-full p-2 ${item.bgColor}`}>
                <item.icon className={`h-4 w-4 ${item.color}`} />
              </div>
              <span className="text-sm font-medium">{item.label}</span>
            </div>
            <span className={`font-mono font-bold ${item.color}`}>${item.amount.toLocaleString("es-CL")}</span>
          </div>
        ))}

        <div className="border-t pt-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-primary/10 p-2">
                <Minus className="h-4 w-4 text-primary" />
              </div>
              <span className="font-medium">Flujo Neto</span>
            </div>
            <span className={`font-mono text-lg font-bold ${netCashFlow >= 0 ? "text-green-600" : "text-red-600"}`}>
              {netCashFlow < 0 ? "-" : ""}${Math.abs(netCashFlow).toLocaleString("es-CL")}
            </span>
          </div>
        </div>

        <div className="rounded-lg bg-muted/50 p-4">
          <h4 className="mb-3 text-sm font-medium">Pendientes</h4>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-muted-foreground">Por Cobrar</p>
              <p className="font-mono font-medium text-amber-600">${summary.pendingIncome.toLocaleString("es-CL")}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Por Pagar</p>
              <p className="font-mono font-medium text-amber-600">${summary.unpaidExpenses.toLocaleString("es-CL")}</p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
