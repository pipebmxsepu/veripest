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
  is_complete: boolean // Added is_complete field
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

export function ManageSuppliersDialog() {
  const [open, setOpen] = useState(false)
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [loading, setLoading] = useState(false)
  const [isCreating, setIsCreating] = useState(false)
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null)
  const [viewingSupplier, setViewingSupplier] = useState<Supplier | null>(null)
  const [supplierHistory, setSupplierHistory] = useState<SupplierExpense[]>([])
  const [supplierStats, setSupplierStats] = useState<SupplierStats | null>(null)
  const [loadingHistory, setLoadingHistory] = useState(false)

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

  const incompleteCount = suppliers.filter((s) => !s.is_complete).length

  // View supplier history modal
  if (viewingSupplier) {
    return (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button variant="outline" size="sm">
            <Building2 className="mr-2 h-4 w-4" />
            Gestionar Proveedores
          </Button>
        </DialogTrigger>
        <DialogContent className="w-[95vw] max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle className="flex items-center gap-2">
                  <Building2 className="h-5 w-5" />
                  {viewingSupplier.supplier_name}
                </DialogTitle>
                <DialogDescription>Historial de compras y detalles del proveedor</DialogDescription>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setViewingSupplier(null)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          </DialogHeader>

          <div className="space-y-6">
            {/* Supplier Info */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-muted/50 rounded-lg">
              {viewingSupplier.supplier_rut && (
                <div>
                  <p className="text-xs text-muted-foreground">RUT</p>
                  <p className="font-medium">{viewingSupplier.supplier_rut}</p>
                </div>
              )}
              {viewingSupplier.contact_person && (
                <div>
                  <p className="text-xs text-muted-foreground">Contacto</p>
                  <p className="font-medium">{viewingSupplier.contact_person}</p>
                </div>
              )}
              {viewingSupplier.contact_phone && (
                <div className="flex items-center gap-1">
                  <Phone className="h-3 w-3 text-muted-foreground" />
                  <p className="font-medium">{viewingSupplier.contact_phone}</p>
                </div>
              )}
              {viewingSupplier.contact_email && (
                <div className="flex items-center gap-1">
                  <Mail className="h-3 w-3 text-muted-foreground" />
                  <p className="font-medium text-sm">{viewingSupplier.contact_email}</p>
                </div>
              )}
              {viewingSupplier.address && (
                <div className="flex items-center gap-1 col-span-2">
                  <MapPin className="h-3 w-3 text-muted-foreground" />
                  <p className="font-medium">
                    {viewingSupplier.address}
                    {viewingSupplier.city ? `, ${viewingSupplier.city}` : ""}
                  </p>
                </div>
              )}
            </div>

            {/* Stats */}
            {supplierStats && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">Total Compras</p>
                  <p className="text-2xl font-bold">{supplierStats.totalPurchases}</p>
                </div>
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">Monto Total</p>
                  <p className="text-2xl font-bold text-primary">{formatCurrency(supplierStats.totalAmount)}</p>
                </div>
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">Pendiente</p>
                  <p className="text-2xl font-bold text-orange-500">{formatCurrency(supplierStats.pendingAmount)}</p>
                </div>
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground">Última Compra</p>
                  <p className="text-lg font-bold">{formatDate(supplierStats.lastPurchase)}</p>
                </div>
              </div>
            )}

            {/* History Table */}
            <div>
              <h3 className="font-semibold mb-3">Historial de Compras</h3>
              {loadingHistory ? (
                <div className="flex items-center justify-center p-8">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : supplierHistory.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No hay compras registradas</p>
              ) : (
                <div className="border rounded-lg overflow-hidden">
                  <table className="w-full">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="text-left p-3 text-sm font-medium">Fecha</th>
                        <th className="text-left p-3 text-sm font-medium">N° Factura</th>
                        <th className="text-left p-3 text-sm font-medium">Categoría</th>
                        <th className="text-right p-3 text-sm font-medium">Monto</th>
                        <th className="text-center p-3 text-sm font-medium">Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {supplierHistory.map((expense) => (
                        <tr key={expense.id} className="border-t">
                          <td className="p-3 text-sm">{formatDate(expense.invoice_date)}</td>
                          <td className="p-3 text-sm">{expense.invoice_number || "-"}</td>
                          <td className="p-3 text-sm">{expense.expense_categories?.category_name || "-"}</td>
                          <td className="p-3 text-sm text-right font-medium">{formatCurrency(expense.total_amount)}</td>
                          <td className="p-3 text-center">
                            <Badge variant={expense.payment_status === "paid" ? "default" : "secondary"}>
                              {expense.payment_status === "paid" ? "Pagado" : "Pendiente"}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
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
          <Button variant="outline" size="sm">
            <Building2 className="mr-2 h-4 w-4" />
            Gestionar Proveedores
          </Button>
        </DialogTrigger>
        <DialogContent className="w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <DialogTitle>{editingSupplier ? "Editar Proveedor" : "Crear Proveedor"}</DialogTitle>
              <Button variant="ghost" size="sm" onClick={resetForm}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="supplier_name">Nombre *</Label>
                <Input
                  id="supplier_name"
                  value={formData.supplier_name}
                  onChange={(e) => setFormData({ ...formData, supplier_name: e.target.value })}
                  placeholder="Nombre del proveedor"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="supplier_rut">RUT</Label>
                <Input
                  id="supplier_rut"
                  value={formData.supplier_rut}
                  onChange={(e) => setFormData({ ...formData, supplier_rut: e.target.value })}
                  placeholder="12.345.678-9"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="contact_person">Persona de Contacto</Label>
                <Input
                  id="contact_person"
                  value={formData.contact_person}
                  onChange={(e) => setFormData({ ...formData, contact_person: e.target.value })}
                  placeholder="Nombre del contacto"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="contact_phone">Teléfono</Label>
                <Input
                  id="contact_phone"
                  value={formData.contact_phone}
                  onChange={(e) => setFormData({ ...formData, contact_phone: e.target.value })}
                  placeholder="+56 9 1234 5678"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="contact_email">Email</Label>
              <Input
                id="contact_email"
                type="email"
                value={formData.contact_email}
                onChange={(e) => setFormData({ ...formData, contact_email: e.target.value })}
                placeholder="contacto@proveedor.cl"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="address">Dirección</Label>
                <Input
                  id="address"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="Calle y número"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="city">Ciudad</Label>
                <Input
                  id="city"
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  placeholder="Ciudad"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="payment_terms">Condiciones de Pago</Label>
              <Input
                id="payment_terms"
                value={formData.payment_terms}
                onChange={(e) => setFormData({ ...formData, payment_terms: e.target.value })}
                placeholder="Ej: 30 días, contado, etc."
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Notas</Label>
              <Textarea
                id="notes"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Notas adicionales sobre el proveedor"
                rows={3}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={resetForm}>
              Cancelar
            </Button>
            <Button onClick={editingSupplier ? handleUpdate : handleCreate} disabled={loading}>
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
        <Button variant="outline" size="sm" className="relative bg-transparent">
          <Building2 className="mr-2 h-4 w-4" />
          Gestionar Proveedores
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
          <DialogTitle>Gestionar Proveedores</DialogTitle>
          <DialogDescription>
            Crea, edita o elimina proveedores. Visualiza el historial de compras por proveedor.
          </DialogDescription>
        </DialogHeader>

        <div className="py-4">
          {incompleteCount > 0 && (
            <div className="mb-4 p-3 bg-orange-500/10 border border-orange-500/30 rounded-lg flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-orange-500 flex-shrink-0" />
              <div>
                <p className="text-sm font-medium text-orange-500">
                  {incompleteCount} proveedor{incompleteCount > 1 ? "es" : ""} con datos incompletos
                </p>
                <p className="text-xs text-muted-foreground">
                  Completa la información de los proveedores marcados para mejor trazabilidad.
                </p>
              </div>
            </div>
          )}

          <Button onClick={() => setIsCreating(true)} className="mb-4">
            <Plus className="mr-2 h-4 w-4" />
            Crear Proveedor
          </Button>

          {loading ? (
            <div className="flex items-center justify-center p-8">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : suppliers.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">No hay proveedores registrados</p>
          ) : (
            <div className="border rounded-lg overflow-hidden">
              <table className="w-full">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="text-left p-3 text-sm font-medium w-[35%]">Nombre</th>
                    <th className="text-left p-3 text-sm font-medium w-[20%]">RUT</th>
                    <th className="text-left p-3 text-sm font-medium w-[25%]">Contacto</th>
                    <th className="text-center p-3 text-sm font-medium w-[20%]">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {suppliers.map((supplier) => (
                    <tr key={supplier.id} className={`border-t ${!supplier.is_complete ? "bg-orange-500/5" : ""}`}>
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          {!supplier.is_complete && (
                            <AlertTriangle
                              className="h-4 w-4 text-orange-500 flex-shrink-0"
                              title="Datos incompletos"
                            />
                          )}
                          <div>
                            <p className="font-medium truncate">{supplier.supplier_name}</p>
                            {supplier.city && <p className="text-xs text-muted-foreground">{supplier.city}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="p-3 text-sm">{supplier.supplier_rut || "-"}</td>
                      <td className="p-3">
                        {supplier.contact_person && <p className="text-sm">{supplier.contact_person}</p>}
                        {supplier.contact_phone && (
                          <p className="text-xs text-muted-foreground">{supplier.contact_phone}</p>
                        )}
                      </td>
                      <td className="p-3">
                        <div className="flex items-center justify-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => viewSupplierDetails(supplier)}
                            title="Ver historial"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => startEditing(supplier)}
                            title="Editar"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive hover:text-destructive"
                            onClick={() => handleDelete(supplier)}
                            title="Eliminar"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
