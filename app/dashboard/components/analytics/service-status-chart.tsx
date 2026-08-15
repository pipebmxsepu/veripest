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
      <CardContent className="p-3 sm:p-6">
        {/* Antes el layout pasaba a fila desde sm (640px), pero esta tarjeta
            vive en una columna de 1/3 del grid (lg:grid-cols-3), asi que a
            esos anchos el donut de 220px dejaba casi sin espacio a la
            leyenda y el texto se truncaba a "Pla...6". Se apila siempre en
            columna: el donut arriba, la leyenda abajo con el ancho completo
            de la tarjeta disponible. */}
        <div className="flex flex-col items-center gap-4">
          <div className="h-[160px] w-[160px] shrink-0 sm:h-[200px] sm:w-[200px]">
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
          <div className="w-full min-w-0 space-y-1.5">
            {data.map((entry) => (
              <div key={entry.status} className="flex items-center justify-between gap-3 text-sm">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: entry.color }} />
                  <span className="truncate">{entry.label}</span>
                </div>
                <span className="shrink-0 font-semibold tabular-nums">{entry.count}</span>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
