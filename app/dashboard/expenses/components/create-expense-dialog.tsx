"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import {
  Plus,
  Search,
  Package,
  AlertCircle,
  Calculator,
  Receipt,
  CreditCard,
  ShoppingCart,
  Trash2,
  Check,
  ChevronRight,
  ChevronLeft,
  ClipboardCheck,
  TrendingUp,
  DollarSign,
} from "lucide-react"
import { toast } from "sonner"
import { createExpense, getExpenseCategories, getSuppliers } from "@/actions/expenses"
import { getInventoryProducts, createInventoryProduct } from "@/actions/inventory"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

interface ExpenseItem {
  product_id?: string
  product_name: string
  purchase_unit: string
  content_per_unit: number
  quantity_purchased: number
  unit_price: number
  subtotal: number
  total_to_inventory: number
  storage_unit?: string
  is_new_product?: boolean
}

interface QuickProduct {
  name: string
  storage_unit: string
  application_unit: string
  category_id?: string
}

const PURCHASE_UNITS = [
  { value: "caja", label: "Caja" },
  { value: "bidon", label: "Bidón" },
  { value: "saco", label: "Saco" },
  { value: "bolsa", label: "Bolsa" },
  { value: "envase", label: "Envase" },
  { value: "unidad", label: "Unidad" },
  { value: "paquete", label: "Paquete" },
  { value: "galon", label: "Galón" },
]

const STEPS = [
  { id: 1, label: "Gasto", icon: ShoppingCart },
  { id: 2, label: "Productos", icon: Package },
  { id: 3, label: "Factura", icon: Receipt },
  { id: 4, label: "Confirmar", icon: ClipboardCheck },
]

function formatCLP(value: number): string {
  return "$" + Math.round(value).toLocaleString("es-CL")
}

function formatCLPInput(value: number): string {
  if (!value) return ""
  return Math.round(value).toLocaleString("es-CL")
}

function parseCLPInput(value: string): number {
  const cleaned = value.replace(/[^0-9]/g, "")
  return cleaned ? Number.parseInt(cleaned, 10) : 0
}

