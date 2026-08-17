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

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-wrap items-center gap-2 sm:gap-4">
        <Select value={dateRange} onValueChange={(v) => handleDateRangeChange(v as DateRange)}>
          <SelectTrigger className="w-[140px] sm:w-[180px]">
            <SelectValue placeholder="Período" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="week">Última semana</SelectItem>
            <SelectItem value="month">Este mes</SelectItem>
            <SelectItem value="quarter">Este trimestre</SelectItem>
            <SelectItem value="year">Este año</SelectItem>
          </SelectContent>
        </Select>

        <div className="flex flex-1 justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExport}
            disabled={isExporting}
            className="text-xs sm:text-sm bg-transparent"
          >
            {isExporting ? (
              <Loader2 className="h-4 w-4 animate-spin sm:mr-2" />
            ) : (
              <Download className="h-4 w-4 sm:mr-2" />
            )}
            <span className="hidden sm:inline">Exportar Ingresos</span>
          </Button>
          <Button variant="outline" size="sm" asChild className="text-xs sm:text-sm bg-transparent">
            <Link href="/dashboard/finance/reports">
              <FileText className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline">Reportes</span>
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

      <div className="grid grid-cols-2 gap-2 sm:gap-4 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3 pb-1 sm:p-6 sm:pb-2">
            <CardTitle className="text-xs font-medium sm:text-sm">Ingresos</CardTitle>
            <ArrowUpRight className="h-3 w-3 text-green-600 sm:h-4 sm:w-4" />
          </CardHeader>
          <CardContent className="p-3 pt-0 sm:p-6 sm:pt-0">
            <div className="text-lg font-bold sm:text-2xl">${summary.totalIncome.toLocaleString("es-CL")}</div>
            <p className="text-[10px] text-muted-foreground sm:text-xs">
              ${summary.pendingIncome.toLocaleString("es-CL")} pendiente
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3 pb-1 sm:p-6 sm:pb-2">
            <CardTitle className="text-xs font-medium sm:text-sm">Gastos</CardTitle>
            <ArrowDownRight className="h-3 w-3 text-red-600 sm:h-4 sm:w-4" />
          </CardHeader>
          <CardContent className="p-3 pt-0 sm:p-6 sm:pt-0">
            <div className="text-lg font-bold sm:text-2xl">${summary.totalExpenses.toLocaleString("es-CL")}</div>
            <p className="text-[10px] text-muted-foreground sm:text-xs">
              ${summary.unpaidExpenses.toLocaleString("es-CL")} por pagar
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3 pb-1 sm:p-6 sm:pb-2">
            <CardTitle className="text-xs font-medium sm:text-sm">Utilidad</CardTitle>
            {summary.netProfit >= 0 ? (
              <TrendingUp className="h-3 w-3 text-green-600 sm:h-4 sm:w-4" />
            ) : (
              <TrendingDown className="h-3 w-3 text-red-600 sm:h-4 sm:w-4" />
            )}
          </CardHeader>
          <CardContent className="p-3 pt-0 sm:p-6 sm:pt-0">
            <div className={`text-lg font-bold sm:text-2xl ${profitColor}`}>
              {summary.netProfit < 0 ? "-" : ""}${Math.abs(summary.netProfit).toLocaleString("es-CL")}
            </div>
            <p className="text-[10px] text-muted-foreground sm:text-xs">Margen: {summary.profitMargin.toFixed(1)}%</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3 pb-1 sm:p-6 sm:pb-2">
            <CardTitle className="text-xs font-medium sm:text-sm">Vencido</CardTitle>
            <Wallet className="h-3 w-3 text-amber-600 sm:h-4 sm:w-4" />
          </CardHeader>
          <CardContent className="p-3 pt-0 sm:p-6 sm:pt-0">
            <div className="text-lg font-bold text-amber-600 sm:text-2xl">
              ${summary.overdueIncome.toLocaleString("es-CL")}
            </div>
            <p className="text-[10px] text-muted-foreground sm:text-xs">Requiere atención</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="overview" className="gap-1 px-2 text-xs sm:gap-2 sm:px-4 sm:text-sm">
            <BarChart3 className="h-3 w-3 sm:h-4 sm:w-4" />
            <span className="hidden xs:inline sm:inline">Resumen</span>
          </TabsTrigger>
          <TabsTrigger value="categories" className="gap-1 px-2 text-xs sm:gap-2 sm:px-4 sm:text-sm">
            <PieChart className="h-3 w-3 sm:h-4 sm:w-4" />
            <span className="hidden xs:inline sm:inline">Categorías</span>
          </TabsTrigger>
          <TabsTrigger value="clients" className="gap-1 px-2 text-xs sm:gap-2 sm:px-4 sm:text-sm">
            <DollarSign className="h-3 w-3 sm:h-4 sm:w-4" />
            <span className="hidden xs:inline sm:inline">Clientes</span>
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
