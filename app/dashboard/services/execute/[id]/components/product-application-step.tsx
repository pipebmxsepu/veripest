"use client"

import { useState, useEffect } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Plus, Trash2, Beaker, Package, AlertTriangle, Check, ChevronsUpDown } from "lucide-react"
import {
  getProductsForApplication,
  addProductApplication,
  getProductApplications,
  removeProductApplication,
} from "@/actions/service-execution"
import type { ProductApplication } from "@/types/service-execution"
import { toast } from "sonner"
import { cn } from "@/lib/utils"

interface ProductApplicationStepProps {
  executionId: string
  onComplete: () => void
}

const APPLICATION_METHODS = [
  { value: "aspersion", label: "Aspersión" },
  { value: "nebulizacion", label: "Nebulización" },
  { value: "gel", label: "Gel" },
  { value: "polvo", label: "Polvo" },
  { value: "cebo", label: "Cebo" },
  { value: "fumigacion", label: "Fumigación" },
  { value: "inyeccion", label: "Inyección" },
]

const TARGET_PESTS = [
  { value: "roedores", label: "Roedores" },
  { value: "cucarachas", label: "Cucarachas" },
  { value: "hormigas", label: "Hormigas" },
  { value: "moscas", label: "Moscas" },
  { value: "mosquitos", label: "Mosquitos" },
  { value: "aracnidos", label: "Arácnidos" },
  { value: "termitas", label: "Termitas" },
  { value: "polillas", label: "Polillas" },
  { value: "general", label: "Control General" },
]

