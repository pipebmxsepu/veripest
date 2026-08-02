"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Loader2, Beaker, Shield, Package, FileText, Tag, Hash, Boxes, Layers } from "lucide-react"
import { updateInventoryProduct } from "@/actions/inventory"
import { toast } from "sonner"
import type { InventoryProduct } from "@/types/operational"

interface EditProductDialogProps {
  product: InventoryProduct
  open: boolean
  onOpenChange: (open: boolean) => void
}

const SERVICE_CATEGORIES = [
  { value: "desratizacion", label: "Desratizacion", icon: "🐀" },
  { value: "desinsectacion", label: "Desinsectacion", icon: "🪳" },
  { value: "control_aves", label: "Control de Aves", icon: "🐦" },
  { value: "higienizado", label: "Higienizado", icon: "🧹" },
  { value: "sanitizacion", label: "Sanitizacion", icon: "🧴" },
  { value: "exclusion_plagas", label: "Exclusion de Plagas", icon: "🛡️" },
]

export function EditProductDialog({ product, open, onOpenChange }: EditProductDialogProps) {
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    name: "",
    internal_code: "",
    brand: "",
    service_category: "",
    isp_registry: "",
    sag_registry: "",
    active_ingredient: "",
    concentration: "",
    toxicity_level: "",
    storage_unit: "lt",
    application_unit: "ml",
    conversion_factor: "1000",
    minimum_stock: "0",
    description: "",
    safety_instructions: "",
    storage_conditions: "",
    expiration_months: "",
  })

  useEffect(() => {
    if (product) {
      setFormData({
        name: product.name || "",
        internal_code: product.internal_code || "",
        brand: product.brand || "",
        service_category: product.service_category || "",
        isp_registry: product.isp_registry || "",
        sag_registry: product.sag_registry || "",
        active_ingredient: product.active_ingredient || "",
        concentration: product.concentration || "",
        toxicity_level: product.toxicity_level?.toString() || "",
        storage_unit: product.storage_unit || "lt",
        application_unit: product.application_unit || "ml",
        conversion_factor: product.conversion_factor?.toString() || "1000",
        minimum_stock: product.minimum_stock?.toString() || "0",
        description: product.description || "",
        safety_instructions: product.safety_instructions || "",
        storage_conditions: product.storage_conditions || "",
        expiration_months: product.expiration_months?.toString() || "",
      })
    }
  }, [product])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const result = await updateInventoryProduct(product.id, {
        name: formData.name,
        internal_code: formData.internal_code || undefined,
        brand: formData.brand || undefined,
        service_category: (formData.service_category as any) || undefined,
        isp_registry: formData.isp_registry || undefined,
        sag_registry: formData.sag_registry || undefined,
        active_ingredient: formData.active_ingredient || undefined,
        concentration: formData.concentration || undefined,
        toxicity_level: formData.toxicity_level
          ? (Number.parseInt(formData.toxicity_level) as 1 | 2 | 3 | 4)
          : undefined,
        storage_unit: formData.storage_unit as any,
        application_unit: formData.application_unit as any,
        conversion_factor: Number.parseFloat(formData.conversion_factor) || 1,
        minimum_stock: Number.parseFloat(formData.minimum_stock) || 0,
        description: formData.description || undefined,
        safety_instructions: formData.safety_instructions || undefined,
        storage_conditions: formData.storage_conditions || undefined,
        expiration_months: formData.expiration_months ? Number.parseInt(formData.expiration_months) : undefined,
      })

      if (result.success) {
        toast.success("Producto actualizado correctamente")
        onOpenChange(false)
      } else {
        toast.error(result.error || "Error al actualizar el producto")
      }
    } catch (error) {
      toast.error("Error al actualizar el producto")
    } finally {
      setLoading(false)
    }
  }

  const updateField = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar Producto</DialogTitle>
          <DialogDescription>Actualiza la informacion del producto.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* ── Tipo de Servicio ── */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-primary/10 p-1.5">
                <Layers className="h-4 w-4 text-primary" />
              </div>
              <h3 className="text-sm font-semibold text-foreground">Tipo de Servicio</h3>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {SERVICE_CATEGORIES.map((cat) => (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => updateField("service_category", cat.value)}
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                    formData.service_category === cat.value
                      ? "border-primary bg-primary/5 shadow-sm ring-1 ring-primary/20"
                      : "border-border hover:border-border/80 hover:bg-muted/30"
                  }`}
                >
                  <span className="text-base">{cat.icon}</span>
                  <span className={`text-xs font-medium ${formData.service_category === cat.value ? "text-primary" : "text-foreground"}`}>
                    {cat.label}
                  </span>
                </button>
              ))}
            </div>
            <p className="text-[11px] text-muted-foreground">
              Selecciona el tipo de servicio al que aplica este producto
            </p>
          </div>

          <div className="h-px bg-border" />

          {/* ── Informacion Basica ── */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-blue-50 dark:bg-blue-900/30 p-1.5">
                <Package className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              </div>
              <h3 className="text-sm font-semibold text-foreground">Informacion Basica</h3>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <Label htmlFor="edit-name" className="flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5 text-muted-foreground" />
                  Nombre del Producto *
                </Label>
                <Input
                  id="edit-name"
                  value={formData.name}
                  onChange={(e) => updateField("name", e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="edit-internal_code" className="flex items-center gap-1.5">
                  <Hash className="h-3.5 w-3.5 text-muted-foreground" />
                  Codigo Interno
                </Label>
                <Input
                  id="edit-internal_code"
                  value={formData.internal_code}
                  onChange={(e) => updateField("internal_code", e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="edit-brand" className="flex items-center gap-1.5">
                  <Boxes className="h-3.5 w-3.5 text-muted-foreground" />
                  Marca
                </Label>
                <Input
                  id="edit-brand"
                  value={formData.brand}
                  onChange={(e) => updateField("brand", e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="h-px bg-border" />

          {/* ── Registros Sanitarios ── */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-amber-50 dark:bg-amber-900/30 p-1.5">
                <Shield className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              </div>
              <h3 className="text-sm font-semibold text-foreground">Registros Sanitarios</h3>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="edit-isp_registry">Registro ISP</Label>
                <Input
                  id="edit-isp_registry"
                  value={formData.isp_registry}
                  onChange={(e) => updateField("isp_registry", e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="edit-sag_registry">Registro SAG</Label>
                <Input
                  id="edit-sag_registry"
                  value={formData.sag_registry}
                  onChange={(e) => updateField("sag_registry", e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="h-px bg-border" />

          {/* ── Composicion ── */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-indigo-50 dark:bg-indigo-900/30 p-1.5">
                <Beaker className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              </div>
              <h3 className="text-sm font-semibold text-foreground">Composicion</h3>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="edit-active_ingredient">Ingrediente Activo</Label>
                <Input
                  id="edit-active_ingredient"
                  value={formData.active_ingredient}
                  onChange={(e) => updateField("active_ingredient", e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="edit-concentration">Concentracion</Label>
                <Input
                  id="edit-concentration"
                  value={formData.concentration}
                  onChange={(e) => updateField("concentration", e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="edit-toxicity_level">Nivel de Toxicidad</Label>
                <Select
                  value={formData.toxicity_level}
                  onValueChange={(value) => updateField("toxicity_level", value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccionar nivel" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">Nivel 1 - Baja</SelectItem>
                    <SelectItem value="2">Nivel 2 - Media</SelectItem>
                    <SelectItem value="3">Nivel 3 - Alta</SelectItem>
                    <SelectItem value="4">Nivel 4 - Extrema</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="edit-expiration_months">Meses hasta Vencimiento</Label>
                <Input
                  id="edit-expiration_months"
                  type="number"
                  value={formData.expiration_months}
                  onChange={(e) => updateField("expiration_months", e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="h-px bg-border" />

          {/* ── Unidades y Stock ── */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-emerald-50 dark:bg-emerald-900/30 p-1.5">
                <Package className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <h3 className="text-sm font-semibold text-foreground">Unidades y Stock</h3>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="edit-storage_unit" className="flex items-center gap-1.5">
                  <Package className="h-3.5 w-3.5 text-muted-foreground" />
                  Unidad de Almacenamiento *
                </Label>
                <Select
                  value={formData.storage_unit}
                  onValueChange={(value) => updateField("storage_unit", value)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="lt">Litros (lt)</SelectItem>
                    <SelectItem value="kg">Kilogramos (kg)</SelectItem>
                    <SelectItem value="ml">Mililitros (ml)</SelectItem>
                    <SelectItem value="gr">Gramos (gr)</SelectItem>
                    <SelectItem value="unit">Unidades</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="edit-application_unit" className="flex items-center gap-1.5">
                  <Beaker className="h-3.5 w-3.5 text-muted-foreground" />
                  Unidad de Aplicacion *
                </Label>
                <Select
                  value={formData.application_unit}
                  onValueChange={(value) => updateField("application_unit", value)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ml">Mililitros (ml)</SelectItem>
                    <SelectItem value="gr">Gramos (gr)</SelectItem>
                    <SelectItem value="unit">Unidades</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="edit-conversion_factor">Factor de Conversion</Label>
                <Input
                  id="edit-conversion_factor"
                  type="number"
                  value={formData.conversion_factor}
                  onChange={(e) => updateField("conversion_factor", e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="edit-minimum_stock">Stock Minimo</Label>
                <Input
                  id="edit-minimum_stock"
                  type="number"
                  value={formData.minimum_stock}
                  onChange={(e) => updateField("minimum_stock", e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="h-px bg-border" />

          {/* ── Informacion Adicional ── */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-purple-50 dark:bg-purple-900/30 p-1.5">
                <FileText className="h-4 w-4 text-purple-600 dark:text-purple-400" />
              </div>
              <h3 className="text-sm font-semibold text-foreground">Informacion Adicional</h3>
            </div>
            <div>
              <Label htmlFor="edit-description">Descripcion</Label>
              <Textarea
                id="edit-description"
                value={formData.description}
                onChange={(e) => updateField("description", e.target.value)}
                rows={2}
              />
            </div>
            <div>
              <Label htmlFor="edit-safety_instructions">Instrucciones de Seguridad</Label>
              <Textarea
                id="edit-safety_instructions"
                value={formData.safety_instructions}
                onChange={(e) => updateField("safety_instructions", e.target.value)}
                rows={2}
              />
            </div>
            <div>
              <Label htmlFor="edit-storage_conditions">Condiciones de Almacenamiento</Label>
              <Textarea
                id="edit-storage_conditions"
                value={formData.storage_conditions}
                onChange={(e) => updateField("storage_conditions", e.target.value)}
                rows={2}
              />
            </div>
          </div>

          <div className="sticky bottom-0 bg-background pt-3 pb-1 border-t border-border flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Guardar Cambios
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
