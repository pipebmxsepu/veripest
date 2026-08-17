"use client"

import type React from "react"

import { useState, useEffect } from "react"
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Warehouse, Plus, Loader2, Package, AlertTriangle, ChevronDown, ChevronUp } from "lucide-react"
import { getTechnicianWarehouses, createTechnicianWarehouse, getTechnicianWarehouseStock } from "@/actions/inventory"
import { getTechnicians } from "@/actions/users"
import { toast } from "sonner"
import type { TechnicianWarehouse } from "@/types/operational"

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

function getStockStatus(current: number, minimum: number) {
  if (current === 0) return { label: "Sin stock", color: "bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-300" }
  if (current <= minimum) return { label: "Stock bajo", color: "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300" }
  return { label: "OK", color: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300" }
}

interface WarehouseStockItem {
  product_id: string
  product_name: string
  product_code: string | null
  current_stock: number
  application_unit: string
  minimum_stock: number
}

export function ManageWarehousesDialog() {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [creating, setCreating] = useState(false)
  const [warehouses, setWarehouses] = useState<TechnicianWarehouse[]>([])
  const [technicians, setTechnicians] = useState<Array<{ id: string; full_name: string }>>([])
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [newWarehouse, setNewWarehouse] = useState({
    technician_id: "",
    warehouse_name: "",
  })
  const [expandedWarehouse, setExpandedWarehouse] = useState<string | null>(null)
  const [warehouseStock, setWarehouseStock] = useState<Record<string, WarehouseStockItem[]>>({})
  const [loadingStock, setLoadingStock] = useState<string | null>(null)

  useEffect(() => {
    if (open) loadData()
  }, [open])

  const loadData = async () => {
    setLoading(true)
    try {
      const [warehousesData, techniciansResult] = await Promise.all([getTechnicianWarehouses(), getTechnicians()])
      setWarehouses(warehousesData)
      setTechnicians(techniciansResult.success ? techniciansResult.data || [] : [])

      // El stock de cada bodega antes solo se cargaba al expandirla, asi que
      // toda bodega sin abrir mostraba "Vacia" aunque tuviera stock real --
      // se precarga aca para que el badge sea correcto desde el principio.
      const stockEntries = await Promise.all(
        warehousesData.map(async (w) => [w.id, await getTechnicianWarehouseStock(w.id)] as const),
      )
      setWarehouseStock(Object.fromEntries(stockEntries))
    } catch (error) {
      console.error("Error loading data:", error)
    } finally {
      setLoading(false)
    }
  }

  const loadWarehouseStock = async (warehouseId: string) => {
    setLoadingStock(warehouseId)
    try {
      const stock = await getTechnicianWarehouseStock(warehouseId)
      setWarehouseStock((prev) => ({ ...prev, [warehouseId]: stock }))
    } catch (error) {
      console.error("Error loading warehouse stock:", error)
    } finally {
      setLoadingStock(null)
    }
  }

  const toggleWarehouse = async (warehouseId: string) => {
    if (expandedWarehouse === warehouseId) {
      setExpandedWarehouse(null)
    } else {
      setExpandedWarehouse(warehouseId)
      if (!warehouseStock[warehouseId]) {
        await loadWarehouseStock(warehouseId)
      }
    }
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreating(true)

    try {
      const result = await createTechnicianWarehouse({
        technician_id: newWarehouse.technician_id,
        warehouse_name: newWarehouse.warehouse_name,
      })

      if (result.success) {
        toast.success("Bodega creada correctamente")
        setShowCreateForm(false)
        setNewWarehouse({ technician_id: "", warehouse_name: "" })
        loadData()
      } else {
        toast.error(result.error || "Error al crear la bodega")
      }
    } catch (error) {
      toast.error("Error al crear la bodega")
    } finally {
      setCreating(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Warehouse className="mr-2 h-4 w-4" />
          Bodegas
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Gestionar Bodegas de Técnicos</DialogTitle>
          <DialogDescription>Administra las bodegas móviles asignadas a cada técnico.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {!showCreateForm ? (
            <Button onClick={() => setShowCreateForm(true)} variant="outline" className="w-full">
              <Plus className="mr-2 h-4 w-4" />
              Crear Nueva Bodega
            </Button>
          ) : (
            <form onSubmit={handleCreate} className="space-y-4 rounded-lg border p-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="technician">Técnico *</Label>
                  <Select
                    value={newWarehouse.technician_id}
                    onValueChange={(value) => setNewWarehouse({ ...newWarehouse, technician_id: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Seleccionar técnico" />
                    </SelectTrigger>
                    <SelectContent>
                      {technicians.map((tech) => (
                        <SelectItem key={tech.id} value={tech.id}>
                          {tech.full_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="warehouse_name">Nombre de Bodega *</Label>
                  <Input
                    id="warehouse_name"
                    value={newWarehouse.warehouse_name}
                    onChange={(e) => setNewWarehouse({ ...newWarehouse, warehouse_name: e.target.value })}
                    placeholder="Ej: Bodega Vehículo 001"
                    required
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowCreateForm(false)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={creating || !newWarehouse.technician_id}>
                  {creating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Crear Bodega
                </Button>
              </div>
            </form>
          )}

          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground mr-2" />
              <span className="text-sm text-muted-foreground">Cargando bodegas...</span>
            </div>
          ) : warehouses.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Warehouse className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold">Sin bodegas</h3>
              <p className="text-muted-foreground">No hay bodegas de técnicos creadas</p>
            </div>
          ) : (
            <div className="space-y-3">
              {warehouses.map((warehouse) => {
                const isExpanded = expandedWarehouse === warehouse.id
                const stock = warehouseStock[warehouse.id]
                const totalProducts = stock?.length || 0
                const stockItems = stock || []

                return (
                  <div
                    key={warehouse.id}
                    className="rounded-xl border overflow-hidden transition-all"
                  >
                    {/* Warehouse header */}
                    <button
                      type="button"
                      onClick={() => toggleWarehouse(warehouse.id)}
                      className="w-full flex items-center gap-3 p-3 hover:bg-muted/30 transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-xl"
                    >
                      <div className={`flex h-10 w-10 items-center justify-center rounded-full text-xs font-bold shrink-0 ${getAvatarColor(warehouse.technician?.full_name)}`}>
                        {getInitials(warehouse.technician?.full_name)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-sm truncate">{warehouse.technician?.full_name || "Sin nombre"}</p>
                        <p className="text-[11px] text-muted-foreground truncate">{warehouse.warehouse_name}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {stock === undefined ? null : totalProducts > 0 ? (
                          <Badge variant="outline" className="text-[11px]">
                            {totalProducts} producto{totalProducts !== 1 ? "s" : ""}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[11px] bg-muted">Vacía</Badge>
                        )}
                        <Badge
                          className={`text-[11px] ${warehouse.is_active ? "bg-emerald-500/10 text-emerald-600" : "bg-red-500/10 text-red-600"}`}
                        >
                          {warehouse.is_active ? "Activa" : "Inactiva"}
                        </Badge>
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-muted-foreground" />
                        )}
                      </div>
                    </button>

                    {/* Expanded stock view */}
                    {isExpanded && (
                      <div className="border-t bg-muted/30 px-3 pb-3">
                        {loadingStock === warehouse.id ? (
                          <div className="flex items-center justify-center py-4">
                            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                          </div>
                        ) : stockItems.length === 0 ? (
                          <div className="flex flex-col items-center justify-center py-4 text-center">
                            <Package className="h-6 w-6 text-muted-foreground mb-2" />
                            <p className="text-xs text-muted-foreground">Sin productos en esta bodega</p>
                          </div>
                        ) : (
                          <div className="space-y-2 pt-2">
                            {stockItems.map((item) => {
                              const status = getStockStatus(item.current_stock, item.minimum_stock)
                              return (
                                <div
                                  key={item.product_id}
                                  className="flex items-center justify-between rounded-lg bg-card border border-border/30 px-3 py-2"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    {item.current_stock === 0 ? (
                                      <AlertTriangle className="h-3.5 w-3.5 text-destructive shrink-0" />
                                    ) : (
                                      <Package className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                    )}
                                    <div className="min-w-0">
                                      <p className="text-sm font-medium truncate">{item.product_name}</p>
                                      {item.product_code && (
                                        <p className="text-[10px] text-muted-foreground font-mono">{item.product_code}</p>
                                      )}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2 shrink-0">
                                    <span className="text-sm font-bold tabular-nums">
                                      {item.current_stock.toLocaleString("es-CL", { maximumFractionDigits: 2 })}
                                      <span className="text-xs font-normal text-muted-foreground ml-0.5">{item.application_unit}</span>
                                    </span>
                                    <Badge variant="outline" className={`text-[11px] ${status.color}`}>
                                      {status.label}
                                    </Badge>
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
