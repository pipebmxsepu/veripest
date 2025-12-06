"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Settings, Pencil, Trash2 } from "lucide-react"
import { toast } from "sonner"
import {
  getExpenseCategories,
  createExpenseCategory,
  updateExpenseCategory,
  deleteExpenseCategory,
} from "@/actions/expenses"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

interface Category {
  id: string
  category_name: string
  category_code: string
  updates_inventory: boolean
}

export function ManageCategoriesDialog() {
  const [open, setOpen] = useState(false)
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    name: "",
    code: "",
    updates_inventory: false,
  })

  useEffect(() => {
    if (open) {
      loadCategories()
    }
  }, [open])

  const loadCategories = async () => {
    const data = await getExpenseCategories()
    setCategories(data || [])
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const result = editingId
        ? await updateExpenseCategory(editingId, formData)
        : await createExpenseCategory(formData)

      if (result.success) {
        toast.success(result.message)
        resetForm()
        loadCategories()
      } else {
        toast.error(result.message)
      }
    } catch (error) {
      toast.error("Error al guardar la categoría")
    } finally {
      setLoading(false)
    }
  }

  const handleEdit = (category: Category) => {
    setEditingId(category.id)
    setFormData({
      name: category.category_name,
      code: category.category_code,
      updates_inventory: category.updates_inventory,
    })
  }

  const handleDelete = async (id: string) => {
    if (!confirm("¿Estás seguro de eliminar esta categoría?")) return

    const result = await deleteExpenseCategory(id)
    if (result.success) {
      toast.success(result.message)
      loadCategories()
    } else {
      toast.error(result.message)
    }
  }

  const resetForm = () => {
    setEditingId(null)
    setFormData({ name: "", code: "", updates_inventory: false })
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Settings className="mr-2 h-4 w-4" />
          Gestionar Categorías
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Gestionar Categorías de Gastos</DialogTitle>
          <DialogDescription className="text-sm">
            Crea, edita o elimina categorías de gastos. Las categorías con "Actualiza Inventario" afectan el stock.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-4">
          <form onSubmit={handleSubmit} className="space-y-3 p-3 bg-muted/50 rounded-lg border">
            <h3 className="text-sm font-semibold">{editingId ? "Editar Categoría" : "Nueva Categoría"}</h3>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="name" className="text-xs font-medium">
                  Nombre de Categoría *
                </Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Ej: Productos Químicos"
                  className="h-9 text-sm"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="code" className="text-xs font-medium">
                  Código (Interno) *
                </Label>
                <Input
                  id="code"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                  placeholder="Ej: CHEMICALS"
                  className="h-9 text-sm"
                  required
                />
              </div>
            </div>

            <div className="flex items-center space-x-2">
              <Checkbox
                id="updates_inventory"
                checked={formData.updates_inventory}
                onCheckedChange={(checked) => setFormData({ ...formData, updates_inventory: checked as boolean })}
              />
              <Label htmlFor="updates_inventory" className="cursor-pointer text-sm">
                Actualiza inventario automáticamente
              </Label>
            </div>

            <div className="flex gap-2">
              <Button type="submit" disabled={loading} size="sm">
                {loading ? "Guardando..." : editingId ? "Actualizar" : "Crear"}
              </Button>
              {editingId && (
                <Button type="button" variant="outline" onClick={resetForm} size="sm">
                  Cancelar
                </Button>
              )}
            </div>
          </form>

          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs">Nombre</TableHead>
                  <TableHead className="text-xs text-center">Afecta Inventario</TableHead>
                  <TableHead className="text-xs text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {categories.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center text-muted-foreground py-6 text-sm">
                      No hay categorías registradas
                    </TableCell>
                  </TableRow>
                ) : (
                  categories.map((category) => (
                    <TableRow key={category.id}>
                      <TableCell className="font-medium text-sm">{category.category_name}</TableCell>
                      <TableCell className="text-center">
                        {category.updates_inventory ? (
                          <span className="text-xs px-2 py-1 bg-green-500/10 text-green-700 dark:text-green-400 rounded-full font-medium">
                            Sí
                          </span>
                        ) : (
                          <span className="text-xs px-2 py-1 bg-muted text-muted-foreground rounded-full">No</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleEdit(category)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => handleDelete(category.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
