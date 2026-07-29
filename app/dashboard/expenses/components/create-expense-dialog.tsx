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
import { Plus, X, Search, Package, AlertCircle, Calculator } from "lucide-react"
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
  // Purchase unit fields
  purchase_unit: string // caja, bidón, saco, unidad, etc.
  content_per_unit: number // cuánto contiene cada unidad de compra (ej: 5 kg por caja)
  quantity_purchased: number // cantidad de cajas/bidones comprados
  unit_price: number // precio por caja/bidón
  // Calculated fields
  subtotal: number // quantity_purchased * unit_price
  total_to_inventory: number // quantity_purchased * content_per_unit (lo que se suma al stock)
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

export function CreateExpenseDialog() {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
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
  const [receiptFile, setReceiptFile] = useState<File | null>(null)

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
        content_per_unit: 1,
        quantity_purchased: 1,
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
    const newItems = [...items]
    newItems[index] = { ...newItems[index], [field]: value }

    // Recalculate subtotal and total to inventory
    const qty = newItems[index].quantity_purchased || 0
    const price = newItems[index].unit_price || 0
    const content = newItems[index].content_per_unit || 0

    newItems[index].subtotal = qty * price
    newItems[index].total_to_inventory = qty * content

    setItems(newItems)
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
    } catch (error) {
      toast.error("Error al crear el producto")
    } finally {
      setCreatingProduct(false)
    }
  }

  const IVA_RATE = 0.19
  const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0)
  const ivaAmount = subtotal * IVA_RATE
  const totalAmount = subtotal + ivaAmount

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!categoryId) {
      toast.error("Selecciona una categoría")
      return
    }

    if (items.length === 0) {
      toast.error("Agrega al menos un item")
      return
    }

    if (updatesInventory) {
      const invalidItems = items.filter((item) => !item.product_id)
      if (invalidItems.length > 0) {
        toast.error("Todos los productos deben estar seleccionados del inventario")
        return
      }
      const zeroQtyItems = items.filter((item) => !item.quantity_purchased || item.quantity_purchased <= 0)
      if (zeroQtyItems.length > 0) {
        toast.error("La cantidad comprada debe ser mayor a 0")
        return
      }
      const zeroPriceItems = items.filter((item) => !item.unit_price || item.unit_price <= 0)
      if (zeroPriceItems.length > 0) {
        toast.error("El precio por unidad debe ser mayor a 0")
        return
      }
    } else {
      const emptyNameItems = items.filter((item) => !item.product_name?.trim())
      if (emptyNameItems.length > 0) {
        toast.error("Todos los items deben tener un nombre")
        return
      }
    }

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
            quantity: item.total_to_inventory, // This is what gets added to stock
            total_price: item.subtotal,
          })),
        ),
      )

      if (receiptFile) {
        formData.append("receipt", receiptFile)
      }

      const result = await createExpense(formData)

      if (result.success) {
        toast.success(result.message)
        setOpen(false)
        resetForm()
        window.location.reload()
      } else {
        toast.error(result.message)
      }
    } catch (error) {
      toast.error("Error al crear el gasto")
    } finally {
      setLoading(false)
    }
  }

  const resetForm = () => {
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
    setReceiptFile(null)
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
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Registrar Gasto
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Registrar Nuevo Gasto</DialogTitle>
            <DialogDescription className="text-sm">
              Complete la información del gasto. Las categorías que actualizan inventario agregarán stock
              automáticamente.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto space-y-5 pr-2">
            {/* ── Sección: Información General ── */}
            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Información General</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="category" className="text-sm font-medium">
                    Categoría *
                  </Label>
                  <Select value={categoryId} onValueChange={setCategoryId}>
                    <SelectTrigger className="h-9">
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
                                className="text-[10px] px-1 py-0 bg-emerald-500/10 text-emerald-600 border-emerald-500/30"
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

                <div className="space-y-1.5">
                  <Label htmlFor="supplier" className="text-sm font-medium">
                    Proveedor
                  </Label>
                  <Select value={supplierId} onValueChange={setSupplierId}>
                    <SelectTrigger className="h-9">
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
              </div>
            </div>

            {supplierId === "new" && (
              <div className="space-y-1.5">
                <Label htmlFor="newSupplierName" className="text-sm font-medium">
                  Nombre del Nuevo Proveedor *
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="newSupplierName"
                    value={newSupplierName}
                    onChange={(e) => setNewSupplierName(e.target.value)}
                    placeholder="Ingrese el nombre del proveedor"
                    className="h-9"
                  />
                  <Badge
                    variant="outline"
                    className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30 whitespace-nowrap"
                  >
                    + Crear nuevo proveedor
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  Se creará un proveedor rápido. Podrás completar sus datos después en Gestionar Proveedores.
                </p>
              </div>
            )}

            {updatesInventory && (
              <div className="flex items-start gap-3 p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg">
                <Package className="h-5 w-5 text-emerald-600 mt-0.5 shrink-0" />
                <div className="text-sm">
                  <p className="font-medium text-emerald-700 dark:text-emerald-400">
                    Esta categoría actualiza el inventario
                  </p>
                  <p className="text-muted-foreground mt-0.5">
                    Los productos agregados se sumarán automáticamente al stock. Si el producto no existe, puedes
                    crearlo rápidamente.
                  </p>
                </div>
              </div>
            )}

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  {updatesInventory ? "Productos del Inventario *" : "Items del Gasto *"}
                </h3>
                <Button type="button" variant="outline" size="sm" onClick={addItem} className="h-8 bg-transparent">
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  {updatesInventory ? "Agregar Producto" : "Agregar Item"}
                </Button>
              </div>

              {items.length === 0 && (
                <div className="flex flex-col items-center justify-center py-8 border-2 border-dashed border-muted rounded-lg">
                  <Package className="h-10 w-10 text-muted-foreground/50 mb-2" />
                  <p className="text-sm text-muted-foreground">
                    {updatesInventory
                      ? "Agrega productos del inventario para registrar la compra"
                      : "Agrega items para registrar el gasto"}
                  </p>
                  <Button type="button" variant="link" size="sm" onClick={addItem} className="mt-1">
                    <Plus className="mr-1 h-3.5 w-3.5" />
                    {updatesInventory ? "Agregar primer producto" : "Agregar primer item"}
                  </Button>
                </div>
              )}

              <div className="space-y-3">
                {items.map((item, index) => (
                  <div key={index} className="p-4 bg-muted/50 rounded-lg border space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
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
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeItem(index)}
                        className="h-8 w-8 shrink-0"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>

                    {/* Show selected product info */}
                    {updatesInventory && item.product_id && (
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="text-xs">
                          Se almacena en: {item.storage_unit?.toUpperCase()}
                        </Badge>
                        {item.is_new_product && (
                          <Badge
                            variant="outline"
                            className="text-xs bg-amber-500/10 text-amber-600 border-amber-500/30"
                          >
                            <AlertCircle className="h-3 w-3 mr-1" />
                            Completar datos en Inventario
                          </Badge>
                        )}
                      </div>
                    )}

                    {updatesInventory && item.product_id ? (
                      <>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                          <div className="space-y-1">
                            <Label className="text-xs font-medium">Unidad de Compra</Label>
                            <Select
                              value={item.purchase_unit}
                              onValueChange={(value) => updateItem(index, "purchase_unit", value)}
                            >
                              <SelectTrigger className="h-8 text-sm">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {PURCHASE_UNITS.map((unit) => (
                                  <SelectItem key={unit.value} value={unit.value}>
                                    {unit.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs font-medium">
                              Contenido por {item.purchase_unit || "unidad"} ({item.storage_unit})
                            </Label>
                            <Input
                              type="number"
                              placeholder="Ej: 5"
                              value={item.content_per_unit || ""}
                              onChange={(e) =>
                                updateItem(index, "content_per_unit", Number.parseFloat(e.target.value) || 0)
                              }
                              min="0"
                              step="0.01"
                              className="h-8 text-sm"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs font-medium">Cantidad ({item.purchase_unit}s)</Label>
                            <Input
                              type="number"
                              placeholder="Ej: 5"
                              value={item.quantity_purchased || ""}
                              onChange={(e) =>
                                updateItem(index, "quantity_purchased", Number.parseFloat(e.target.value) || 0)
                              }
                              min="0"
                              step="1"
                              className="h-8 text-sm"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs font-medium">Precio por {item.purchase_unit}</Label>
                            <Input
                              type="number"
                              placeholder="$0"
                              value={item.unit_price || ""}
                              onChange={(e) => updateItem(index, "unit_price", Number.parseFloat(e.target.value) || 0)}
                              min="0"
                              step="1"
                              className="h-8 text-sm"
                            />
                          </div>
                        </div>

                        {/* Calculated summary for this item */}
                        {item.quantity_purchased > 0 && item.content_per_unit > 0 && (
                          <div className="flex items-center gap-4 p-2 bg-background rounded border text-sm">
                            <Calculator className="h-4 w-4 text-muted-foreground shrink-0" />
                            <div className="flex flex-wrap gap-x-4 gap-y-1">
                              <span className="text-muted-foreground">
                                Subtotal:{" "}
                                <span className="font-medium text-foreground">
                                  ${item.subtotal.toLocaleString("es-CL")}
                                </span>
                              </span>
                              <span className="text-muted-foreground">
                                Se agregarán al inventario:{" "}
                                <span className="font-medium text-emerald-600">
                                  {item.total_to_inventory} {item.storage_unit}
                                </span>
                              </span>
                            </div>
                          </div>
                        )}
                      </>
                    ) : (
                      /* Non-inventory items - simple fields */
                      <div className="grid grid-cols-3 gap-3">
                        <div className="space-y-1">
                          <Label className="text-xs font-medium">Cantidad</Label>
                          <Input
                            type="number"
                            placeholder="0"
                            value={item.quantity_purchased || ""}
                            onChange={(e) => {
                              const qty = Number.parseFloat(e.target.value) || 0
                              updateItem(index, "quantity_purchased", qty)
                              updateItem(index, "content_per_unit", 1) // For non-inventory, 1:1
                            }}
                            min="0"
                            step="1"
                            className="h-8 text-sm"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs font-medium">Precio Neto/Unidad</Label>
                          <Input
                            type="number"
                            placeholder="$0"
                            value={item.unit_price || ""}
                            onChange={(e) => updateItem(index, "unit_price", Number.parseFloat(e.target.value) || 0)}
                            min="0"
                            step="1"
                            className="h-8 text-sm"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs font-medium">Subtotal Neto</Label>
                          <Input
                            type="text"
                            value={`$${item.subtotal.toLocaleString("es-CL")}`}
                            readOnly
                            className="h-8 text-sm bg-background"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {items.length > 0 && (
                <div className="space-y-2 p-4 bg-gradient-to-br from-primary/5 to-primary/10 rounded-lg border border-primary/20">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Subtotal Neto:</span>
                    <span className="font-medium">
                      ${subtotal.toLocaleString("es-CL", { minimumFractionDigits: 0 })}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">IVA (19%):</span>
                    <span className="font-medium">
                      ${ivaAmount.toLocaleString("es-CL", { minimumFractionDigits: 0 })}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-primary/20 pt-2">
                    <span className="font-semibold">Total con IVA:</span>
                    <span className="text-2xl font-bold text-primary">
                      ${totalAmount.toLocaleString("es-CL", { minimumFractionDigits: 0 })}
                    </span>
                  </div>
                  {updatesInventory && items.some((i) => i.total_to_inventory > 0) && (
                    <div className="flex justify-between border-t border-primary/20 pt-2 mt-2">
                      <span className="text-sm text-muted-foreground">Total a inventario:</span>
                      <div className="text-right">
                        {items
                          .filter((i) => i.total_to_inventory > 0)
                          .map((item, idx) => (
                            <div key={idx} className="text-sm">
                              <span className="text-emerald-600 font-medium">
                                +{item.total_to_inventory} {item.storage_unit}
                              </span>
                              <span className="text-muted-foreground ml-1">({item.product_name})</span>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* ── Sección: Factura y Fechas ── */}
            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Factura y Fechas</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="invoiceNumber" className="text-sm font-medium">
                    N° Factura *
                  </Label>
                  <Input
                    id="invoiceNumber"
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                    className="h-9"
                    placeholder="Ej: 12345"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="purchaseDate" className="text-sm font-medium">
                    Fecha de Compra *
                  </Label>
                  <Input
                    id="purchaseDate"
                    type="date"
                    value={purchaseDate}
                    onChange={(e) => setPurchaseDate(e.target.value)}
                    className="h-9"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="dueDate" className="text-sm font-medium">
                  Fecha de Vencimiento del Pago (opcional)
                </Label>
                <Input
                  id="dueDate"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="h-9"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="description" className="text-sm font-medium">
                  Descripción (opcional)
                </Label>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Detalles adicionales del gasto"
                  rows={2}
                  className="text-sm resize-none"
                />
              </div>
            </div>

            {/* ── Sección: Pago ── */}
            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Estado de Pago</h3>
              <div className="flex items-center space-x-2">
                <Checkbox id="isPaid" checked={isPaid} onCheckedChange={(checked) => setIsPaid(checked as boolean)} />
                <Label htmlFor="isPaid" className="cursor-pointer text-sm font-medium">
                  Gasto ya pagado
                </Label>
              </div>

              {isPaid && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pl-6 border-l-2 border-primary/20 ml-1">
                  <div className="space-y-1.5">
                    <Label htmlFor="paymentDate" className="text-sm font-medium">
                      Fecha de Pago
                    </Label>
                    <Input
                      id="paymentDate"
                      type="date"
                      value={paymentDate}
                      onChange={(e) => setPaymentDate(e.target.value)}
                      className="h-9"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="paymentMethod" className="text-sm font-medium">
                      Método de Pago
                    </Label>
                    <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                      <SelectTrigger className="h-9">
                        <SelectValue placeholder="Seleccionar" />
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
          </form>

          <DialogFooter className="border-t pt-4 mt-4">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSubmit} disabled={loading}>
              {loading ? "Registrando..." : "Registrar Gasto"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Quick Product Modal */}
      <Dialog open={showQuickProductModal} onOpenChange={setShowQuickProductModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Crear Producto Rápido</DialogTitle>
            <DialogDescription>
              Ingresa los datos básicos del producto. Podrás completar la información restante en el módulo de
              Inventario.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="productName" className="text-sm font-medium">
                Nombre del Producto *
              </Label>
              <Input
                id="productName"
                value={quickProduct.name}
                onChange={(e) => setQuickProduct({ ...quickProduct, name: e.target.value })}
                placeholder="Ej: Rodenticida Brodifacouma"
                className="h-9"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-sm font-medium">Unidad de Almacenamiento *</Label>
                <Select
                  value={quickProduct.storage_unit}
                  onValueChange={(value) => setQuickProduct({ ...quickProduct, storage_unit: value })}
                >
                  <SelectTrigger className="h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STORAGE_UNITS.map((unit) => (
                      <SelectItem key={unit.value} value={unit.value}>
                        {unit.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-sm font-medium">Unidad de Aplicación *</Label>
                <Select
                  value={quickProduct.application_unit}
                  onValueChange={(value) => setQuickProduct({ ...quickProduct, application_unit: value })}
                >
                  <SelectTrigger className="h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {APPLICATION_UNITS.map((unit) => (
                      <SelectItem key={unit.value} value={unit.value}>
                        {unit.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-start gap-2 p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg">
              <AlertCircle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
              <p className="text-xs text-muted-foreground">
                El producto quedará marcado como "incompleto". Verás un recordatorio en el módulo de Inventario para
                completar los datos (registro ISP/SAG, toxicidad, etc.).
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setShowQuickProductModal(false)}>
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
                <p className="text-xs sm:text-sm text-muted-foreground mb-2">No se encontró "{searchTerm}"</p>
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
                  Crear "{searchTerm}"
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
                  Crear nuevo: "{searchTerm}"
                </Button>
              </div>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
