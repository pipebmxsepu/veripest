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
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <Button variant="outline" size="sm" asChild>
          <Link href="/dashboard/finance">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Volver
          </Link>
        </Button>

        <div className="flex gap-2">
          <Select value={dateRange} onValueChange={(v) => handleDateRangeChange(v as DateRange)}>
            <SelectTrigger className="w-[180px]">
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
            Imprimir
          </Button>
        </div>
      </div>

      {isPending && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/50">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      )}

      {/* Report Content */}
      <div ref={reportRef} className="space-y-6 print:p-8">
        {/* Header */}
        <Card className="print:border-0 print:shadow-none">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">Reporte Financiero</CardTitle>
            <CardDescription className="text-lg">{report.period.label}</CardDescription>
          </CardHeader>
        </Card>

        {/* Summary */}
        <Card>
          <CardHeader>
            <CardTitle>Resumen Ejecutivo</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              <div className="text-center">
                <p className="text-sm text-muted-foreground">Ingresos Totales</p>
                <p className="text-2xl font-bold text-green-600">
                  ${report.summary.totalIncome.toLocaleString("es-CL")}
                </p>
              </div>
              <div className="text-center">
                <p className="text-sm text-muted-foreground">Gastos Totales</p>
                <p className="text-2xl font-bold text-red-600">
                  ${report.summary.totalExpenses.toLocaleString("es-CL")}
                </p>
              </div>
              <div className="text-center">
                <p className="text-sm text-muted-foreground">Utilidad Neta</p>
                <p
                  className={`text-2xl font-bold ${report.summary.netProfit >= 0 ? "text-green-600" : "text-red-600"}`}
                >
                  ${Math.abs(report.summary.netProfit).toLocaleString("es-CL")}
                </p>
              </div>
              <div className="text-center">
                <p className="text-sm text-muted-foreground">Margen de Utilidad</p>
                <p className="text-2xl font-bold">{report.summary.profitMargin.toFixed(1)}%</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Income Details */}
        <Card>
          <CardHeader>
            <CardTitle>Detalle de Ingresos</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-lg bg-green-50 p-4 dark:bg-green-900/20">
                <p className="text-sm text-muted-foreground">Cobrado</p>
                <p className="text-xl font-bold text-green-600">${report.incomeDetails.paid.toLocaleString("es-CL")}</p>
              </div>
              <div className="rounded-lg bg-amber-50 p-4 dark:bg-amber-900/20">
                <p className="text-sm text-muted-foreground">Pendiente</p>
                <p className="text-xl font-bold text-amber-600">
                  ${report.incomeDetails.pending.toLocaleString("es-CL")}
                </p>
              </div>
              <div className="rounded-lg bg-red-50 p-4 dark:bg-red-900/20">
                <p className="text-sm text-muted-foreground">Vencido</p>
                <p className="text-xl font-bold text-red-600">
                  ${report.incomeDetails.overdue.toLocaleString("es-CL")}
                </p>
              </div>
            </div>

            <Separator />

            <div>
              <h4 className="mb-3 font-medium">Ingresos por Cliente</h4>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Cliente</TableHead>
                    <TableHead className="text-right">Servicios</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Cobrado</TableHead>
                    <TableHead className="text-right">Pendiente</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.incomeDetails.byClient.slice(0, 10).map((client) => (
                    <TableRow key={client.clientId}>
                      <TableCell className="font-medium">{client.clientName}</TableCell>
                      <TableCell className="text-right">{client.servicesCount}</TableCell>
                      <TableCell className="text-right font-mono">
                        ${client.totalIncome.toLocaleString("es-CL")}
                      </TableCell>
                      <TableCell className="text-right font-mono text-green-600">
                        ${client.paidIncome.toLocaleString("es-CL")}
                      </TableCell>
                      <TableCell className="text-right font-mono text-amber-600">
                        ${client.pendingIncome.toLocaleString("es-CL")}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        {/* Expense Details */}
        <Card>
          <CardHeader>
            <CardTitle>Detalle de Gastos</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg bg-green-50 p-4 dark:bg-green-900/20">
                <p className="text-sm text-muted-foreground">Pagado</p>
                <p className="text-xl font-bold text-green-600">
                  ${report.expenseDetails.paid.toLocaleString("es-CL")}
                </p>
              </div>
              <div className="rounded-lg bg-amber-50 p-4 dark:bg-amber-900/20">
                <p className="text-sm text-muted-foreground">Por Pagar</p>
                <p className="text-xl font-bold text-amber-600">
                  ${report.expenseDetails.pending.toLocaleString("es-CL")}
                </p>
              </div>
            </div>

            <Separator />

            <div>
              <h4 className="mb-3 font-medium">Gastos por Categoría</h4>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Categoría</TableHead>
                    <TableHead className="text-right">Cantidad</TableHead>
                    <TableHead className="text-right">Monto</TableHead>
                    <TableHead className="text-right">% del Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.expenseDetails.byCategory.map((category) => (
                    <TableRow key={category.category}>
                      <TableCell className="font-medium">{category.categoryName}</TableCell>
                      <TableCell className="text-right">{category.count}</TableCell>
                      <TableCell className="text-right font-mono">
                        ${category.totalAmount.toLocaleString("es-CL")}
                      </TableCell>
                      <TableCell className="text-right">{category.percentage.toFixed(1)}%</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        {/* Cash Flow */}
        <Card>
          <CardHeader>
            <CardTitle>Flujo de Caja</CardTitle>
            <CardDescription>Movimientos efectivos del período</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-lg bg-green-50 p-4 dark:bg-green-900/20">
                <span className="font-medium">Entradas de Efectivo</span>
                <span className="font-mono text-xl font-bold text-green-600">
                  +${report.cashFlow.inflows.toLocaleString("es-CL")}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-red-50 p-4 dark:bg-red-900/20">
                <span className="font-medium">Salidas de Efectivo</span>
                <span className="font-mono text-xl font-bold text-red-600">
                  -${report.cashFlow.outflows.toLocaleString("es-CL")}
                </span>
              </div>
              <Separator />
              <div className="flex items-center justify-between rounded-lg bg-primary/10 p-4">
                <span className="font-medium">Flujo Neto de Caja</span>
                <span
                  className={`font-mono text-2xl font-bold ${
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
        <div className="text-center text-sm text-muted-foreground print:mt-8">
          <p>
            Reporte generado el {new Date().toLocaleDateString("es-CL")} a las {new Date().toLocaleTimeString("es-CL")}
          </p>
          <p className="mt-1">VeriPest - Sistema de Gestión de Control de Plagas</p>
        </div>
      </div>
    </div>
  )
}
