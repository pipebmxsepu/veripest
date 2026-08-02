"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { ArrowLeftRight, Loader2 } from "lucide-react"
import { getTechnicianWarehouses, getWarehouseTransfers, createWarehouseTransfer } from "@/actions/inventory"
import { toast } from "sonner"
import type { InventoryProduct, TechnicianWarehouse, WarehouseTransfer, TransferType } from "@/types/operational"
import { format } from "date-fns"
import { es } from "date-fns/locale"

interface TransfersDialogProps {
  products: InventoryProduct[]
}

export function TransfersDialog({ products }: TransfersDialogProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [creating, setCreating] = useState(false)
  const [warehouses, setWarehouses] = useState<TechnicianWarehouse[]>([])
  const [transfers, setTransfers] = useState<WarehouseTransfer[]>([])
  const [formData, setFormData] = useState({
    product_id: "",
    transfer_type: "main_to_technician" as TransferType,
    to_warehouse_id: "",
    from_warehouse_id: "",
    quantity: "",
    reason: "",
  })

  const [activeTab, setActiveTab] = useState("new")

  useEffect(() => {
    if (open) {
      loadData()
    }
  }, [open])

  const loadData = async () => {
    setLoading(true)
    try {
      const [warehousesData, transfersData] = await Promise.all([getTechnicianWarehouses(), getWarehouseTransfers()])
      setWarehouses(warehousesData)
      setTransfers(transfersData)
    } catch (error) {
      console.error("Error loading data:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreating(true)

    try {
      const result = await createWarehouseTransfer({
        product_id: formData.product_id,
        transfer_type: formData.transfer_type,
        from_warehouse_id: formData.transfer_type === "technician_to_main" ? formData.from_warehouse_id : undefined,
        to_warehouse_id: formData.transfer_type === "main_to_technician" ? formData.to_warehouse_id : undefined,
        quantity: Number.parseFloat(formData.quantity),
        reason: formData.reason || undefined,
      })

      if (result.success) {
        toast.success("Transferencia registrada correctamente", {
          description: `${formData.quantity} ${selectedProduct?.storage_unit || "unidades"} de ${selectedProduct?.name || "producto"}`,
          duration: 4000,
        })
        setFormData({
          product_id: "",
          transfer_type: "main_to_technician",
          to_warehouse_id: "",
          from_warehouse_id: "",
          quantity: "",
          reason: "",
        })
        await loadData()
        router.refresh()
        setActiveTab("history")
      } else {
        toast.error(result.error || "Error al registrar la transferencia")
      }
    } catch (error) {
      toast.error("Error al registrar la transferencia")
    } finally {
      setCreating(false)
    }
  }

  const getTransferTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      main_to_technician: "Bodega → Técnico",
      technician_to_main: "Técnico → Bodega",
      technician_to_technician: "Entre Técnicos",
    }
    return labels[type] || type
  }

  const selectedProduct = products.find((p) => p.id === formData.product_id)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <ArrowLeftRight className="mr-2 h-4 w-4" />
          Transferencias
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Transferencias de Inventario</DialogTitle>
          <DialogDescription>Registra y visualiza transferencias entre bodega principal y técnicos.</DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="new">Nueva Transferencia</TabsTrigger>
            <TabsTrigger value="history">Historial</TabsTrigger>
          </TabsList>

          <TabsContent value="new" className="space-y-4">
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <Label>Tipo de Transferencia *</Label>
                <Select
                  value={formData.transfer_type}
                  onValueChange={(value: TransferType) => setFormData({ ...formData, transfer_type: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="main_to_technician">Bodega Principal → Técnico</SelectItem>
                    <SelectItem value="technician_to_main">Técnico → Bodega Principal (Devolución)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Producto *</Label>
                <Select
                  value={formData.product_id}
                  onValueChange={(value) => setFormData({ ...formData, product_id: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccionar producto" />
                  </SelectTrigger>
                  <SelectContent>
                    {products.map((product) => (
                      <SelectItem key={product.id} value={product.id}>
                        {product.name} ({product.main_warehouse_stock || 0} {product.storage_unit} disponibles)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {formData.transfer_type === "main_to_technician" && (
                <div>
                  <Label>Bodega Destino (Técnico) *</Label>
                  <Select
                    value={formData.to_warehouse_id}
                    onValueChange={(value) => setFormData({ ...formData, to_warehouse_id: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Seleccionar bodega" />
                    </SelectTrigger>
                    <SelectContent>
                      {warehouses.map((wh) => (
                        <SelectItem key={wh.id} value={wh.id}>
                          {wh.warehouse_name} - {wh.technician?.full_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {formData.transfer_type === "technician_to_main" && (
                <div>
                  <Label>Bodega Origen (Técnico) *</Label>
                  <Select
                    value={formData.from_warehouse_id}
                    onValueChange={(value) => setFormData({ ...formData, from_warehouse_id: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Seleccionar bodega" />
                    </SelectTrigger>
                    <SelectContent>
                      {warehouses.map((wh) => (
                        <SelectItem key={wh.id} value={wh.id}>
                          {wh.warehouse_name} - {wh.technician?.full_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div>
                <Label>Cantidad *</Label>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    value={formData.quantity}
                    onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                    placeholder="Ej: 5"
                    required
                    min="0.01"
                    step="0.01"
                  />
                  {selectedProduct && <span className="text-muted-foreground">{selectedProduct.storage_unit}</span>}
                </div>
              </div>

              <div>
                <Label>Motivo (opcional)</Label>
                <Textarea
                  value={formData.reason}
                  onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                  placeholder="Razón de la transferencia..."
                  rows={2}
                />
              </div>

              <Button type="submit" className="w-full" disabled={creating}>
                {creating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Registrar Transferencia
              </Button>
            </form>
          </TabsContent>

          <TabsContent value="history">
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : transfers.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <ArrowLeftRight className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold">Sin transferencias</h3>
                <p className="text-muted-foreground">No hay transferencias registradas</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="min-w-[120px]">Fecha</TableHead>
                      <TableHead className="min-w-[150px]">Producto</TableHead>
                      <TableHead className="min-w-[150px]">Tipo</TableHead>
                      <TableHead className="min-w-[80px] text-right">Cantidad</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transfers.map((transfer) => (
                      <TableRow key={transfer.id}>
                        <TableCell>{format(new Date(transfer.created_at), "dd MMM yyyy", { locale: es })}</TableCell>
                        <TableCell className="font-medium">{transfer.product?.name || "-"}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{getTransferTypeLabel(transfer.transfer_type)}</Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          {transfer.quantity} {transfer.product?.storage_unit}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
