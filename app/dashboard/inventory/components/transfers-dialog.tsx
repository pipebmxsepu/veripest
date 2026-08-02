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
import { ArrowLeftRight, Loader2, ArrowRight, ArrowLeft, ArrowLeftRight as ArrowBoth, Package } from "lucide-react"
import { getTechnicianWarehouses, getWarehouseTransfers, createWarehouseTransfer } from "@/actions/inventory"
import { toast } from "sonner"
import type { InventoryProduct, TechnicianWarehouse, WarehouseTransfer, TransferType } from "@/types/operational"
import { format, formatDistanceToNow, isToday, isYesterday, parseISO } from "date-fns"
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

  const getTransferDirectionInfo = (type: string) => {
    const config: Record<string, { icon: any; color: string; bg: string }> = {
      main_to_technician: { icon: ArrowRight, color: "text-emerald-700", bg: "bg-emerald-50 border-emerald-200" },
      technician_to_main: { icon: ArrowLeft, color: "text-blue-700", bg: "bg-blue-50 border-blue-200" },
      technician_to_technician: { icon: ArrowBoth, color: "text-purple-700", bg: "bg-purple-50 border-purple-200" },
    }
    return config[type] || config.main_to_technician
  }

  const groupedTransfers = (() => {
    const groups: Record<string, WarehouseTransfer[]> = {}
    for (const t of transfers) {
      const date = parseISO(t.created_at)
      let label = ""
      if (isToday(date)) label = "Hoy"
      else if (isYesterday(date)) label = "Ayer"
      else label = format(date, "EEEE d 'de' MMMM", { locale: es })
      if (!groups[label]) groups[label] = []
      groups[label].push(t)
    }
    return groups
  })()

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
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, transfer_type: "main_to_technician" })}
                  className={`flex flex-col items-center gap-2 rounded-xl border-2 p-4 transition-all ${
                    formData.transfer_type === "main_to_technician"
                      ? "border-[#1a1a2e] bg-[#1a1a2e]/5 shadow-sm"
                      : "border-border/60 hover:border-border hover:bg-muted/30"
                  }`}
                >
                  <div className={`rounded-full p-2 ${
                    formData.transfer_type === "main_to_technician" ? "bg-[#1a1a2e]/10" : "bg-muted"
                  }`}>
                    <ArrowRight className={`h-5 w-5 ${
                      formData.transfer_type === "main_to_technician" ? "text-[#1a1a2e]" : "text-muted-foreground"
                    }`} />
                  </div>
                  <span className={`text-sm font-medium ${
                    formData.transfer_type === "main_to_technician" ? "text-[#1a1a2e]" : "text-muted-foreground"
                  }`}>Bodega → Técnico</span>
                  <span className="text-[10px] text-muted-foreground">Enviar producto</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, transfer_type: "technician_to_main" })}
                  className={`flex flex-col items-center gap-2 rounded-xl border-2 p-4 transition-all ${
                    formData.transfer_type === "technician_to_main"
                      ? "border-[#1a1a2e] bg-[#1a1a2e]/5 shadow-sm"
                      : "border-border/60 hover:border-border hover:bg-muted/30"
                  }`}
                >
                  <div className={`rounded-full p-2 ${
                    formData.transfer_type === "technician_to_main" ? "bg-[#1a1a2e]/10" : "bg-muted"
                  }`}>
                    <ArrowLeft className={`h-5 w-5 ${
                      formData.transfer_type === "technician_to_main" ? "text-[#1a1a2e]" : "text-muted-foreground"
                    }`} />
                  </div>
                  <span className={`text-sm font-medium ${
                    formData.transfer_type === "technician_to_main" ? "text-[#1a1a2e]" : "text-muted-foreground"
                  }`}>Técnico → Bodega</span>
                  <span className="text-[10px] text-muted-foreground">Devolución</span>
                </button>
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
              <div className="space-y-4">
                {Object.entries(groupedTransfers).map(([dayLabel, dayTransfers]) => (
                  <div key={dayLabel}>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 px-1">
                      {dayLabel}
                    </p>
                    <div className="space-y-1.5">
                      {dayTransfers.map((transfer) => {
                        const dir = getTransferDirectionInfo(transfer.transfer_type)
                        const DirIcon = dir.icon
                        return (
                          <div key={transfer.id} className="flex items-center gap-3 rounded-lg border border-border/50 px-3 py-2.5 hover:bg-muted/30 transition-colors">
                            <div className={`rounded-full p-1.5 border ${dir.bg}`}>
                              <DirIcon className={`h-3.5 w-3.5 ${dir.color}`} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium truncate">{transfer.product?.name || "-"}</p>
                              <p className="text-[11px] text-muted-foreground">
                                {getTransferTypeLabel(transfer.transfer_type)}
                                {transfer.to_warehouse?.technician?.full_name && ` → ${transfer.to_warehouse.technician.full_name}`}
                                {transfer.from_warehouse?.technician?.full_name && ` ← ${transfer.from_warehouse.technician.full_name}`}
                              </p>
                            </div>
                            <div className="text-right flex-shrink-0">
                              <p className="text-sm font-semibold tabular-nums">
                                {transfer.quantity} {transfer.product?.storage_unit}
                              </p>
                              <p className="text-[10px] text-muted-foreground">
                                {formatDistanceToNow(new Date(transfer.created_at), { addSuffix: true, locale: es })}
                              </p>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