export function ProductApplicationStep({ executionId, onComplete }: ProductApplicationStepProps) {
  const [products, setProducts] = useState<any[]>([])
  const [applications, setApplications] = useState<ProductApplication[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [productOpen, setProductOpen] = useState(false)
  const [technicianId, setTechnicianId] = useState<string>("")
  const [selectedProductId, setSelectedProductId] = useState<string>("")
  const [quantity, setQuantity] = useState<string>("")
  const [applicationMethod, setApplicationMethod] = useState<string>("")
  const [targetPest, setTargetPest] = useState<string>("")

  useEffect(() => {
    loadData()
  }, [executionId])

  const loadData = async () => {
    setLoading(true)
    const applicationsResult = await getProductApplications(executionId)
    if (applicationsResult.success) {
      setApplications(applicationsResult.data || [])
    }

    const executionResponse = await fetch(`/api/service-executions/${executionId}`)
    if (executionResponse.ok) {
      const executionData = await executionResponse.json()
      const techId = executionData.technician_id
      setTechnicianId(techId)

      if (techId) {
        const productsResult = await getProductsForApplication(techId)
        if (productsResult.success) {
          setProducts(productsResult.data || [])
        }
      }
    }

    setLoading(false)
  }

  const selectedProduct = products.find((p) => p.id === selectedProductId)

  const handleAddApplication = async () => {
    if (!selectedProductId || !quantity || !applicationMethod || !targetPest) {
      toast.error("Complete todos los campos")
      return
    }

    const qty = Number.parseFloat(quantity)
    if (isNaN(qty) || qty <= 0) {
      toast.error("Cantidad inválida")
      return
    }

    if (selectedProduct && qty > (selectedProduct.technician_stock || 0)) {
      toast.error(
        `Stock insuficiente en bodega del técnico. Disponible: ${selectedProduct.technician_stock}${selectedProduct.application_unit}`,
      )
      return
    }

    setSaving(true)
    const result = await addProductApplication(executionId, selectedProductId, qty, applicationMethod, targetPest, [])

    if (result.success) {
      toast.success("Producto agregado y descontado de bodega del técnico")
      setDialogOpen(false)
      resetForm()
      loadData()
    } else {
      toast.error(result.error || "Error al agregar producto")
    }
    setSaving(false)
  }

  const handleRemoveApplication = async (applicationId: string) => {
    const result = await removeProductApplication(applicationId)
    if (result.success) {
      toast.success("Producto eliminado")
      loadData()
    } else {
      toast.error(result.error || "Error al eliminar")
    }
  }

  const resetForm = () => {
    setSelectedProductId("")
    setQuantity("")
    setApplicationMethod("")
    setTargetPest("")
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Header with Add Button */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-medium">Productos Aplicados</h3>
          <p className="text-sm text-muted-foreground">{applications.length} producto(s) registrado(s)</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="h-4 w-4 mr-2" />
              Agregar Producto
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Agregar Producto</DialogTitle>
            </DialogHeader>

            <div className="space-y-4 py-4">
              {/* Product Selector */}
              <div className="space-y-2">
                <Label>Producto *</Label>
                <Popover open={productOpen} onOpenChange={setProductOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-expanded={productOpen}
                      className="w-full justify-between bg-transparent"
                    >
                      {selectedProduct ? (
                        <span className="truncate">{selectedProduct.name}</span>
                      ) : (
                        "Seleccionar producto..."
                      )}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-full p-0 z-[110]">
                    <Command>
                      <CommandInput placeholder="Buscar producto..." />
                      <CommandList>
                        <CommandEmpty>No se encontraron productos en bodega del técnico</CommandEmpty>
                        <CommandGroup>
                          {products.map((product) => (
                            <CommandItem
                              key={product.id}
                              value={product.name}
                              onSelect={() => {
                                setSelectedProductId(product.id)
                                setProductOpen(false)
                              }}
                            >
                              <Check
                                className={cn(
                                  "mr-2 h-4 w-4",
                                  selectedProductId === product.id ? "opacity-100" : "opacity-0",
                                )}
                              />
                              <div className="flex-1 min-w-0">
                                <p className="truncate">{product.name}</p>
                                <p className="text-xs text-muted-foreground">
                                  Stock: {product.technician_stock} {product.application_unit}
                                </p>
                              </div>
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
                {selectedProduct && (
                  <p className="text-xs text-muted-foreground">
                    Disponible en bodega del técnico: {selectedProduct.technician_stock}{" "}
                    {selectedProduct.application_unit}
                  </p>
                )}
              </div>

              {/* Quantity */}
              <div className="space-y-2">
                <Label htmlFor="quantity">Cantidad *</Label>
                <div className="flex gap-2">
                  <Input
                    id="quantity"
                    type="number"
                    step="0.1"
                    min="0"
                    placeholder="0"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="flex-1"
                  />
                  <span className="flex items-center text-sm text-muted-foreground min-w-[60px]">
                    {selectedProduct?.application_unit || selectedProduct?.storage_unit || "unidad"}
                  </span>
                </div>
              </div>

              {/* Application Method */}
              <div className="space-y-2">
                <Label>Método de Aplicación *</Label>
                <Select value={applicationMethod} onValueChange={setApplicationMethod}>
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccionar método..." />
                  </SelectTrigger>
                  <SelectContent>
                    {APPLICATION_METHODS.map((method) => (
                      <SelectItem key={method.value} value={method.value}>
                        {method.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Target Pest */}
              <div className="space-y-2">
                <Label>Plaga Objetivo *</Label>
                <Select value={targetPest} onValueChange={setTargetPest}>
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccionar plaga..." />
                  </SelectTrigger>
                  <SelectContent>
                    {TARGET_PESTS.map((pest) => (
                      <SelectItem key={pest.value} value={pest.value}>
                        {pest.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={handleAddApplication} disabled={saving}>
                {saving ? "Agregando..." : "Agregar"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Applications List */}
      {applications.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-8">
            <Beaker className="h-10 w-10 text-muted-foreground mb-3" />
            <p className="text-muted-foreground text-center">
              No se han aplicado productos aún.
              <br />
              <span className="text-sm">Agregue los productos utilizados en este servicio.</span>
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {applications.map((app) => (
            <Card key={app.id}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                      <Package className="h-5 w-5 text-primary" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium truncate">{app.product_name}</p>
                      <div className="flex flex-wrap gap-2 mt-1">
                        <Badge variant="secondary" className="text-xs">
                          {app.quantity_used} {app.unit}
                        </Badge>
                        {app.application_method && (
                          <Badge variant="outline" className="text-xs">
                            {APPLICATION_METHODS.find((m) => m.value === app.application_method)?.label ||
                              app.application_method}
                          </Badge>
                        )}
                        {app.target_pest && (
                          <Badge variant="outline" className="text-xs">
                            {TARGET_PESTS.find((p) => p.value === app.target_pest)?.label || app.target_pest}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="shrink-0 text-destructive hover:text-destructive"
                    onClick={() => handleRemoveApplication(app.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Info Alert */}
      <div className="flex items-start gap-3 p-4 rounded-lg bg-blue-500/10 text-blue-600">
        <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
        <div className="text-sm">
          <p className="font-medium">Los productos se descontarán de la bodega del técnico</p>
          <p className="text-blue-600/80">
            Al agregar un producto, la cantidad se restará automáticamente del stock disponible en la bodega del técnico
            asignado.
          </p>
        </div>
      </div>

      {/* Complete Button */}
      <div className="flex justify-end pt-4 border-t">
        <Button onClick={onComplete}>{applications.length === 0 ? "Continuar sin productos" : "Continuar"}</Button>
      </div>
    </div>
  )
}
