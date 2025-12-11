"use client"

import { useState, useTransition } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  ArrowUpRight,
  ArrowDownRight,
  Wallet,
  PieChart,
  BarChart3,
  Download,
  FileText,
  Loader2,
} from "lucide-react"
import type { FinancialSummary, DateRange } from "@/types/financial"
import { getFinancialSummary, exportIncomeToCSV } from "@/actions/financial"
import { IncomeExpenseChart } from "./income-expense-chart"
import { CategoryBreakdown } from "./category-breakdown"
import { ClientRanking } from "./client-ranking"
import { CashFlowCard } from "./cash-flow-card"
import { useToast } from "@/hooks/use-toast"
import Link from "next/link"

interface FinanceDashboardProps {
  initialSummary: FinancialSummary | null | undefined
}

export function FinanceDashboard({ initialSummary }: FinanceDashboardProps) {
  const [summary, setSummary] = useState<FinancialSummary | null>(initialSummary || null)
  const [dateRange, setDateRange] = useState<DateRange>("month")
  const [isPending, startTransition] = useTransition()
  const [isExporting, setIsExporting] = useState(false)
  const { toast } = useToast()

  const handleDateRangeChange = (range: DateRange) => {
    setDateRange(range)
    startTransition(async () => {
      const result = await getFinancialSummary({ range })
      if (result.success && result.data) {
        setSummary(result.data)
      }
    })
  }

  const handleExport = async () => {
    setIsExporting(true)
    try {
      const result = await exportIncomeToCSV({ range: dateRange })
      if (result.success && result.data) {
        const blob = new Blob([result.data], { type: "text/csv;charset=utf-8;" })
        const url = URL.createObjectURL(blob)
        const link = document.createElement("a")
        link.href = url
        link.download = `ingresos-${dateRange}-${new Date().toISOString().split("T")[0]}.csv`
        link.click()
        URL.revokeObjectURL(url)
        toast({
          title: "Exportación exitosa",
          description: "El archivo CSV se ha descargado correctamente",
        })
      } else {
        throw new Error(result.error)
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Error al exportar",
        variant: "destructive",
      })
    } finally {
      setIsExporting(false)
    }
  }

  if (!summary) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  const profitColor = summary.netProfit >= 0 ? "text-green-600" : "text-red-600"
  const profitIcon = summary.netProfit >= 0 ? TrendingUp : TrendingDown

  return (
    <div className="space-y-6">
      {/* Header with filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Select value={dateRange} onValueChange={(v) => handleDateRangeChange(v as DateRange)}>
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue placeholder="Período" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="week">Última semana</SelectItem>
            <SelectItem value="month">Este mes</SelectItem>
            <SelectItem value="quarter">Este trimestre</SelectItem>
            <SelectItem value="year">Este año</SelectItem>
          </SelectContent>
        </Select>

        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleExport} disabled={isExporting}>
            {isExporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
            Exportar CSV
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href="/dashboard/finance/reports">
              <FileText className="mr-2 h-4 w-4" />
              Reportes
            </Link>
          </Button>
        </div>
      </div>

      {/* Loading overlay */}
      {isPending && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/50">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Ingresos Totales</CardTitle>
            <ArrowUpRight className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${summary.totalIncome.toLocaleString("es-CL")}</div>
            <p className="text-xs text-muted-foreground">${summary.pendingIncome.toLocaleString("es-CL")} pendiente</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Gastos Totales</CardTitle>
            <ArrowDownRight className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${summary.totalExpenses.toLocaleString("es-CL")}</div>
            <p className="text-xs text-muted-foreground">${summary.unpaidExpenses.toLocaleString("es-CL")} por pagar</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Utilidad Neta</CardTitle>
            {summary.netProfit >= 0 ? (
              <TrendingUp className="h-4 w-4 text-green-600" />
            ) : (
              <TrendingDown className="h-4 w-4 text-red-600" />
            )}
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${profitColor}`}>
              ${Math.abs(summary.netProfit).toLocaleString("es-CL")}
            </div>
            <p className="text-xs text-muted-foreground">Margen: {summary.profitMargin.toFixed(1)}%</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Cobranza Vencida</CardTitle>
            <Wallet className="h-4 w-4 text-amber-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">${summary.overdueIncome.toLocaleString("es-CL")}</div>
            <p className="text-xs text-muted-foreground">Requiere atención</p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Section */}
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="overview" className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4" />
            <span className="hidden sm:inline">Resumen</span>
          </TabsTrigger>
          <TabsTrigger value="categories" className="flex items-center gap-2">
            <PieChart className="h-4 w-4" />
            <span className="hidden sm:inline">Categorías</span>
          </TabsTrigger>
          <TabsTrigger value="clients" className="flex items-center gap-2">
            <DollarSign className="h-4 w-4" />
            <span className="hidden sm:inline">Clientes</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <IncomeExpenseChart incomeData={summary.incomeByMonth} expenseData={summary.expensesByMonth} />
            <CashFlowCard summary={summary} />
          </div>
        </TabsContent>

        <TabsContent value="categories" className="space-y-4">
          <CategoryBreakdown categories={summary.expensesByCategory} totalExpenses={summary.totalExpenses} />
        </TabsContent>

        <TabsContent value="clients" className="space-y-4">
          <ClientRanking clients={summary.incomeByClient} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
