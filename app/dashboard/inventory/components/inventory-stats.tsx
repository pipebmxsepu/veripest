"use client"

import { Card, CardContent } from "@/components/ui/card"
import { Package, DollarSign, AlertTriangle, PackageX } from "lucide-react"

interface InventoryStatsProps {
  stats: {
    totalProducts: number
    totalStockValue: number
    lowStockProducts: number
    outOfStockProducts: number
    pendingAlerts: number
  }
}

export function InventoryStats({ stats }: InventoryStatsProps) {
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("es-CL", {
      style: "currency",
      currency: "CLP",
      minimumFractionDigits: 0,
    }).format(amount)
  }

  return (
    <div className="grid gap-3 md:gap-4 grid-cols-2 lg:grid-cols-4">
      <Card>
        <CardContent className="p-4 md:p-6">
          <div className="flex flex-col md:flex-row md:items-center gap-3 md:gap-4">
            <div className="flex h-10 w-10 md:h-12 md:w-12 items-center justify-center rounded-lg bg-blue-500/10 shrink-0">
              <Package className="h-5 w-5 md:h-6 md:w-6 text-blue-500" />
            </div>
            <div className="min-w-0">
              <p className="text-xs md:text-sm text-muted-foreground">Total Productos</p>
              <p className="text-xl md:text-2xl font-bold">{stats.totalProducts}</p>
              <p className="text-[10px] md:text-xs text-muted-foreground truncate">productos activos</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4 md:p-6">
          <div className="flex flex-col md:flex-row md:items-center gap-3 md:gap-4">
            <div className="flex h-10 w-10 md:h-12 md:w-12 items-center justify-center rounded-lg bg-green-500/10 shrink-0">
              <DollarSign className="h-5 w-5 md:h-6 md:w-6 text-green-500" />
            </div>
            <div className="min-w-0">
              <p className="text-xs md:text-sm text-muted-foreground">Valor en Stock</p>
              <p className="text-lg md:text-2xl font-bold truncate">{formatCurrency(stats.totalStockValue)}</p>
              <p className="text-[10px] md:text-xs text-muted-foreground truncate">valor total inventario</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4 md:p-6">
          <div className="flex flex-col md:flex-row md:items-center gap-3 md:gap-4">
            <div className="flex h-10 w-10 md:h-12 md:w-12 items-center justify-center rounded-lg bg-yellow-500/10 shrink-0">
              <AlertTriangle className="h-5 w-5 md:h-6 md:w-6 text-yellow-500" />
            </div>
            <div className="min-w-0">
              <p className="text-xs md:text-sm text-muted-foreground">Stock Bajo</p>
              <p className="text-xl md:text-2xl font-bold">{stats.lowStockProducts}</p>
              <p className="text-[10px] md:text-xs text-muted-foreground truncate">requieren reposición</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4 md:p-6">
          <div className="flex flex-col md:flex-row md:items-center gap-3 md:gap-4">
            <div className="flex h-10 w-10 md:h-12 md:w-12 items-center justify-center rounded-lg bg-red-500/10 shrink-0">
              <PackageX className="h-5 w-5 md:h-6 md:w-6 text-red-500" />
            </div>
            <div className="min-w-0">
              <p className="text-xs md:text-sm text-muted-foreground">Sin Stock</p>
              <p className="text-xl md:text-2xl font-bold">{stats.outOfStockProducts}</p>
              <p className="text-[10px] md:text-xs text-muted-foreground truncate">productos agotados</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
