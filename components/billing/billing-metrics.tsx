"use client"

import { Card, CardContent } from "@/components/ui/card"
import {
  TrendingUpIcon,
  ClockIcon,
  AlertTriangleIcon,
  CreditCardIcon,
  CheckIcon,
  BuildingIcon,
} from "lucide-react"

interface BillingMetricsProps {
  metrics: {
    totalRevenue: number
    monthlyRecurring: number
    totalInvoices: number
    paidInvoices: number
    pendingInvoices: number
    overdueInvoices: number
    activeSubscriptions: number
    pendingAmount: number
    paidAmount: number
    overdueAmount: number
    totalCompanies?: number
    invoiceableCompanies?: number
    trialCompanies?: number
  }
}

function formatCLP(amount: number) {
  return `$${Math.round(amount).toLocaleString("es-CL")}`
}

export function BillingMetrics({ metrics }: BillingMetricsProps) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
      {/* Ingresos Recurrentes */}
      <Card className="bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-950/50 dark:to-purple-900/50 border border-purple-200 dark:border-purple-800 shadow-lg rounded-2xl">
        <CardContent className="p-3 sm:p-4 lg:p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-purple-700 dark:text-purple-200 leading-tight">
                Ingresos Recurrentes
              </p>
              <p className="text-lg sm:text-xl lg:text-2xl font-bold text-purple-900 dark:text-purple-100 leading-tight mt-1">
                {formatCLP(metrics.monthlyRecurring)}
              </p>
              <p className="text-[10px] text-purple-600 dark:text-purple-300 leading-tight mt-0.5">
                {metrics.activeSubscriptions} {metrics.activeSubscriptions === 1 ? "suscripción" : "suscripciones"} activa{metrics.activeSubscriptions !== 1 ? "s" : ""}
              </p>
            </div>
            <div className="p-2 lg:p-3 rounded-xl bg-purple-500/20 flex-shrink-0">
              <TrendingUpIcon className="h-5 w-5 lg:h-6 lg:w-6 text-purple-600 dark:text-purple-300" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Pendiente de Cobro */}
      <Card className="bg-gradient-to-br from-yellow-50 to-yellow-100 dark:from-yellow-950/50 dark:to-yellow-900/50 border border-yellow-200 dark:border-yellow-800 shadow-lg rounded-2xl">
        <CardContent className="p-3 sm:p-4 lg:p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-yellow-700 dark:text-yellow-200 leading-tight">
                Pendiente de Cobro
              </p>
              <p className="text-lg sm:text-xl lg:text-2xl font-bold text-yellow-900 dark:text-yellow-100 leading-tight mt-1">
                {formatCLP(metrics.pendingAmount)}
              </p>
              <p className="text-[10px] text-yellow-600 dark:text-yellow-300 leading-tight mt-0.5">
                {metrics.pendingInvoices} {metrics.pendingInvoices === 1 ? "factura" : "facturas"} por cobrar
              </p>
            </div>
            <div className="p-2 lg:p-3 rounded-xl bg-yellow-500/20 flex-shrink-0">
              <ClockIcon className="h-5 w-5 lg:h-6 lg:w-6 text-yellow-600 dark:text-yellow-300" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Facturas Vencidas */}
      <Card className="bg-gradient-to-br from-red-50 to-red-100 dark:from-red-950/50 dark:to-red-900/50 border border-red-200 dark:border-red-800 shadow-lg rounded-2xl">
        <CardContent className="p-3 sm:p-4 lg:p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-red-700 dark:text-red-200 leading-tight">
                Vencidas
              </p>
              <p className="text-lg sm:text-xl lg:text-2xl font-bold text-red-900 dark:text-red-100 leading-tight mt-1">
                {formatCLP(metrics.overdueAmount)}
              </p>
              <p className="text-[10px] text-red-600 dark:text-red-300 leading-tight mt-0.5">
                {metrics.overdueInvoices} {metrics.overdueInvoices === 1 ? "factura" : "facturas"} vencida{metrics.overdueInvoices !== 1 ? "s" : ""}
              </p>
            </div>
            <div className="p-2 lg:p-3 rounded-xl bg-red-500/20 flex-shrink-0">
              <AlertTriangleIcon className="h-5 w-5 lg:h-6 lg:w-6 text-red-600 dark:text-red-300" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Ingresos Totales Cobrados */}
      <Card className="bg-gradient-to-br from-emerald-50 to-emerald-100 dark:from-emerald-950/50 dark:to-emerald-900/50 border border-emerald-200 dark:border-emerald-800 shadow-lg rounded-2xl">
        <CardContent className="p-3 sm:p-4 lg:p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-200 leading-tight">
                Total Cobrado
              </p>
              <p className="text-lg sm:text-xl lg:text-2xl font-bold text-emerald-900 dark:text-emerald-100 leading-tight mt-1">
                {formatCLP(metrics.paidAmount)}
              </p>
              <p className="text-[10px] text-emerald-600 dark:text-emerald-300 leading-tight mt-0.5">
                {metrics.paidInvoices} {metrics.paidInvoices === 1 ? "factura" : "facturas"} pagada{metrics.paidInvoices !== 1 ? "s" : ""}
              </p>
            </div>
            <div className="p-2 lg:p-3 rounded-xl bg-emerald-500/20 flex-shrink-0">
              <CheckIcon className="h-5 w-5 lg:h-6 lg:w-6 text-emerald-600 dark:text-emerald-300" />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
