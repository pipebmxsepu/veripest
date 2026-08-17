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
import { Checkbox } from "@/components/ui/checkbox"
import { Plus, Loader2, Beaker, Shield, Package, FileText, Tag, Layers } from "lucide-react"
import { createInventoryProduct } from "@/actions/inventory"
import { toast } from "sonner"

const SERVICE_CATEGORIES = [
  { value: "desratizacion", label: "Desratizacion", icon: "🐀" },
  { value: "desinsectacion", label: "Desinsectacion", icon: "🪳" },
  { value: "control_aves", label: "Control de Aves", icon: "🐦" },
  { value: "higienizado", label: "Higienizado", icon: "🧹" },
  { value: "sanitizacion", label: "Sanitizacion", icon: "🧴" },
  { value: "exclusion_plagas", label: "Exclusion de Plagas", icon: "🛡️" },
]

const FORMULATIONS = [
  { value: "liquido", label: "Liquido" },
  { value: "polvo", label: "Polvo" },
  { value: "gel", label: "Gel" },
  { value: "bloque", label: "Bloque" },
  { value: "granulado", label: "Granulado" },
  { value: "aerosol", label: "Aerosol" },
  { value: "emulsion", label: "Emulsion" },
  { value: "solucion", label: "Solucion" },
  { value: "jeringa", label: "Jeringa" },
  { value: "lamina", label: "Lamina" },
  { value: "otro", label: "Otro" },
]

