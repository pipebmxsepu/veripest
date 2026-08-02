"use client"

import type React from "react"

import { useState } from "react"
import { useRouter } from "next/navigation"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Loader2, Settings, ArrowUp, ArrowDown, Minus, MessageSquare } from "lucide-react"
import { adjustInventoryStock } from "@/actions/inventory"
import { toast } from "sonner"
import type { InventoryProduct } from "@/types/operational"

interface AdjustStockDialogProps {
  product: InventoryProduct
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function AdjustStockDialog({ product, open, onOpenChange }: AdjustStockDialogProps) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [newStock, setNewStock] = useState(product.main_warehouse_stock?.toString() || "0")
  const [reason, setReason] = useState("")

  const currentStock = product.main_warehouse_stock || 0
  const parsedNewStock = parseFloat(newStock) || 0
  const difference = parsedNewStock - currentStock
  const isIncrease = difference > 0
  const isDecrease = difference < 0

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const result = await adjustInventoryStock(product.id, parsedNewStock, reason)

      if (result.success) {
        toast.success("Stock ajustado correctamente", {
          description: `${product.name}: ${currentStock} → ${parsedNewStock} ${product.storage_unit}`,
          duration: 4000,
        })
        onOpenChange(false)
        setReason("")
        router.refresh()
      } else {
        toast.error(result.error || "Error al ajustar el stock")
      }
    } catch (error) {
      toast.error("Error al ajustar el stock")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-muted-foreground" />
            Ajustar Stock
          </DialogTitle>
          <DialogDescription>
            Ajusta el stock de {product.name} al valor correcto de conteo físico.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Current vs New */}
          <div className="rounded-lg border bg-muted/30 p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs text-muted-foreground uppercase tracking-wider">Stock actual</span>
              <span className="text-lg font-bold tabular-nums">{currentStock} {product.storage_unit}</span>
            </div>

            <div className="flex items-center justify-center">
              {isIncrease ? (
                <ArrowUp className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              ) : isDecrease ? (
                <ArrowDown className="h-5 w-5 text-destructive" />
              ) : (
                <Minus className="h-5 w-5 text-muted-foreground" />
              )}
            </div>

            <div className="flex items-center justify-between mt-3">
              <span className="text-xs text-muted-foreground uppercase tracking-wider">Nuevo stock</span>
              <span className={`text-lg font-bold tabular-nums ${
                isIncrease ? "text-emerald-600 dark:text-emerald-400" : isDecrease ? "text-destructive" : ""
              }`}>
                {parsedNewStock} {product.storage_unit}
              </span>
            </div>

            {difference !== 0 && (
              <div className="mt-2 text-center">
                <span className={`text-xs font-medium ${isIncrease ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}`}>
                  {isIncrease ? "+" : ""}{difference} {product.storage_unit}
                </span>
              </div>
            )}
          </div>

          {/* New stock input */}
          <div>
            <Label htmlFor="newStock" className="flex items-center gap-1.5">
              <Settings className="h-3.5 w-3.5 text-muted-foreground" />
              Stock según conteo físico *
            </Label>
            <Input
              id="newStock"
              type="number"
              value={newStock}
              onChange={(e) => setNewStock(e.target.value)}
              required
              min="0"
              step="0.01"
              className="text-lg font-bold"
            />
          </div>

          {/* Reason */}
          <div>
            <Label htmlFor="reason" className="flex items-center gap-1.5">
              <MessageSquare className="h-3.5 w-3.5 text-muted-foreground" />
              Motivo del ajuste *
            </Label>
            <Textarea
              id="reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ej: Conteo físico, producto dañado, merma..."
              rows={2}
              required
            />
          </div>

          {/* Actions */}
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              className="flex-1"
              disabled={loading || difference === 0 || !reason.trim()}
            >
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Confirmar Ajuste
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
