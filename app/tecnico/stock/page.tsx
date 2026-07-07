import { getMyWarehouseStock, getMyStockRequests } from "@/actions/stock-requests"
import { getInventoryProducts } from "@/actions/inventory"
import { StockPageClient } from "./stock-page-client"

export default async function TechnicoStockPage() {
  const [{ warehouse, stock }, requests, allProducts] = await Promise.all([
    getMyWarehouseStock(),
    getMyStockRequests(),
    getInventoryProducts(),
  ])

  return (
    <StockPageClient
      warehouse={warehouse}
      stock={stock}
      requests={requests}
      allProducts={allProducts}
    />
  )
}
