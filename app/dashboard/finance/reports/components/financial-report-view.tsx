"use client"

import { useState, useTransition, useRef } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Separator } from "@/components/ui/separator"
import { Loader2, Printer, ArrowLeft } from "lucide-react"
import type { FinancialReport, DateRange } from "@/types/financial"
import { generateFinancialReport } from "@/actions/financial"
import Link from "next/link"

interface FinancialReportViewProps {
  initialReport: FinancialReport | null | undefined
}

export function FinancialReportView({ initialReport }: FinancialReportViewProps) {
  const [report, setReport] = useState<FinancialReport | null>(initialReport || null)
  const [dateRange, setDateRange] = useState<DateRange>("month")
  const [isPending, startTransition] = useTransition()
  const reportRef = useRef<HTMLDivElement>(null)

  const handleDateRangeChange = (range: DateRange) => {
    setDateRange(range)
    startTransition(async () => {
      const result = await generateFinancialReport({ range })
      if (result.success && result.data) {
        setReport(result.data)
      }
    })
  }

  const handlePrint = () => {
    window.print()
  }

  if (!report) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-wrap items-center gap-2 print:hidden sm:gap-4">
        <Button variant="outline" size="sm" asChild>
          <Link href="/dashboard/finance">
            <ArrowLeft className="h-4 w-4 sm:mr-2" />
            <span className="hidden sm:inline">Volver</span>
          </Link>
        </Button>

        <div className="flex flex-1 justify-end gap-2">
          <Select value={dateRange} onValueChange={(v) => handleDateRangeChange(v as DateRange)}>
            <SelectTrigger className="w-[130px] sm:w-[180px]">
              <SelectValue placeholder="Período" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="week">Última semana</SelectItem>
              <SelectItem value="month">Este mes</SelectItem>
              <SelectItem value="quarter">Este trimestre</SelectItem>
              <SelectItem value="year">Este año</SelectItem>
            </SelectContent>
          </Select>

          <Button variant="outline" size="sm" onClick={handlePrint}>
            <Printer className="h-4 w-4 sm:mr-2" />
            <span className="hidden sm:inline">Imprimir</span>
          </Button>
        </div>
      </div>

      {isPending && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/50">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      )}

      {/* Report Content */}
      <div ref={reportRef} className="space-y-4 sm:space-y-6 print:p-8">
        {/* Header */}
        <Card className="print:border-0 print:shadow-none">
          <CardHeader className="p-4 text-center sm:p-6">
            <CardTitle className="text-xl sm:text-2xl">Reporte Financiero</CardTitle>
            <CardDescription className="text-sm sm:text-lg">{report.period.label}</CardDescription>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="p-4 sm:p-6">
            <CardTitle className="text-base sm:text-lg">Resumen Ejecutivo</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
            <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
              <div className="text-center">
                <p className="text-xs text-muted-foreground sm:text-sm">Ingresos Totales</p>
                <p className="text-lg font-bold text-green-600 sm:text-2xl">
                  ${report.summary.totalIncome.toLocaleString("es-CL")}
                </p>
              </div>
              <div className="text-center">
                <p className="text-xs text-muted-foreground sm:text-sm">Gastos Totales</p>
                <p className="text-lg font-bold text-red-600 sm:text-2xl">
                  ${report.summary.totalExpenses.toLocaleString("es-CL")}
                </p>
              </div>
              <div className="text-center">
                <p className="text-xs text-muted-foreground sm:text-sm">Utilidad Neta</p>
                <p
                  className={`text-lg font-bold sm:text-2xl ${report.summary.netProfit >= 0 ? "text-green-600" : "text-red-600"}`}
                >
                  {report.summary.netProfit < 0 ? "-" : ""}${Math.abs(report.summary.netProfit).toLocaleString("es-CL")}
                </p>
              </div>
              <div className="text-center">
                <p className="text-xs text-muted-foreground sm:text-sm">Margen</p>
                <p className="text-lg font-bold sm:text-2xl">{report.summary.profitMargin.toFixed(1)}%</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Income Details */}
        <Card>
          <CardHeader className="p-4 sm:p-6">
            <CardTitle className="text-base sm:text-lg">Detalle de Ingresos</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 p-4 pt-0 sm:p-6 sm:pt-0">
            <div className="grid grid-cols-3 gap-2 sm:gap-4">
              <div className="rounded-lg bg-green-50 p-2 dark:bg-green-900/20 sm:p-4">
                <p className="text-[10px] text-muted-foreground sm:text-sm">Cobrado</p>
                <p className="text-sm font-bold text-green-600 sm:text-xl">
                  ${report.incomeDetails.paid.toLocaleString("es-CL")}
                </p>
              </div>
              <div className="rounded-lg bg-amber-50 p-2 dark:bg-amber-900/20 sm:p-4">
                <p className="text-[10px] text-muted-foreground sm:text-sm">Pendiente</p>
                <p className="text-sm font-bold text-amber-600 sm:text-xl">
                  ${report.incomeDetails.pending.toLocaleString("es-CL")}
                </p>
              </div>
              <div className="rounded-lg bg-red-50 p-2 dark:bg-red-900/20 sm:p-4">
                <p className="text-[10px] text-muted-foreground sm:text-sm">Vencido</p>
                <p className="text-sm font-bold text-red-600 sm:text-xl">
                  ${report.incomeDetails.overdue.toLocaleString("es-CL")}
                </p>
              </div>
            </div>

            <Separator />

            <div>
              <h4 className="mb-3 text-sm font-medium sm:text-base">Ingresos por Cliente</h4>
              <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="min-w-[120px] text-xs sm:text-sm">Cliente</TableHead>
                      <TableHead className="text-right text-xs sm:text-sm">Serv.</TableHead>
                      <TableHead className="text-right text-xs sm:text-sm">Total</TableHead>
                      <TableHead className="hidden text-right text-xs sm:table-cell sm:text-sm">Cobrado</TableHead>
                      <TableHead className="hidden text-right text-xs sm:table-cell sm:text-sm">Pendiente</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {report.incomeDetails.byClient.slice(0, 10).map((client) => (
                      <TableRow key={client.clientId}>
                        <TableCell className="text-xs font-medium sm:text-sm">{client.clientName}</TableCell>
                        <TableCell className="text-right text-xs sm:text-sm">{client.servicesCount}</TableCell>
                        <TableCell className="text-right font-mono text-xs sm:text-sm">
                          ${client.totalIncome.toLocaleString("es-CL")}
                        </TableCell>
                        <TableCell className="hidden text-right font-mono text-xs text-green-600 sm:table-cell sm:text-sm">
                          ${client.paidIncome.toLocaleString("es-CL")}
                        </TableCell>
                        <TableCell className="hidden text-right font-mono text-xs text-amber-600 sm:table-cell sm:text-sm">
                          ${client.pendingIncome.toLocaleString("es-CL")}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Expense Details */}
        <Card>
          <CardHeader className="p-4 sm:p-6">
            <CardTitle className="text-base sm:text-lg">Detalle de Gastos</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 p-4 pt-0 sm:p-6 sm:pt-0">
            <div className="grid grid-cols-2 gap-2 sm:gap-4">
              <div className="rounded-lg bg-green-50 p-2 dark:bg-green-900/20 sm:p-4">
                <p className="text-[10px] text-muted-foreground sm:text-sm">Pagado</p>
                <p className="text-sm font-bold text-green-600 sm:text-xl">
                  ${report.expenseDetails.paid.toLocaleString("es-CL")}
                </p>
              </div>
              <div className="rounded-lg bg-amber-50 p-2 dark:bg-amber-900/20 sm:p-4">
                <p className="text-[10px] text-muted-foreground sm:text-sm">Por Pagar</p>
                <p className="text-sm font-bold text-amber-600 sm:text-xl">
                  ${report.expenseDetails.pending.toLocaleString("es-CL")}
                </p>
              </div>
            </div>

            <Separator />

            <div>
              <h4 className="mb-3 text-sm font-medium sm:text-base">Gastos por Categoría</h4>
              <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="min-w-[100px] text-xs sm:text-sm">Categoría</TableHead>
                      <TableHead className="text-right text-xs sm:text-sm">Cant.</TableHead>
                      <TableHead className="text-right text-xs sm:text-sm">Monto</TableHead>
                      <TableHead className="text-right text-xs sm:text-sm">%</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {report.expenseDetails.byCategory.map((category) => (
                      <TableRow key={category.category}>
                        <TableCell className="text-xs font-medium sm:text-sm">{category.categoryName}</TableCell>
                        <TableCell className="text-right text-xs sm:text-sm">{category.count}</TableCell>
                        <TableCell className="text-right font-mono text-xs sm:text-sm">
                          ${category.totalAmount.toLocaleString("es-CL")}
                        </TableCell>
                        <TableCell className="text-right text-xs sm:text-sm">
                          {category.percentage.toFixed(1)}%
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Cash Flow */}
        <Card>
          <CardHeader className="p-4 sm:p-6">
            <CardTitle className="text-base sm:text-lg">Flujo de Caja</CardTitle>
            <CardDescription className="text-xs sm:text-sm">Movimientos efectivos del período</CardDescription>
          </CardHeader>
          <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
            <div className="space-y-2 sm:space-y-4">
              <div className="flex items-center justify-between rounded-lg bg-green-50 p-3 dark:bg-green-900/20 sm:p-4">
                <span className="text-sm font-medium sm:text-base">Entradas</span>
                <span className="font-mono text-base font-bold text-green-600 sm:text-xl">
                  +${report.cashFlow.inflows.toLocaleString("es-CL")}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-red-50 p-3 dark:bg-red-900/20 sm:p-4">
                <span className="text-sm font-medium sm:text-base">Salidas</span>
                <span className="font-mono text-base font-bold text-red-600 sm:text-xl">
                  -${report.cashFlow.outflows.toLocaleString("es-CL")}
                </span>
              </div>
              <Separator />
              <div className="flex items-center justify-between rounded-lg bg-primary/10 p-3 sm:p-4">
                <span className="text-sm font-medium sm:text-base">Flujo Neto</span>
                <span
                  className={`font-mono text-lg font-bold sm:text-2xl ${
                    report.cashFlow.netCashFlow >= 0 ? "text-green-600" : "text-red-600"
                  }`}
                >
                  {report.cashFlow.netCashFlow < 0 ? "-" : ""}${Math.abs(report.cashFlow.netCashFlow).toLocaleString("es-CL")}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Footer */}
        <div className="text-center text-xs text-muted-foreground print:mt-8 sm:text-sm">
          <p>
            Reporte generado el {new Date().toLocaleDateString("es-CL")} a las {new Date().toLocaleTimeString("es-CL")}
          </p>
          <p className="mt-1">VeriPest - Sistema de Gestión de Control de Plagas</p>
        </div>
      </div>
    </div>
  )
}
