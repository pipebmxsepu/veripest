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
      shortLabel: "Cobrado",
      amount: paidIncome,
      icon: ArrowUpRight,
      color: "text-green-600",
      bgColor: "bg-green-100 dark:bg-green-900/20",
    },
    {
      label: "Gastos Pagados",
      shortLabel: "Pagado",
      amount: paidExpenses,
      icon: ArrowDownRight,
      color: "text-red-600",
      bgColor: "bg-red-100 dark:bg-red-900/20",
    },
  ]

  return (
    <Card>
      <CardHeader className="pb-2 md:pb-4">
        <CardTitle className="text-base md:text-lg">Flujo de Caja</CardTitle>
        <CardDescription className="text-xs md:text-sm">Movimientos efectivos del período</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 md:space-y-6">
        {items.map((item) => (
          <div key={item.label} className="flex items-center justify-between">
            <div className="flex items-center gap-2 md:gap-3">
              <div className={`rounded-full p-1.5 md:p-2 ${item.bgColor}`}>
                <item.icon className={`h-3 w-3 md:h-4 md:w-4 ${item.color}`} />
              </div>
              <span className="text-xs font-medium sm:hidden">{item.shortLabel}</span>
              <span className="hidden text-sm font-medium sm:block">{item.label}</span>
            </div>
            <span className={`font-mono text-sm font-bold md:text-base ${item.color}`}>
              ${item.amount.toLocaleString("es-CL")}
            </span>
          </div>
        ))}

        <div className="border-t pt-3 md:pt-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 md:gap-3">
              <div className="rounded-full bg-primary/10 p-1.5 md:p-2">
                <Minus className="h-3 w-3 text-primary md:h-4 md:w-4" />
              </div>
              <span className="text-sm font-medium">Flujo Neto</span>
            </div>
            <span
              className={`font-mono text-base font-bold md:text-lg ${netCashFlow >= 0 ? "text-green-600" : "text-red-600"}`}
            >
              ${Math.abs(netCashFlow).toLocaleString("es-CL")}
            </span>
          </div>
        </div>

        <div className="rounded-lg bg-muted/50 p-3 md:p-4">
          <h4 className="mb-2 text-xs font-medium md:mb-3 md:text-sm">Pendientes</h4>
          <div className="grid grid-cols-2 gap-3 text-xs md:gap-4 md:text-sm">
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
