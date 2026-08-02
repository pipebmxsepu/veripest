"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Package, Search, User, MapPin, Calendar, AlertTriangle, TrendingUp } from "lucide-react"

interface ConsumptionRecord {
  id: string
  product_name: string
  product_id: string
  technician_name: string
  technician_id: string
  service_date: string
  client_name: string
  location_name: string
  quantity_used: number
  quantity_unit: string
  material_type: string
  stock_deficit: boolean
  created_at: string
}

interface ServiceConsumptionPanelProps {
  records: ConsumptionRecord[]
}

const MATERIAL_TYPE_LABELS: Record<string, string> = {
  bait: "Cebo",
  unit: "Unidad",
  plate: "Lámina",
  tube: "Tubo UV",
  chemical: "Químico",
  manual: "Manual",
}

export function ServiceConsumptionPanel({ records }: ServiceConsumptionPanelProps) {
  const [search, setSearch] = useState("")
  const [productFilter, setProductFilter] = useState("all")
  const [techFilter, setTechFilter] = useState("all")
  const [dateRange, setDateRange] = useState("all")

  const uniqueProducts = [...new Map(records.map((r) => [r.product_id, r.product_name])).entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name))

  const uniqueTechs = [...new Map(records.map((r) => [r.technician_id, r.technician_name])).entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name))

  const filtered = records.filter((r) => {
    const matchesSearch =
      !search ||
      r.product_name.toLowerCase().includes(search.toLowerCase()) ||
      r.technician_name.toLowerCase().includes(search.toLowerCase()) ||
      r.client_name.toLowerCase().includes(search.toLowerCase()) ||
      r.location_name.toLowerCase().includes(search.toLowerCase())
    const matchesProduct = productFilter === "all" || r.product_id === productFilter
    const matchesTech = techFilter === "all" || r.technician_id === techFilter

    let matchesDate = true
    if (dateRange !== "all") {
      const recordDate = new Date(r.service_date)
      const now = new Date()
      if (dateRange === "7d") matchesDate = (now.getTime() - recordDate.getTime()) <= 7 * 24 * 60 * 60 * 1000
      else if (dateRange === "30d") matchesDate = (now.getTime() - recordDate.getTime()) <= 30 * 24 * 60 * 60 * 1000
      else if (dateRange === "90d") matchesDate = (now.getTime() - recordDate.getTime()) <= 90 * 24 * 60 * 60 * 1000
    }

    return matchesSearch && matchesProduct && matchesTech && matchesDate
  })

  const totalUsed = filtered.reduce((sum, r) => sum + r.quantity_used, 0)
  const deficitCount = filtered.filter((r) => r.stock_deficit).length

  // Top products analysis
  const topProducts = Object.entries(
    filtered.reduce((acc, r) => {
      if (!acc[r.product_id]) acc[r.product_id] = { name: r.product_name, total: 0, count: 0 }
      acc[r.product_id].total += r.quantity_used
      acc[r.product_id].count += 1
      return acc
    }, {} as Record<string, { name: string; total: number; count: number }>)
  )
    .sort((a, b) => b[1].total - a[1].total)
    .slice(0, 5)

  if (records.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <div className="rounded-full bg-muted p-4 mb-4">
            <Package className="h-8 w-8 text-muted-foreground" />
          </div>
          <h3 className="text-sm font-semibold">Sin registros de consumo</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-[300px] text-center">
            Los productos utilizados por los técnicos en servicios aparecerán aquí automáticamente.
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
            <p className="text-2xl font-bold">{filtered.length}</p>
            <p className="text-xs text-muted-foreground">Registros</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold">{totalUsed.toFixed(1)}</p>
            <p className="text-xs text-muted-foreground">Unidades usadas</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className={`text-2xl font-bold ${deficitCount > 0 ? "text-destructive" : ""}`}>
              {deficitCount}
            </p>
            <p className="text-xs text-muted-foreground">Con déficit</p>
          </CardContent>
        </Card>
      </div>

      {/* Top Products */}
      {topProducts.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
              Top Productos Más Consumidos
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {topProducts.map(([id, data], idx) => {
                const maxTotal = topProducts[0]?.[1].total || 1
                const percentage = (data.total / maxTotal) * 100
                return (
                  <div key={id} className="flex items-center gap-3">
                    <span className="text-xs font-bold text-muted-foreground w-4 text-right">{idx + 1}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-medium truncate">{data.name}</span>
                        <span className="text-xs font-bold tabular-nums">{data.total.toFixed(1)}</span>
                      </div>
                      <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#1a1a2e] rounded-full transition-all"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                    <span className="text-[10px] text-muted-foreground whitespace-nowrap">{data.count} usos</span>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por producto, técnico, cliente..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={dateRange} onValueChange={setDateRange}>
          <SelectTrigger className="w-full sm:w-[150px]">
            <SelectValue placeholder="Período" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todo el tiempo</SelectItem>
            <SelectItem value="7d">Últimos 7 días</SelectItem>
            <SelectItem value="30d">Últimos 30 días</SelectItem>
            <SelectItem value="90d">Últimos 90 días</SelectItem>
          </SelectContent>
        </Select>
        <Select value={productFilter} onValueChange={setProductFilter}>
          <SelectTrigger className="w-full sm:w-[200px]">
            <SelectValue placeholder="Todos los productos" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos los productos</SelectItem>
            {uniqueProducts.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={techFilter} onValueChange={setTechFilter}>
          <SelectTrigger className="w-full sm:w-[200px]">
            <SelectValue placeholder="Todos los técnicos" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos los técnicos</SelectItem>
            {uniqueTechs.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Records */}
      <div className="space-y-2">
        {filtered.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              No se encontraron registros con los filtros aplicados.
            </CardContent>
          </Card>
        ) : (
          filtered.map((record) => (
            <Card key={record.id} className={record.stock_deficit ? "border-destructive" : ""}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="font-semibold text-sm truncate">{record.product_name}</p>
                      <Badge variant="outline" className="text-[10px] flex-shrink-0">
                        {MATERIAL_TYPE_LABELS[record.material_type] || record.material_type}
                      </Badge>
                      {record.stock_deficit && (
                        <Badge variant="destructive" className="text-[10px] flex-shrink-0">
                          <AlertTriangle className="h-2.5 w-2.5 mr-0.5" />
                          Déficit
                        </Badge>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <User className="h-3 w-3" />
                        {record.technician_name}
                      </span>
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {record.client_name} — {record.location_name}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {new Date(record.service_date).toLocaleDateString("es-CL")}
                      </span>
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-lg font-bold">
                      {record.quantity_used}
                    </p>
                    <p className="text-[10px] text-muted-foreground">{record.quantity_unit}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  )
}
