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
import { Badge } from "@/components/ui/badge"
import { ArrowLeftRight, Loader2, ArrowRight, ArrowLeft, ArrowLeftRight as ArrowBoth, Package, MapPin, AlertTriangle, RotateCcw, Search, X, MessageSquare } from "lucide-react"
import { getTechnicianWarehouses, getWarehouseTransfers, createWarehouseTransfer, revertWarehouseTransfer } from "@/actions/inventory"
import { toast } from "sonner"
import { ConfirmDialog } from "./confirm-dialog"
import type { InventoryProduct, TechnicianWarehouse, WarehouseTransfer, TransferType } from "@/types/operational"
import { format, formatDistanceToNow, isToday, isYesterday, parseISO, subHours } from "date-fns"
import { es } from "date-fns/locale"

interface TransfersDialogProps {
  products: InventoryProduct[]
  trigger?: boolean
  openExternally?: boolean
  onOpenChange?: (open: boolean) => void
}

function getStockColor(stock: number, minimum: number) {
  if (stock === 0) return "text-destructive"
  if (stock <= minimum) return "text-amber-600 dark:text-amber-400"
  return "text-emerald-600 dark:text-emerald-400"
}

function getInitials(name?: string) {
  if (!name) return "SN"
  return name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
}

function getAvatarColor(name?: string) {
  if (!name) return "bg-muted text-muted-foreground"
  const colors = [
    "bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300",
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300",
    "bg-purple-100 text-purple-700 dark:bg-purple-900/50 dark:text-purple-300",
    "bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300",
    "bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300",
    "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/50 dark:text-cyan-300",
  ]
  const hash = name.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0)
  return colors[hash % colors.length]
}

