"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart"
import { Bar, BarChart, XAxis, YAxis, ResponsiveContainer, Legend } from "recharts"
import type { MonthlyData } from "@/types/financial"

interface IncomeExpenseChartProps {
  incomeData: MonthlyData[]
  expenseData: MonthlyData[]
}

export function IncomeExpenseChart({ incomeData, expenseData }: IncomeExpenseChartProps) {
  // Merge income and expense data by month
  const allMonths = new Set([...incomeData.map((d) => d.month), ...expenseData.map((d) => d.month)])

  const chartData = Array.from(allMonths)
    .sort()
    .map((month) => {
      const income = incomeData.find((d) => d.month === month)
      const expense = expenseData.find((d) => d.month === month)
      return {
        month: income?.monthName || expense?.monthName || month,
        shortMonth: (income?.monthName || expense?.monthName || month).slice(0, 3),
        ingresos: income?.amount || 0,
        gastos: expense?.amount || 0,
      }
    })

  const chartConfig = {
    ingresos: {
      label: "Ingresos",
      color: "hsl(142, 76%, 36%)",
    },
    gastos: {
      label: "Gastos",
      color: "hsl(0, 84%, 60%)",
    },
  }

  if (chartData.length === 0) {
    return (
      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="text-base sm:text-lg">Ingresos vs Gastos</CardTitle>
          <CardDescription className="text-xs sm:text-sm">Comparación mensual</CardDescription>
        </CardHeader>
        <CardContent className="flex h-[200px] items-center justify-center p-4 sm:h-[300px]">
          <p className="text-sm text-muted-foreground">No hay datos para mostrar</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="p-4 sm:p-6">
        <CardTitle className="text-base sm:text-lg">Ingresos vs Gastos</CardTitle>
        <CardDescription className="text-xs sm:text-sm">Comparación mensual</CardDescription>
      </CardHeader>
      <CardContent className="p-2 sm:p-6">
        <ChartContainer config={chartConfig} className="h-[200px] w-full sm:h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
              <XAxis dataKey="shortMonth" tickLine={false} axisLine={false} tick={{ fontSize: 10 }} interval={0} />
              <YAxis
                tickLine={false}
                axisLine={false}
                tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`}
                tick={{ fontSize: 10 }}
                width={45}
              />
              <ChartTooltip
                content={<ChartTooltipContent formatter={(value) => `$${Number(value).toLocaleString("es-CL")}`} />}
              />
              <Legend wrapperStyle={{ fontSize: "10px", paddingTop: "10px" }} iconSize={8} />
              <Bar dataKey="ingresos" fill="var(--color-ingresos)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="gastos" fill="var(--color-gastos)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}
