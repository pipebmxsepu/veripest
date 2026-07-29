"use client"

import type React from "react"

import { useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Plus, Loader2 } from "lucide-react"
import { createInventoryProduct } from "@/actions/inventory"
import { toast } from "sonner"

export function CreateProductDialog() {
  const [open, setOpen] = useState(false)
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const result = await createInventoryProduct({
        name: formData.name,
        internal_code: formData.internal_code || undefined,
        brand: formData.brand || undefined,
        service_category: formData.service_category || undefined,
        isp_registry: formData.isp_registry || undefined,
        sag_registry: formData.sag_registry || undefined,
        active_ingredient: formData.active_ingredient || undefined,
        concentration: formData.concentration || undefined,
        toxicity_level: formData.toxicity_level ? Number.parseInt(formData.toxicity_level) : undefined,
        storage_unit: formData.storage_unit,
        application_unit: formData.application_unit,
        conversion_factor: Number.parseFloat(formData.conversion_factor) || 1,
        minimum_stock: Number.parseFloat(formData.minimum_stock) || 0,
        description: formData.description || undefined,
        safety_instructions: formData.safety_instructions || undefined,
        storage_conditions: formData.storage_conditions || undefined,
        expiration_months: formData.expiration_months ? Number.parseInt(formData.expiration_months) : undefined,
      })

      if (result.success) {
        toast.success("Producto creado correctamente")
        setOpen(false)
        setFormData({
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
      } else {
        toast.error(result.error || "Error al crear el producto")
      }
    } catch (error) {
      toast.error("Error al crear el producto")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Agregar Producto
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Agregar Producto al Inventario</DialogTitle>
          <DialogDescription>Registra un nuevo producto químico en el inventario.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Información básica */}
          <div className="space-y-4">
            <h3 className="font-semibold text-sm text-muted-foreground">Información Básica</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <Label htmlFor="name">Nombre del Producto *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Ej: Rodenticida Brodifacoum"
                  required
                />
              </div>
              <div>
                <Label htmlFor="internal_code">Código Interno</Label>
                <Input
                  id="internal_code"
                  value={formData.internal_code}
                  onChange={(e) => setFormData({ ...formData, internal_code: e.target.value })}
                  placeholder="Ej: ROD-001"
                />
              </div>
              <div>
                <Label htmlFor="brand">Marca</Label>
                <Input
                  id="brand"
                  value={formData.brand}
                  onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                  placeholder="Ej: BASF"
                />
              </div>
              <div>
                <Label htmlFor="service_category">Categoría de Servicio</Label>
                <Select
                  value={formData.service_category}
                  onValueChange={(value) => setFormData({ ...formData, service_category: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Todas las categorías" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Todas (general)</SelectItem>
                    <SelectItem value="desratizacion">Desratización</SelectItem>
                    <SelectItem value="desinsectacion">Desinsectación</SelectItem>
                    <SelectItem value="higienizado">Higienizado</SelectItem>
                    <SelectItem value="sanitizacion">Sanitización</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground mt-1">
                  Dejar vacío si el producto aplica a todas las categorías
                </p>
              </div>
            </div>
          </div>

          {/* Registros sanitarios */}
          <div className="space-y-4">
            <h3 className="font-semibold text-sm text-muted-foreground">Registros Sanitarios</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="isp_registry">Registro ISP</Label>
                <Input
                  id="isp_registry"
                  value={formData.isp_registry}
                  onChange={(e) => setFormData({ ...formData, isp_registry: e.target.value })}
                  placeholder="Número de registro ISP"
                />
              </div>
              <div>
                <Label htmlFor="sag_registry">Registro SAG</Label>
                <Input
                  id="sag_registry"
                  value={formData.sag_registry}
                  onChange={(e) => setFormData({ ...formData, sag_registry: e.target.value })}
                  placeholder="Número de registro SAG"
                />
              </div>
            </div>
          </div>

          {/* Composición */}
          <div className="space-y-4">
            <h3 className="font-semibold text-sm text-muted-foreground">Composición</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="active_ingredient">Ingrediente Activo</Label>
                <Input
                  id="active_ingredient"
                  value={formData.active_ingredient}
                  onChange={(e) => setFormData({ ...formData, active_ingredient: e.target.value })}
                  placeholder="Ej: Brodifacoum"
                />
              </div>
              <div>
                <Label htmlFor="concentration">Concentración</Label>
                <Input
                  id="concentration"
                  value={formData.concentration}
                  onChange={(e) => setFormData({ ...formData, concentration: e.target.value })}
                  placeholder="Ej: 0.005%"
                />
              </div>
              <div>
                <Label htmlFor="toxicity_level">Nivel de Toxicidad</Label>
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
                <Label htmlFor="expiration_months">Meses hasta Vencimiento</Label>
                <Input
                  id="expiration_months"
                  type="number"
                  value={formData.expiration_months}
                  onChange={(e) => setFormData({ ...formData, expiration_months: e.target.value })}
                  placeholder="Ej: 24"
                />
              </div>
            </div>
          </div>

          {/* Unidades y conversión */}
          <div className="space-y-4">
            <h3 className="font-semibold text-sm text-muted-foreground">Unidades y Stock</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="storage_unit">Unidad de Almacenamiento *</Label>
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
                <Label htmlFor="application_unit">Unidad de Aplicación *</Label>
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
                <Label htmlFor="conversion_factor">Factor de Conversión</Label>
                <Input
                  id="conversion_factor"
                  type="number"
                  value={formData.conversion_factor}
                  onChange={(e) => setFormData({ ...formData, conversion_factor: e.target.value })}
                  placeholder="Ej: 1000 (1 lt = 1000 ml)"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Cuántas unidades de aplicación hay en 1 unidad de almacenamiento
                </p>
              </div>
              <div>
                <Label htmlFor="minimum_stock">Stock Mínimo</Label>
                <Input
                  id="minimum_stock"
                  type="number"
                  value={formData.minimum_stock}
                  onChange={(e) => setFormData({ ...formData, minimum_stock: e.target.value })}
                  placeholder="Ej: 5"
                />
              </div>
            </div>
          </div>

          {/* Información adicional */}
          <div className="space-y-4">
            <h3 className="font-semibold text-sm text-muted-foreground">Información Adicional</h3>
            <div>
              <Label htmlFor="description">Descripción</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Descripción del producto..."
                rows={2}
              />
            </div>
            <div>
              <Label htmlFor="safety_instructions">Instrucciones de Seguridad</Label>
              <Textarea
                id="safety_instructions"
                value={formData.safety_instructions}
                onChange={(e) => setFormData({ ...formData, safety_instructions: e.target.value })}
                placeholder="EPP requerido, precauciones..."
                rows={2}
              />
            </div>
            <div>
              <Label htmlFor="storage_conditions">Condiciones de Almacenamiento</Label>
              <Textarea
                id="storage_conditions"
                value={formData.storage_conditions}
                onChange={(e) => setFormData({ ...formData, storage_conditions: e.target.value })}
                placeholder="Temperatura, humedad, etc."
                rows={2}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Crear Producto
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
