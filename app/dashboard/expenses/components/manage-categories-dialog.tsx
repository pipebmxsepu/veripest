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
import { Settings, Pencil, Trash2, Plus, ChevronDown, ChevronUp } from "lucide-react"
import { toast } from "sonner"
import {
  getExpenseCategories,
  createExpenseCategory,
  updateExpenseCategory,
  deleteExpenseCategory,
} from "@/actions/expenses"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { CategoryHistoryDialog } from "./category-history-dialog"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"

interface Category {
  id: string
  category_name: string
  category_code: string
  updates_inventory: boolean
  expense_type?: "direct" | "indirect"
}

export function ManageCategoriesDialog() {
  const [open, setOpen] = useState(false)
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [formData, setFormData] = useState<{
    name: string
    code: string
    updates_inventory: boolean
    expense_type: "direct" | "indirect"
  }>({
    name: "",
    code: "",
    updates_inventory: false,
    expense_type: "indirect",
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
      expense_type: category.expense_type || "indirect",
    })
    setIsFormOpen(true)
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
    setFormData({ name: "", code: "", updates_inventory: false, expense_type: "indirect" })
    setIsFormOpen(false)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="whitespace-nowrap bg-transparent">
          <Settings className="mr-2 h-4 w-4" />
          <span className="hidden sm:inline">Gestionar Categorías</span>
          <span className="sm:hidden">Categorías</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[95vw] max-w-3xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="text-base sm:text-lg">Gestionar Categorías de Gastos</DialogTitle>
          <DialogDescription className="text-xs sm:text-sm">
            Crea, edita o elimina categorías de gastos. Define si son directos o indirectos y si actualizan el
            inventario.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-4 pr-2">
          <Collapsible open={isFormOpen} onOpenChange={setIsFormOpen}>
            <CollapsibleTrigger asChild>
              <Button variant="outline" className="w-full justify-between bg-transparent" type="button">
                <span className="flex items-center gap-2">
                  <Plus className="h-4 w-4" />
                  {editingId ? "Editar Categoría" : "Crear Nueva Categoría"}
                </span>
                {isFormOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <form onSubmit={handleSubmit} className="space-y-3 p-3 bg-muted/50 rounded-lg border mt-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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

                <div className="space-y-2">
                  <Label className="text-xs font-medium">Tipo de Gasto *</Label>
                  <RadioGroup
                    value={formData.expense_type}
                    onValueChange={(value) =>
                      setFormData({ ...formData, expense_type: value as "direct" | "indirect" })
                    }
                    className="flex gap-4"
                  >
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="direct" id="direct" />
                      <Label htmlFor="direct" className="cursor-pointer text-xs sm:text-sm font-normal">
                        Directo
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="indirect" id="indirect" />
                      <Label htmlFor="indirect" className="cursor-pointer text-xs sm:text-sm font-normal">
                        Indirecto
                      </Label>
                    </div>
                  </RadioGroup>
                  <p className="text-[10px] sm:text-xs text-muted-foreground">
                    Los gastos directos están vinculados a servicios específicos, los indirectos son gastos generales de
                    operación.
                  </p>
                </div>

                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="updates_inventory"
                    checked={formData.updates_inventory}
                    onCheckedChange={(checked) => setFormData({ ...formData, updates_inventory: checked as boolean })}
                  />
                  <Label htmlFor="updates_inventory" className="cursor-pointer text-xs sm:text-sm">
                    Actualiza inventario automáticamente
                  </Label>
                </div>

                <div className="flex flex-col-reverse sm:flex-row gap-2">
                  <Button type="submit" disabled={loading} size="sm" className="w-full sm:w-auto">
                    {loading ? "Guardando..." : editingId ? "Actualizar" : "Crear"}
                  </Button>
                  {editingId && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={resetForm}
                      size="sm"
                      className="w-full sm:w-auto bg-transparent"
                    >
                      Cancelar Edición
                    </Button>
                  )}
                  {!editingId && (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setIsFormOpen(false)}
                      size="sm"
                      className="w-full sm:w-auto"
                    >
                      Cancelar
                    </Button>
                  )}
                </div>
              </form>
            </CollapsibleContent>
          </Collapsible>

          {/* Mobile cards */}
          <div className="block sm:hidden space-y-2">
            {categories.length === 0 ? (
              <p className="text-center text-muted-foreground py-6 text-sm">No hay categorías registradas</p>
            ) : (
              categories.map((category) => (
                <div key={category.id} className="p-3 border rounded-lg bg-card">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-sm truncate">{category.category_name}</p>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {category.expense_type === "direct" ? (
                          <span className="text-[10px] px-1.5 py-0.5 bg-blue-500/10 text-blue-700 dark:text-blue-400 rounded-full font-medium">
                            Directo
                          </span>
                        ) : (
                          <span className="text-[10px] px-1.5 py-0.5 bg-orange-500/10 text-orange-700 dark:text-orange-400 rounded-full font-medium">
                            Indirecto
                          </span>
                        )}
                        {category.updates_inventory ? (
                          <span className="text-[10px] px-1.5 py-0.5 bg-green-500/10 text-green-700 dark:text-green-400 rounded-full font-medium">
                            Inventario
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5">
                      <CategoryHistoryDialog category={category} />
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleEdit(category)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleDelete(category.id)}>
                        <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Desktop table */}
          <div className="hidden sm:block rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs w-[40%]">Nombre</TableHead>
                  <TableHead className="text-xs text-center w-[20%]">Tipo</TableHead>
                  <TableHead className="text-xs text-center w-[20%]">Inventario</TableHead>
                  <TableHead className="text-xs text-center w-[20%]">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {categories.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-muted-foreground py-6 text-sm">
                      No hay categorías registradas
                    </TableCell>
                  </TableRow>
                ) : (
                  categories.map((category) => (
                    <TableRow key={category.id}>
                      <TableCell className="font-medium text-sm py-2">
                        <div className="truncate" title={category.category_name}>
                          {category.category_name}
                        </div>
                      </TableCell>
                      <TableCell className="text-center py-2">
                        {category.expense_type === "direct" ? (
                          <span className="text-xs px-2 py-0.5 bg-blue-500/10 text-blue-700 dark:text-blue-400 rounded-full font-medium">
                            Directo
                          </span>
                        ) : (
                          <span className="text-xs px-2 py-0.5 bg-orange-500/10 text-orange-700 dark:text-orange-400 rounded-full font-medium">
                            Indirecto
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-center py-2">
                        {category.updates_inventory ? (
                          <span className="text-xs px-2 py-0.5 bg-green-500/10 text-green-700 dark:text-green-400 rounded-full font-medium">
                            Sí
                          </span>
                        ) : (
                          <span className="text-xs px-2 py-0.5 bg-muted text-muted-foreground rounded-full">No</span>
                        )}
                      </TableCell>
                      <TableCell className="py-2">
                        <div className="flex justify-center gap-0.5">
                          <CategoryHistoryDialog category={category} />
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleEdit(category)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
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
