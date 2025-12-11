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
          <CardTitle>Gastos por Categoría</CardTitle>
          <CardDescription>Desglose de gastos</CardDescription>
        </CardHeader>
        <CardContent className="flex h-[300px] items-center justify-center">
          <p className="text-muted-foreground">No hay gastos registrados</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Gastos por Categoría</CardTitle>
        <CardDescription>Desglose de gastos del período</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {categories.map((category) => {
          const colorClass = categoryColors[category.categoryName] || categoryColors.default
          return (
            <div key={category.category} className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <div className={`h-3 w-3 rounded-full ${colorClass}`} />
                  <span className="font-medium">{category.categoryName}</span>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-muted-foreground">{category.count} gastos</span>
                  <span className="font-mono font-medium">${category.totalAmount.toLocaleString("es-CL")}</span>
                </div>
              </div>
              <Progress value={category.percentage} className="h-2" />
              <p className="text-right text-xs text-muted-foreground">{category.percentage.toFixed(1)}% del total</p>
            </div>
          )
        })}

        <div className="border-t pt-4">
          <div className="flex items-center justify-between font-medium">
            <span>Total Gastos</span>
            <span className="font-mono">${totalExpenses.toLocaleString("es-CL")}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
