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
    <div className="space-y-4 md:space-y-6">
      <div className="flex flex-col gap-3 print:hidden sm:flex-row sm:items-center sm:justify-between">
        <Button variant="outline" size="sm" asChild>
          <Link href="/dashboard/finance">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Volver
          </Link>
        </Button>

        <div className="flex gap-2">
          <Select value={dateRange} onValueChange={(v) => handleDateRangeChange(v as DateRange)}>
            <SelectTrigger className="w-full sm:w-[160px]">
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
            <Printer className="mr-2 h-4 w-4" />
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
      <div ref={reportRef} className="space-y-4 md:space-y-6 print:p-8">
        {/* Header */}
        <Card className="print:border-0 print:shadow-none">
          <CardHeader className="text-center pb-2 md:pb-4">
            <CardTitle className="text-xl md:text-2xl">Reporte Financiero</CardTitle>
            <CardDescription className="text-sm md:text-lg">{report.period.label}</CardDescription>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2 md:pb-4">
            <CardTitle className="text-base md:text-lg">Resumen Ejecutivo</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4 md:gap-6 lg:grid-cols-4">
              <div className="text-center">
                <p className="text-xs text-muted-foreground md:text-sm">Ingresos</p>
                <p className="text-lg font-bold text-green-600 md:text-2xl">
                  ${report.summary.totalIncome.toLocaleString("es-CL")}
                </p>
              </div>
              <div className="text-center">
                <p className="text-xs text-muted-foreground md:text-sm">Gastos</p>
                <p className="text-lg font-bold text-red-600 md:text-2xl">
                  ${report.summary.totalExpenses.toLocaleString("es-CL")}
                </p>
              </div>
              <div className="text-center">
                <p className="text-xs text-muted-foreground md:text-sm">Utilidad</p>
                <p
                  className={`text-lg font-bold md:text-2xl ${report.summary.netProfit >= 0 ? "text-green-600" : "text-red-600"}`}
                >
                  ${Math.abs(report.summary.netProfit).toLocaleString("es-CL")}
                </p>
              </div>
              <div className="text-center">
                <p className="text-xs text-muted-foreground md:text-sm">Margen</p>
                <p className="text-lg font-bold md:text-2xl">{report.summary.profitMargin.toFixed(1)}%</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2 md:pb-4">
            <CardTitle className="text-base md:text-lg">Detalle de Ingresos</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-2 md:gap-4">
              <div className="rounded-lg bg-green-50 p-2 text-center dark:bg-green-900/20 md:p-4">
                <p className="text-[10px] text-muted-foreground md:text-sm">Cobrado</p>
                <p className="text-sm font-bold text-green-600 md:text-xl">
                  ${report.incomeDetails.paid.toLocaleString("es-CL")}
                </p>
              </div>
              <div className="rounded-lg bg-amber-50 p-2 text-center dark:bg-amber-900/20 md:p-4">
                <p className="text-[10px] text-muted-foreground md:text-sm">Pendiente</p>
                <p className="text-sm font-bold text-amber-600 md:text-xl">
                  ${report.incomeDetails.pending.toLocaleString("es-CL")}
                </p>
              </div>
              <div className="rounded-lg bg-red-50 p-2 text-center dark:bg-red-900/20 md:p-4">
                <p className="text-[10px] text-muted-foreground md:text-sm">Vencido</p>
                <p className="text-sm font-bold text-red-600 md:text-xl">
                  ${report.incomeDetails.overdue.toLocaleString("es-CL")}
                </p>
              </div>
            </div>

            <Separator />

            <div>
              <h4 className="mb-2 text-sm font-medium md:mb-3">Ingresos por Cliente</h4>
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="min-w-[120px]">Cliente</TableHead>
                      <TableHead className="text-right">Serv.</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead className="hidden text-right sm:table-cell">Cobrado</TableHead>
                      <TableHead className="hidden text-right sm:table-cell">Pendiente</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {report.incomeDetails.byClient.slice(0, 10).map((client) => (
                      <TableRow key={client.clientId}>
                        <TableCell className="text-xs font-medium md:text-sm">{client.clientName}</TableCell>
                        <TableCell className="text-right text-xs md:text-sm">{client.servicesCount}</TableCell>
                        <TableCell className="text-right font-mono text-xs md:text-sm">
                          ${client.totalIncome.toLocaleString("es-CL")}
                        </TableCell>
                        <TableCell className="hidden text-right font-mono text-xs text-green-600 sm:table-cell md:text-sm">
                          ${client.paidIncome.toLocaleString("es-CL")}
                        </TableCell>
                        <TableCell className="hidden text-right font-mono text-xs text-amber-600 sm:table-cell md:text-sm">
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

        <Card>
          <CardHeader className="pb-2 md:pb-4">
            <CardTitle className="text-base md:text-lg">Detalle de Gastos</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-2 md:gap-4">
              <div className="rounded-lg bg-green-50 p-2 text-center dark:bg-green-900/20 md:p-4">
                <p className="text-[10px] text-muted-foreground md:text-sm">Pagado</p>
                <p className="text-sm font-bold text-green-600 md:text-xl">
                  ${report.expenseDetails.paid.toLocaleString("es-CL")}
                </p>
              </div>
              <div className="rounded-lg bg-amber-50 p-2 text-center dark:bg-amber-900/20 md:p-4">
                <p className="text-[10px] text-muted-foreground md:text-sm">Por Pagar</p>
                <p className="text-sm font-bold text-amber-600 md:text-xl">
                  ${report.expenseDetails.pending.toLocaleString("es-CL")}
                </p>
              </div>
            </div>

            <Separator />

            <div>
              <h4 className="mb-2 text-sm font-medium md:mb-3">Gastos por Categoría</h4>
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="min-w-[100px]">Categoría</TableHead>
                      <TableHead className="text-right">Cant.</TableHead>
                      <TableHead className="text-right">Monto</TableHead>
                      <TableHead className="text-right">%</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {report.expenseDetails.byCategory.map((category) => (
                      <TableRow key={category.category}>
                        <TableCell className="text-xs font-medium md:text-sm">{category.categoryName}</TableCell>
                        <TableCell className="text-right text-xs md:text-sm">{category.count}</TableCell>
                        <TableCell className="text-right font-mono text-xs md:text-sm">
                          ${category.totalAmount.toLocaleString("es-CL")}
                        </TableCell>
                        <TableCell className="text-right text-xs md:text-sm">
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

        <Card>
          <CardHeader className="pb-2 md:pb-4">
            <CardTitle className="text-base md:text-lg">Flujo de Caja</CardTitle>
            <CardDescription className="text-xs md:text-sm">Movimientos efectivos del período</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 md:space-y-4">
              <div className="flex items-center justify-between rounded-lg bg-green-50 p-3 dark:bg-green-900/20 md:p-4">
                <span className="text-sm font-medium">Entradas</span>
                <span className="font-mono text-base font-bold text-green-600 md:text-xl">
                  +${report.cashFlow.inflows.toLocaleString("es-CL")}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-red-50 p-3 dark:bg-red-900/20 md:p-4">
                <span className="text-sm font-medium">Salidas</span>
                <span className="font-mono text-base font-bold text-red-600 md:text-xl">
                  -${report.cashFlow.outflows.toLocaleString("es-CL")}
                </span>
              </div>
              <Separator />
              <div className="flex items-center justify-between rounded-lg bg-primary/10 p-3 md:p-4">
                <span className="text-sm font-medium">Flujo Neto</span>
                <span
                  className={`font-mono text-lg font-bold md:text-2xl ${
                    report.cashFlow.netCashFlow >= 0 ? "text-green-600" : "text-red-600"
                  }`}
                >
                  ${Math.abs(report.cashFlow.netCashFlow).toLocaleString("es-CL")}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Footer */}
        <div className="text-center text-xs text-muted-foreground print:mt-8 md:text-sm">
          <p>
            Reporte generado el {new Date().toLocaleDateString("es-CL")} a las {new Date().toLocaleTimeString("es-CL")}
          </p>
          <p className="mt-1">VeriPest - Sistema de Gestión de Control de Plagas</p>
        </div>
      </div>
    </div>
  )
}