export function CreateExpenseDialog() {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [currentStep, setCurrentStep] = useState(1)
  const [categories, setCategories] = useState<any[]>([])
  const [suppliers, setSuppliers] = useState<any[]>([])
  const [products, setProducts] = useState<any[]>([])

  const [categoryId, setCategoryId] = useState("")
  const [supplierId, setSupplierId] = useState("")
  const [newSupplierName, setNewSupplierName] = useState("")
  const [invoiceNumber, setInvoiceNumber] = useState("")
  const [purchaseDate, setPurchaseDate] = useState("")
  const [dueDate, setDueDate] = useState("")
  const [description, setDescription] = useState("")
  const [isPaid, setIsPaid] = useState(false)
  const [paymentDate, setPaymentDate] = useState("")
  const [paymentMethod, setPaymentMethod] = useState("")
  const [items, setItems] = useState<ExpenseItem[]>([])

  const [showQuickProductModal, setShowQuickProductModal] = useState(false)
  const [quickProductIndex, setQuickProductIndex] = useState<number | null>(null)
  const [quickProduct, setQuickProduct] = useState<QuickProduct>({
    name: "",
    storage_unit: "lt",
    application_unit: "ml",
  })
  const [creatingProduct, setCreatingProduct] = useState(false)

  useEffect(() => {
    if (open) {
      loadInitialData()
      setCurrentStep(1)
    }
  }, [open])

  const loadInitialData = async () => {
    const [categoriesData, suppliersData, productsData] = await Promise.all([
      getExpenseCategories(),
      getSuppliers(),
      getInventoryProducts(),
    ])
    setCategories(categoriesData || [])
    setSuppliers(suppliersData || [])
    setProducts(productsData || [])
  }

  const selectedCategory = categories.find((c) => c.id === categoryId)
  const updatesInventory = selectedCategory?.updates_inventory === true

  const addItem = () => {
    setItems([
      ...items,
      {
        product_name: "",
        purchase_unit: "caja",
        content_per_unit: 0,
        quantity_purchased: 0,
        unit_price: 0,
        subtotal: 0,
        total_to_inventory: 0,
      },
    ])
  }

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index))
  }

  const updateItem = (index: number, field: keyof ExpenseItem, value: any) => {
    // Forma funcional: algunos handlers (ej. el de "Cantidad" mas abajo)
    // llaman updateItem dos veces seguidas en el mismo tick para dos campos
    // distintos. Con `[...items]` capturado del closure, la segunda llamada
    // partia del mismo `items` desactualizado y pisaba por completo el
    // cambio de la primera -- el campo "Cantidad" nunca quedaba guardado.
    setItems((prev) => {
      const newItems = [...prev]
      newItems[index] = { ...newItems[index], [field]: value }
      const qty = newItems[index].quantity_purchased || 0
      const price = newItems[index].unit_price || 0
      const content = newItems[index].content_per_unit || 0
      newItems[index].subtotal = qty * price
      newItems[index].total_to_inventory = qty * content
      return newItems
    })
  }

  const selectProduct = (index: number, productId: string) => {
    const product = products.find((p) => p.id === productId)
    if (product) {
      const newItems = [...items]
      newItems[index] = {
        ...newItems[index],
        product_id: productId,
        product_name: product.name,
        storage_unit: product.storage_unit,
        is_new_product: false,
      }
      setItems(newItems)
    }
  }

  const openQuickProductModal = (index: number, searchTerm: string) => {
    setQuickProductIndex(index)
    setQuickProduct({
      name: searchTerm,
      storage_unit: "lt",
      application_unit: "ml",
      category_id: categoryId || undefined,
    })
    setShowQuickProductModal(true)
  }

  const handleCreateQuickProduct = async () => {
    if (!quickProduct.name.trim()) {
      toast.error("Ingresa un nombre para el producto")
      return
    }
    setCreatingProduct(true)
    try {
      const result = await createInventoryProduct({
        name: quickProduct.name,
        storage_unit: quickProduct.storage_unit,
        application_unit: quickProduct.application_unit,
        conversion_factor: 1,
        minimum_stock: 0,
      })
      if (result.success && result.product) {
        setProducts([...products, result.product])
        if (quickProductIndex !== null) {
          const newItems = [...items]
          newItems[quickProductIndex] = {
            ...newItems[quickProductIndex],
            product_id: result.product.id,
            product_name: result.product.name,
            storage_unit: result.product.storage_unit,
            is_new_product: true,
          }
          setItems(newItems)
        }
        toast.success("Producto creado. Recuerda completar los datos en Inventario.")
        setShowQuickProductModal(false)
        setQuickProduct({ name: "", storage_unit: "lt", application_unit: "ml" })
        setQuickProductIndex(null)
      } else {
        toast.error(result.error || "Error al crear el producto")
      }
    } catch {
      toast.error("Error al crear el producto")
    } finally {
      setCreatingProduct(false)
    }
  }

  const IVA_RATE = 0.19
  const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0)
  const ivaAmount = subtotal * IVA_RATE
  const totalAmount = subtotal + ivaAmount

  const validateStep = (step: number): boolean => {
    switch (step) {
      case 1:
        if (!categoryId) {
          toast.error("Selecciona una categoría")
          return false
        }
        return true
      case 2:
        if (items.length === 0) {
          toast.error("Agrega al menos un item")
          return false
        }
        if (updatesInventory) {
          if (items.some((i) => !i.product_id)) {
            toast.error("Todos los productos deben estar seleccionados del inventario")
            return false
          }
          if (items.some((i) => !i.quantity_purchased || i.quantity_purchased <= 0)) {
            toast.error("La cantidad comprada debe ser mayor a 0")
            return false
          }
          if (items.some((i) => !i.unit_price || i.unit_price <= 0)) {
            toast.error("El precio por unidad debe ser mayor a 0")
            return false
          }
        } else {
          if (items.some((i) => !i.product_name?.trim())) {
            toast.error("Todos los items deben tener un nombre")
            return false
          }
        }
        return true
      case 3:
        if (!invoiceNumber.trim()) {
          toast.error("Ingresa el número de factura")
          return false
        }
        if (!purchaseDate) {
          toast.error("Selecciona la fecha de compra")
          return false
        }
        return true
      default:
        return true
    }
  }

  const handleNext = () => {
    if (validateStep(currentStep)) {
      setCurrentStep((s) => Math.min(s + 1, 4))
    }
  }

  const handleBack = () => {
    setCurrentStep((s) => Math.max(s - 1, 1))
  }

  const handleSubmit = async () => {
    setLoading(true)
    try {
      const formData = new FormData()
      formData.append("category_id", categoryId)
      formData.append("supplier_id", supplierId || "")
      formData.append("new_supplier_name", newSupplierName || "")
      formData.append("invoice_number", invoiceNumber)
      formData.append("purchase_date", purchaseDate)
      formData.append("due_date", dueDate)
      formData.append("description", description)
      formData.append("subtotal", subtotal.toString())
      formData.append("tax_amount", ivaAmount.toString())
      formData.append("total_amount", totalAmount.toString())
      formData.append("is_paid", isPaid.toString())
      formData.append("payment_date", paymentDate || "")
      formData.append("payment_method", paymentMethod || "")
      formData.append("update_inventory", updatesInventory.toString())
      formData.append(
        "items",
        JSON.stringify(
          items.map((item) => ({
            ...item,
            quantity: item.total_to_inventory,
            total_price: item.subtotal,
          })),
        ),
      )

      const result = await createExpense(formData)
      if (result.success) {
        toast.success(result.message)
        setOpen(false)
        resetForm()
        window.location.reload()
      } else {
        toast.error(result.message)
      }
    } catch {
      toast.error("Error al crear el gasto")
    } finally {
      setLoading(false)
    }
  }

  const resetForm = () => {
    setCurrentStep(1)
    setCategoryId("")
    setSupplierId("")
    setNewSupplierName("")
    setInvoiceNumber("")
    setPurchaseDate("")
    setDueDate("")
    setDescription("")
    setIsPaid(false)
    setPaymentDate("")
    setPaymentMethod("")
    setItems([])
  }

  const STORAGE_UNITS = [
    { value: "lt", label: "Litros (lt)" },
    { value: "kg", label: "Kilogramos (kg)" },
    { value: "ml", label: "Mililitros (ml)" },
    { value: "gr", label: "Gramos (gr)" },
    { value: "unit", label: "Unidades" },
  ]

  const APPLICATION_UNITS = [
    { value: "ml", label: "Mililitros (ml)" },
    { value: "gr", label: "Gramos (gr)" },
    { value: "unit", label: "Unidades" },
  ]

  return (
    <>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button data-tour="expenses-new-button">
            <Plus className="mr-2 h-4 w-4" />
            Registrar Gasto
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-2xl max-h-[92vh] flex flex-col gap-0 p-0 overflow-hidden">
          {/* Header */}
          <div className="px-6 pt-5 pb-4">
            <DialogTitle className="text-lg">Registrar Nuevo Gasto</DialogTitle>
            <DialogDescription className="text-sm mt-1">
              Complete los pasos para registrar el gasto.
            </DialogDescription>
          </div>

          {/* Step Indicator */}
          <div className="px-6 pb-4">
            <div className="flex items-center gap-1">
              {STEPS.map((step, idx) => {
                const Icon = step.icon
                const isActive = currentStep === step.id
                const isCompleted = currentStep > step.id
                return (
                  <div key={step.id} className="flex items-center flex-1">
                    <div className="flex flex-col items-center gap-1 flex-1">
                      <div
                        className={`
                          flex items-center justify-center w-8 h-8 rounded-full text-xs font-semibold transition-all duration-200
                          ${isCompleted ? "bg-primary text-primary-foreground" : ""}
                          ${isActive ? "bg-primary text-primary-foreground ring-2 ring-primary/30 ring-offset-2" : ""}
                          ${!isActive && !isCompleted ? "bg-muted text-muted-foreground" : ""}
                        `}
                      >
                        {isCompleted ? <Check className="h-4 w-4" /> : step.id}
                      </div>
                      <span
                        className={`text-[10px] font-medium hidden sm:block ${
                          isActive ? "text-primary" : isCompleted ? "text-foreground" : "text-muted-foreground"
                        }`}
                      >
                        {step.label}
                      </span>
                    </div>
                    {idx < STEPS.length - 1 && (
                      <div
                        className={`h-0.5 flex-1 mx-1 rounded-full transition-colors ${
                          isCompleted ? "bg-primary" : "bg-muted"
                        }`}
                      />
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          <div className="border-t" />

          {/* Step Content */}
          <div className="flex-1 overflow-y-auto px-6 py-5">
            {/* Step 1: Categoría + Proveedor */}
            {currentStep === 1 && (
              <div className="space-y-5 animate-in fade-in slide-in-from-right-2 duration-300">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-muted-foreground">Categoría del Gasto *</Label>
                  <Select value={categoryId} onValueChange={setCategoryId}>
                    <SelectTrigger className="h-10">
                      <SelectValue placeholder="Seleccionar categoría" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((category) => (
                        <SelectItem key={category.id} value={category.id}>
                          <div className="flex items-center gap-2">
                            {category.category_name}
                            {category.updates_inventory && (
                              <Badge
                                variant="outline"
                                className="text-[10px] px-1.5 py-0 bg-emerald-500/10 text-emerald-600 border-emerald-500/30 font-medium"
                              >
                                Inventario
                              </Badge>
                            )}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {updatesInventory && (
                  <div className="flex items-start gap-3 p-4 bg-emerald-500/5 border border-emerald-500/20 rounded-xl">
                    <div className="p-2 bg-emerald-500/10 rounded-lg shrink-0">
                      <Package className="h-4 w-4 text-emerald-600" />
                    </div>
                    <div className="text-sm space-y-0.5">
                      <p className="font-medium text-emerald-700 dark:text-emerald-400">
                        Actualización automática de inventario
                      </p>
                      <p className="text-muted-foreground text-xs leading-relaxed">
                        Los productos se sumarán al stock al registrar el gasto. Si el producto no existe, puedes
                        crearlo desde el buscador.
                      </p>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-muted-foreground">Proveedor</Label>
                  <Select value={supplierId} onValueChange={setSupplierId}>
                    <SelectTrigger className="h-10">
                      <SelectValue placeholder="Seleccionar o crear nuevo" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="new">+ Crear nuevo proveedor</SelectItem>
                      {suppliers.map((supplier) => (
                        <SelectItem key={supplier.id} value={supplier.id}>
                          {supplier.supplier_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {supplierId === "new" && (
                  <div className="p-3 bg-muted/50 rounded-lg border border-dashed space-y-2">
                    <Label className="text-xs font-medium text-muted-foreground">Nombre del Nuevo Proveedor *</Label>
                    <Input
                      value={newSupplierName}
                      onChange={(e) => setNewSupplierName(e.target.value)}
                      placeholder="Ingrese el nombre del proveedor"
                      className="h-9"
                    />
                    <p className="text-xs text-muted-foreground">
                      Se creará un proveedor rápido. Podrás completar sus datos después en Gestionar Proveedores.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Step 2: Productos */}
            {currentStep === 2 && (
              <div className="space-y-4 animate-in fade-in slide-in-from-right-2 duration-300">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    {updatesInventory ? "Productos" : "Items"} {items.length > 0 && `(${items.length})`}
                  </span>
                  <Button type="button" variant="outline" size="sm" onClick={addItem} className="h-7 text-xs">
                    <Plus className="mr-1 h-3 w-3" />
                    Agregar
                  </Button>
                </div>

                {items.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-10 border border-dashed rounded-xl bg-muted/20">
                    <div className="p-3 bg-muted/50 rounded-full mb-3">
                      <Package className="h-8 w-8 text-muted-foreground/40" />
                    </div>
                    <p className="text-sm text-muted-foreground font-medium">Sin items agregados</p>
                    <p className="text-xs text-muted-foreground/70 mt-1 mb-3">
                      {updatesInventory ? "Busca y agrega productos del inventario" : "Agrega items para registrar el gasto"}
                    </p>
                    <Button type="button" variant="secondary" size="sm" onClick={addItem} className="h-8 text-xs">
                      <Plus className="mr-1 h-3 w-3" />
                      Agregar primer {updatesInventory ? "producto" : "item"}
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {items.map((item, index) => (
                      <div key={index} className="relative group rounded-xl border bg-card hover:border-primary/30 transition-colors">
                        <div className="flex items-center gap-2 px-3 pt-3 pb-0">
                          <span className="flex items-center justify-center w-5 h-5 rounded-full bg-primary/10 text-primary text-[10px] font-bold">
                            {index + 1}
                          </span>
                          <span className="text-xs font-medium text-muted-foreground">Producto {index + 1}</span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => removeItem(index)}
                            className="h-6 w-6 ml-auto opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>

                        <div className="p-3 pt-2 space-y-3">
                          {updatesInventory ? (
                            <ProductCombobox
                              products={products}
                              selectedProductId={item.product_id}
                              onSelect={(productId) => selectProduct(index, productId)}
                              onCreateNew={(searchTerm) => openQuickProductModal(index, searchTerm)}
                            />
                          ) : (
                            <Input
                              placeholder="Nombre del item"
                              value={item.product_name}
                              onChange={(e) => updateItem(index, "product_name", e.target.value)}
                              className="h-9 text-sm"
                            />
                          )}

                          {updatesInventory && item.product_id && (
                            <div className="flex items-center gap-2 flex-wrap">
                              <Badge variant="secondary" className="text-[10px] font-normal">
                                Almacén: {item.storage_unit?.toUpperCase()}
                              </Badge>
                              {item.is_new_product && (
                                <Badge variant="outline" className="text-[10px] font-normal bg-amber-500/10 text-amber-600 border-amber-500/30">
                                  <AlertCircle className="h-3 w-3 mr-1" />
                                  Completar en Inventario
                                </Badge>
                              )}
                            </div>
                          )}

                          {updatesInventory && item.product_id ? (
                            <div className="space-y-3">
                              {/* ── Zona: Lo que compras ── */}
                              <div className="rounded-lg border border-primary/15 bg-primary/[0.02] p-3">
                                <p className="text-[10px] font-semibold uppercase tracking-wider text-primary mb-2.5">
                                  Lo que compras
                                </p>
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                  <div className="space-y-1">
                                    <Label className="text-[11px] font-medium text-muted-foreground">Unidad de compra</Label>
                                    <Select value={item.purchase_unit} onValueChange={(v) => updateItem(index, "purchase_unit", v)}>
                                      <SelectTrigger className="h-8 text-sm">
                                        <SelectValue />
                                      </SelectTrigger>
                                      <SelectContent>
                                        {PURCHASE_UNITS.map((u) => (
                                          <SelectItem key={u.value} value={u.value}>{u.label}</SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                  </div>
                                  <div className="space-y-1">
                                    <Label className="text-[11px] font-medium text-muted-foreground">
                                      Unidades por {item.purchase_unit === "caja" ? "caja" : "unidad"}
                                    </Label>
                                    <Input
                                      type="number"
                                      placeholder="Ej: 5"
                                      value={item.content_per_unit || ""}
                                      onChange={(e) => updateItem(index, "content_per_unit", Number.parseFloat(e.target.value) || 0)}
                                      min="0"
                                      step="0.01"
                                      className="h-8 text-sm"
                                    />
                                    <p className="text-[10px] text-muted-foreground">
                                      Cada {item.purchase_unit} trae {item.content_per_unit || "?"} {item.storage_unit}
                                    </p>
                                  </div>
                                  <div className="space-y-1">
                                    <Label className="text-[11px] font-medium text-muted-foreground">Cantidad comprada</Label>
                                    <Input
                                      type="number"
                                      placeholder="Ej: 2"
                                      value={item.quantity_purchased || ""}
                                      onChange={(e) => updateItem(index, "quantity_purchased", Number.parseFloat(e.target.value) || 0)}
                                      min="0"
                                      step="1"
                                      className="h-8 text-sm"
                                    />
                                    <p className="text-[10px] text-muted-foreground">
                                      {item.quantity_purchased || 0} {item.purchase_unit || "unidades"}
                                    </p>
                                  </div>
                                  <div className="space-y-1">
                                    <Label className="text-[11px] font-medium text-muted-foreground">
                                      Precio neto por {item.purchase_unit}
                                    </Label>
                                    <div className="relative">
                                      <span className="absolute left-2 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">$</span>
                                      <Input
                                        type="text"
                                        inputMode="numeric"
                                        placeholder="0"
                                        value={formatCLPInput(item.unit_price)}
                                        onChange={(e) => updateItem(index, "unit_price", parseCLPInput(e.target.value))}
                                        className="h-8 text-sm pl-6 font-medium"
                                      />
                                    </div>
                                    <p className="text-[10px] text-muted-foreground">
                                      {item.unit_price > 0 ? formatCLP(item.unit_price) : "$0"} por {item.purchase_unit}
                                    </p>
                                  </div>
                                </div>
                              </div>

                              {/* ── Zona: Lo que entra al inventario ── */}
                              {item.quantity_purchased > 0 && item.content_per_unit > 0 && (
                                <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/[0.03] p-3">
                                  <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-600 mb-2.5">
                                    Lo que entra al inventario
                                  </p>
                                  <div className="grid grid-cols-3 gap-3 text-xs">
                                    <div className="flex items-center gap-2">
                                      <div className="w-6 h-6 rounded bg-emerald-500/10 flex items-center justify-center shrink-0">
                                        <Calculator className="h-3 w-3 text-emerald-600" />
                                      </div>
                                      <div>
                                        <p className="text-muted-foreground">Total unidades</p>
                                        <p className="font-semibold text-foreground">
                                          {item.quantity_purchased} x {item.content_per_unit} = {item.total_to_inventory} {item.storage_unit}
                                        </p>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <div className="w-6 h-6 rounded bg-emerald-500/10 flex items-center justify-center shrink-0">
                                        <DollarSign className="h-3 w-3 text-emerald-600" />
                                      </div>
                                      <div>
                                        <p className="text-muted-foreground">Costo total</p>
                                        <p className="font-semibold text-foreground">{formatCLP(item.subtotal)}</p>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <div className="w-6 h-6 rounded bg-emerald-500/10 flex items-center justify-center shrink-0">
                                        <TrendingUp className="h-3 w-3 text-emerald-600" />
                                      </div>
                                      <div>
                                        <p className="text-muted-foreground">Precio / {item.storage_unit}</p>
                                        <p className="font-semibold text-emerald-600">
                                          {formatCLP(item.total_to_inventory > 0 ? item.subtotal / item.total_to_inventory : 0)}
                                        </p>
                                      </div>
                                    </div>
                                  </div>
                                  {item.is_new_product && (
                                    <div className="mt-2 flex items-center gap-1.5 text-[10px] text-amber-600">
                                      <AlertCircle className="h-3 w-3" />
                                      Producto nuevo: completa categoría y estado en Inventario
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="grid grid-cols-3 gap-3">
                              <div className="space-y-1">
                                <Label className="text-[11px] font-medium text-muted-foreground">Cantidad</Label>
                                <Input
                                  type="number"
                                  placeholder="0"
                                  value={item.quantity_purchased || ""}
                                  onChange={(e) => {
                                    const qty = Number.parseFloat(e.target.value) || 0
                                    updateItem(index, "quantity_purchased", qty)
                                    updateItem(index, "content_per_unit", 1)
                                  }}
                                  min="0"
                                  step="1"
                                  className="h-8 text-sm"
                                />
                              </div>
                              <div className="space-y-1">
                                <Label className="text-[11px] font-medium text-muted-foreground">Precio Unitario</Label>
                                <div className="relative">
                                  <span className="absolute left-2 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">$</span>
                                  <Input
                                    type="text"
                                    inputMode="numeric"
                                    placeholder="0"
                                    value={formatCLPInput(item.unit_price)}
                                    onChange={(e) => updateItem(index, "unit_price", parseCLPInput(e.target.value))}
                                    className="h-8 text-sm pl-6 font-medium"
                                  />
                                </div>
                              </div>
                              <div className="space-y-1">
                                <Label className="text-[11px] font-medium text-muted-foreground">Subtotal</Label>
                                <div className="h-8 flex items-center px-3 text-sm font-medium bg-muted/50 rounded-md border">
                                  {formatCLP(item.subtotal)}
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {items.length > 0 && (
                  <div className="rounded-xl border bg-gradient-to-br from-primary/5 via-primary/[0.03] to-transparent p-4 space-y-2.5">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Subtotal Neto</span>
                      <span className="font-medium tabular-nums">{formatCLP(subtotal)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">IVA (19%)</span>
                      <span className="font-medium tabular-nums">{formatCLP(ivaAmount)}</span>
                    </div>
                    <div className="flex justify-between items-baseline pt-2 border-t border-primary/15">
                      <span className="text-sm font-semibold">Total con IVA</span>
                      <span className="text-2xl font-bold text-primary tabular-nums">
                        {formatCLP(totalAmount)}
                      </span>
                    </div>
                    {updatesInventory && items.some((i) => i.total_to_inventory > 0) && (
                      <div className="pt-2 border-t border-primary/10">
                        <div className="flex justify-between items-start">
                          <span className="text-xs text-muted-foreground">Ingreso a inventario</span>
                          <div className="text-right space-y-0.5">
                            {items
                              .filter((i) => i.total_to_inventory > 0)
                              .map((item, idx) => (
                                <div key={idx} className="text-xs">
                                  <span className="text-emerald-600 font-medium">
                                    +{item.total_to_inventory} {item.storage_unit}
                                  </span>
                                  <span className="text-muted-foreground ml-1">({item.product_name})</span>
                                </div>
                              ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Step 3: Factura y Fechas */}
            {currentStep === 3 && (
              <div className="space-y-4 animate-in fade-in slide-in-from-right-2 duration-300">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium text-muted-foreground">N° Factura *</Label>
                    <Input
                      value={invoiceNumber}
                      onChange={(e) => setInvoiceNumber(e.target.value)}
                      className="h-10"
                      placeholder="Ej: 12345"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium text-muted-foreground">Fecha de Compra *</Label>
                    <Input
                      type="date"
                      value={purchaseDate}
                      onChange={(e) => setPurchaseDate(e.target.value)}
                      className="h-10"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium text-muted-foreground">Fecha de Vencimiento</Label>
                    <Input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="h-10"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium text-muted-foreground">Descripción</Label>
                    <Input
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Detalles del gasto"
                      className="h-10"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Step 4: Confirmar */}
            {currentStep === 4 && (
              <div className="space-y-5 animate-in fade-in slide-in-from-right-2 duration-300">
                {/* Pago */}
                <div className="space-y-3">
                  <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Estado de Pago</Label>
                  <div className="flex items-center gap-3 p-3 rounded-lg border bg-muted/20 hover:bg-muted/30 transition-colors">
                    <Checkbox
                      id="isPaid"
                      checked={isPaid}
                      onCheckedChange={(checked) => setIsPaid(checked as boolean)}
                      className="data-[state=checked]:bg-primary"
                    />
                    <Label htmlFor="isPaid" className="cursor-pointer text-sm font-medium flex-1">
                      Marcar como pagado
                    </Label>
                    {isPaid && <Badge variant="secondary" className="text-[10px]">Pagado</Badge>}
                  </div>

                  {isPaid && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pl-2 border-l-2 border-primary/20 ml-4">
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium text-muted-foreground">Fecha de Pago</Label>
                        <Input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} className="h-10" />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium text-muted-foreground">Método de Pago</Label>
                        <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                          <SelectTrigger className="h-10">
                            <SelectValue placeholder="Seleccionar método" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="efectivo">Efectivo</SelectItem>
                            <SelectItem value="transferencia">Transferencia</SelectItem>
                            <SelectItem value="tarjeta_credito">Tarjeta Crédito</SelectItem>
                            <SelectItem value="tarjeta_debito">Tarjeta Débito</SelectItem>
                            <SelectItem value="cheque">Cheque</SelectItem>
                            <SelectItem value="otro">Otro</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  )}
                </div>

                {/* Resumen */}
                <div className="rounded-xl border bg-muted/20 p-4 space-y-3">
                  <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Resumen del Gasto</Label>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                    <span className="text-muted-foreground">Categoría</span>
                    <span className="font-medium text-right">{selectedCategory?.category_name || "—"}</span>
                    <span className="text-muted-foreground">Proveedor</span>
                    <span className="font-medium text-right">
                      {supplierId === "new" ? newSupplierName || "Nuevo" : suppliers.find((s) => s.id === supplierId)?.supplier_name || "—"}
                    </span>
                    <span className="text-muted-foreground">Factura</span>
                    <span className="font-medium text-right">{invoiceNumber || "—"}</span>
                    <span className="text-muted-foreground">Fecha compra</span>
                    <span className="font-medium text-right">{purchaseDate || "—"}</span>
                    <span className="text-muted-foreground">Items</span>
                    <span className="font-medium text-right">{items.length}</span>
                    <span className="text-muted-foreground">Pago</span>
                    <span className="font-medium text-right">{isPaid ? "Pagado" : "Pendiente"}</span>
                  </div>
                  <div className="border-t pt-3 space-y-1.5">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Subtotal Neto</span>
                      <span className="font-medium tabular-nums">{formatCLP(subtotal)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">IVA (19%)</span>
                      <span className="font-medium tabular-nums">{formatCLP(ivaAmount)}</span>
                    </div>
                    <div className="flex justify-between items-baseline pt-2 border-t border-primary/15">
                      <span className="text-sm font-semibold">Total con IVA</span>
                      <span className="text-2xl font-bold text-primary tabular-nums">
                        {formatCLP(totalAmount)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer Navigation */}
          <div className="px-6 py-4 border-t bg-muted/20 flex items-center justify-between">
            {currentStep > 1 ? (
              <Button type="button" variant="ghost" onClick={handleBack} className="text-muted-foreground">
                <ChevronLeft className="mr-1 h-4 w-4" />
                Atrás
              </Button>
            ) : (
              <Button type="button" variant="ghost" onClick={() => setOpen(false)} className="text-muted-foreground">
                Cancelar
              </Button>
            )}

            {currentStep < 4 ? (
              <Button type="button" onClick={handleNext} className="px-6">
                Siguiente
                <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            ) : (
              <Button type="button" onClick={handleSubmit} disabled={loading} className="px-6">
                {loading ? (
                  <>
                    <span className="animate-spin mr-2 h-4 w-4 border-2 border-current border-t-transparent rounded-full" />
                    Registrando...
                  </>
                ) : (
                  <>
                    <Check className="mr-1 h-4 w-4" />
                    Registrar Gasto
                  </>
                )}
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Quick Product Modal */}
      <Dialog open={showQuickProductModal} onOpenChange={setShowQuickProductModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Crear Producto Rápido</DialogTitle>
            <DialogDescription>
              Ingresa los datos básicos del producto. Podrás completar la información restante en Inventario.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">Nombre del Producto *</Label>
              <Input
                value={quickProduct.name}
                onChange={(e) => setQuickProduct({ ...quickProduct, name: e.target.value })}
                placeholder="Ej: Rodenticida Brodifacouma"
                className="h-10"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">Unidad Almacenamiento *</Label>
                <Select value={quickProduct.storage_unit} onValueChange={(v) => setQuickProduct({ ...quickProduct, storage_unit: v })}>
                  <SelectTrigger className="h-10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STORAGE_UNITS.map((u) => (
                      <SelectItem key={u.value} value={u.value}>{u.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">Unidad Aplicación *</Label>
                <Select value={quickProduct.application_unit} onValueChange={(v) => setQuickProduct({ ...quickProduct, application_unit: v })}>
                  <SelectTrigger className="h-10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {APPLICATION_UNITS.map((u) => (
                      <SelectItem key={u.value} value={u.value}>{u.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-start gap-2.5 p-3 bg-amber-500/5 border border-amber-500/20 rounded-lg">
              <AlertCircle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
              <p className="text-xs text-muted-foreground leading-relaxed">
                El producto quedará marcado como "incompleto". Podrás completar los datos (ISP/SAG, toxicidad) en Inventario.
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setShowQuickProductModal(false)}>
              Cancelar
            </Button>
            <Button onClick={handleCreateQuickProduct} disabled={creatingProduct}>
              {creatingProduct ? "Creando..." : "Crear Producto"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function ProductCombobox({
  products,
  selectedProductId,
  onSelect,
  onCreateNew,
}: {
  products: any[]
  selectedProductId?: string
  onSelect: (productId: string) => void
  onCreateNew: (searchTerm: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")

  const selectedProduct = products.find((p) => p.id === selectedProductId)
  const filteredProducts = products.filter((product) => product.name.toLowerCase().includes(searchTerm.toLowerCase()))

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between h-9 text-sm font-normal bg-transparent"
        >
          {selectedProduct ? (
            <span className="truncate">{selectedProduct.name}</span>
          ) : (
            <span className="text-muted-foreground">Buscar o crear producto...</span>
          )}
          <Search className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[300px] sm:w-[380px] p-0 max-h-[60vh] overflow-hidden z-[200]" align="start" sideOffset={4}>
        <Command>
          <CommandInput placeholder="Buscar producto..." value={searchTerm} onValueChange={setSearchTerm} />
          <CommandList className="max-h-[200px] sm:max-h-[280px] overflow-y-auto">
            <CommandEmpty>
              <div className="py-3 px-2 text-center">
                <p className="text-xs sm:text-sm text-muted-foreground mb-2">No se encontró &quot;{searchTerm}&quot;</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    onCreateNew(searchTerm)
                    setOpen(false)
                  }}
                >
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  Crear &quot;{searchTerm}&quot;
                </Button>
              </div>
            </CommandEmpty>
            <CommandGroup>
              {filteredProducts.map((product) => (
                <CommandItem
                  key={product.id}
                  value={product.name}
                  onSelect={() => {
                    onSelect(product.id)
                    setOpen(false)
                    setSearchTerm("")
                  }}
                  className="cursor-pointer py-3 px-3 data-[selected=true]:bg-muted data-[selected=true]:text-foreground aria-selected:bg-muted aria-selected:text-foreground"
                >
                  <div className="flex items-center gap-3 w-full min-w-0">
                    <Package className="h-4 w-4 text-primary shrink-0" />
                    <div className="flex-1 min-w-0 overflow-hidden">
                      <p className="text-sm font-medium truncate mb-1 text-foreground">{product.name}</p>
                      <p className="text-sm text-foreground/80 truncate font-normal">
                        Stock: {product.main_warehouse_stock || 0} {product.storage_unit}
                      </p>
                    </div>
                    <Badge variant="secondary" className="text-xs shrink-0 ml-2 hidden sm:inline-flex">
                      {product.storage_unit?.toUpperCase()}
                    </Badge>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
            {searchTerm && filteredProducts.length > 0 && (
              <div className="border-t p-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full"
                  onClick={() => {
                    onCreateNew(searchTerm)
                    setOpen(false)
                  }}
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Crear nuevo: &quot;{searchTerm}&quot;
                </Button>
              </div>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
