"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Building2, Plus, Pencil, Eye, Trash2, Phone, Mail, MapPin, X, Loader2, AlertTriangle } from "lucide-react"
import {
  getSuppliers,
  createSupplier,
  updateSupplier,
  deleteSupplier,
  getSupplierHistory,
  getSupplierStats,
} from "@/actions/expenses"
import { toast } from "sonner"

interface Supplier {
  id: string
  supplier_name: string
  supplier_rut: string | null
  contact_person: string | null
  contact_phone: string | null
  contact_email: string | null
  address: string | null
  city: string | null
  payment_terms: string | null
  notes: string | null
  is_active: boolean
  is_complete: boolean
}

interface SupplierExpense {
  id: string
  invoice_number: string | null
  invoice_date: string | null
  total_amount: number
  payment_status: string
  expense_categories: { category_name: string } | null
}

interface SupplierStats {
  totalPurchases: number
  totalAmount: number
  pendingAmount: number
  lastPurchase: string | null
}

interface ManageSuppliersDialogProps {
  initialIncompleteCount?: number
}

export function ManageSuppliersDialog({ initialIncompleteCount = 0 }: ManageSuppliersDialogProps) {
  const [open, setOpen] = useState(false)
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [loading, setLoading] = useState(false)
  const [isCreating, setIsCreating] = useState(false)
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null)
  const [viewingSupplier, setViewingSupplier] = useState<Supplier | null>(null)
  const [supplierHistory, setSupplierHistory] = useState<SupplierExpense[]>([])
  const [supplierStats, setSupplierStats] = useState<SupplierStats | null>(null)
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [incompleteCount, setIncompleteCount] = useState(initialIncompleteCount)

  // Form state
  const [formData, setFormData] = useState({
    supplier_name: "",
    supplier_rut: "",
    contact_person: "",
    contact_phone: "",
    contact_email: "",
    address: "",
    city: "",
    payment_terms: "",
    notes: "",
  })

  useEffect(() => {
    if (open) {
      loadSuppliers()
    }
  }, [open])

  const loadSuppliers = async () => {
    setLoading(true)
    const data = await getSuppliers()
    setSuppliers(data)
    setIncompleteCount(data.filter((s: Supplier) => !s.is_complete).length)
    setLoading(false)
  }

  const resetForm = () => {
    setFormData({
      supplier_name: "",
      supplier_rut: "",
      contact_person: "",
      contact_phone: "",
      contact_email: "",
      address: "",
      city: "",
      payment_terms: "",
      notes: "",
    })
    setIsCreating(false)
    setEditingSupplier(null)
  }

  const handleCreate = async () => {
    if (!formData.supplier_name.trim()) {
      toast.error("El nombre del proveedor es requerido")
      return
    }

    setLoading(true)
    try {
      await createSupplier(formData)
      toast.success("Proveedor creado exitosamente")
      resetForm()
      loadSuppliers()
    } catch (error) {
      toast.error("Error al crear el proveedor")
    }
    setLoading(false)
  }

  const handleUpdate = async () => {
    if (!editingSupplier || !formData.supplier_name.trim()) {
      toast.error("El nombre del proveedor es requerido")
      return
    }

    setLoading(true)
    const result = await updateSupplier(editingSupplier.id, formData)
    if (result.success) {
      toast.success(result.message)
      resetForm()
      loadSuppliers()
    } else {
      toast.error(result.message)
    }
    setLoading(false)
  }

  const handleDelete = async (supplier: Supplier) => {
    if (!confirm(`¿Estás seguro de eliminar el proveedor "${supplier.supplier_name}"?`)) {
      return
    }

    setLoading(true)
    const result = await deleteSupplier(supplier.id)
    if (result.success) {
      toast.success(result.message)
      loadSuppliers()
    } else {
      toast.error(result.message)
    }
    setLoading(false)
  }

  const startEditing = (supplier: Supplier) => {
    setEditingSupplier(supplier)
    setFormData({
      supplier_name: supplier.supplier_name,
      supplier_rut: supplier.supplier_rut || "",
      contact_person: supplier.contact_person || "",
      contact_phone: supplier.contact_phone || "",
      contact_email: supplier.contact_email || "",
      address: supplier.address || "",
      city: supplier.city || "",
      payment_terms: supplier.payment_terms || "",
      notes: supplier.notes || "",
    })
    setIsCreating(false)
  }

  const viewSupplierDetails = async (supplier: Supplier) => {
    setViewingSupplier(supplier)
    setLoadingHistory(true)
    const [history, stats] = await Promise.all([getSupplierHistory(supplier.id), getSupplierStats(supplier.id)])
    setSupplierHistory(history)
    setSupplierStats(stats)
    setLoadingHistory(false)
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" }).format(amount)
  }

  const formatDate = (date: string | null) => {
    if (!date) return "-"
    return new Date(date).toLocaleDateString("es-CL")
  }

  // View supplier history modal
  if (viewingSupplier) {
    return (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button variant="outline" size="sm" className="relative bg-transparent whitespace-nowrap">
            <Building2 className="mr-2 h-4 w-4" />
            <span className="hidden sm:inline">Gestionar Proveedores</span>
            <span className="sm:hidden">Proveedores</span>
            {incompleteCount > 0 && (
              <Badge
                variant="destructive"
                className="absolute -top-2 -right-2 h-5 w-5 p-0 flex items-center justify-center text-xs"
              >
                {incompleteCount}
              </Badge>
            )}
          </Button>
        </DialogTrigger>
        <DialogContent className="w-[95vw] max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <div className="min-w-0 flex-1 pr-4">
                <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
                  <Building2 className="h-5 w-5 shrink-0" />
                  <span className="truncate">{viewingSupplier.supplier_name}</span>
                </DialogTitle>
                <DialogDescription className="text-xs sm:text-sm">
                  Historial de compras y detalles del proveedor
                </DialogDescription>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setViewingSupplier(null)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          </DialogHeader>

          <div className="space-y-4 sm:space-y-6">
            {/* Supplier Info - Improved responsive */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 p-3 sm:p-4 bg-muted/50 rounded-lg">
              {viewingSupplier.supplier_rut && (
                <div>
                  <p className="text-xs text-muted-foreground">RUT</p>
                  <p className="font-medium text-sm">{viewingSupplier.supplier_rut}</p>
                </div>
              )}
              {viewingSupplier.contact_person && (
                <div>
                  <p className="text-xs text-muted-foreground">Contacto</p>
                  <p className="font-medium text-sm">{viewingSupplier.contact_person}</p>
                </div>
              )}
              {viewingSupplier.contact_phone && (
                <div className="flex items-center gap-1">
                  <Phone className="h-3 w-3 text-muted-foreground shrink-0" />
                  <p className="font-medium text-sm truncate">{viewingSupplier.contact_phone}</p>
                </div>
              )}
              {viewingSupplier.contact_email && (
                <div className="flex items-center gap-1">
                  <Mail className="h-3 w-3 text-muted-foreground shrink-0" />
                  <p className="font-medium text-xs sm:text-sm truncate">{viewingSupplier.contact_email}</p>
                </div>
              )}
              {viewingSupplier.address && (
                <div className="flex items-center gap-1 col-span-1 sm:col-span-2">
                  <MapPin className="h-3 w-3 text-muted-foreground shrink-0" />
                  <p className="font-medium text-sm truncate">
                    {viewingSupplier.address}
                    {viewingSupplier.city ? `, ${viewingSupplier.city}` : ""}
                  </p>
                </div>
              )}
            </div>

            {/* Stats - Improved responsive */}
            {supplierStats && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 sm:gap-4">
                <div className="p-3 sm:p-4 border rounded-lg">
                  <p className="text-xs sm:text-sm text-muted-foreground">Total Compras</p>
                  <p className="text-xl sm:text-2xl font-bold">{supplierStats.totalPurchases}</p>
                </div>
                <div className="p-3 sm:p-4 border rounded-lg">
                  <p className="text-xs sm:text-sm text-muted-foreground">Monto Total</p>
                  <p className="text-lg sm:text-2xl font-bold text-primary truncate">
                    {formatCurrency(supplierStats.totalAmount)}
                  </p>
                </div>
                <div className="p-3 sm:p-4 border rounded-lg">
                  <p className="text-xs sm:text-sm text-muted-foreground">Pendiente</p>
                  <p className="text-lg sm:text-2xl font-bold text-orange-500 truncate">
                    {formatCurrency(supplierStats.pendingAmount)}
                  </p>
                </div>
                <div className="p-3 sm:p-4 border rounded-lg">
                  <p className="text-xs sm:text-sm text-muted-foreground">Última Compra</p>
                  <p className="text-base sm:text-lg font-bold">{formatDate(supplierStats.lastPurchase)}</p>
                </div>
              </div>
            )}

            {/* History - Mobile cards + Desktop table */}
            <div>
              <h3 className="font-semibold text-sm sm:text-base mb-3">Historial de Compras</h3>
              {loadingHistory ? (
                <div className="flex items-center justify-center p-8">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : supplierHistory.length === 0 ? (
                <p className="text-center text-muted-foreground py-8 text-sm">No hay compras registradas</p>
              ) : (
                <>
                  {/* Mobile cards */}
                  <div className="block sm:hidden space-y-2">
                    {supplierHistory.map((expense) => (
                      <div key={expense.id} className="p-3 border rounded-lg">
                        <div className="flex justify-between items-start mb-1">
                          <p className="text-xs text-muted-foreground">{formatDate(expense.invoice_date)}</p>
                          <Badge
                            variant={expense.payment_status === "paid" ? "default" : "secondary"}
                            className="text-[10px]"
                          >
                            {expense.payment_status === "paid" ? "Pagado" : "Pendiente"}
                          </Badge>
                        </div>
                        <p className="font-medium text-sm">{expense.invoice_number || "-"}</p>
                        <div className="flex justify-between items-center mt-1">
                          <p className="text-xs text-muted-foreground">
                            {expense.expense_categories?.category_name || "-"}
                          </p>
                          <p className="font-semibold text-sm">{formatCurrency(expense.total_amount)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="hidden sm:block border rounded-lg overflow-hidden">
                    <table className="w-full">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="text-left p-3 text-xs sm:text-sm font-medium">Fecha</th>
                          <th className="text-left p-3 text-xs sm:text-sm font-medium">N° Factura</th>
                          <th className="text-left p-3 text-xs sm:text-sm font-medium">Categoría</th>
                          <th className="text-right p-3 text-xs sm:text-sm font-medium">Monto</th>
                          <th className="text-center p-3 text-xs sm:text-sm font-medium">Estado</th>
                        </tr>
                      </thead>
                      <tbody>
                        {supplierHistory.map((expense) => (
                          <tr key={expense.id} className="border-t">
                            <td className="p-3 text-xs sm:text-sm">{formatDate(expense.invoice_date)}</td>
                            <td className="p-3 text-xs sm:text-sm">{expense.invoice_number || "-"}</td>
                            <td className="p-3 text-xs sm:text-sm">
                              {expense.expense_categories?.category_name || "-"}
                            </td>
                            <td className="p-3 text-xs sm:text-sm text-right font-medium">
                              {formatCurrency(expense.total_amount)}
                            </td>
                            <td className="p-3 text-center">
                              <Badge
                                variant={expense.payment_status === "paid" ? "default" : "secondary"}
                                className="text-xs"
                              >
                                {expense.payment_status === "paid" ? "Pagado" : "Pendiente"}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    )
  }

  // Create/Edit form
  if (isCreating || editingSupplier) {
    return (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button variant="outline" size="sm" className="relative bg-transparent whitespace-nowrap">
            <Building2 className="mr-2 h-4 w-4" />
            <span className="hidden sm:inline">Gestionar Proveedores</span>
            <span className="sm:hidden">Proveedores</span>
            {incompleteCount > 0 && (
              <Badge
                variant="destructive"
                className="absolute -top-2 -right-2 h-5 w-5 p-0 flex items-center justify-center text-xs"
              >
                {incompleteCount}
              </Badge>
            )}
          </Button>
        </DialogTrigger>
        <DialogContent className="w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <DialogTitle className="text-base sm:text-lg">
                {editingSupplier ? "Editar Proveedor" : "Crear Proveedor"}
              </DialogTitle>
              <Button variant="ghost" size="sm" onClick={resetForm}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          </DialogHeader>

          <div className="grid gap-3 sm:gap-4 py-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <div className="space-y-1.5 sm:space-y-2">
                <Label htmlFor="supplier_name" className="text-xs sm:text-sm">
                  Nombre *
                </Label>
                <Input
                  id="supplier_name"
                  value={formData.supplier_name}
                  onChange={(e) => setFormData({ ...formData, supplier_name: e.target.value })}
                  placeholder="Nombre del proveedor"
                  className="h-9 text-sm"
                />
              </div>
              <div className="space-y-1.5 sm:space-y-2">
                <Label htmlFor="supplier_rut" className="text-xs sm:text-sm">
                  RUT
                </Label>
                <Input
                  id="supplier_rut"
                  value={formData.supplier_rut}
                  onChange={(e) => setFormData({ ...formData, supplier_rut: e.target.value })}
                  placeholder="12.345.678-9"
                  className="h-9 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <div className="space-y-1.5 sm:space-y-2">
                <Label htmlFor="contact_person" className="text-xs sm:text-sm">
                  Persona de Contacto
                </Label>
                <Input
                  id="contact_person"
                  value={formData.contact_person}
                  onChange={(e) => setFormData({ ...formData, contact_person: e.target.value })}
                  placeholder="Nombre del contacto"
                  className="h-9 text-sm"
                />
              </div>
              <div className="space-y-1.5 sm:space-y-2">
                <Label htmlFor="contact_phone" className="text-xs sm:text-sm">
                  Teléfono
                </Label>
                <Input
                  id="contact_phone"
                  value={formData.contact_phone}
                  onChange={(e) => setFormData({ ...formData, contact_phone: e.target.value })}
                  placeholder="+56 9 1234 5678"
                  className="h-9 text-sm"
                />
              </div>
            </div>

            <div className="space-y-1.5 sm:space-y-2">
              <Label htmlFor="contact_email" className="text-xs sm:text-sm">
                Email
              </Label>
              <Input
                id="contact_email"
                type="email"
                value={formData.contact_email}
                onChange={(e) => setFormData({ ...formData, contact_email: e.target.value })}
                placeholder="contacto@proveedor.cl"
                className="h-9 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <div className="space-y-1.5 sm:space-y-2">
                <Label htmlFor="address" className="text-xs sm:text-sm">
                  Dirección
                </Label>
                <Input
                  id="address"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="Calle y número"
                  className="h-9 text-sm"
                />
              </div>
              <div className="space-y-1.5 sm:space-y-2">
                <Label htmlFor="city" className="text-xs sm:text-sm">
                  Ciudad
                </Label>
                <Input
                  id="city"
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  placeholder="Ciudad"
                  className="h-9 text-sm"
                />
              </div>
            </div>

            <div className="space-y-1.5 sm:space-y-2">
              <Label htmlFor="payment_terms" className="text-xs sm:text-sm">
                Condiciones de Pago
              </Label>
              <Input
                id="payment_terms"
                value={formData.payment_terms}
                onChange={(e) => setFormData({ ...formData, payment_terms: e.target.value })}
                placeholder="Ej: 30 días, contado, etc."
                className="h-9 text-sm"
              />
            </div>

            <div className="space-y-1.5 sm:space-y-2">
              <Label htmlFor="notes" className="text-xs sm:text-sm">
                Notas
              </Label>
              <Textarea
                id="notes"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Notas adicionales sobre el proveedor"
                rows={3}
                className="text-sm"
              />
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2">
            <Button variant="outline" onClick={resetForm} className="w-full sm:w-auto bg-transparent">
              Cancelar
            </Button>
            <Button
              onClick={editingSupplier ? handleUpdate : handleCreate}
              disabled={loading}
              className="w-full sm:w-auto"
            >
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editingSupplier ? "Guardar Cambios" : "Crear Proveedor"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    )
  }

  // Main list view
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="relative bg-transparent whitespace-nowrap">
          <Building2 className="mr-2 h-4 w-4" />
          <span className="hidden sm:inline">Gestionar Proveedores</span>
          <span className="sm:hidden">Proveedores</span>
          {incompleteCount > 0 && (
            <Badge
              variant="destructive"
              className="absolute -top-2 -right-2 h-5 w-5 p-0 flex items-center justify-center text-xs"
            >
              {incompleteCount}
            </Badge>
          )}
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[95vw] max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-base sm:text-lg">Gestionar Proveedores</DialogTitle>
          <DialogDescription className="text-xs sm:text-sm">
            Crea, edita o elimina proveedores. Visualiza el historial de compras por proveedor.
          </DialogDescription>
        </DialogHeader>

        <div className="py-4">
          {incompleteCount > 0 && (
            <div className="mb-4 p-3 bg-orange-500/10 border border-orange-500/30 rounded-lg flex items-start gap-2">
              <AlertTriangle className="h-5 w-5 text-orange-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs sm:text-sm font-medium text-orange-500">
                  {incompleteCount} proveedor{incompleteCount > 1 ? "es" : ""} con datos incompletos
                </p>
                <p className="text-[10px] sm:text-xs text-muted-foreground">
                  Completa la información de los proveedores marcados para mejor trazabilidad.
                </p>
              </div>
            </div>
          )}

          <Button onClick={() => setIsCreating(true)} className="mb-4" size="sm">
            <Plus className="mr-2 h-4 w-4" />
            Crear Proveedor
          </Button>

          {loading ? (
            <div className="flex items-center justify-center p-8">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : suppliers.length === 0 ? (
            <p className="text-center text-muted-foreground py-8 text-sm">No hay proveedores registrados</p>
          ) : (
            <>
              <div className="block sm:hidden space-y-2">
                {suppliers.map((supplier) => (
                  <div
                    key={supplier.id}
                    className={`p-3 border rounded-lg ${!supplier.is_complete ? "bg-orange-500/5 border-orange-500/30" : ""}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        {!supplier.is_complete && <AlertTriangle className="h-4 w-4 text-orange-500 shrink-0" />}
                        <div className="min-w-0">
                          <p className="font-medium text-sm truncate">{supplier.supplier_name}</p>
                          <p className="text-xs text-muted-foreground">{supplier.supplier_rut || "Sin RUT"}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => viewSupplierDetails(supplier)}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => startEditing(supplier)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleDelete(supplier)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                    {supplier.contact_phone && (
                      <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                        <Phone className="h-3 w-3" />
                        {supplier.contact_phone}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              <div className="hidden sm:block border rounded-lg overflow-hidden">
                <table className="w-full">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="text-left p-3 text-xs sm:text-sm font-medium w-[35%]">Nombre</th>
                      <th className="text-left p-3 text-xs sm:text-sm font-medium w-[20%]">RUT</th>
                      <th className="text-left p-3 text-xs sm:text-sm font-medium w-[25%]">Contacto</th>
                      <th className="text-center p-3 text-xs sm:text-sm font-medium w-[20%]">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {suppliers.map((supplier) => (
                      <tr key={supplier.id} className={`border-t ${!supplier.is_complete ? "bg-orange-500/5" : ""}`}>
                        <td className="p-3">
                          <div className="flex items-center gap-2">
                            {!supplier.is_complete && <AlertTriangle className="h-4 w-4 text-orange-500 shrink-0" />}
                            <span className="text-sm font-medium truncate">{supplier.supplier_name}</span>
                          </div>
                        </td>
                        <td className="p-3 text-sm">{supplier.supplier_rut || "-"}</td>
                        <td className="p-3 text-sm truncate">
                          {supplier.contact_phone || supplier.contact_email || "-"}
                        </td>
                        <td className="p-3">
                          <div className="flex justify-center gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => viewSupplierDetails(supplier)}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => startEditing(supplier)}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => handleDelete(supplier)}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
