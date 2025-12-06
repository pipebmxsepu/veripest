"use client"

import { Card, CardContent } from "@/components/ui/card"
import {
  CreditCardIcon,
  TrendingUpIcon,
  CheckIcon,
  ClockIcon,
  AlertTriangleIcon,
  DollarSignIcon,
  BuildingIcon,
  UsersIcon,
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

export function BillingMetrics({ metrics }: BillingMetricsProps) {
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("es-CL", {
      style: "currency",
      currency: "CLP",
      minimumFractionDigits: 0,
    }).format(amount)
  }

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 lg:gap-6">
      {/* Ingresos Totales */}
      <Card className="bg-gradient-to-br from-emerald-50 to-emerald-100 dark:from-emerald-950/50 dark:to-emerald-900/50 border border-emerald-200 dark:border-emerald-800 shadow-lg rounded-2xl">
        <CardContent className="p-2.5 sm:p-3 lg:p-6">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-[10px] sm:text-xs lg:text-sm font-medium text-emerald-700 dark:text-emerald-200 leading-tight">
                Ingresos Totales
              </p>
              <p className="text-sm sm:text-base lg:text-2xl xl:text-3xl font-bold text-emerald-900 dark:text-emerald-100 leading-tight break-all">
                {formatCurrency(metrics.totalRevenue)}
              </p>
              <p className="text-[9px] sm:text-xs text-emerald-600 dark:text-emerald-300 leading-tight">Acumulados</p>
            </div>
            <div className="p-1.5 sm:p-2 lg:p-3 rounded-xl bg-emerald-500/20 flex-shrink-0">
              <DollarSignIcon className="h-3 w-3 sm:h-4 sm:w-4 lg:h-6 lg:w-6 text-emerald-600 dark:text-emerald-300" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Ingresos Recurrentes */}
      <Card className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950/50 dark:to-blue-900/50 border border-blue-200 dark:border-blue-800 shadow-lg rounded-2xl">
        <CardContent className="p-2.5 sm:p-3 lg:p-6">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-[10px] sm:text-xs lg:text-sm font-medium text-blue-700 dark:text-blue-200 leading-tight">
                Ingresos Recurrentes
              </p>
              <p className="text-sm sm:text-base lg:text-2xl xl:text-3xl font-bold text-blue-900 dark:text-blue-100 leading-tight">
                {formatCurrency(metrics.monthlyRecurring)}
              </p>
              <p className="text-[9px] sm:text-xs text-blue-600 dark:text-blue-300 leading-tight">/mes</p>
            </div>
            <div className="p-1.5 sm:p-2 lg:p-3 rounded-xl bg-blue-500/20 flex-shrink-0">
              <TrendingUpIcon className="h-3 w-3 sm:h-4 sm:w-4 lg:h-6 lg:w-6 text-blue-600 dark:text-blue-300" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Facturas Pagadas */}
      <Card className="bg-gradient-to-br from-green-50 to-green-100 dark:from-green-950/50 dark:to-green-900/50 border border-green-200 dark:border-green-800 shadow-lg rounded-2xl">
        <CardContent className="p-2.5 sm:p-3 lg:p-6">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-[10px] sm:text-xs lg:text-sm font-medium text-green-700 dark:text-green-200 leading-tight">
                Facturas Pagadas
              </p>
              <p className="text-sm sm:text-base lg:text-2xl xl:text-3xl font-bold text-green-900 dark:text-green-100 leading-tight">
                {metrics.paidInvoices}
              </p>
              <p className="text-[9px] sm:text-xs text-green-600 dark:text-green-300 leading-tight">
                de {metrics.totalInvoices}
              </p>
            </div>
            <div className="p-1.5 sm:p-2 lg:p-3 rounded-xl bg-green-500/20 flex-shrink-0">
              <CheckIcon className="h-3 w-3 sm:h-4 sm:w-4 lg:h-6 lg:w-6 text-green-600 dark:text-green-300" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Suscripciones Activas */}
      <Card className="bg-gradient-to-br from-orange-50 to-orange-100 dark:from-orange-950/50 dark:to-orange-900/50 border border-orange-200 dark:border-orange-800 shadow-lg rounded-2xl">
        <CardContent className="p-2.5 sm:p-3 lg:p-6">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-[10px] sm:text-xs lg:text-sm font-medium text-orange-700 dark:text-orange-200 leading-tight">
                Suscripciones Activas
              </p>
              <p className="text-sm sm:text-base lg:text-2xl xl:text-3xl font-bold text-orange-900 dark:text-orange-100 leading-tight">
                {metrics.activeSubscriptions}
              </p>
            </div>
            <div className="p-1.5 sm:p-2 lg:p-3 rounded-xl bg-orange-500/20 flex-shrink-0">
              <CreditCardIcon className="h-3 w-3 sm:h-4 sm:w-4 lg:h-6 lg:w-6 text-orange-600 dark:text-orange-300" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Segunda fila - Métricas adicionales */}
      {/* Dinero Pendiente */}
      <Card className="bg-gradient-to-br from-yellow-50 to-yellow-100 dark:from-yellow-950/50 dark:to-yellow-900/50 border border-yellow-200 dark:border-yellow-800 shadow-lg rounded-2xl">
        <CardContent className="p-2.5 sm:p-3 lg:p-6">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-[10px] sm:text-xs lg:text-sm font-medium text-yellow-700 dark:text-yellow-200 leading-tight">
                Dinero Pendiente
              </p>
              <p className="text-sm sm:text-base lg:text-2xl xl:text-3xl font-bold text-yellow-900 dark:text-yellow-100 leading-tight break-all">
                {formatCurrency(metrics.pendingAmount)}
              </p>
              <p className="text-[9px] sm:text-xs text-yellow-600 dark:text-yellow-300 leading-tight">
                {metrics.pendingInvoices} facturas
              </p>
            </div>
            <div className="p-1.5 sm:p-2 lg:p-3 rounded-xl bg-yellow-500/20 flex-shrink-0">
              <ClockIcon className="h-3 w-3 sm:h-4 sm:w-4 lg:h-6 lg:w-6 text-yellow-600 dark:text-yellow-300" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Facturas Vencidas */}
      <Card className="bg-gradient-to-br from-red-50 to-red-100 dark:from-red-950/50 dark:to-red-900/50 border border-red-200 dark:border-red-800 shadow-lg rounded-2xl">
        <CardContent className="p-2.5 sm:p-3 lg:p-6">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-[10px] sm:text-xs lg:text-sm font-medium text-red-700 dark:text-red-200 leading-tight">
                Facturas Vencidas
              </p>
              <p className="text-sm sm:text-base lg:text-2xl xl:text-3xl font-bold text-red-900 dark:text-red-100 leading-tight">
                {metrics.overdueInvoices}
              </p>
              <p className="text-[9px] sm:text-xs text-red-600 dark:text-red-300 leading-tight">
                {formatCurrency(metrics.overdueAmount)}
              </p>
            </div>
            <div className="p-1.5 sm:p-2 lg:p-3 rounded-xl bg-red-500/20 flex-shrink-0">
              <AlertTriangleIcon className="h-3 w-3 sm:h-4 sm:w-4 lg:h-6 lg:w-6 text-red-600 dark:text-red-300" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Empresas Facturables */}
      {metrics.invoiceableCompanies !== undefined && (
        <Card className="bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-950/50 dark:to-purple-900/50 border border-purple-200 dark:border-purple-800 shadow-lg rounded-2xl">
          <CardContent className="p-2.5 sm:p-3 lg:p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-[10px] sm:text-xs lg:text-sm font-medium text-purple-700 dark:text-purple-200 leading-tight">
                  Empresas Facturables
                </p>
                <p className="text-sm sm:text-base lg:text-2xl xl:text-3xl font-bold text-purple-900 dark:text-purple-100 leading-tight">
                  {metrics.invoiceableCompanies}
                </p>
                <p className="text-[9px] sm:text-xs text-purple-600 dark:text-purple-300 leading-tight">
                  de {metrics.totalCompanies || 0}
                </p>
              </div>
              <div className="p-1.5 sm:p-2 lg:p-3 rounded-xl bg-purple-500/20 flex-shrink-0">
                <BuildingIcon className="h-3 w-3 sm:h-4 sm:w-4 lg:h-6 lg:w-6 text-purple-600 dark:text-purple-300" />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Empresas en Prueba */}
      {metrics.trialCompanies !== undefined && (
        <Card className="bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-950/50 dark:to-gray-900/50 border border-gray-200 dark:border-gray-800 shadow-lg rounded-2xl">
          <CardContent className="p-2.5 sm:p-3 lg:p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-[10px] sm:text-xs lg:text-sm font-medium text-gray-700 dark:text-gray-200 leading-tight">
                  Empresas en Prueba
                </p>
                <p className="text-sm sm:text-base lg:text-2xl xl:text-3xl font-bold text-gray-900 dark:text-gray-100 leading-tight">
                  {metrics.trialCompanies}
                </p>
                <p className="text-[9px] sm:text-xs text-gray-600 dark:text-gray-300 leading-tight">No facturables</p>
              </div>
              <div className="p-1.5 sm:p-2 lg:p-3 rounded-xl bg-gray-500/20 flex-shrink-0">
                <UsersIcon className="h-3 w-3 sm:h-4 sm:w-4 lg:h-6 lg:w-6 text-gray-600 dark:text-gray-300" />
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
