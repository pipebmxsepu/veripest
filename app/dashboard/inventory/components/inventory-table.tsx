"use client"

import { useState } from "react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Search, Eye, Pencil, Trash2, History, Package, MoreHorizontal, X, Shield, Settings, Download, Filter } from "lucide-react"
import type { InventoryProduct } from "@/types/operational"
import { ViewProductDialog } from "./view-product-dialog"
import { EditProductDialog } from "./edit-product-dialog"
import { ProductMovementsDialog } from "./product-movements-dialog"
import { AdjustStockDialog } from "./adjust-stock-dialog"
import { ConfirmDialog } from "./confirm-dialog"
import { deleteInventoryProduct } from "@/actions/inventory"
import { formatCurrency } from "@/lib/utils/format"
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

const CATEGORIES = [
  { value: "all", label: "Todas" },
  { value: "desratizacion", label: "Desratizacion" },
  { value: "desinsectacion", label: "Desinsectacion" },
  { value: "control_aves", label: "Control de Aves" },
  { value: "higienizado", label: "Higienizado" },
  { value: "sanitizacion", label: "Sanitizacion" },
  { value: "exclusion_plagas", label: "Exclusion de Plagas" },
]

const STOCK_STATUSES = [
  { value: "all", label: "Todos" },
  { value: "normal", label: "Normal" },
  { value: "low", label: "Stock Bajo" },
  { value: "out", label: "Sin Stock" },
]

