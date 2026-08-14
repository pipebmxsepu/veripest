"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts"
import type { ServiceStatusCount } from "@/actions/dashboard-analytics"

interface ServiceStatusChartProps {
  data: ServiceStatusCount[]
}

export function ServiceStatusChart({ data }: ServiceStatusChartProps) {
  const total = data.reduce((sum, d) => sum + d.count, 0)

  if (data.length === 0) {
    return (
      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="text-base sm:text-lg">Servicios por Estado</CardTitle>
          <CardDescription className="text-xs sm:text-sm">Distribución actual</CardDescription>
        </CardHeader>
        <CardContent className="flex h-[200px] items-center justify-center p-4 sm:h-[300px]">
          <p className="text-sm text-muted-foreground">No hay servicios registrados</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="p-4 sm:p-6">
        <CardTitle className="text-base sm:text-lg">Servicios por Estado</CardTitle>
        <CardDescription className="text-xs sm:text-sm">{total} servicios en total</CardDescription>
      </CardHeader>
      <CardContent className="p-2 sm:p-6">
        <div className="flex flex-col items-center gap-4 sm:flex-row">
          <div className="h-[180px] w-full shrink-0 sm:h-[220px] sm:w-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  cx="50%"
                  cy="50%"
                  innerRadius="55%"
                  outerRadius="85%"
                  paddingAngle={2}
                  dataKey="count"
                  nameKey="label"
                >
                  {data.map((entry) => (
                    <Cell key={entry.status} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: any, name: any) => [`${value} servicios`, name]}
                  contentStyle={{ fontSize: 12, borderRadius: 8 }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            {data.map((entry) => (
              <div key={entry.status} className="flex items-center justify-between text-sm">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: entry.color }} />
                  <span className="truncate">{entry.label}</span>
                </div>
                <span className="font-semibold tabular-nums">{entry.count}</span>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
