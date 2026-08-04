"use client"

import { useState, useTransition, useCallback, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Package,
  Plus,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ChevronLeft,
  Loader2,
  PackageOpen,
  Search,
  RefreshCw,
} from "lucide-react"
import Link from "next/link"
import { formatDistanceToNow } from "date-fns"
import { es } from "date-fns/locale"
import { toast } from "sonner"
import { createStockRequest } from "@/actions/stock-requests"
import type { StockRequest, InventoryProduct } from "@/types/operational"

interface StockItem {
  id: string
  current_stock: number
  product: {
    id: string
    name: string
    storage_unit: string
    laboratory?: string
    minimum_stock: number
  }
}

interface StockPageClientProps {
  warehouse: { id: string; warehouse_name: string } | null
  stock: StockItem[]
  requests: StockRequest[]
  allProducts: InventoryProduct[]
}

const STATUS_CONFIG: Record<
  string,
  { label: string; icon: React.ComponentType<{ className?: string }>; color: string }
> = {
  pending: { label: "Pendiente", icon: Clock, color: "bg-amber-100 text-amber-800 border-amber-200" },
  approved: { label: "Aprobada", icon: CheckCircle2, color: "bg-green-100 text-green-800 border-green-200" },
  rejected: { label: "Rechazada", icon: XCircle, color: "bg-red-100 text-red-800 border-red-200" },
}

function relativeTime(dateStr: string): string {
  try {
    return formatDistanceToNow(new Date(dateStr), { addSuffix: true, locale: es })
  } catch {
    return ""
  }
}

