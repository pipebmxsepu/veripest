"use client"

import { Card, CardContent } from "@/components/ui/card"
import { Package, DollarSign, AlertTriangle, PackageX } from "lucide-react"
import { Sparkline } from "./sparkline"

interface InventoryStatsProps {
  stats: {
    totalProducts: number
    totalStockValue: number
    lowStockProducts: number
    outOfStockProducts: number
    pendingAlerts: number
    stockTrend: number[]
    purchasesTrend: number[]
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

  const items = [
    {
      title: "Productos",
      value: stats.totalProducts.toString(),
      subtitle: `${stats.totalProducts} activos`,
      icon: Package,
      gradient: "from-blue-500 to-blue-600",
      iconBg: "bg-blue-100 dark:bg-blue-900/50",
      iconColor: "text-blue-600 dark:text-blue-400",
      valueColor: "text-blue-700 dark:text-blue-300",
      sparkData: stats.purchasesTrend,
      sparkColor: "#3b82f6",
    },
    {
      title: "Valor Stock",
      value: formatCurrency(stats.totalStockValue),
      subtitle: "valor total",
      icon: DollarSign,
      gradient: "from-emerald-500 to-emerald-600",
      iconBg: "bg-emerald-100 dark:bg-emerald-900/50",
      iconColor: "text-emerald-600 dark:text-emerald-400",
      valueColor: "text-emerald-700 dark:text-emerald-300",
      sparkData: stats.stockTrend,
      sparkColor: "#10b981",
    },
    {
      title: "Stock Bajo",
      value: stats.lowStockProducts.toString(),
      subtitle: stats.lowStockProducts > 0 ? "requieren reposición" : "todo OK",
      icon: AlertTriangle,
      gradient: "from-amber-500 to-orange-500",
      iconBg: "bg-amber-100 dark:bg-amber-900/50",
      iconColor: "text-amber-600 dark:text-amber-400",
      valueColor: "text-amber-700 dark:text-amber-300",
      sparkData: undefined,
      sparkColor: "#f59e0b",
    },
    {
      title: "Sin Stock",
      value: stats.outOfStockProducts.toString(),
      subtitle: stats.outOfStockProducts > 0 ? "agotados" : "ninguno",
      icon: PackageX,
      gradient: "from-red-500 to-rose-500",
      iconBg: "bg-red-100 dark:bg-red-900/50",
      iconColor: "text-red-600 dark:text-red-400",
      valueColor: "text-red-700 dark:text-red-300",
      sparkData: undefined,
      sparkColor: "#ef4444",
    },
  ]

  return (
    <div className="grid gap-3 md:gap-4 grid-cols-2 lg:grid-cols-4">
      {items.map((item) => (
        <Card key={item.title} className="relative overflow-hidden border-0 shadow-sm hover:shadow-md transition-shadow">
          <div className={`absolute inset-0 bg-gradient-to-br ${item.gradient} opacity-[0.03]`} />
          <CardContent className="relative p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-[10px] md:text-xs font-medium uppercase tracking-wider text-muted-foreground">{item.title}</p>
                <p className={`text-xl md:text-2xl font-bold tabular-nums mt-0.5 ${item.valueColor}`}>{item.value}</p>
                <p className="text-[10px] md:text-xs text-muted-foreground truncate">{item.subtitle}</p>
              </div>
              <div className="flex flex-col items-end gap-1">
                <div className={`${item.iconBg} rounded-lg p-2 shrink-0`}>
                  <item.icon className={`h-4 w-4 md:h-5 md:w-5 ${item.iconColor}`} />
                </div>
                {item.sparkData && item.sparkData.length >= 2 && (
                  <Sparkline data={item.sparkData} color={item.sparkColor} height={24} width={60} />
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
