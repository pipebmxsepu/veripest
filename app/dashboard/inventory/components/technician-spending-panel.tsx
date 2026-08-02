"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { DollarSign, Package, Wrench, TrendingUp, BarChart3, AlertTriangle } from "lucide-react"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts"

interface SpendingRecord {
  technician_id: string
  technician_name: string
  total_spent: number
  product_count: number
  service_count: number
  top_products: Array<{ name: string; quantity: number; cost: number }>
}

interface TechnicianSpendingPanelProps {
  records: SpendingRecord[]
}

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    minimumFractionDigits: 0,
  }).format(amount)
}

export function TechnicianSpendingPanel({ records }: TechnicianSpendingPanelProps) {
  const totalCompanySpent = records.reduce((sum, r) => sum + r.total_spent, 0)
  const totalServices = new Set(records.flatMap((r) => Array.from({ length: r.service_count }))).size
  const avgSpent = records.length > 0 ? totalCompanySpent / records.length : 0

  // Flag technicians spending 3x average
  const highSpenders = records.filter((r) => r.total_spent > avgSpent * 3 && records.length > 1)

  // Chart data
  const chartData = records.slice(0, 8).map((r) => ({
    name: r.technician_name.split(" ")[0],
    gasto: Math.round(r.total_spent),
    servicios: r.service_count,
  }))

  if (records.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <DollarSign className="h-12 w-12 text-muted-foreground" />
          <h3 className="mt-4 text-lg font-semibold">Sin datos de gastos</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            Los gastos por técnico aparecerán aquí cuando se registren productos en servicios.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      {/* Summary */}
      <div className="grid grid-cols-3 gap-3">
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold">
              ${totalCompanySpent.toLocaleString("es-CL", { maximumFractionDigits: 0 })}
            </p>
            <p className="text-xs text-muted-foreground">Gasto total empresa</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold">{records.length}</p>
            <p className="text-xs text-muted-foreground">Técnicos activos</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold">
              ${records.length > 0 ? Math.round(totalCompanySpent / records.length).toLocaleString("es-CL") : 0}
            </p>
            <p className="text-xs text-muted-foreground">Promedio por técnico</p>
          </CardContent>
        </Card>
      </div>

      {/* Bar Chart */}
      {chartData.length > 1 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
              Comparativa de Gastos
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={chartData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                <Tooltip
                  formatter={(value: number) => [formatCurrency(value), "Gasto"]}
                  labelStyle={{ fontWeight: 600 }}
                />
                <Bar dataKey="gasto" fill="#1a1a2e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Technician ranking */}
      <div className="space-y-3">
        {records.map((record, idx) => (
          <Card key={record.technician_id}>
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center w-8 h-8 rounded-full bg-[#1b263b]/10 text-[#1b263b] font-bold text-sm">
                    {idx + 1}
                  </div>
                  <div>
                    <p className="font-semibold flex items-center gap-2">
                      {record.technician_name}
                      {highSpenders.some((h) => h.technician_id === record.technician_id) && (
                        <Badge variant="outline" className="text-[9px] bg-amber-50 text-amber-700 border-amber-200">
                          <AlertTriangle className="h-2.5 w-2.5 mr-0.5" />
                          Gasto alto
                        </Badge>
                      )}
                    </p>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Package className="h-3 w-3" />
                        {record.product_count} productos
                      </span>
                      <span className="flex items-center gap-1">
                        <Wrench className="h-3 w-3" />
                        {record.service_count} servicios
                      </span>
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold">
                    ${record.total_spent.toLocaleString("es-CL", { maximumFractionDigits: 0 })}
                  </p>
                  <p className="text-[10px] text-muted-foreground">gastado</p>
                </div>
              </div>

              {record.top_products.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {record.top_products.map((p, i) => (
                    <Badge key={i} variant="secondary" className="text-[10px] font-normal">
                      {p.name}: {p.quantity.toFixed(1)} u — ${Math.round(p.cost).toLocaleString("es-CL")}
                    </Badge>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
