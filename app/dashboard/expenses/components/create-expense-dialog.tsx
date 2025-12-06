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
import { Plus, X } from "lucide-react"
import { toast } from "sonner"
import { createExpense, getExpenseCategories, getSuppliers } from "@/actions/expenses"
import { getInventoryProducts } from "@/actions/inventory"
import { Checkbox } from "@/components/ui/checkbox"

interface ExpenseItem {
  product_id?: string
  product_name: string
  quantity: number
  unit_price: number
  total_price: number
}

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
  const [updateInventory, setUpdateInventory] = useState(false)
  const [items, setItems] = useState<ExpenseItem[]>([])
  const [receiptFile, setReceiptFile] = useState<File | null>(null)

  useEffect(() => {
    loadInitialData()
  }, [])

  const loadInitialData = async () => {
    console.log("[v0] Loading expense data...")
    const [categoriesData, suppliersData, productsData] = await Promise.all([
      getExpenseCategories(),
      getSuppliers(),
      getInventoryProducts(),
    ])
    console.log("[v0] Categories loaded:", categoriesData)
    setCategories(categoriesData || [])
    setSuppliers(suppliersData || [])
    setProducts(productsData || [])
  }

  const selectedCategory = categories.find((c) => c.id === categoryId)
  const isChemicalCategory = selectedCategory?.category_code === "CHEMICALS"

  const addItem = () => {
    setItems([...items, { product_name: "", quantity: 1, unit_price: 0, total_price: 0 }])
  }

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index))
  }

  const updateItem = (index: number, field: keyof ExpenseItem, value: any) => {
    const newItems = [...items]
    newItems[index] = { ...newItems[index], [field]: value }

    if (field === "quantity" || field === "unit_price") {
      newItems[index].total_price = newItems[index].quantity * newItems[index].unit_price
    }

    setItems(newItems)
  }

  const IVA_RATE = 0.19
  const subtotal = items.reduce((sum, item) => sum + item.total_price, 0)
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
      formData.append("total_amount", totalAmount.toString())
      formData.append("is_paid", isPaid.toString())
      formData.append("payment_date", paymentDate || "")
      formData.append("update_inventory", updateInventory.toString())
      formData.append("items", JSON.stringify(items))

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
    setUpdateInventory(false)
    setItems([])
    setReceiptFile(null)
  }

  return (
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
            Complete la información del gasto. Los productos químicos pueden actualizar el inventario automáticamente.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto space-y-4">
          <div className="grid grid-cols-2 gap-3">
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
                      {category.category_name}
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
                      {supplier.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {supplierId === "new" && (
            <div className="space-y-1.5">
              <Label htmlFor="newSupplier" className="text-sm font-medium">
                Nombre del Nuevo Proveedor *
              </Label>
              <Input
                id="newSupplier"
                value={newSupplierName}
                onChange={(e) => setNewSupplierName(e.target.value)}
                placeholder="Ingrese el nombre del proveedor"
                className="h-9"
                required
              />
            </div>
          )}

          {isChemicalCategory && (
            <div className="flex items-center space-x-2 p-3 bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900 rounded-lg">
              <Checkbox
                id="updateInventory"
                checked={updateInventory}
                onCheckedChange={(checked) => setUpdateInventory(checked as boolean)}
              />
              <Label htmlFor="updateInventory" className="cursor-pointer text-sm font-medium">
                Actualizar inventario automáticamente con estos productos
              </Label>
            </div>
          )}

          {isChemicalCategory && updateInventory ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-semibold">Productos del Inventario *</Label>
                <Button type="button" variant="outline" size="sm" onClick={addItem} className="h-8 bg-transparent">
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  Agregar Producto
                </Button>
              </div>

              <div className="space-y-2">
                {items.map((item, index) => (
                  <div key={index} className="flex gap-2 items-start p-3 bg-muted/50 rounded-lg border">
                    <div className="flex-1 space-y-2">
                      <Select
                        value={item.product_id || ""}
                        onValueChange={(value) => {
                          const product = products.find((p) => p.id === value)
                          updateItem(index, "product_id", value)
                          updateItem(index, "product_name", product?.name || "")
                        }}
                      >
                        <SelectTrigger className="h-9">
                          <SelectValue placeholder="Seleccionar producto del inventario" />
                        </SelectTrigger>
                        <SelectContent>
                          {products.map((product) => (
                            <SelectItem key={product.id} value={product.id}>
                              {product.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>

                      <div className="grid grid-cols-3 gap-2">
                        <div className="space-y-1">
                          <Label className="text-xs font-medium">Cantidad</Label>
                          <Input
                            type="number"
                            placeholder="0"
                            value={item.quantity || ""}
                            onChange={(e) => updateItem(index, "quantity", Number.parseFloat(e.target.value) || 0)}
                            min="0"
                            step="0.01"
                            className="h-8 text-sm"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs font-medium">Precio/Unidad</Label>
                          <Input
                            type="number"
                            placeholder="$0"
                            value={item.unit_price || ""}
                            onChange={(e) => updateItem(index, "unit_price", Number.parseFloat(e.target.value) || 0)}
                            min="0"
                            step="0.01"
                            className="h-8 text-sm"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs font-medium">Subtotal</Label>
                          <Input
                            type="text"
                            value={`$${item.total_price.toLocaleString("es-CL")}`}
                            readOnly
                            className="h-8 text-sm bg-background"
                          />
                        </div>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeItem(index)}
                      className="h-8 w-8 mt-6"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>

              {items.length > 0 && (
                <div className="space-y-2 p-4 bg-gradient-to-br from-primary/5 to-primary/10 rounded-lg border border-primary/20">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Subtotal (sin IVA):</span>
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
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-semibold">Items del Gasto *</Label>
                <Button type="button" variant="outline" size="sm" onClick={addItem} className="h-8 bg-transparent">
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  Agregar Item
                </Button>
              </div>

              <div className="space-y-2">
                {items.map((item, index) => (
                  <div key={index} className="flex gap-2 items-start p-3 bg-muted/50 rounded-lg border">
                    <div className="flex-1 space-y-2">
                      <Input
                        placeholder="Nombre del item"
                        value={item.product_name}
                        onChange={(e) => updateItem(index, "product_name", e.target.value)}
                        className="h-9 text-sm"
                      />

                      <div className="grid grid-cols-3 gap-2">
                        <Input
                          type="number"
                          placeholder="Cantidad"
                          value={item.quantity || ""}
                          onChange={(e) => updateItem(index, "quantity", Number.parseFloat(e.target.value) || 0)}
                          min="0"
                          step="0.01"
                          className="h-8 text-sm"
                        />
                        <Input
                          type="number"
                          placeholder="Precio/unidad"
                          value={item.unit_price || ""}
                          onChange={(e) => updateItem(index, "unit_price", Number.parseFloat(e.target.value) || 0)}
                          min="0"
                          step="0.01"
                          className="h-8 text-sm"
                        />
                        <Input
                          type="text"
                          value={`$${item.total_price.toLocaleString("es-CL")}`}
                          readOnly
                          className="h-8 text-sm bg-background"
                        />
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeItem(index)}
                      className="h-8 w-8"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>

              {items.length > 0 && (
                <div className="flex justify-end p-4 bg-gradient-to-br from-primary/5 to-primary/10 rounded-lg border border-primary/20">
                  <div className="text-right">
                    <p className="text-sm text-muted-foreground">Total del Gasto</p>
                    <p className="text-2xl font-bold text-primary">
                      ${totalAmount.toLocaleString("es-CL", { minimumFractionDigits: 0 })}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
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

          <div className="space-y-3">
            <div className="flex items-center space-x-2">
              <Checkbox id="isPaid" checked={isPaid} onCheckedChange={(checked) => setIsPaid(checked as boolean)} />
              <Label htmlFor="isPaid" className="cursor-pointer text-sm font-medium">
                Gasto ya pagado
              </Label>
            </div>

            {isPaid && (
              <div className="space-y-1.5 pl-6">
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
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="receipt" className="text-sm font-medium">
              Comprobante/Factura (opcional)
            </Label>
            <div className="flex items-center gap-2">
              <Input
                id="receipt"
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
                className="flex-1 h-9 text-sm"
              />
              {receiptFile && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setReceiptFile(null)}
                  className="h-9 w-9"
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
            {receiptFile && <p className="text-xs text-muted-foreground">Archivo: {receiptFile.name}</p>}
          </div>

          <DialogFooter className="sticky bottom-0 bg-background pt-4 border-t">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={loading}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading || items.length === 0}>
              {loading ? "Guardando..." : "Registrar Gasto"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