export function TransfersDialog({ products, trigger = true, openExternally, onOpenChange }: TransfersDialogProps) {
  const router = useRouter()
  const [internalOpen, setInternalOpen] = useState(false)
  const open = openExternally !== undefined ? openExternally : internalOpen
  const setOpen = onOpenChange || setInternalOpen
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

  // History filters
  const [historySearch, setHistorySearch] = useState("")
  const [historyTypeFilter, setHistoryTypeFilter] = useState("all")
  const [historyProductFilter, setHistoryProductFilter] = useState("all")

  // Revert
  const [revertDialog, setRevertDialog] = useState<{ open: boolean; transfer: WarehouseTransfer | null }>({ open: false, transfer: null })
  const [reverting, setReverting] = useState(false)

  useEffect(() => {
    if (open) loadData()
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
        setFormData({ product_id: "", transfer_type: "main_to_technician", to_warehouse_id: "", from_warehouse_id: "", quantity: "", reason: "" })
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

  const handleRevert = async () => {
    if (!revertDialog.transfer) return
    setReverting(true)
    try {
      const result = await revertWarehouseTransfer(revertDialog.transfer.id)
      if (result.success) {
        toast.success("Transferencia revertida correctamente")
        setRevertDialog({ open: false, transfer: null })
        await loadData()
        router.refresh()
      } else {
        toast.error(result.error || "Error al revertir")
      }
    } catch {
      toast.error("Error al revertir la transferencia")
    } finally {
      setReverting(false)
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
    const config: Record<string, { icon: typeof ArrowRight; color: string; bg: string }> = {
      main_to_technician: { icon: ArrowRight, color: "text-emerald-700 dark:text-emerald-300", bg: "bg-emerald-50 border-emerald-200 dark:bg-emerald-900/30 dark:border-emerald-700" },
      technician_to_main: { icon: ArrowLeft, color: "text-blue-700 dark:text-blue-300", bg: "bg-blue-50 border-blue-200 dark:bg-blue-900/30 dark:border-blue-700" },
      technician_to_technician: { icon: ArrowBoth, color: "text-purple-700 dark:text-purple-300", bg: "bg-purple-50 border-purple-200 dark:bg-purple-900/30 dark:border-purple-700" },
    }
    return config[type] || config.main_to_technician
  }

  // Unique products in transfer history for filter
  const uniqueHistoryProducts = [...new Map(transfers.map((t) => [t.product_id, t.product?.name])).entries()]
    .filter(([id, name]) => id && name)
    .map(([id, name]) => ({ id: id!, name: name! }))
    .sort((a, b) => a.name.localeCompare(b.name))

  // Filtered transfers
  const filteredTransfers = transfers.filter((t) => {
    const matchesSearch = !historySearch ||
      t.product?.name?.toLowerCase().includes(historySearch.toLowerCase()) ||
      t.to_warehouse?.technician?.full_name?.toLowerCase().includes(historySearch.toLowerCase()) ||
      t.from_warehouse?.technician?.full_name?.toLowerCase().includes(historySearch.toLowerCase())
    const matchesType = historyTypeFilter === "all" || t.transfer_type === historyTypeFilter
    const matchesProduct = historyProductFilter === "all" || t.product_id === historyProductFilter
    return matchesSearch && matchesType && matchesProduct
  })

  const groupedTransfers = (() => {
    const groups: Record<string, WarehouseTransfer[]> = {}
    for (const t of filteredTransfers) {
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
  const stockWarning = selectedProduct && formData.quantity && Number.parseFloat(formData.quantity) > (selectedProduct.main_warehouse_stock || 0)

  const getSubmitLabel = () => {
    if (!selectedProduct) return "Registrar Transferencia"
    const unit = selectedProduct.storage_unit || "unidades"
    const qty = formData.quantity || "0"
    if (formData.transfer_type === "main_to_technician") {
      const dest = warehouses.find((w) => w.id === formData.to_warehouse_id)
      const techName = dest?.technician?.full_name?.split(" ")[0] || "técnico"
      return `Transferir ${qty} ${unit} a ${techName}`
    }
    if (formData.transfer_type === "technician_to_main") {
      const origin = warehouses.find((w) => w.id === formData.from_warehouse_id)
      const techName = origin?.technician?.full_name?.split(" ")[0] || "técnico"
      return `Devolver ${qty} ${unit} de ${techName}`
    }
    return `Transferir ${qty} ${unit}`
  }

  const canRevert = (transfer: WarehouseTransfer) => {
    const diff = Date.now() - new Date(transfer.created_at).getTime()
    return diff < 24 * 60 * 60 * 1000
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger && (
        <DialogTrigger asChild>
          <Button variant="outline">
            <ArrowLeftRight className="mr-2 h-4 w-4" />
            Transferencias
          </Button>
        </DialogTrigger>
      )}
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Transferencias de Inventario</DialogTitle>
          <DialogDescription>Registra y visualiza transferencias entre bodega principal y técnicos.</DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="new">Nueva Transferencia</TabsTrigger>
            <TabsTrigger value="history">Historial ({filteredTransfers.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="new" className="space-y-4">
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, transfer_type: "main_to_technician", to_warehouse_id: "", from_warehouse_id: "" })}
                  className={`flex flex-col items-center gap-2 rounded-xl border-2 p-4 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                    formData.transfer_type === "main_to_technician"
                      ? "border-primary bg-primary/5 shadow-sm"
                      : "border-border/60 hover:border-border hover:bg-muted/30"
                  }`}
                >
                  <div className={`rounded-full p-2 ${formData.transfer_type === "main_to_technician" ? "bg-primary/10" : "bg-muted"}`}>
                    <ArrowRight className={`h-5 w-5 ${formData.transfer_type === "main_to_technician" ? "text-primary" : "text-muted-foreground"}`} />
                  </div>
                  <span className={`text-sm font-medium ${formData.transfer_type === "main_to_technician" ? "text-primary" : "text-muted-foreground"}`}>Bodega → Técnico</span>
                  <span className="text-[10px] text-muted-foreground">Enviar producto</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, transfer_type: "technician_to_main", to_warehouse_id: "", from_warehouse_id: "" })}
                  className={`flex flex-col items-center gap-2 rounded-xl border-2 p-4 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                    formData.transfer_type === "technician_to_main"
                      ? "border-primary bg-primary/5 shadow-sm"
                      : "border-border/60 hover:border-border hover:bg-muted/30"
                  }`}
                >
                  <div className={`rounded-full p-2 ${formData.transfer_type === "technician_to_main" ? "bg-primary/10" : "bg-muted"}`}>
                    <ArrowLeft className={`h-5 w-5 ${formData.transfer_type === "technician_to_main" ? "text-primary" : "text-muted-foreground"}`} />
                  </div>
                  <span className={`text-sm font-medium ${formData.transfer_type === "technician_to_main" ? "text-primary" : "text-muted-foreground"}`}>Técnico → Bodega</span>
                  <span className="text-[10px] text-muted-foreground">Devolución</span>
                </button>
              </div>

              <div>
                <Label className="flex items-center gap-1.5"><Package className="h-3.5 w-3.5 text-muted-foreground" />Producto *</Label>
                <Select value={formData.product_id} onValueChange={(value) => setFormData({ ...formData, product_id: value })}>
                  <SelectTrigger><SelectValue placeholder="Seleccionar producto" /></SelectTrigger>
                  <SelectContent>
                    {products.map((product) => {
                      const stock = product.main_warehouse_stock || 0
                      const min = product.minimum_stock || 0
                      return (
                        <SelectItem key={product.id} value={product.id}>
                          <div className="flex flex-col gap-0.5">
                            <div className="flex items-center justify-between gap-4">
                              <span className="font-medium">{product.name}</span>
                              <span className={`text-xs font-bold tabular-nums ${getStockColor(stock, min)}`}>{stock} {product.storage_unit}</span>
                            </div>
                            {(product.service_categories || []).length > 0 && <span className="text-[10px] text-muted-foreground capitalize">{(product.service_categories || []).join(", ")}</span>}
                          </div>
                        </SelectItem>
                      )
                    })}
                  </SelectContent>
                </Select>
              </div>

              {(formData.transfer_type === "main_to_technician" || formData.transfer_type === "technician_to_main") && (
                <div>
                  <Label className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 text-muted-foreground" />Bodega {formData.transfer_type === "main_to_technician" ? "Destino" : "Origen"} (Técnico) *</Label>
                  <Select
                    value={formData.transfer_type === "main_to_technician" ? formData.to_warehouse_id : formData.from_warehouse_id}
                    onValueChange={(value) => setFormData({ ...formData, ...(formData.transfer_type === "main_to_technician" ? { to_warehouse_id: value } : { from_warehouse_id: value }) })}
                  >
                    <SelectTrigger><SelectValue placeholder="Seleccionar bodega" /></SelectTrigger>
                    <SelectContent>
                      {warehouses.map((wh) => (
                        <SelectItem key={wh.id} value={wh.id}>
                          <div className="flex items-center gap-2.5">
                            <div className={`flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold ${getAvatarColor(wh.technician?.full_name)}`}>{getInitials(wh.technician?.full_name)}</div>
                            <div className="flex flex-col">
                              <span className="font-medium text-sm">{wh.technician?.full_name || "Sin nombre"}</span>
                               <span className="text-[10px] text-muted-foreground">Bodega del técnico</span>
                            </div>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div>
                <Label className="flex items-center gap-1.5"><Package className="h-3.5 w-3.5 text-muted-foreground" />Cantidad *</Label>
                <div className="flex items-center gap-2">
                  <Input type="number" value={formData.quantity} onChange={(e) => setFormData({ ...formData, quantity: e.target.value })} placeholder="Ej: 5" required min="0.01" step="0.01" className={stockWarning ? "border-destructive focus-visible:ring-destructive" : ""} />
                  {selectedProduct && <span className="text-sm text-muted-foreground whitespace-nowrap">{selectedProduct.storage_unit}</span>}
                </div>
                {stockWarning && (
                  <div className="flex items-center gap-1.5 mt-1.5 text-xs text-destructive">
                    <AlertTriangle className="h-3 w-3" />
                    Stock insuficiente en bodega principal ({selectedProduct?.main_warehouse_stock || 0} {selectedProduct?.storage_unit})
                  </div>
                )}
              </div>

              <div>
                <Label className="flex items-center gap-1.5"><MessageSquare className="h-3.5 w-3.5 text-muted-foreground" />Motivo (opcional)</Label>
                <Textarea value={formData.reason} onChange={(e) => setFormData({ ...formData, reason: e.target.value })} placeholder="Razón de la transferencia..." rows={2} />
              </div>

              <Button type="submit" className="w-full" disabled={creating || !formData.product_id || !formData.quantity || stockWarning || (formData.transfer_type === "main_to_technician" && !formData.to_warehouse_id) || (formData.transfer_type === "technician_to_main" && !formData.from_warehouse_id)}>
                {creating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {getSubmitLabel()}
                {!creating && <ArrowRight className="ml-2 h-4 w-4" />}
              </Button>
            </form>
          </TabsContent>

          <TabsContent value="history" className="space-y-3">
            {/* History Filters */}
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Buscar por producto o técnico..." value={historySearch} onChange={(e) => setHistorySearch(e.target.value)} className="pl-9 h-9" />
                {historySearch && (
                  <button onClick={() => setHistorySearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label="Limpiar busqueda">
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <Select value={historyTypeFilter} onValueChange={setHistoryTypeFilter}>
                <SelectTrigger className="w-full sm:w-[180px] h-9"><SelectValue placeholder="Tipo" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos los tipos</SelectItem>
                  <SelectItem value="main_to_technician">Bodega → Técnico</SelectItem>
                  <SelectItem value="technician_to_main">Técnico → Bodega</SelectItem>
                  <SelectItem value="technician_to_technician">Entre Técnicos</SelectItem>
                </SelectContent>
              </Select>
              <Select value={historyProductFilter} onValueChange={setHistoryProductFilter}>
                <SelectTrigger className="w-full sm:w-[180px] h-9"><SelectValue placeholder="Producto" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos los productos</SelectItem>
                  {uniqueHistoryProducts.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-8"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
            ) : filteredTransfers.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <ArrowLeftRight className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold">{transfers.length === 0 ? "Sin transferencias" : "Sin resultados"}</h3>
                <p className="text-muted-foreground">{transfers.length === 0 ? "No hay transferencias registradas" : "Intenta con otros filtros"}</p>
              </div>
            ) : (
              <div className="space-y-4">
                {Object.entries(groupedTransfers).map(([dayLabel, dayTransfers]) => (
                  <div key={dayLabel}>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 px-1">{dayLabel}</p>
                    <div className="space-y-1.5">
                      {dayTransfers.map((transfer) => {
                        const dir = getTransferDirectionInfo(transfer.transfer_type)
                        const DirIcon = dir.icon
                        const isRevertible = canRevert(transfer)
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
                              <p className="text-sm font-semibold tabular-nums">{transfer.quantity} {transfer.product?.storage_unit}</p>
                              <p className="text-[10px] text-muted-foreground">{formatDistanceToNow(new Date(transfer.created_at), { addSuffix: true, locale: es })}</p>
                            </div>
                            {isRevertible && (
                              <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive" title="Revertir transferencia" aria-label="Revertir transferencia" onClick={() => setRevertDialog({ open: true, transfer })}>
                                <RotateCcw className="h-3.5 w-3.5" />
                              </Button>
                            )}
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

      <ConfirmDialog
        open={revertDialog.open}
        onOpenChange={(v) => setRevertDialog({ open: v, transfer: null })}
        title="Revertir transferencia"
        description={`Se creará una transferencia inversa para devolver ${revertDialog.transfer?.quantity || 0} ${revertDialog.transfer?.product?.storage_unit || ""} de ${revertDialog.transfer?.product?.name || ""}. ¿Continuar?`}
        confirmLabel="Revertir"
        variant="destructive"
        loading={reverting}
        onConfirm={handleRevert}
      />
    </Dialog>
  )
}
