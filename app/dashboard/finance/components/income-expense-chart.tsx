"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart"
import { Bar, BarChart, XAxis, YAxis, ResponsiveContainer } from "recharts"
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
        <CardHeader>
          <CardTitle>Ingresos vs Gastos</CardTitle>
          <CardDescription>Comparación mensual</CardDescription>
        </CardHeader>
        <CardContent className="flex h-[300px] items-center justify-center">
          <p className="text-muted-foreground">No hay datos para mostrar</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Ingresos vs Gastos</CardTitle>
        <CardDescription>Comparación mensual</CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 20, right: 20, left: 20, bottom: 20 }}>
              <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
              <YAxis
                tickLine={false}
                axisLine={false}
                tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`}
                tick={{ fontSize: 12 }}
              />
              <ChartTooltip
                content={<ChartTooltipContent formatter={(value) => `$${Number(value).toLocaleString("es-CL")}`} />}
              />
              <Bar dataKey="ingresos" fill="var(--color-ingresos)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="gastos" fill="var(--color-gastos)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}
