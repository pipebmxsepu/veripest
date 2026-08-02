"use client"

import { useState } from "react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Search, Eye, Pencil, Trash2, History, Package, MoreHorizontal, X, Shield, Settings, Download } from "lucide-react"
import type { InventoryProduct } from "@/types/operational"
import { ViewProductDialog } from "./view-product-dialog"
import { EditProductDialog } from "./edit-product-dialog"
import { ProductMovementsDialog } from "./product-movements-dialog"
import { AdjustStockDialog } from "./adjust-stock-dialog"
import { deleteInventoryProduct } from "@/actions/inventory"
import { toast } from "sonner"

interface InventoryTableProps {
  products: InventoryProduct[]
}

const TOXICITY_LABELS: Record<number, { label: string; color: string; tooltip: string }> = {
  1: { label: "Baja", color: "bg-green-500/10 text-green-600 border-green-500/20", tooltip: "Baja toxicidad" },
  2: { label: "Media", color: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20", tooltip: "Media toxicidad" },
  3: { label: "Alta", color: "bg-orange-500/10 text-orange-600 border-orange-500/20", tooltip: "Alta toxicidad" },
  4: { label: "Extrema", color: "bg-red-500/10 text-red-600 border-red-500/20", tooltip: "Extrema toxicidad" },
}

export function InventoryTable({ products }: InventoryTableProps) {
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedProduct, setSelectedProduct] = useState<InventoryProduct | null>(null)
  const [viewDialogOpen, setViewDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [movementsDialogOpen, setMovementsDialogOpen] = useState(false)
  const [adjustDialogOpen, setAdjustDialogOpen] = useState(false)

  const filteredProducts = products.filter(
    (product) =>
      product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      product.internal_code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      product.brand?.toLowerCase().includes(searchTerm.toLowerCase()),
  )

  const exportCSV = () => {
    const headers = ["Nombre", "Código", "Marca", "Categoría", "Stock", "Stock Mínimo", "Unidad", "Costo Unitario", "Toxicidad", "Estado"]
    const rows = filteredProducts.map((p) => [
      p.name,
      p.internal_code || "",
      p.brand || "",
      p.service_category || "",
      p.main_warehouse_stock || 0,
      p.minimum_stock || 0,
      p.storage_unit,
      p.average_cost_per_unit || 0,
      p.toxicity_level || "",
      (p.main_warehouse_stock || 0) === 0 ? "Sin Stock" : (p.main_warehouse_stock || 0) <= (p.minimum_stock || 0) ? "Stock Bajo" : "Normal",
    ])

    const csv = [headers, ...rows].map((row) => row.map((cell) => `"${cell}"`).join(",")).join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `inventario_${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
    toast.success("CSV exportado correctamente")
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("es-CL", {
      style: "currency",
      currency: "CLP",
      minimumFractionDigits: 0,
    }).format(amount)
  }

  const getStockStatus = (product: InventoryProduct) => {
    const stock = product.main_warehouse_stock || 0
    const minStock = product.minimum_stock || 0

    if (stock === 0) {
      return <Badge variant="destructive" className="text-[10px] px-1.5 py-0">Sin Stock</Badge>
    } else if (stock <= minStock) {
      return <Badge className="bg-amber-500/10 text-amber-700 border-amber-500/20 text-[10px] px-1.5 py-0">Stock Bajo</Badge>
    }
    return <Badge className="bg-emerald-500/10 text-emerald-700 border-emerald-500/20 text-[10px] px-1.5 py-0">Normal</Badge>
  }

  const getToxicityBadge = (level?: number) => {
    if (!level) return <span className="text-muted-foreground text-xs">-</span>
    const config = TOXICITY_LABELS[level]
    if (!config) return null
    return (
      <Badge className={`${config.color} text-[10px] px-1.5 py-0 border`} title={config.tooltip}>
        <Shield className="h-2.5 w-2.5 mr-0.5" />
        {config.label}
      </Badge>
    )
  }

  const handleDelete = async (productId: string) => {
    if (!confirm("¿Estás seguro de eliminar este producto?")) return

    const result = await deleteInventoryProduct(productId)
    if (result.success) {
      toast.success("Producto eliminado correctamente")
    } else {
      toast.error(result.error || "Error al eliminar el producto")
    }
  }

  return (
    <div className="p-4 md:p-6">
      <div className="mb-4 flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar por nombre, código o marca..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 h-9"
          />
          {searchTerm && (
            <button onClick={() => setSearchTerm("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <span className="text-xs text-muted-foreground hidden sm:block">
          {filteredProducts.length} producto{filteredProducts.length !== 1 ? "s" : ""}
        </span>
        <Button variant="outline" size="sm" onClick={exportCSV} className="hidden sm:flex">
          <Download className="mr-1.5 h-3.5 w-3.5" />
          CSV
        </Button>
      </div>

      {filteredProducts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <div className="rounded-full bg-muted p-4 mb-4">
            <Package className="h-8 w-8 text-muted-foreground" />
          </div>
          <h3 className="text-sm font-semibold">{searchTerm ? "Sin resultados" : "No hay productos"}</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-[280px]">
            {searchTerm ? "Intenta con otros términos de búsqueda" : "Comienza agregando productos al inventario"}
          </p>
        </div>
      ) : (
        <>
          <div className="hidden md:block rounded-xl border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30 hover:bg-muted/30">
                  <TableHead className="text-xs font-semibold">Producto</TableHead>
                  <TableHead className="text-xs font-semibold">Código</TableHead>
                  <TableHead className="text-xs font-semibold text-center">Stock</TableHead>
                  <TableHead className="text-xs font-semibold">Unidad</TableHead>
                  <TableHead className="text-xs font-semibold text-right">Costo</TableHead>
                  <TableHead className="text-xs font-semibold">Toxicidad</TableHead>
                  <TableHead className="text-xs font-semibold">Estado</TableHead>
                  <TableHead className="text-xs font-semibold text-right w-8"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProducts.map((product) => (
                  <TableRow key={product.id} className="group hover:bg-muted/30 transition-colors">
                    <TableCell>
                      <div className="min-w-0">
                        <p className="font-medium text-sm truncate max-w-[200px]">{product.name}</p>
                        {product.brand && <p className="text-[11px] text-muted-foreground truncate">{product.brand}</p>}
                      </div>
                    </TableCell>
                    <TableCell>
                      <code className="text-[10px] bg-muted px-1.5 py-0.5 rounded font-mono">{product.internal_code || "-"}</code>
                    </TableCell>
                    <TableCell className="text-center">
                      <span className="text-sm font-bold tabular-nums">{product.main_warehouse_stock || 0}</span>
                      <span className="text-muted-foreground text-[10px] ml-0.5">/ {product.minimum_stock || 0}</span>
                    </TableCell>
                    <TableCell className="text-xs capitalize">{product.storage_unit}</TableCell>
                    <TableCell className="text-right text-xs tabular-nums">{formatCurrency(product.average_cost_per_unit || 0)}</TableCell>
                    <TableCell>{getToxicityBadge(product.toxicity_level)}</TableCell>
                    <TableCell>{getStockStatus(product)}</TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity">
                            <MoreHorizontal className="h-3.5 w-3.5" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-44">
                          <DropdownMenuItem onClick={() => { setSelectedProduct(product); setViewDialogOpen(true) }}>
                            <Eye className="mr-2 h-3.5 w-3.5" />
                            Ver Detalles
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => { setSelectedProduct(product); setMovementsDialogOpen(true) }}>
                            <History className="mr-2 h-3.5 w-3.5" />
                            Movimientos
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => { setSelectedProduct(product); setAdjustDialogOpen(true) }}>
                            <Settings className="mr-2 h-3.5 w-3.5" />
                            Ajustar Stock
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => { setSelectedProduct(product); setEditDialogOpen(true) }}>
                            <Pencil className="mr-2 h-3.5 w-3.5" />
                            Editar
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleDelete(product.id)} className="text-destructive focus:text-destructive">
                            <Trash2 className="mr-2 h-3.5 w-3.5" />
                            Eliminar
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="md:hidden space-y-2">
            {filteredProducts.map((product) => (
              <Card key={product.id} className="group">
                <CardContent className="p-3">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium text-sm truncate">{product.name}</h3>
                      {product.brand && <p className="text-[11px] text-muted-foreground truncate">{product.brand}</p>}
                      <code className="text-[10px] bg-muted px-1.5 py-0.5 rounded mt-1 inline-block font-mono">
                        {product.internal_code || "Sin código"}
                      </code>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0">
                          <MoreHorizontal className="h-3.5 w-3.5" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-44">
                        <DropdownMenuItem onClick={() => { setSelectedProduct(product); setViewDialogOpen(true) }}>
                          <Eye className="mr-2 h-3.5 w-3.5" />
                          Ver Detalles
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => { setSelectedProduct(product); setMovementsDialogOpen(true) }}>
                          <History className="mr-2 h-3.5 w-3.5" />
                          Movimientos
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => { setSelectedProduct(product); setAdjustDialogOpen(true) }}>
                          <Settings className="mr-2 h-3.5 w-3.5" />
                          Ajustar Stock
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => { setSelectedProduct(product); setEditDialogOpen(true) }}>
                          <Pencil className="mr-2 h-3.5 w-3.5" />
                          Editar
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleDelete(product.id)} className="text-destructive focus:text-destructive">
                          <Trash2 className="mr-2 h-3.5 w-3.5" />
                          Eliminar
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Stock:</span>
                      <span className="font-bold tabular-nums">{product.main_warehouse_stock || 0} {product.storage_unit}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Mín:</span>
                      <span className="tabular-nums">{product.minimum_stock || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Costo:</span>
                      <span className="font-medium tabular-nums">{formatCurrency(product.average_cost_per_unit || 0)}</span>
                    </div>
                    <div className="flex justify-end">{getToxicityBadge(product.toxicity_level)}</div>
                  </div>

                  <div className="mt-2 pt-2 border-t">{getStockStatus(product)}</div>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

      {selectedProduct && (
        <>
          <ViewProductDialog product={selectedProduct} open={viewDialogOpen} onOpenChange={setViewDialogOpen} />
          <EditProductDialog product={selectedProduct} open={editDialogOpen} onOpenChange={setEditDialogOpen} />
          <ProductMovementsDialog product={selectedProduct} open={movementsDialogOpen} onOpenChange={setMovementsDialogOpen} />
          <AdjustStockDialog product={selectedProduct} open={adjustDialogOpen} onOpenChange={setAdjustDialogOpen} />
        </>
      )}
    </div>
  )
}
