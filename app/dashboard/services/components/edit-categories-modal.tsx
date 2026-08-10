"use client"

import { useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Loader2, AlertTriangle } from "lucide-react"
import { updateServiceCategories } from "@/actions/services"
import { toast } from "sonner"
import { SERVICE_CATEGORY_LABELS } from "@/lib/service-categories"

interface EditCategoriesModalProps {
  open: boolean
  onClose: () => void
  onSuccess: () => void
  serviceId: string
  currentCategories: string[]
  allCategoryIds: { id: string; category: string; name: string }[]
}

export function EditCategoriesModal({
  open,
  onClose,
  onSuccess,
  serviceId,
  currentCategories,
  allCategoryIds,
}: EditCategoriesModalProps) {
  const [selected, setSelected] = useState<string[]>(currentCategories)
  const [saving, setSaving] = useState(false)

  const removedCount = currentCategories.filter((c) => !selected.includes(c)).length
  const hasChanges = JSON.stringify(selected.sort()) !== JSON.stringify(currentCategories.sort())

  function toggle(categoryId: string) {
    setSelected((prev) => {
      if (prev.includes(categoryId)) {
        if (prev.length <= 1) return prev
        return prev.filter((id) => id !== categoryId)
      }
      return [...prev, categoryId]
    })
  }

  async function handleSave() {
    if (!hasChanges || selected.length === 0) return
    setSaving(true)
    const res = await updateServiceCategories(serviceId, selected)
    setSaving(false)
    if (res.success) {
      toast({
        title: "Categorías actualizadas",
        description: res.removedCount
          ? `Se eliminaron ${res.removedCount} categoría(s) y sus datos asociados`
          : "Categorías actualizadas correctamente",
      })
      onSuccess()
    } else {
      toast({ title: "Error", description: res.error || "No se pudo actualizar", variant: "destructive" })
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Categorías del servicio</DialogTitle>
          <DialogDescription>
            Selecciona las categorías que aplican a este servicio.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2 py-2">
          {allCategoryIds.map((cat) => {
            const isSelected = selected.includes(cat.id)
            const wasOriginallySelected = currentCategories.includes(cat.id)
            const isBeingRemoved = wasOriginallySelected && !isSelected

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => toggle(cat.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg border text-sm transition-colors ${
                  isSelected
                    ? "border-[#2c3e50] bg-[#2c3e50]/5 text-foreground"
                    : "border-border bg-background text-muted-foreground hover:bg-muted/50"
                } ${isBeingRemoved ? "border-red-300 bg-red-50" : ""}`}
              >
                <div className="flex items-center gap-2">
                  <div
                    className={`w-4 h-4 rounded border-2 flex items-center justify-center transition-colors ${
                      isSelected ? "border-[#2c3e50] bg-[#2c3e50]" : "border-muted-foreground/30"
                    }`}
                  >
                    {isSelected && (
                      <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </div>
                  <span className="font-medium">
                    {SERVICE_CATEGORY_LABELS[cat.category] || cat.name}
                  </span>
                </div>
                {isBeingRemoved && (
                  <Badge variant="destructive" className="text-[10px]">Se eliminará</Badge>
                )}
              </button>
            )
          })}
        </div>

        {removedCount > 0 && (
          <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">Se eliminarán datos asociados</p>
              <p className="mt-0.5">
                Al quitar {removedCount} categoría{removedCount > 1 ? "s" : ""}, se eliminarán automáticamente:
              </p>
              <ul className="list-disc list-inside mt-1 space-y-0.5">
                <li>Inspecciones de dispositivos de esa categoría</li>
                <li>Productos y aplicaciones de esa categoría</li>
                <li>Frases del trabajo realizado de esa categoría</li>
              </ul>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button
            onClick={handleSave}
            disabled={saving || !hasChanges || selected.length === 0}
            className="bg-[#2c3e50] hover:bg-[#1e293b] text-white"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : null}
            {saving ? "Guardando..." : "Guardar cambios"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
