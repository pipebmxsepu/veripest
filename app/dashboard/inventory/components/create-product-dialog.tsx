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
import { Plus, Loader2, Beaker, Shield, Package, FileText, Tag, FlaskConical, Hash, Boxes, LayoutTemplate } from "lucide-react"
import { createInventoryProduct } from "@/actions/inventory"
import { toast } from "sonner"

export function CreateProductDialog() {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null)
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

  const PRODUCT_TEMPLATES = [
    { name: "Rodenticida bloques", category: "desratizacion", unit: "kg", appUnit: "gr", conversion: "1000", toxicity: "3", desc: "Cebo rodenticida en forma de bloque para control de roedores" },
    { name: "Insecticida líquido", category: "desinsectacion", unit: "lt", appUnit: "ml", conversion: "1000", toxicity: "2", desc: "Insecticida líquido de uso general para control de insectos" },
    { name: "Gel USB / Insecticida gel", category: "desinsectacion", unit: "unit", appUnit: "unit", conversion: "1", toxicity: "2", desc: "Gel insecticida en jeringa para aplicación precisa" },
    { name: "Desinfectante", category: "sanitizacion", unit: "lt", appUnit: "ml", conversion: "1000", toxicity: "1", desc: "Desinfectante de amplio espectro para superficies" },
  ]

  const applyTemplate = (template: typeof PRODUCT_TEMPLATES[0]) => {
    setSelectedTemplate(template.name)
    setFormData({
      ...formData,
      name: template.name,
      service_category: template.category,
      storage_unit: template.unit,
      application_unit: template.appUnit,
      conversion_factor: template.conversion,
      toxicity_level: template.toxicity,
      description: template.desc,
    })
  }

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
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Template Selector */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-indigo-50 dark:bg-indigo-900/30 p-1.5">
                <LayoutTemplate className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              </div>
              <h3 className="text-sm font-semibold text-foreground">Usar Template</h3>
            </div>
            <div className="flex flex-wrap gap-2">
              {PRODUCT_TEMPLATES.map((t) => (
                <button key={t.name} type="button" onClick={() => applyTemplate(t)} className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  selectedTemplate === t.name
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border/60 hover:bg-muted/50"
                }`}>
                  {t.name}
                </button>
              ))}
            </div>
          </div>

          <div className="h-px bg-border" />

          {/* ── Información Básica ── */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-primary/10 p-1.5">
                <Package className="h-4 w-4 text-primary" />
              </div>
              <h3 className="text-sm font-semibold text-foreground">Información Básica</h3>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <Label htmlFor="name" className="flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5 text-muted-foreground" />
                  Nombre del Producto *
                </Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Ej: Rodenticida Brodifacoum"
                  required
                />
              </div>
              <div>
                <Label htmlFor="internal_code" className="flex items-center gap-1.5">
                  <Hash className="h-3.5 w-3.5 text-muted-foreground" />
                  Código Interno
                </Label>
                <Input
                  id="internal_code"
                  value={formData.internal_code}
                  onChange={(e) => setFormData({ ...formData, internal_code: e.target.value })}
                  placeholder="Ej: ROD-001"
                />
              </div>
              <div>
                <Label htmlFor="brand" className="flex items-center gap-1.5">
                  <Boxes className="h-3.5 w-3.5 text-muted-foreground" />
                  Marca
                </Label>
                <Input
                  id="brand"
                  value={formData.brand}
                  onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                  placeholder="Ej: BASF"
                />
              </div>
              <div>
                <Label htmlFor="service_category" className="flex items-center gap-1.5">
                  <FlaskConical className="h-3.5 w-3.5 text-muted-foreground" />
                  Categoría de Servicio
                </Label>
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
                  Dejar vacío si aplica a todas las categorías
                </p>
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

          <div className="h-px bg-border" />

          {/* ── Composición ── */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-blue-50 dark:bg-blue-900/30 p-1.5">
                <Beaker className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              </div>
              <h3 className="text-sm font-semibold text-foreground">Composición</h3>
            </div>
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
                    <SelectItem value="1">Nivel 1 - Baja</SelectItem>
                    <SelectItem value="2">Nivel 2 - Media</SelectItem>
                    <SelectItem value="3">Nivel 3 - Alta</SelectItem>
                    <SelectItem value="4">Nivel 4 - Extrema</SelectItem>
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
                <Label htmlFor="storage_unit" className="flex items-center gap-1.5">
                  <Package className="h-3.5 w-3.5 text-muted-foreground" />
                  Unidad de Almacenamiento *
                </Label>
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
                <Label htmlFor="application_unit" className="flex items-center gap-1.5">
                  <Beaker className="h-3.5 w-3.5 text-muted-foreground" />
                  Unidad de Aplicación *
                </Label>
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

          <div className="h-px bg-border" />

          {/* ── Información Adicional ── */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-purple-50 dark:bg-purple-900/30 p-1.5">
                <FileText className="h-4 w-4 text-purple-600 dark:text-purple-400" />
              </div>
              <h3 className="text-sm font-semibold text-foreground">Información Adicional</h3>
            </div>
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

          <div className="sticky bottom-0 bg-background pt-3 pb-1 border-t border-border flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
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