export function InventoryTable({ products }: InventoryTableProps) {
  const [searchTerm, setSearchTerm] = useState("")
  const [categoryFilter, setCategoryFilter] = useState("all")
  const [stockFilter, setStockFilter] = useState("all")
  const [toxicityFilter, setToxicityFilter] = useState("all")
  const [selectedProduct, setSelectedProduct] = useState<InventoryProduct | null>(null)
  const [viewDialogOpen, setViewDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [movementsDialogOpen, setMovementsDialogOpen] = useState(false)
  const [adjustDialogOpen, setAdjustDialogOpen] = useState(false)
  const [deleteDialog, setDeleteDialog] = useState<{ open: boolean; product: InventoryProduct | null }>({ open: false, product: null })
  const [deleting, setDeleting] = useState(false)

  const filteredProducts = products.filter((product) => {
    const matchesSearch =
      product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      product.internal_code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      product.laboratory?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      product.laboratory?.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesCategory = categoryFilter === "all" || (product.service_categories || []).includes(categoryFilter as any)
    const matchesToxicity = toxicityFilter === "all" || product.toxicity_level === Number.parseInt(toxicityFilter)

    const stock = product.main_warehouse_stock || 0
    const min = product.minimum_stock || 0
    let matchesStock = true
    if (stockFilter === "out") matchesStock = stock === 0
    else if (stockFilter === "low") matchesStock = stock > 0 && stock <= min
    else if (stockFilter === "normal") matchesStock = stock > min

    return matchesSearch && matchesCategory && matchesStock && matchesToxicity
  })

  const hasActiveFilters = categoryFilter !== "all" || stockFilter !== "all" || toxicityFilter !== "all"

  const clearFilters = () => {
    setCategoryFilter("all")
    setStockFilter("all")
    setToxicityFilter("all")
    setSearchTerm("")
  }

  const exportCSV = () => {
    const headers = ["Nombre", "Codigo", "Laboratorio", "Servicios", "Stock", "Stock Minimo", "Unidad", "Costo Unitario", "Toxicidad", "Estado"]
    const rows = filteredProducts.map((p) => [
      p.name, p.internal_code || "", p.laboratory || "", (p.service_categories || []).join(", "),
      p.main_warehouse_stock || 0, p.minimum_stock || 0, p.storage_unit,
      p.average_cost_per_unit || 0, p.toxicity_level || "",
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

  const getStockStatus = (product: InventoryProduct) => {
    const stock = product.main_warehouse_stock || 0
    const minStock = product.minimum_stock || 0
    if (stock === 0) return <Badge variant="destructive" className="text-[11px] px-1.5 py-0.5">Sin Stock</Badge>
    if (stock <= minStock) return <Badge className="bg-amber-500/10 text-amber-700 border-amber-500/20 text-[11px] px-1.5 py-0.5">Stock Bajo</Badge>
    return <Badge className="bg-emerald-500/10 text-emerald-700 border-emerald-500/20 text-[11px] px-1.5 py-0.5">Normal</Badge>
  }

  const getToxicityBadge = (level?: number) => {
    if (!level) return <span className="text-muted-foreground text-xs">-</span>
    const config = TOXICITY_LABELS[level]
    if (!config) return null
    return (
      <Badge className={`${config.color} text-[11px] px-1.5 py-0.5 border`} title={config.tooltip}>
        <Shield className="h-2.5 w-2.5 mr-0.5" />
        {config.label}
      </Badge>
    )
  }

  const handleDelete = async () => {
    if (!deleteDialog.product) return
    setDeleting(true)
    try {
      const result = await deleteInventoryProduct(deleteDialog.product.id)
      if (result.success) {
        toast.success("Producto eliminado correctamente")
        setDeleteDialog({ open: false, product: null })
      } else {
        toast.error(result.error || "Error al eliminar el producto")
      }
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="p-4 md:p-6">
      {/* Search + Filters */}
      <div className="mb-4 space-y-3">
        <div className="flex items-center gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Buscar por nombre, código o marca..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-9 h-9" />
            {searchTerm && (
              <button onClick={() => setSearchTerm("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label="Limpiar busqueda">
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
          <Button variant="outline" size="icon" onClick={exportCSV} className="sm:hidden h-8 w-8 shrink-0">
            <Download className="h-3.5 w-3.5" />
          </Button>
        </div>

        {/* Advanced Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <Filter className="h-3.5 w-3.5 text-muted-foreground" />
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-[140px] h-8 text-xs"><SelectValue placeholder="Categoría" /></SelectTrigger>
            <SelectContent>{CATEGORIES.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
          </Select>
          <Select value={stockFilter} onValueChange={setStockFilter}>
            <SelectTrigger className="w-[140px] h-8 text-xs"><SelectValue placeholder="Stock" /></SelectTrigger>
            <SelectContent>{STOCK_STATUSES.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
          </Select>
          <Select value={toxicityFilter} onValueChange={setToxicityFilter}>
            <SelectTrigger className="w-[140px] h-8 text-xs"><SelectValue placeholder="Toxicidad" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas</SelectItem>
              <SelectItem value="1">Nivel 1 - Baja</SelectItem>
              <SelectItem value="2">Nivel 2 - Media</SelectItem>
              <SelectItem value="3">Nivel 3 - Alta</SelectItem>
              <SelectItem value="4">Nivel 4 - Extrema</SelectItem>
            </SelectContent>
          </Select>
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters} className="h-8 text-xs text-muted-foreground">
              <X className="mr-1 h-3 w-3" />
              Limpiar filtros
            </Button>
          )}
        </div>
      </div>

      {filteredProducts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <div className="rounded-full bg-muted p-4 mb-4">
            <Package className="h-8 w-8 text-muted-foreground" />
          </div>
          <h3 className="text-sm font-semibold">{searchTerm || hasActiveFilters ? "Sin resultados" : "No hay productos"}</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-[280px]">
            {searchTerm || hasActiveFilters ? "Intenta con otros términos o filtros" : "Comienza agregando productos al inventario"}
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
                        {product.laboratory && <p className="text-[11px] text-muted-foreground truncate">{product.laboratory}</p>}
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
                          <Button variant="ghost" size="icon" className="h-7 w-7 md:opacity-0 md:group-hover:opacity-100 transition-opacity" aria-label="Acciones del producto">
                            <MoreHorizontal className="h-3.5 w-3.5" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-44">
                          <DropdownMenuItem onClick={() => { setSelectedProduct(product); setViewDialogOpen(true) }}>
                            <Eye className="mr-2 h-3.5 w-3.5" />Ver Detalles
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => { setSelectedProduct(product); setMovementsDialogOpen(true) }}>
                            <History className="mr-2 h-3.5 w-3.5" />Movimientos
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => { setSelectedProduct(product); setAdjustDialogOpen(true) }}>
                            <Settings className="mr-2 h-3.5 w-3.5" />Ajustar Stock
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => { setSelectedProduct(product); setEditDialogOpen(true) }}>
                            <Pencil className="mr-2 h-3.5 w-3.5" />Editar
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setDeleteDialog({ open: true, product })} className="text-destructive focus:text-destructive">
                            <Trash2 className="mr-2 h-3.5 w-3.5" />Eliminar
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
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium text-sm truncate">{product.name}</h3>
                      {product.laboratory && <p className="text-[11px] text-muted-foreground truncate">{product.laboratory}</p>}
                      <code className="text-[10px] bg-muted px-1.5 py-0.5 rounded mt-1 inline-block font-mono">{product.internal_code || "Sin código"}</code>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" aria-label="Acciones del producto"><MoreHorizontal className="h-3.5 w-3.5" /></Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-44">
                        <DropdownMenuItem onClick={() => { setSelectedProduct(product); setViewDialogOpen(true) }}>
                          <Eye className="mr-2 h-3.5 w-3.5" />Ver Detalles
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => { setSelectedProduct(product); setMovementsDialogOpen(true) }}>
                          <History className="mr-2 h-3.5 w-3.5" />Movimientos
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => { setSelectedProduct(product); setAdjustDialogOpen(true) }}>
                          <Settings className="mr-2 h-3.5 w-3.5" />Ajustar Stock
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => { setSelectedProduct(product); setEditDialogOpen(true) }}>
                          <Pencil className="mr-2 h-3.5 w-3.5" />Editar
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setDeleteDialog({ open: true, product })} className="text-destructive focus:text-destructive">
                          <Trash2 className="mr-2 h-3.5 w-3.5" />Eliminar
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                    <div className="flex justify-between"><span className="text-muted-foreground">Stock:</span><span className="font-bold tabular-nums">{product.main_warehouse_stock || 0} {product.storage_unit}</span></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">Mín:</span><span className="tabular-nums">{product.minimum_stock || 0}</span></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">Costo:</span><span className="font-medium tabular-nums">{formatCurrency(product.average_cost_per_unit || 0)}</span></div>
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

      <ConfirmDialog
        open={deleteDialog.open}
        onOpenChange={(v) => setDeleteDialog({ open: v, product: null })}
        title="Eliminar producto"
        description={`¿Estás seguro de eliminar "${deleteDialog.product?.name}"? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        variant="destructive"
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  )
}
