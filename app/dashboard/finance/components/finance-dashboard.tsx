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
    <div className="space-y-4 md:space-y-6">
      <div className="flex flex-col gap-3">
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

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExport}
            disabled={isExporting}
            className="flex-1 sm:flex-none bg-transparent"
          >
            {isExporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
            <span className="hidden xs:inline">Exportar</span> CSV
          </Button>
          <Button variant="outline" size="sm" asChild className="flex-1 sm:flex-none bg-transparent">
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

      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1 md:pb-2">
            <CardTitle className="text-xs font-medium md:text-sm">Ingresos</CardTitle>
            <ArrowUpRight className="h-3 w-3 text-green-600 md:h-4 md:w-4" />
          </CardHeader>
          <CardContent className="pt-0">
            <div className="text-lg font-bold md:text-2xl">${summary.totalIncome.toLocaleString("es-CL")}</div>
            <p className="hidden text-xs text-muted-foreground sm:block">
              ${summary.pendingIncome.toLocaleString("es-CL")} pendiente
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1 md:pb-2">
            <CardTitle className="text-xs font-medium md:text-sm">Gastos</CardTitle>
            <ArrowDownRight className="h-3 w-3 text-red-600 md:h-4 md:w-4" />
          </CardHeader>
          <CardContent className="pt-0">
            <div className="text-lg font-bold md:text-2xl">${summary.totalExpenses.toLocaleString("es-CL")}</div>
            <p className="hidden text-xs text-muted-foreground sm:block">
              ${summary.unpaidExpenses.toLocaleString("es-CL")} por pagar
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1 md:pb-2">
            <CardTitle className="text-xs font-medium md:text-sm">Utilidad</CardTitle>
            {summary.netProfit >= 0 ? (
              <TrendingUp className="h-3 w-3 text-green-600 md:h-4 md:w-4" />
            ) : (
              <TrendingDown className="h-3 w-3 text-red-600 md:h-4 md:w-4" />
            )}
          </CardHeader>
          <CardContent className="pt-0">
            <div className={`text-lg font-bold md:text-2xl ${profitColor}`}>
              ${Math.abs(summary.netProfit).toLocaleString("es-CL")}
            </div>
            <p className="hidden text-xs text-muted-foreground sm:block">Margen: {summary.profitMargin.toFixed(1)}%</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1 md:pb-2">
            <CardTitle className="text-xs font-medium md:text-sm">Vencido</CardTitle>
            <Wallet className="h-3 w-3 text-amber-600 md:h-4 md:w-4" />
          </CardHeader>
          <CardContent className="pt-0">
            <div className="text-lg font-bold text-amber-600 md:text-2xl">
              ${summary.overdueIncome.toLocaleString("es-CL")}
            </div>
            <p className="hidden text-xs text-muted-foreground sm:block">Requiere atención</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger
            value="overview"
            className="flex items-center justify-center gap-1 px-2 text-xs sm:gap-2 sm:text-sm"
          >
            <BarChart3 className="h-3 w-3 sm:h-4 sm:w-4" />
            <span className="hidden sm:inline">Resumen</span>
          </TabsTrigger>
          <TabsTrigger
            value="categories"
            className="flex items-center justify-center gap-1 px-2 text-xs sm:gap-2 sm:text-sm"
          >
            <PieChart className="h-3 w-3 sm:h-4 sm:w-4" />
            <span className="hidden sm:inline">Categorías</span>
          </TabsTrigger>
          <TabsTrigger
            value="clients"
            className="flex items-center justify-center gap-1 px-2 text-xs sm:gap-2 sm:text-sm"
          >
            <DollarSign className="h-3 w-3 sm:h-4 sm:w-4" />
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
