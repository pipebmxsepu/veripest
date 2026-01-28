"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import type { CategoryExpense } from "@/types/financial"

interface CategoryBreakdownProps {
  categories: CategoryExpense[]
  totalExpenses: number
}

const categoryColors: Record<string, string> = {
  "Productos Químicos": "bg-blue-500",
  Combustible: "bg-amber-500",
  Mantenciones: "bg-purple-500",
  "Insumos de Oficina": "bg-green-500",
  GPS: "bg-cyan-500",
  default: "bg-gray-500",
}

export function CategoryBreakdown({ categories, totalExpenses }: CategoryBreakdownProps) {
  if (categories.length === 0) {
    return (
      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="text-base sm:text-lg">Gastos por Categoría</CardTitle>
          <CardDescription className="text-xs sm:text-sm">Desglose de gastos</CardDescription>
        </CardHeader>
        <CardContent className="flex h-[200px] items-center justify-center p-4 sm:h-[300px]">
          <p className="text-sm text-muted-foreground">No hay gastos registrados</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="p-4 sm:p-6">
        <CardTitle className="text-base sm:text-lg">Gastos por Categoría</CardTitle>
        <CardDescription className="text-xs sm:text-sm">Desglose de gastos del período</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 p-4 pt-0 sm:space-y-6 sm:p-6 sm:pt-0">
        {categories.map((category) => {
          const colorClass = categoryColors[category.categoryName] || categoryColors.default
          return (
            <div key={category.category} className="space-y-1 sm:space-y-2">
              <div className="flex items-center justify-between text-xs sm:text-sm">
                <div className="flex items-center gap-2">
                  <div className={`h-2 w-2 rounded-full sm:h-3 sm:w-3 ${colorClass}`} />
                  <span className="font-medium">{category.categoryName}</span>
                </div>
                <div className="flex items-center gap-2 sm:gap-4">
                  <span className="hidden text-muted-foreground sm:inline">{category.count} gastos</span>
                  <span className="font-mono font-medium">${category.totalAmount.toLocaleString("es-CL")}</span>
                </div>
              </div>
              <Progress value={category.percentage} className="h-1.5 sm:h-2" />
              <div className="flex justify-between text-[10px] text-muted-foreground sm:justify-end sm:text-xs">
                <span className="sm:hidden">{category.count} gastos</span>
                <span>{category.percentage.toFixed(1)}% del total</span>
              </div>
            </div>
          )
        })}

        <div className="border-t pt-3 sm:pt-4">
          <div className="flex items-center justify-between text-sm font-medium sm:text-base">
            <span>Total Gastos</span>
            <span className="font-mono">${totalExpenses.toLocaleString("es-CL")}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