export function CreateProductDialog() {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    name: "",
    internal_code: "",
    brand: "",
    service_categories: [] as string[],
    isp_registry: "",
    isp_link: "",
    manufacturer_link: "",
    sag_registry: "",
    active_ingredient: "",
    formulation: "",
    concentration: "",
    dose: "",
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

  const toggleService = (value: string) => {
    setFormData((prev) => ({
      ...prev,
      service_categories: prev.service_categories.includes(value)
        ? prev.service_categories.filter((s) => s !== value)
        : [...prev.service_categories, value],
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const result = await createInventoryProduct({
        name: formData.name,
        internal_code: formData.internal_code || undefined,
        brand: formData.brand || undefined,
        service_categories: formData.service_categories.length > 0 ? formData.service_categories : undefined,
        isp_registry: formData.isp_registry || undefined,
        isp_link: formData.isp_link || undefined,
        manufacturer_link: formData.manufacturer_link || undefined,
        sag_registry: formData.sag_registry || undefined,
        active_ingredient: formData.active_ingredient || undefined,
        formulation: formData.formulation || undefined,
        concentration: formData.concentration || undefined,
        dose: formData.dose || undefined,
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
          name: "", internal_code: "", brand: "", service_categories: [],
          isp_registry: "", isp_link: "", manufacturer_link: "", sag_registry: "",
          active_ingredient: "", formulation: "", concentration: "", dose: "",
          toxicity_level: "", storage_unit: "lt", application_unit: "ml",
          conversion_factor: "1000", minimum_stock: "0", description: "",
          safety_instructions: "", storage_conditions: "", expiration_months: "",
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

  const updateField = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button data-tour="inventory-new-button">
          <Plus className="mr-2 h-4 w-4" />
          Agregar Producto
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col p-0">
        <DialogHeader className="px-6 pt-6 pb-4">
          <DialogTitle>Agregar Producto al Inventario</DialogTitle>
          <DialogDescription>Registra un nuevo producto quimico en el inventario.</DialogDescription>
        </DialogHeader>
        <form id="create-product-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 space-y-5">
          {/* ── Identificacion ── */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-primary/10 p-1.5">
                <Tag className="h-4 w-4 text-primary" />
              </div>
              <h3 className="text-sm font-semibold text-foreground">Identificacion</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <Label htmlFor="name" className="mb-1.5">Nombre Comercial *</Label>
                <Input id="name" value={formData.name} onChange={(e) => updateField("name", e.target.value)} placeholder="Ej: Rodenticida Brodifacoum" required />
              </div>
              <div>
                <Label htmlFor="brand" className="mb-1.5">Laboratorio *</Label>
                <Input id="brand" value={formData.brand} onChange={(e) => updateField("brand", e.target.value)} placeholder="Ej: BASF, Bayer, Syngenta" />
              </div>
              <div>
                <Label htmlFor="internal_code" className="mb-1.5">Codigo Interno</Label>
                <Input id="internal_code" value={formData.internal_code} onChange={(e) => updateField("internal_code", e.target.value)} placeholder="Ej: ROD-001" />
              </div>
            </div>
          </div>

          <div className="h-px bg-border" />

          {/* ── Servicios ── */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-primary/10 p-1.5">
                <Layers className="h-4 w-4 text-primary" />
              </div>
              <h3 className="text-sm font-semibold text-foreground">Servicio(s) *</h3>
            </div>
            <p className="text-[11px] text-muted-foreground">Selecciona los servicios en los que se puede utilizar este producto.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {SERVICE_CATEGORIES.map((cat) => (
                <div
                  key={cat.value}
                  role="checkbox"
                  aria-checked={formData.service_categories.includes(cat.value)}
                  tabIndex={0}
                  onClick={() => toggleService(cat.value)}
                  onKeyDown={(e) => {
                    if (e.key === " " || e.key === "Enter") {
                      e.preventDefault()
                      toggleService(cat.value)
                    }
                  }}
                  className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                    formData.service_categories.includes(cat.value)
                      ? "border-primary bg-primary/5 shadow-sm ring-1 ring-primary/20"
                      : "border-border hover:border-border/80 hover:bg-muted/30"
                  }`}
                >
                  <Checkbox
                    checked={formData.service_categories.includes(cat.value)}
                    className="pointer-events-none"
                  />
                  <span className="text-base">{cat.icon}</span>
                  <span className={`text-xs font-medium ${formData.service_categories.includes(cat.value) ? "text-primary" : "text-foreground"}`}>
                    {cat.label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="h-px bg-border" />

          {/* ── Composicion ── */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-indigo-50 dark:bg-indigo-900/30 p-1.5">
                <Beaker className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              </div>
              <h3 className="text-sm font-semibold text-foreground">Composicion</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="active_ingredient" className="mb-1.5">Ingrediente Activo *</Label>
                <Input id="active_ingredient" value={formData.active_ingredient} onChange={(e) => updateField("active_ingredient", e.target.value)} placeholder="Ej: Brodifacoum" />
              </div>
              <div>
                <Label htmlFor="formulation" className="mb-1.5">Formulacion *</Label>
                <Select value={formData.formulation} onValueChange={(value) => updateField("formulation", value)}>
                  <SelectTrigger><SelectValue placeholder="Seleccionar" /></SelectTrigger>
                  <SelectContent>
                    {FORMULATIONS.map((f) => (
                      <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="concentration" className="mb-1.5">Concentracion *</Label>
                <Input id="concentration" value={formData.concentration} onChange={(e) => updateField("concentration", e.target.value)} placeholder="Ej: 0.005%" />
              </div>
              <div>
                <Label htmlFor="dose" className="mb-1.5">Dosis *</Label>
                <Input id="dose" value={formData.dose} onChange={(e) => updateField("dose", e.target.value)} placeholder="Ej: 5ml/m2" />
              </div>
            </div>
          </div>

          <div className="h-px bg-border" />

          {/* ── Registros Sanitarios ── */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-amber-50 dark:bg-amber-900/30 p-1.5">
                <Shield className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              </div>
              <h3 className="text-sm font-semibold text-foreground">Registros Sanitarios</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="isp_registry" className="mb-1.5">Registro ISP *</Label>
                <Input id="isp_registry" value={formData.isp_registry} onChange={(e) => updateField("isp_registry", e.target.value)} placeholder="Numero de registro ISP" />
              </div>
              <div>
                <Label htmlFor="isp_link" className="mb-1.5">Link ISP</Label>
                <Input id="isp_link" type="url" value={formData.isp_link} onChange={(e) => updateField("isp_link", e.target.value)} placeholder="https://..." />
              </div>
              <div>
                <Label htmlFor="sag_registry" className="mb-1.5">Registro SAG</Label>
                <Input id="sag_registry" value={formData.sag_registry} onChange={(e) => updateField("sag_registry", e.target.value)} placeholder="Numero de registro SAG" />
              </div>
              <div>
                <Label htmlFor="manufacturer_link" className="mb-1.5">Link del Fabricante</Label>
                <Input id="manufacturer_link" type="url" value={formData.manufacturer_link} onChange={(e) => updateField("manufacturer_link", e.target.value)} placeholder="https://..." />
              </div>
              <div>
                <Label htmlFor="toxicity_level" className="mb-1.5">Clase Toxicologica</Label>
                <Select value={formData.toxicity_level} onValueChange={(value) => updateField("toxicity_level", value)}>
                  <SelectTrigger><SelectValue placeholder="Seleccionar nivel" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">Nivel 1 - Baja</SelectItem>
                    <SelectItem value="2">Nivel 2 - Media</SelectItem>
                    <SelectItem value="3">Nivel 3 - Alta</SelectItem>
                    <SelectItem value="4">Nivel 4 - Extrema</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="expiration_months" className="mb-1.5">Meses hasta Vencimiento</Label>
                <Input id="expiration_months" type="number" value={formData.expiration_months} onChange={(e) => updateField("expiration_months", e.target.value)} placeholder="Ej: 24" />
              </div>
            </div>
          </div>

          <div className="h-px bg-border" />

          {/* ── Unidades y Stock ── */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-emerald-50 dark:bg-emerald-900/30 p-1.5">
                <Package className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <h3 className="text-sm font-semibold text-foreground">Unidades y Stock</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="storage_unit" className="mb-1.5">Unidad de Almacenamiento *</Label>
                <Select value={formData.storage_unit} onValueChange={(value) => updateField("storage_unit", value)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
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
                <Label htmlFor="application_unit" className="mb-1.5">Unidad de Aplicacion *</Label>
                <Select value={formData.application_unit} onValueChange={(value) => updateField("application_unit", value)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ml">Mililitros (ml)</SelectItem>
                    <SelectItem value="gr">Gramos (gr)</SelectItem>
                    <SelectItem value="unit">Unidades</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="conversion_factor" className="mb-1.5">Factor de Conversion</Label>
                <Input id="conversion_factor" type="number" value={formData.conversion_factor} onChange={(e) => updateField("conversion_factor", e.target.value)} placeholder="Ej: 1000" />
                <p className="text-[11px] text-muted-foreground mt-0.5">Unidades de aplicacion por unidad de almacenamiento</p>
              </div>
              <div>
                <Label htmlFor="minimum_stock" className="mb-1.5">Stock Minimo</Label>
                <Input id="minimum_stock" type="number" value={formData.minimum_stock} onChange={(e) => updateField("minimum_stock", e.target.value)} placeholder="Ej: 5" />
              </div>
            </div>
          </div>

          <div className="h-px bg-border" />

          {/* ── Adicional ── */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-purple-50 dark:bg-purple-900/30 p-1.5">
                <FileText className="h-4 w-4 text-purple-600 dark:text-purple-400" />
              </div>
              <h3 className="text-sm font-semibold text-foreground">Informacion Adicional</h3>
            </div>
            <div className="space-y-3">
              <div>
                <Label htmlFor="description" className="mb-1.5">Descripcion</Label>
                <Textarea id="description" value={formData.description} onChange={(e) => updateField("description", e.target.value)} placeholder="Descripcion del producto..." rows={2} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="safety_instructions" className="mb-1.5">Instrucciones de Seguridad</Label>
                  <Textarea id="safety_instructions" value={formData.safety_instructions} onChange={(e) => updateField("safety_instructions", e.target.value)} placeholder="EPP requerido, precauciones..." rows={2} />
                </div>
                <div>
                  <Label htmlFor="storage_conditions" className="mb-1.5">Condiciones de Almacenamiento</Label>
                  <Textarea id="storage_conditions" value={formData.storage_conditions} onChange={(e) => updateField("storage_conditions", e.target.value)} placeholder="Temperatura, humedad, etc." rows={2} />
                </div>
              </div>
            </div>
          </div>

        </form>
        <div className="flex-shrink-0 bg-background px-6 pt-3 pb-4 border-t border-border flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
          <Button type="submit" form="create-product-form" disabled={loading}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Crear Producto
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
