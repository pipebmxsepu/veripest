"use client"

import { useState } from "react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Search, MoreHorizontal, Eye, Pencil, Trash2, History, Package } from "lucide-react"
import type { InventoryProduct } from "@/types/operational"
import { ViewProductDialog } from "./view-product-dialog"
import { EditProductDialog } from "./edit-product-dialog"
import { ProductMovementsDialog } from "./product-movements-dialog"
import { deleteInventoryProduct } from "@/actions/inventory"
import { toast } from "sonner"

interface InventoryTableProps {
  products: InventoryProduct[]
}

export function InventoryTable({ products }: InventoryTableProps) {
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedProduct, setSelectedProduct] = useState<InventoryProduct | null>(null)
  const [viewDialogOpen, setViewDialogOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [movementsDialogOpen, setMovementsDialogOpen] = useState(false)

  const filteredProducts = products.filter(
    (product) =>
      product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      product.internal_code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      product.brand?.toLowerCase().includes(searchTerm.toLowerCase()),
  )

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
      return <Badge variant="destructive">Sin Stock</Badge>
    } else if (stock <= minStock) {
      return <Badge className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20">Stock Bajo</Badge>
    }
    return <Badge className="bg-green-500/10 text-green-600 border-green-500/20">Normal</Badge>
  }

  const getToxicityBadge = (level?: number) => {
    if (!level) return null
    const colors: Record<number, string> = {
      1: "bg-green-500/10 text-green-600 border-green-500/20",
      2: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
      3: "bg-orange-500/10 text-orange-600 border-orange-500/20",
      4: "bg-red-500/10 text-red-600 border-red-500/20",
    }
    return <Badge className={colors[level] || ""}>Nivel {level}</Badge>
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
            placeholder="Buscar productos..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {filteredProducts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <Package className="h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-semibold">No hay productos</h3>
          <p className="text-muted-foreground text-sm">
            {searchTerm ? "No se encontraron productos con ese criterio" : "Comienza agregando productos al inventario"}
          </p>
        </div>
      ) : (
        <>
          <div className="hidden md:block overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-[200px]">Producto</TableHead>
                  <TableHead className="min-w-[100px]">Código</TableHead>
                  <TableHead className="min-w-[100px]">Stock</TableHead>
                  <TableHead className="min-w-[100px]">Unidad</TableHead>
                  <TableHead className="min-w-[120px]">Costo Prom.</TableHead>
                  <TableHead className="min-w-[100px]">Toxicidad</TableHead>
                  <TableHead className="min-w-[100px]">Estado</TableHead>
                  <TableHead className="min-w-[80px] text-center">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProducts.map((product) => (
                  <TableRow key={product.id}>
                    <TableCell>
                      <div>
                        <p className="font-medium">{product.name}</p>
                        {product.brand && <p className="text-sm text-muted-foreground">{product.brand}</p>}
                      </div>
                    </TableCell>
                    <TableCell>
                      <code className="text-xs bg-muted px-2 py-1 rounded">{product.internal_code || "-"}</code>
                    </TableCell>
                    <TableCell>
                      <span className="font-semibold">{product.main_warehouse_stock || 0}</span>
                      <span className="text-muted-foreground text-sm ml-1">/ {product.minimum_stock || 0} mín</span>
                    </TableCell>
                    <TableCell>{product.storage_unit}</TableCell>
                    <TableCell>{formatCurrency(product.average_cost_per_unit || 0)}</TableCell>
                    <TableCell>{getToxicityBadge(product.toxicity_level)}</TableCell>
                    <TableCell>{getStockStatus(product)}</TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={() => {
                              setSelectedProduct(product)
                              setViewDialogOpen(true)
                            }}
                          >
                            <Eye className="mr-2 h-4 w-4" />
                            Ver Detalles
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => {
                              setSelectedProduct(product)
                              setMovementsDialogOpen(true)
                            }}
                          >
                            <History className="mr-2 h-4 w-4" />
                            Ver Movimientos
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => {
                              setSelectedProduct(product)
                              setEditDialogOpen(true)
                            }}
                          >
                            <Pencil className="mr-2 h-4 w-4" />
                            Editar
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleDelete(product.id)} className="text-destructive">
                            <Trash2 className="mr-2 h-4 w-4" />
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

          <div className="md:hidden space-y-3">
            {filteredProducts.map((product) => (
              <Card key={product.id}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-sm truncate">{product.name}</h3>
                      {product.brand && <p className="text-xs text-muted-foreground truncate">{product.brand}</p>}
                      <code className="text-[10px] bg-muted px-1.5 py-0.5 rounded mt-1 inline-block">
                        {product.internal_code || "Sin código"}
                      </code>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="shrink-0">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={() => {
                            setSelectedProduct(product)
                            setViewDialogOpen(true)
                          }}
                        >
                          <Eye className="mr-2 h-4 w-4" />
                          Ver Detalles
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => {
                            setSelectedProduct(product)
                            setMovementsDialogOpen(true)
                          }}
                        >
                          <History className="mr-2 h-4 w-4" />
                          Ver Movimientos
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => {
                            setSelectedProduct(product)
                            setEditDialogOpen(true)
                          }}
                        >
                          <Pencil className="mr-2 h-4 w-4" />
                          Editar
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleDelete(product.id)} className="text-destructive">
                          <Trash2 className="mr-2 h-4 w-4" />
                          Eliminar
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-muted-foreground">Stock:</span>
                      <span className="ml-1 font-semibold">{product.main_warehouse_stock || 0}</span>
                      <span className="text-muted-foreground"> {product.storage_unit}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Mínimo:</span>
                      <span className="ml-1 font-semibold">{product.minimum_stock || 0}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Costo:</span>
                      <span className="ml-1 font-semibold">{formatCurrency(product.average_cost_per_unit || 0)}</span>
                    </div>
                    <div className="flex items-center gap-1">{getToxicityBadge(product.toxicity_level)}</div>
                  </div>

                  <div className="mt-3 pt-3 border-t">{getStockStatus(product)}</div>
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
          <ProductMovementsDialog
            product={selectedProduct}
            open={movementsDialogOpen}
            onOpenChange={setMovementsDialogOpen}
          />
        </>
      )}
    </div>
  )
}
