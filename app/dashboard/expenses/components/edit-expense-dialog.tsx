"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Plus, X, Search, Package, AlertCircle, Calculator, Loader2, TrendingUp, DollarSign } from "lucide-react"
import { toast } from "sonner"
import { updateExpense, getExpenseCategories, getSuppliers, getExpenseById } from "@/actions/expenses"
import { getInventoryProducts, createInventoryProduct } from "@/actions/inventory"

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

interface EditExpenseDialogProps {
  expenseId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
}

export function EditExpenseDialog({ expenseId, open, onOpenChange, onSuccess }: EditExpenseDialogProps) {
  const [loading, setLoading] = useState(false)
  const [loadingData, setLoadingData] = useState(true)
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
  const [items, setItems] = useState<ExpenseItem[]>([])

  const [showQuickProductModal, setShowQuickProductModal] = useState(false)
  const [quickProductIndex, setQuickProductIndex] = useState<number | null>(null)
  const [quickProduct, setQuickProduct] = useState({ name: "", storage_unit: "lt", application_unit: "ml" })
  const [creatingProduct, setCreatingProduct] = useState(false)

  useEffect(() => {
    if (open && expenseId) {
      loadExpenseData()
    }
  }, [open, expenseId])

  const loadExpenseData = async () => {
    setLoadingData(true)
    try {
      const [categoriesData, suppliersData, productsData, expenseData] = await Promise.all([
        getExpenseCategories(),
        getSuppliers(),
        getInventoryProducts(),
        getExpenseById(expenseId),
      ])

      setCategories(categoriesData || [])
      setSuppliers(suppliersData || [])
      setProducts(productsData || [])

      if (expenseData) {
        setCategoryId(expenseData.category_id || "")
        setSupplierId(expenseData.supplier_id || "")
        setInvoiceNumber(expenseData.invoice_number || "")
        setPurchaseDate(expenseData.invoice_date || "")
        setDueDate(expenseData.due_date || "")
        setDescription(expenseData.notes || "")
        setIsPaid(expenseData.payment_status === "paid")
        setPaymentDate(expenseData.payment_date || "")

        const loadedItems = (expenseData.items || []).map((item: any) => ({
          product_id: item.product_id,
          product_name: item.inventory_products?.name || item.item_description || "",
          purchase_unit: item.purchase_unit || "caja",
          content_per_unit: item.content_per_unit || 1,
          quantity_purchased: item.quantity || 0,
          unit_price: item.unit_price || 0,
          subtotal: item.subtotal || 0,
          total_to_inventory: item.total_to_inventory || 0,
          storage_unit: item.storage_unit || item.inventory_products?.storage_unit || "",
        }))
        setItems(loadedItems.length > 0 ? loadedItems : [])
      }
    } catch (error) {
      console.error("Error loading expense data:", error)
      toast.error("Error al cargar los datos del gasto")
    } finally {
      setLoadingData(false)
    }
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
    // Forma funcional: algunos handlers llaman updateItem dos veces seguidas
    // en el mismo tick para dos campos distintos. Con `[...items]` capturado
    // del closure, la segunda llamada partia del mismo `items` desactualizado
    // y pisaba por completo el cambio de la primera.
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

  const handleCreateQuickProduct = async () => {
    if (!quickProduct.name) {
      toast.error("El nombre del producto es requerido")
      return
    }

    setCreatingProduct(true)
    try {
      const result = await createInventoryProduct({
        name: quickProduct.name,
        storage_unit: quickProduct.storage_unit,
        application_unit: quickProduct.application_unit,
      })

      if (result.success && result.data && quickProductIndex !== null) {
        const newProducts = await getInventoryProducts()
        setProducts(newProducts || [])

        const newItems = [...items]
        newItems[quickProductIndex] = {
          ...newItems[quickProductIndex],
          product_id: result.data.id,
          product_name: quickProduct.name,
          storage_unit: quickProduct.storage_unit,
          is_new_product: true,
        }
        setItems(newItems)

        toast.success("Producto creado. Recuerda completar los datos en Inventario")
        setShowQuickProductModal(false)
        setQuickProduct({ name: "", storage_unit: "lt", application_unit: "ml" })
        setQuickProductIndex(null)
      }
    } catch (error) {
      toast.error("Error al crear el producto")
    } finally {
      setCreatingProduct(false)
    }
  }

  const calculateTotals = () => {
    const subtotalNeto = items.reduce((sum, item) => sum + (item.subtotal || 0), 0)
    const iva = Math.round(subtotalNeto * 0.19)
    const total = subtotalNeto + iva
    return { subtotalNeto, iva, total }
  }

  const { subtotalNeto, iva, total } = calculateTotals()

  const handleSubmit = async () => {
    if (!categoryId) {
      toast.error("Selecciona una categoría")
      return
    }
    if (!invoiceNumber) {
      toast.error("Ingresa el número de factura")
      return
    }
    if (!purchaseDate) {
      toast.error("Ingresa la fecha de compra")
      return
    }
    if (items.length === 0) {
      toast.error("Agrega al menos un item")
      return
    }

    setLoading(true)
    try {
      const formData = new FormData()
      formData.append("category_id", categoryId)
      formData.append("supplier_id", supplierId)
      formData.append("new_supplier_name", newSupplierName)
      formData.append("invoice_number", invoiceNumber)
      formData.append("purchase_date", purchaseDate)
      formData.append("due_date", dueDate)
      formData.append("description", description)
      formData.append("total_amount", total.toString())
      formData.append("is_paid", isPaid.toString())
      formData.append("payment_date", paymentDate)
      formData.append("update_inventory", updatesInventory.toString())
      formData.append("items", JSON.stringify(items))

      const result = await updateExpense(expenseId, formData)

      if (result.success) {
        toast.success("Gasto actualizado exitosamente")
        onOpenChange(false)
        onSuccess?.()
      } else {
        toast.error(result.message || "Error al actualizar el gasto")
      }
    } catch (error) {
      toast.error("Error al actualizar el gasto")
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Editar Gasto</DialogTitle>
            <DialogDescription>
              Modifica la información del gasto. Los cambios en productos actualizarán el inventario automáticamente.
            </DialogDescription>
          </DialogHeader>

          {loadingData ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="space-y-6">
              {/* Categoría y Proveedor */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Categoría *</Label>
                  <Select value={categoryId} onValueChange={setCategoryId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Seleccionar categoría" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((cat) => (
                        <SelectItem key={cat.id} value={cat.id}>
                          <div className="flex items-center gap-2">
                            {cat.category_name}
                            {cat.updates_inventory && <Package className="w-3 h-3 text-green-500" />}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Proveedor</Label>
                  <Select
                    value={supplierId}
                    onValueChange={(val) => {
                      setSupplierId(val)
                      if (val !== "new") setNewSupplierName("")
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Seleccionar proveedor" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="new">+ Crear nuevo proveedor</SelectItem>
                      {suppliers.map((sup) => (
                        <SelectItem key={sup.id} value={sup.id}>
                          {sup.supplier_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {supplierId === "new" && (
                <div className="space-y-2">
                  <Label>Nombre del Nuevo Proveedor *</Label>
                  <Input
                    placeholder="Ingrese el nombre del proveedor"
                    value={newSupplierName}
                    onChange={(e) => setNewSupplierName(e.target.value)}
                  />
                </div>
              )}

              {updatesInventory && (
                <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-3">
                  <div className="flex items-center gap-2 text-green-600">
                    <Package className="w-4 h-4" />
                    <span className="text-sm font-medium">Esta categoría actualiza el inventario automáticamente</span>
                  </div>
                </div>
              )}

              {/* Items */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label>Items del Gasto *</Label>
                  <Button type="button" variant="outline" size="sm" onClick={addItem}>
                    <Plus className="w-4 h-4 mr-1" />
                    Agregar Item
                  </Button>
                </div>

                {items.length === 0 ? (
                  <div className="text-center py-8 border border-dashed rounded-lg">
                    <Package className="w-8 h-8 mx-auto text-muted-foreground mb-2" />
                    <p className="text-muted-foreground text-sm">Agrega items al gasto</p>
                    <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={addItem}>
                      <Plus className="w-4 h-4 mr-1" />
                      Agregar primer item
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {items.map((item, index) => (
                      <div key={index} className="border rounded-lg p-4 space-y-3">
                        <div className="flex items-start justify-between">
                          <span className="text-sm font-medium text-muted-foreground">Item {index + 1}</span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={() => removeItem(index)}
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        </div>

                        {updatesInventory ? (
                          <>
                            {/* Product selector for inventory items */}
                            <div className="space-y-2">
                              <Label className="text-xs">Producto de Inventario</Label>
                              <Popover>
                                <PopoverTrigger asChild>
                                  <Button variant="outline" className="w-full justify-start bg-transparent">
                                    <Search className="w-4 h-4 mr-2" />
                                    {item.product_name || "Buscar producto..."}
                                  </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-80 p-0 z-[110]" align="start">
                                  <Command>
                                    <CommandInput placeholder="Buscar producto..." />
                                    <CommandList>
                                      <CommandEmpty>
                                        <div className="p-2">
                                          <p className="text-sm text-muted-foreground mb-2">No encontrado</p>
                                          <Button
                                            size="sm"
                                            variant="outline"
                                            className="w-full bg-transparent"
                                            onClick={() => {
                                              setQuickProductIndex(index)
                                              setShowQuickProductModal(true)
                                            }}
                                          >
                                            <Plus className="w-4 h-4 mr-1" />
                                            Crear producto rápido
                                          </Button>
                                        </div>
                                      </CommandEmpty>
                                      <CommandGroup>
                                        {products.map((product) => (
                                          <CommandItem
                                            key={product.id}
                                            onSelect={() => selectProduct(index, product.id)}
                                          >
                                            <Package className="w-4 h-4 mr-2" />
                                            {product.name}
                                            <span className="ml-auto text-xs text-muted-foreground">
                                              {product.main_warehouse_stock || 0} {product.storage_unit}
                                            </span>
                                          </CommandItem>
                                        ))}
                                      </CommandGroup>
                                    </CommandList>
                                  </Command>
                                </PopoverContent>
                              </Popover>
                            </div>

                            <div className="space-y-3">
                              {/* ── Zona: Lo que compras ── */}
                              <div className="rounded-lg border border-primary/15 bg-primary/[0.02] p-3">
                                <p className="text-[10px] font-semibold uppercase tracking-wider text-primary mb-2.5">
                                  Lo que compras
                                </p>
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                  <div className="space-y-1">
                                    <Label className="text-[11px] font-medium text-muted-foreground">Unidad de compra</Label>
                                    <Select
                                      value={item.purchase_unit}
                                      onValueChange={(val) => updateItem(index, "purchase_unit", val)}
                                    >
                                      <SelectTrigger className="h-8 text-xs">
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
                                    <Label className="text-[11px] font-medium text-muted-foreground">
                                      Unidades por {item.purchase_unit === "caja" ? "caja" : "unidad"}
                                    </Label>
                                    <Input
                                      type="number"
                                      className="h-8 text-xs"
                                      placeholder="Ej: 5"
                                      value={item.content_per_unit || ""}
                                      onChange={(e) => updateItem(index, "content_per_unit", Number(e.target.value))}
                                    />
                                    <p className="text-[10px] text-muted-foreground">
                                      Cada {item.purchase_unit} trae {item.content_per_unit || "?"} {item.storage_unit}
                                    </p>
                                  </div>
                                  <div className="space-y-1">
                                    <Label className="text-[11px] font-medium text-muted-foreground">Cantidad comprada</Label>
                                    <Input
                                      type="number"
                                      className="h-8 text-xs"
                                      placeholder="Ej: 2"
                                      value={item.quantity_purchased || ""}
                                      onChange={(e) => updateItem(index, "quantity_purchased", Number(e.target.value))}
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
                                        className="h-8 text-xs pl-6 font-medium"
                                        placeholder="0"
                                        value={formatCLPInput(item.unit_price)}
                                        onChange={(e) => updateItem(index, "unit_price", parseCLPInput(e.target.value))}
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
                          </>
                        ) : (
                          // Simple item for non-inventory categories
                          <div className="grid grid-cols-3 gap-2">
                            <div className="space-y-1 col-span-2">
                              <Label className="text-xs">Descripción</Label>
                              <Input
                                className="h-8 text-xs"
                                placeholder="Descripción del item"
                                value={item.product_name}
                                onChange={(e) => updateItem(index, "product_name", e.target.value)}
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs">Monto ($)</Label>
                              <div className="relative">
                                <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">$</span>
                                <Input
                                  type="text"
                                  inputMode="numeric"
                                  className="h-8 text-xs pl-5 font-medium"
                                  placeholder="0"
                                  value={formatCLPInput(item.subtotal)}
                                  onChange={(e) => {
                                    const val = parseCLPInput(e.target.value)
                                    const newItems = [...items]
                                    newItems[index] = {
                                      ...newItems[index],
                                      subtotal: val,
                                      unit_price: val,
                                      quantity_purchased: 1,
                                  }
                                  setItems(newItems)
                                }}
                              />
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Totales */}
              {items.length > 0 && (
                <div className="bg-muted/50 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <Calculator className="w-4 h-4" />
                    <span className="font-medium">Resumen</span>
                  </div>
                  <div className="space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Subtotal Neto:</span>
                      <span>{formatCLP(subtotalNeto)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">IVA (19%):</span>
                      <span>{formatCLP(iva)}</span>
                    </div>
                    <div className="flex justify-between font-semibold text-base pt-2 border-t">
                      <span>Total con IVA:</span>
                      <span>{formatCLP(total)}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Factura y Fechas */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>N° Factura *</Label>
                  <Input
                    placeholder="Ej: 12345"
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Fecha de Compra *</Label>
                  <Input type="date" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Fecha de Vencimiento</Label>
                  <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Notas</Label>
                  <Textarea
                    placeholder="Observaciones adicionales..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={2}
                  />
                </div>
              </div>

              {/* Estado de pago */}
              <div className="flex items-center space-x-2">
                <Checkbox id="isPaid" checked={isPaid} onCheckedChange={(checked) => setIsPaid(checked === true)} />
                <Label htmlFor="isPaid">Marcar como pagado</Label>
              </div>

              {isPaid && (
                <div className="space-y-2">
                  <Label>Fecha de Pago</Label>
                  <Input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSubmit} disabled={loading || loadingData}>
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Actualizando...
                </>
              ) : (
                "Guardar Cambios"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Quick Product Modal */}
      <Dialog open={showQuickProductModal} onOpenChange={setShowQuickProductModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Crear Producto Rápido</DialogTitle>
            <DialogDescription>
              Crea un producto con datos mínimos. Podrás completar la información después en Inventario.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Nombre del Producto *</Label>
              <Input
                placeholder="Ej: Insecticida XYZ"
                value={quickProduct.name}
                onChange={(e) => setQuickProduct({ ...quickProduct, name: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Unidad Almacenamiento</Label>
                <Select
                  value={quickProduct.storage_unit}
                  onValueChange={(val) => setQuickProduct({ ...quickProduct, storage_unit: val })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="kg">Kilogramos (kg)</SelectItem>
                    <SelectItem value="lt">Litros (lt)</SelectItem>
                    <SelectItem value="gr">Gramos (gr)</SelectItem>
                    <SelectItem value="ml">Mililitros (ml)</SelectItem>
                    <SelectItem value="unidad">Unidades</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Unidad Aplicación</Label>
                <Select
                  value={quickProduct.application_unit}
                  onValueChange={(val) => setQuickProduct({ ...quickProduct, application_unit: val })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="gr">Gramos (gr)</SelectItem>
                    <SelectItem value="ml">Mililitros (ml)</SelectItem>
                    <SelectItem value="kg">Kilogramos (kg)</SelectItem>
                    <SelectItem value="lt">Litros (lt)</SelectItem>
                    <SelectItem value="unidad">Unidades</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-3">
              <div className="flex items-start gap-2 text-amber-600">
                <AlertCircle className="w-4 h-4 mt-0.5" />
                <span className="text-sm">
                  Este producto quedará marcado como "incompleto". Recuerda completar los datos en el módulo de
                  Inventario.
                </span>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowQuickProductModal(false)}>
              Cancelar
            </Button>
            <Button onClick={handleCreateQuickProduct} disabled={creatingProduct}>
              {creatingProduct ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Creando...
                </>
              ) : (
                "Crear Producto"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