export function StockPageClient({ warehouse, stock, requests, allProducts }: StockPageClientProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [search, setSearch] = useState("")
  const [refreshing, setRefreshing] = useState(false)
  const [pullDistance, setPullDistance] = useState(0)
  const touchStart = useRef<number | null>(null)

  const [formData, setFormData] = useState({
    product_id: "",
    quantity: "",
    reason: "",
  })

  const selectedProduct = allProducts.find((p) => p.id === formData.product_id)
  const selectedProductStock = stock.find((s) => s.product.id === formData.product_id)

  // Hide bottom nav when dialog is open
  useEffect(() => {
    const nav = document.querySelector("[data-nav-bottom]") as HTMLElement | null
    if (nav) nav.style.display = dialogOpen ? "none" : ""
    return () => { if (nav) nav.style.display = "" }
  }, [dialogOpen])

  const pendingCount = requests.filter((r) => r.status === "pending").length
  const rejectedCount = requests.filter((r) => r.status === "rejected").length

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (window.scrollY === 0) {
      touchStart.current = e.touches[0].clientY
    }
  }, [])

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (touchStart.current === null) return
    const diff = e.touches[0].clientY - touchStart.current
    if (diff > 0 && diff < 150) {
      setPullDistance(diff)
    }
  }, [])

  const handleTouchEnd = useCallback(() => {
    if (pullDistance > 80) {
      setRefreshing(true)
      router.refresh()
      setTimeout(() => setRefreshing(false), 1000)
    }
    setPullDistance(0)
    touchStart.current = null
  }, [pullDistance, router])

  const filteredStock = stock.filter((item) => {
    if (!search) return true
    const q = search.toLowerCase()
    return (
      item.product.name.toLowerCase().includes(q) ||
      item.product.laboratory?.toLowerCase().includes(q)
    )
  })

  const handleSubmit = () => {
    if (!formData.product_id || !formData.quantity) {
      toast.error("Selecciona un producto e ingresa la cantidad")
      return
    }
    const qty = parseFloat(formData.quantity)
    if (isNaN(qty) || qty <= 0) {
      toast.error("La cantidad debe ser mayor a 0")
      return
    }

    const product = allProducts.find((p) => p.id === formData.product_id)
    const confirmed = window.confirm(`¿Enviar solicitud de ${qty} ${product?.storage_unit || "u"} de ${product?.name || ""}?`)
    if (!confirmed) return

    startTransition(async () => {
      const result = await createStockRequest({
        product_id: formData.product_id,
        quantity_requested: qty,
        reason: formData.reason || undefined,
      })

      if (result.success) {
        toast.success("Solicitud enviada correctamente")
        setFormData({ product_id: "", quantity: "", reason: "" })
        setDialogOpen(false)
        router.refresh()
      } else {
        toast.error(result.error || "Error al enviar la solicitud")
      }
    })
  }

  return (
    <div
      className="min-h-screen bg-[#f5f5f0]"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Pull-to-refresh indicator */}
      {(pullDistance > 0 || refreshing) && (
        <div className="flex justify-center py-2 bg-[#f5f5f0]" style={{ height: refreshing ? 40 : pullDistance * 0.5 }}>
          <div className="flex items-center gap-2">
            <RefreshCw
              className={`h-4 w-4 text-[#1b263b]/50 ${refreshing ? "animate-spin" : ""}`}
              style={{ transform: refreshing ? undefined : `rotate(${pullDistance * 4}deg)` }}
            />
            {refreshing && <span className="text-xs text-[#1b263b]/50">Actualizando...</span>}
          </div>
        </div>
      )}

      {/* Header */}
      <div className="bg-[#1b263b] px-4 pt-4 pb-6">
        <div className="max-w-lg mx-auto">
          <div className="flex items-center gap-3 mb-4">
            <Link href="/tecnico" className="text-white/50 hover:text-white transition-colors">
              <ChevronLeft className="h-5 w-5" />
            </Link>
            <div>
              <h1 className="text-xl font-bold text-white">Mi Stock</h1>
              <p className="text-white/50 text-sm">
                {warehouse ? warehouse.warehouse_name : "Bodega personal"}
              </p>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-white/10 rounded-xl p-3 text-center">
              <p className="text-2xl font-bold text-white">{stock.length}</p>
              <p className="text-white/50 text-xs">Asignados</p>
            </div>
            <div className="bg-white/10 rounded-xl p-3 text-center">
              <p className="text-2xl font-bold text-white">{pendingCount}</p>
              <p className="text-white/50 text-xs">Pendientes</p>
            </div>
            <div className="bg-white/10 rounded-xl p-3 text-center">
              <p className="text-2xl font-bold text-white">
                {stock.filter((s) => s.current_stock <= s.product.minimum_stock).length}
              </p>
              <p className="text-white/50 text-xs">Stock bajo</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 -mt-2 space-y-3">
        {/* Solicitar button */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="w-full h-11 text-sm font-semibold shadow-md bg-[#1a1a2e] hover:bg-[#141428]">
              <Plus className="h-4 w-4 mr-2" />
              Solicitar productos
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md mx-4">
            <DialogHeader>
              <DialogTitle>Solicitar productos</DialogTitle>
              <DialogDescription>
                El administrador recibirá tu solicitud y la aprobará o rechazará.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 pt-2">
              <div>
                <Label>Producto *</Label>
                <Select
                  value={formData.product_id}
                  onValueChange={(v) => setFormData({ ...formData, product_id: v })}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Seleccionar producto" />
                  </SelectTrigger>
                  <SelectContent>
                    {allProducts.map((p) => {
                      const stockItem = stock.find((s) => s.product.id === p.id)
                      return (
                        <SelectItem key={p.id} value={p.id}>
                          <div className="flex flex-col">
                            <span>{p.name}{p.laboratory ? ` — ${p.laboratory}` : ""}</span>
                            {stockItem && (
                              <span className="text-xs text-muted-foreground">
                                Stock actual: {stockItem.current_stock} {p.storage_unit}
                              </span>
                            )}
                          </div>
                        </SelectItem>
                      )
                    })}
                  </SelectContent>
                </Select>
                {selectedProductStock && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Tienes {selectedProductStock.current_stock} {selectedProduct?.storage_unit} actualmente
                  </p>
                )}
              </div>

              <div>
                <Label>Cantidad *</Label>
                <div className="flex items-center gap-2 mt-1">
                  <Input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={formData.quantity}
                    onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                    placeholder="Ej: 2"
                  />
                  {selectedProduct && (
                    <span className="text-sm text-muted-foreground whitespace-nowrap">
                      {selectedProduct.storage_unit}
                    </span>
                  )}
                </div>
              </div>

              <div>
                <Label>Motivo (opcional)</Label>
                <Textarea
                  value={formData.reason}
                  onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                  placeholder="Ej: se agotó el stock para el servicio del martes..."
                  rows={3}
                  className="mt-1"
                />
              </div>

              <Button
                onClick={handleSubmit}
                disabled={isPending}
                className="w-full h-11"
              >
                {isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4 mr-2" />
                )}
                Enviar solicitud
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        <Tabs defaultValue="stock" className="w-full">
          <TabsList className="grid w-full grid-cols-2 mb-3">
            <TabsTrigger value="stock">Mi inventario</TabsTrigger>
            <TabsTrigger value="requests" className="relative">
              Mis solicitudes
              {pendingCount > 0 && (
                <span className="ml-1.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-500 text-[10px] font-bold text-white px-1">
                  {pendingCount}
                </span>
              )}
              {rejectedCount > 0 && (
                <span className="ml-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white px-1">
                  {rejectedCount}
                </span>
              )}
            </TabsTrigger>
          </TabsList>

          {/* TAB: Mi inventario */}
          <TabsContent value="stock" className="space-y-3">
            {stock.length > 0 && (
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#1b263b]/30" />
                <input
                  type="text"
                  placeholder="Buscar producto..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full bg-white rounded-xl pl-10 pr-4 py-2.5 text-sm border border-[#1b263b]/10 focus:outline-none focus:border-[#1b263b]/30"
                />
              </div>
            )}

            {stock.length === 0 ? (
              <div className="bg-white rounded-2xl px-4 py-12 text-center shadow-sm">
                <PackageOpen className="h-12 w-12 text-[#1b263b]/20 mx-auto mb-3" />
                <p className="font-semibold text-[#1b263b]/60">Sin productos asignados</p>
                <p className="text-sm text-[#1b263b]/40 mt-1">
                  Usa el botón de arriba para solicitar productos.
                </p>
              </div>
            ) : filteredStock.length === 0 ? (
              <div className="bg-white rounded-2xl px-4 py-8 text-center shadow-sm">
                <Search className="h-8 w-8 text-[#1b263b]/20 mx-auto mb-2" />
                <p className="text-sm text-[#1b263b]/50">No se encontraron productos</p>
              </div>
            ) : (
              filteredStock.map((item) => {
                const isLow = item.current_stock <= item.product.minimum_stock
                return (
                  <div
                    key={item.id}
                    className={`bg-white rounded-2xl px-4 py-3 flex items-center gap-3 shadow-sm ${isLow ? "border border-amber-300" : ""}`}
                  >
                    <div className={`p-2 rounded-lg flex-shrink-0 ${isLow ? "bg-amber-100" : "bg-[#1b263b]/5"}`}>
                      <Package className={`h-4 w-4 ${isLow ? "text-amber-600" : "text-[#1b263b]/40"}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-[#1b263b] text-sm truncate">{item.product.name}</p>
                      {item.product.laboratory && (
                        <p className="text-xs text-[#1b263b]/40">{item.product.laboratory}</p>
                      )}
                      <div className="flex items-center gap-2 mt-0.5">
                        {isLow && (
                          <span className="flex items-center gap-0.5 text-[10px] text-amber-600 font-medium">
                            <AlertTriangle className="h-3 w-3" /> Stock bajo
                          </span>
                        )}
                        <span className="text-[10px] text-[#1b263b]/30">
                          Mín: {item.product.minimum_stock} {item.product.storage_unit}
                        </span>
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className={`text-xl font-bold ${isLow ? "text-amber-600" : "text-[#1b263b]"}`}>
                        {item.current_stock}
                      </p>
                      <p className="text-[10px] text-[#1b263b]/40">{item.product.storage_unit}</p>
                    </div>
                  </div>
                )
              })
            )}
          </TabsContent>

          {/* TAB: Mis solicitudes */}
          <TabsContent value="requests" className="space-y-3">
            {requests.length === 0 ? (
              <div className="bg-white rounded-2xl px-4 py-12 text-center shadow-sm">
                <Clock className="h-12 w-12 text-[#1b263b]/20 mx-auto mb-3" />
                <p className="font-semibold text-[#1b263b]/60">Sin solicitudes</p>
                <p className="text-sm text-[#1b263b]/40 mt-1">
                  Tus solicitudes de productos aparecerán aquí.
                </p>
              </div>
            ) : (
              requests.map((req) => {
                const config = STATUS_CONFIG[req.status] || STATUS_CONFIG.pending
                const StatusIcon = config.icon
                return (
                  <div key={req.id} className="bg-white rounded-2xl px-4 py-3 shadow-sm">
                    <div className="flex items-start justify-between gap-3 mb-1.5">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#1b263b] text-sm truncate">
                          {(req.product as any)?.name || "Producto"}
                        </p>
                        <p className="text-sm text-[#1b263b]/50">
                          {req.quantity_requested} {(req.product as any)?.storage_unit || ""}
                        </p>
                      </div>
                      <Badge className={`${config.color} flex items-center gap-1 flex-shrink-0`} variant="outline">
                        <StatusIcon className="h-3 w-3" />
                        {config.label}
                      </Badge>
                    </div>

                    {req.reason && (
                      <p className="text-xs text-[#1b263b]/50 bg-[#1b263b]/5 rounded-lg px-2.5 py-1.5 mb-2">
                        {req.reason}
                      </p>
                    )}

                    {req.status === "rejected" && req.admin_notes && (
                      <div className="bg-red-50 border border-red-200 rounded-lg px-2.5 py-1.5 mb-2">
                        <p className="text-xs text-red-600">{req.admin_notes}</p>
                      </div>
                    )}

                    {req.status === "approved" && req.admin_notes && (
                      <div className="bg-green-50 border border-green-200 rounded-lg px-2.5 py-1.5 mb-2">
                        <p className="text-xs text-green-700">{req.admin_notes}</p>
                      </div>
                    )}

                    <p className="text-[10px] text-[#1b263b]/30">
                      {relativeTime(req.created_at)}
                    </p>
                  </div>
                )
              })
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
