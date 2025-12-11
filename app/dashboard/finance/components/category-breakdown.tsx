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
        <CardHeader>
          <CardTitle className="text-base md:text-lg">Gastos por Categoría</CardTitle>
          <CardDescription className="text-xs md:text-sm">Desglose de gastos</CardDescription>
        </CardHeader>
        <CardContent className="flex h-[200px] items-center justify-center md:h-[300px]">
          <p className="text-sm text-muted-foreground">No hay gastos registrados</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="pb-2 md:pb-4">
        <CardTitle className="text-base md:text-lg">Gastos por Categoría</CardTitle>
        <CardDescription className="text-xs md:text-sm">Desglose de gastos del período</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 md:space-y-6">
        {categories.map((category) => {
          const colorClass = categoryColors[category.categoryName] || categoryColors.default
          return (
            <div key={category.category} className="space-y-1.5 md:space-y-2">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <div className={`h-2.5 w-2.5 rounded-full md:h-3 md:w-3 ${colorClass}`} />
                  <span className="text-sm font-medium">{category.categoryName}</span>
                </div>
                <div className="flex items-center gap-2 pl-4 text-xs sm:gap-4 sm:pl-0 sm:text-sm">
                  <span className="text-muted-foreground">{category.count} gastos</span>
                  <span className="font-mono font-medium">${category.totalAmount.toLocaleString("es-CL")}</span>
                </div>
              </div>
              <Progress value={category.percentage} className="h-1.5 md:h-2" />
              <p className="text-right text-[10px] text-muted-foreground md:text-xs">
                {category.percentage.toFixed(1)}% del total
              </p>
            </div>
          )
        })}

        <div className="border-t pt-3 md:pt-4">
          <div className="flex items-center justify-between text-sm font-medium md:text-base">
            <span>Total Gastos</span>
            <span className="font-mono">${totalExpenses.toLocaleString("es-CL")}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
