"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart"
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, XAxis, YAxis } from "recharts"
import type { MonthlyData } from "@/types/financial"

interface RevenueTrendChartProps {
  incomeData: MonthlyData[]
  expenseData: MonthlyData[]
  forecastAmount: number
  forecastAvailable: boolean
}

const chartConfig = {
  ingresos: { label: "Ingresos", color: "hsl(142, 76%, 36%)" },
  gastos: { label: "Gastos", color: "hsl(0, 84%, 60%)" },
  utilidad: { label: "Utilidad", color: "hsl(217, 91%, 60%)" },
  proyeccion: { label: "Proyección", color: "hsl(262, 83%, 68%)" },
}

export function RevenueTrendChart({ incomeData, expenseData, forecastAmount, forecastAvailable }: RevenueTrendChartProps) {
  const allMonths = new Set([...incomeData.map((d) => d.month), ...expenseData.map((d) => d.month)])
  const sortedMonths = Array.from(allMonths).sort()

  const chartData: Record<string, string | number | null>[] = sortedMonths.map((month) => {
    const income = incomeData.find((d) => d.month === month)
    const expense = expenseData.find((d) => d.month === month)
    const ingresos = income?.amount || 0
    const gastos = expense?.amount || 0
    return {
      month: (income?.monthName || expense?.monthName || month).slice(0, 3),
      ingresos,
      gastos,
      utilidad: ingresos - gastos,
      proyeccion: null,
    }
  })

  if (forecastAvailable) {
    const now = new Date()
    const nextMonthName = new Date(now.getFullYear(), now.getMonth() + 1, 1).toLocaleDateString("es-CL", {
      month: "short",
    })
    chartData.push({
      month: nextMonthName.charAt(0).toUpperCase() + nextMonthName.slice(1).replace(".", ""),
      ingresos: 0,
      gastos: 0,
      utilidad: 0,
      proyeccion: forecastAmount,
    })
  }

  if (chartData.length === 0) {
    return (
      <Card className="min-w-0 lg:col-span-2">
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="text-base sm:text-lg">Tendencia Financiera</CardTitle>
          <CardDescription className="text-xs sm:text-sm">Ingresos, gastos y utilidad mensual</CardDescription>
        </CardHeader>
        <CardContent className="flex h-[240px] items-center justify-center p-4 sm:h-[320px]">
          <p className="text-sm text-muted-foreground">No hay datos para mostrar</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="min-w-0 lg:col-span-2">
      <CardHeader className="p-4 sm:p-6">
        <CardTitle className="text-base sm:text-lg">Tendencia Financiera</CardTitle>
        <CardDescription className="text-xs sm:text-sm">
          Ingresos, gastos y utilidad mensual{forecastAvailable ? " · incluye proyección del próximo mes" : ""}
        </CardDescription>
      </CardHeader>
      <CardContent className="p-2 sm:p-6">
        <ChartContainer config={chartConfig} className="h-[240px] w-full sm:h-[320px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 10 }} interval={0} />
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
              <Bar dataKey="proyeccion" fill="var(--color-proyeccion)" radius={[4, 4, 0, 0]} fillOpacity={0.55} />
              <Line type="monotone" dataKey="utilidad" stroke="var(--color-utilidad)" strokeWidth={2} dot={{ r: 3 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}
