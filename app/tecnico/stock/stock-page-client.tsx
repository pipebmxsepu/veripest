"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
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
} from "lucide-react"
import Link from "next/link"
import { format } from "date-fns"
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
    brand?: string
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

export function StockPageClient({ warehouse, stock, requests, allProducts }: StockPageClientProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [formData, setFormData] = useState({
    product_id: "",
    quantity: "",
    reason: "",
  })

  const selectedProduct = allProducts.find((p) => p.id === formData.product_id)

  const pendingCount = requests.filter((r) => r.status === "pending").length
  const rejectedUnread = requests.filter((r) => r.status === "rejected").length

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
    <div className="min-h-screen bg-gray-50 pb-24">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white px-4 pt-4 pb-6">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center gap-3 mb-4">
            <Link href="/tecnico" className="text-blue-200 hover:text-white transition-colors">
              <ChevronLeft className="h-5 w-5" />
            </Link>
            <div>
              <h1 className="text-xl font-bold">Mi Stock</h1>
              <p className="text-blue-100 text-sm">
                {warehouse ? warehouse.warehouse_name : "Bodega personal"}
              </p>
            </div>
          </div>

          {/* Stats rápidas */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-white/10 rounded-xl p-3 text-center">
              <p className="text-2xl font-bold">{stock.length}</p>
              <p className="text-blue-100 text-xs">Productos</p>
            </div>
            <div className="bg-white/10 rounded-xl p-3 text-center">
              <p className="text-2xl font-bold">{pendingCount}</p>
              <p className="text-blue-100 text-xs">Pendientes</p>
            </div>
            <div className="bg-white/10 rounded-xl p-3 text-center">
              <p className="text-2xl font-bold">
                {stock.filter((s) => s.current_stock <= s.product.minimum_stock).length}
              </p>
              <p className="text-blue-100 text-xs">Stock bajo</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 -mt-2">
        {/* Boton solicitar */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="w-full mb-4 mt-4 h-12 text-base font-semibold shadow-md">
              <Plus className="h-5 w-5 mr-2" />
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
                    {allProducts.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}{p.brand ? ` — ${p.brand}` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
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
          <TabsList className="grid w-full grid-cols-2 mb-4">
            <TabsTrigger value="stock">Mi inventario</TabsTrigger>
            <TabsTrigger value="requests" className="relative">
              Mis solicitudes
              {(pendingCount > 0 || rejectedUnread > 0) && (
                <span className="ml-1.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
                  {pendingCount + rejectedUnread}
                </span>
              )}
            </TabsTrigger>
          </TabsList>

          {/* TAB: Mi inventario */}
          <TabsContent value="stock" className="space-y-3">
            {stock.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                  <PackageOpen className="h-12 w-12 text-muted-foreground mb-3" />
                  <p className="font-semibold text-muted-foreground">Sin productos en tu bodega</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Solicita productos al administrador para comenzar.
                  </p>
                </CardContent>
              </Card>
            ) : (
              stock.map((item) => {
                const isLow = item.current_stock <= item.product.minimum_stock
                return (
                  <Card key={item.id} className={isLow ? "border-amber-300" : ""}>
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <div className={`p-2 rounded-lg mt-0.5 flex-shrink-0 ${isLow ? "bg-amber-100" : "bg-blue-50"}`}>
                            <Package className={`h-4 w-4 ${isLow ? "text-amber-600" : "text-blue-600"}`} />
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-sm leading-tight truncate">
                              {item.product.name}
                            </p>
                            {item.product.brand && (
                              <p className="text-xs text-muted-foreground">{item.product.brand}</p>
                            )}
                            {isLow && (
                              <div className="flex items-center gap-1 mt-1">
                                <AlertTriangle className="h-3 w-3 text-amber-500" />
                                <span className="text-xs text-amber-600 font-medium">Stock bajo</span>
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <p className={`text-xl font-bold ${isLow ? "text-amber-600" : "text-foreground"}`}>
                            {item.current_stock}
                          </p>
                          <p className="text-xs text-muted-foreground">{item.product.storage_unit}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )
              })
            )}
          </TabsContent>

          {/* TAB: Mis solicitudes */}
          <TabsContent value="requests" className="space-y-3">
            {requests.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                  <Clock className="h-12 w-12 text-muted-foreground mb-3" />
                  <p className="font-semibold text-muted-foreground">Sin solicitudes</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Tus solicitudes de productos aparecerán aquí.
                  </p>
                </CardContent>
              </Card>
            ) : (
              requests.map((req) => {
                const config = STATUS_CONFIG[req.status] || STATUS_CONFIG.pending
                const StatusIcon = config.icon
                return (
                  <Card key={req.id}>
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-sm leading-tight truncate">
                            {(req.product as any)?.name || "Producto"}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {req.quantity_requested} {(req.product as any)?.storage_unit || ""}
                          </p>
                        </div>
                        <Badge className={`${config.color} flex items-center gap-1 flex-shrink-0`} variant="outline">
                          <StatusIcon className="h-3 w-3" />
                          {config.label}
                        </Badge>
                      </div>

                      {req.reason && (
                        <p className="text-xs text-muted-foreground bg-muted rounded px-2 py-1.5 mb-2">
                          Motivo: {req.reason}
                        </p>
                      )}

                      {req.status === "rejected" && req.admin_notes && (
                        <div className="bg-red-50 border border-red-200 rounded px-2 py-1.5 mb-2">
                          <p className="text-xs text-red-700 font-medium">Nota del administrador:</p>
                          <p className="text-xs text-red-600">{req.admin_notes}</p>
                        </div>
                      )}

                      {req.status === "approved" && req.admin_notes && (
                        <div className="bg-green-50 border border-green-200 rounded px-2 py-1.5 mb-2">
                          <p className="text-xs text-green-700">{req.admin_notes}</p>
                        </div>
                      )}

                      <p className="text-xs text-muted-foreground">
                        {format(new Date(req.created_at), "dd 'de' MMMM, HH:mm", { locale: es })}
                      </p>
                    </CardContent>
                  </Card>
                )
              })
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
