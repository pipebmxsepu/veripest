"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart"
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, XAxis, YAxis } from "recharts"
import type { TechnicianServiceStats } from "@/actions/dashboard-analytics"

interface TechnicianPerformanceChartProps {
  data: TechnicianServiceStats[]
}

const chartConfig = {
  completed: { label: "Finalizados", color: "hsl(142, 76%, 36%)" },
  inProgress: { label: "En curso / por validar", color: "hsl(38, 92%, 50%)" },
  scheduled: { label: "Planificados", color: "hsl(217, 91%, 60%)" },
}

export function TechnicianPerformanceChart({ data }: TechnicianPerformanceChartProps) {
  if (data.length === 0) {
    return (
      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="text-base sm:text-lg">Desempeño por Técnico</CardTitle>
          <CardDescription className="text-xs sm:text-sm">Servicios asignados</CardDescription>
        </CardHeader>
        <CardContent className="flex h-[200px] items-center justify-center p-4 sm:h-[300px]">
          <p className="text-sm text-muted-foreground">No hay servicios asignados a técnicos</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="p-4 sm:p-6">
        <CardTitle className="text-base sm:text-lg">Desempeño por Técnico</CardTitle>
        <CardDescription className="text-xs sm:text-sm">Servicios asignados por estado</CardDescription>
      </CardHeader>
      <CardContent className="p-2 sm:p-6">
        <ChartContainer config={chartConfig} className="h-[220px] w-full sm:h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} layout="vertical" margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <CartesianGrid horizontal={false} strokeDasharray="3 3" />
              <XAxis type="number" tickLine={false} axisLine={false} tick={{ fontSize: 10 }} allowDecimals={false} />
              <YAxis
                type="category"
                dataKey="technicianName"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11 }}
                width={80}
              />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar dataKey="completed" stackId="a" fill="var(--color-completed)" />
              <Bar dataKey="inProgress" stackId="a" fill="var(--color-inProgress)" />
              <Bar dataKey="scheduled" stackId="a" fill="var(--color-scheduled)" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}
