"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Loader2 } from "lucide-react"
import { updateInventoryProduct } from "@/actions/inventory"
import { toast } from "sonner"
import type { InventoryProduct } from "@/types/operational"

interface EditProductDialogProps {
  product: InventoryProduct
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function EditProductDialog({ product, open, onOpenChange }: EditProductDialogProps) {
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    name: "",
    internal_code: "",
    brand: "",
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar Producto</DialogTitle>
          <DialogDescription>Actualiza la información del producto.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Información básica */}
          <div className="space-y-4">
            <h3 className="font-semibold text-sm text-muted-foreground">Información Básica</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <Label htmlFor="edit-name">Nombre del Producto *</Label>
                <Input
                  id="edit-name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="edit-internal_code">Código Interno</Label>
                <Input
                  id="edit-internal_code"
                  value={formData.internal_code}
                  onChange={(e) => setFormData({ ...formData, internal_code: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="edit-brand">Marca</Label>
                <Input
                  id="edit-brand"
                  value={formData.brand}
                  onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                />
              </div>
            </div>
          </div>

          {/* Registros sanitarios */}
          <div className="space-y-4">
            <h3 className="font-semibold text-sm text-muted-foreground">Registros Sanitarios</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="edit-isp_registry">Registro ISP</Label>
                <Input
                  id="edit-isp_registry"
                  value={formData.isp_registry}
                  onChange={(e) => setFormData({ ...formData, isp_registry: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="edit-sag_registry">Registro SAG</Label>
                <Input
                  id="edit-sag_registry"
                  value={formData.sag_registry}
                  onChange={(e) => setFormData({ ...formData, sag_registry: e.target.value })}
                />
              </div>
            </div>
          </div>

          {/* Composición */}
          <div className="space-y-4">
            <h3 className="font-semibold text-sm text-muted-foreground">Composición</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="edit-active_ingredient">Ingrediente Activo</Label>
                <Input
                  id="edit-active_ingredient"
                  value={formData.active_ingredient}
                  onChange={(e) => setFormData({ ...formData, active_ingredient: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="edit-concentration">Concentración</Label>
                <Input
                  id="edit-concentration"
                  value={formData.concentration}
                  onChange={(e) => setFormData({ ...formData, concentration: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="edit-toxicity_level">Nivel de Toxicidad</Label>
                <Select
                  value={formData.toxicity_level}
                  onValueChange={(value) => setFormData({ ...formData, toxicity_level: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccionar nivel" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">Nivel 1 - Bajo</SelectItem>
                    <SelectItem value="2">Nivel 2 - Moderado</SelectItem>
                    <SelectItem value="3">Nivel 3 - Alto</SelectItem>
                    <SelectItem value="4">Nivel 4 - Muy Alto</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="edit-expiration_months">Meses hasta Vencimiento</Label>
                <Input
                  id="edit-expiration_months"
                  type="number"
                  value={formData.expiration_months}
                  onChange={(e) => setFormData({ ...formData, expiration_months: e.target.value })}
                />
              </div>
            </div>
          </div>

          {/* Unidades y stock */}
          <div className="space-y-4">
            <h3 className="font-semibold text-sm text-muted-foreground">Unidades y Stock</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="edit-storage_unit">Unidad de Almacenamiento *</Label>
                <Select
                  value={formData.storage_unit}
                  onValueChange={(value) => setFormData({ ...formData, storage_unit: value })}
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
                <Label htmlFor="edit-application_unit">Unidad de Aplicación *</Label>
                <Select
                  value={formData.application_unit}
                  onValueChange={(value) => setFormData({ ...formData, application_unit: value })}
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
                <Label htmlFor="edit-conversion_factor">Factor de Conversión</Label>
                <Input
                  id="edit-conversion_factor"
                  type="number"
                  value={formData.conversion_factor}
                  onChange={(e) => setFormData({ ...formData, conversion_factor: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="edit-minimum_stock">Stock Mínimo</Label>
                <Input
                  id="edit-minimum_stock"
                  type="number"
                  value={formData.minimum_stock}
                  onChange={(e) => setFormData({ ...formData, minimum_stock: e.target.value })}
                />
              </div>
            </div>
          </div>

          {/* Información adicional */}
          <div className="space-y-4">
            <h3 className="font-semibold text-sm text-muted-foreground">Información Adicional</h3>
            <div>
              <Label htmlFor="edit-description">Descripción</Label>
              <Textarea
                id="edit-description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                rows={2}
              />
            </div>
            <div>
              <Label htmlFor="edit-safety_instructions">Instrucciones de Seguridad</Label>
              <Textarea
                id="edit-safety_instructions"
                value={formData.safety_instructions}
                onChange={(e) => setFormData({ ...formData, safety_instructions: e.target.value })}
                rows={2}
              />
            </div>
            <div>
              <Label htmlFor="edit-storage_conditions">Condiciones de Almacenamiento</Label>
              <Textarea
                id="edit-storage_conditions"
                value={formData.storage_conditions}
                onChange={(e) => setFormData({ ...formData, storage_conditions: e.target.value })}
                rows={2}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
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
