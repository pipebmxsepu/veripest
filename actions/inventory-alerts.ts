"use server"

import { createClient } from "@/lib/supabase/server"
import { getAllTechniciansStock, predictTechnicianStockNeeds } from "./technician-stock"

export interface InventoryAlertItem {
  id: string
  severity: "critical" | "warning" | "info"
  type: "low_stock" | "out_of_stock" | "recharge_needed" | "expiring_soon"
  title: string
  message: string
  technicianId?: string
  technicianName?: string
  productId?: string
  productName?: string
  currentStock?: number
  recommendedAction?: string
  createdAt: Date
}

// Generate alerts for all technicians
export async function generateInventoryAlerts(): Promise<InventoryAlertItem[]> {
  const alerts: InventoryAlertItem[] = []

  try {
    // Get all technicians stock
    const techniciansStock = await getAllTechniciansStock()

    for (const tech of techniciansStock) {
      // Check for out of stock products
      const outOfStock = tech.items.filter((item) => item.current_stock === 0)
      if (outOfStock.length > 0) {
        alerts.push({
          id: `out-of-stock-${tech.technicianId}`,
          severity: "critical",
          type: "out_of_stock",
          title: `${tech.technicianName}: Productos agotados`,
          message: `${outOfStock.length} producto(s) sin stock en bodega`,
          technicianId: tech.technicianId,
          technicianName: tech.technicianName,
          recommendedAction: "Transferir productos urgentemente",
          createdAt: new Date(),
        })
      }

      // Check for low stock products
      const lowStock = tech.items.filter((item) => item.low_stock && item.current_stock > 0)
      if (lowStock.length > 0) {
        alerts.push({
          id: `low-stock-${tech.technicianId}`,
          severity: "warning",
          type: "low_stock",
          title: `${tech.technicianName}: Stock bajo`,
          message: `${lowStock.length} producto(s) con stock bajo`,
          technicianId: tech.technicianId,
          technicianName: tech.technicianName,
          recommendedAction: "Programar recarga pronto",
          createdAt: new Date(),
        })
      }

      // Check predictions for next week
      const predictions = await predictTechnicianStockNeeds(tech.technicianId, 7)
      if (predictions.needs.length > 0 && predictions.totalServices > 0) {
        alerts.push({
          id: `recharge-needed-${tech.technicianId}`,
          severity: "warning",
          type: "recharge_needed",
          title: `${tech.technicianName}: Recarga necesaria`,
          message: `Necesita ${predictions.needs.length} productos para ${predictions.totalServices} servicios próximos`,
          technicianId: tech.technicianId,
          technicianName: tech.technicianName,
          recommendedAction: "Revisar predicciones y preparar transferencia",
          createdAt: new Date(),
        })
      }
    }

    // Check main warehouse stock
    const mainWarehouseAlerts = await checkMainWarehouseStock()
    alerts.push(...mainWarehouseAlerts)

    return alerts.sort((a, b) => {
      const severityOrder = { critical: 0, warning: 1, info: 2 }
      return severityOrder[a.severity] - severityOrder[b.severity]
    })
  } catch (error) {
    console.error("Error generating inventory alerts:", error)
    return []
  }
}

// Check main warehouse for low stock
async function checkMainWarehouseStock(): Promise<InventoryAlertItem[]> {
  const supabase = await createClient()
  const alerts: InventoryAlertItem[] = []

  try {
    const { data: products } = await supabase
      .from("inventory_products")
      .select("id, name, main_warehouse_stock, minimum_stock, storage_unit")
      .eq("is_active", true)
      .lte("main_warehouse_stock", "minimum_stock")

    if (products) {
      for (const product of products) {
        if (product.main_warehouse_stock === 0) {
          alerts.push({
            id: `main-out-${product.id}`,
            severity: "critical",
            type: "out_of_stock",
            title: "Bodega Principal: Producto agotado",
            message: `${product.name} sin stock`,
            productId: product.id,
            productName: product.name,
            currentStock: 0,
            recommendedAction: "Comprar urgentemente",
            createdAt: new Date(),
          })
        } else {
          alerts.push({
            id: `main-low-${product.id}`,
            severity: "warning",
            type: "low_stock",
            title: "Bodega Principal: Stock bajo",
            message: `${product.name}: ${product.main_warehouse_stock}${product.storage_unit}`,
            productId: product.id,
            productName: product.name,
            currentStock: product.main_warehouse_stock,
            recommendedAction: "Planificar compra",
            createdAt: new Date(),
          })
        }
      }
    }
  } catch (error) {
    console.error("Error checking main warehouse:", error)
  }

  return alerts
}

// Get recharge recommendations for all technicians
export async function getRechargeRecommendations(): Promise<
  {
    technician: string
    technicianId: string
    recommendations: Array<{
      productId: string
      productName: string
      currentStock: number
      recommendedQuantity: number | null
      unit: string
      priority: "high" | "medium" | "low"
      reason: string
    }>
  }[]
> {
  try {
    const techniciansStock = await getAllTechniciansStock()
    const recommendations = []

    for (const tech of techniciansStock) {
      const techRecommendations = []

      // Immediate needs based on predictions
      const predictions = await predictTechnicianStockNeeds(tech.technicianId, 7)

      for (const need of predictions.needs) {
        techRecommendations.push({
          productId: need.productId,
          productName: need.productName,
          currentStock: need.currentStock,
          recommendedQuantity: need.recommendedRecharge,
          unit: need.unit,
          priority:
            need.currentStock === 0 ? "high" : need.currentStock < need.estimatedConsumption ? "high" : "medium",
          reason: `${predictions.totalServices} servicios próximos requieren ${need.estimatedConsumption}${need.unit}`,
        })
      }

      // Low stock items -- low_stock en la bodega de un tecnico solo se
      // marca cuando current_stock es exactamente 0 (no hay un "minimo"
      // propio de esa escala, ver comentario en getTechnicianStock), asi
      // que "50% mas del stock actual" siempre calculaba 0 * 0.5 = 0: esta
      // rama nunca pudo sugerir una cantidad real. Sin un nivel objetivo
      // valido para bodegas de tecnico, se avisa sin inventar una cifra.
      for (const item of tech.items) {
        if (item.low_stock && !techRecommendations.find((r) => r.productId === item.product_id)) {
          techRecommendations.push({
            productId: item.product_id,
            productName: item.product_name,
            currentStock: item.current_stock,
            recommendedQuantity: null,
            unit: item.application_unit,
            priority: "high",
            reason: "Sin stock — coordinar transferencia con bodega principal",
          })
        }
      }

      if (techRecommendations.length > 0) {
        recommendations.push({
          technician: tech.technicianName,
          technicianId: tech.technicianId,
          recommendations: techRecommendations.sort((a, b) => {
            const priorityOrder = { high: 0, medium: 1, low: 2 }
            return priorityOrder[a.priority] - priorityOrder[b.priority]
          }),
        })
      }
    }

    return recommendations
  } catch (error) {
    console.error("Error generating recharge recommendations:", error)
    return []
  }
}

// Create automatic purchase orders based on alerts
export async function generateAutomaticPurchaseOrders(): Promise<{
  success: boolean
  orders: Array<{
    productId: string
    productName: string
    quantity: number
    reason: string
  }>
}> {
  const supabase = await createClient()

  try {
    // Get products that are out of stock or critically low in main warehouse
    const { data: products } = await supabase
      .from("inventory_products")
      .select("id, name, main_warehouse_stock, minimum_stock, storage_unit")
      .eq("is_active", true)
      .or("main_warehouse_stock.eq.0,main_warehouse_stock.lt.minimum_stock")

    if (!products || products.length === 0) {
      return { success: true, orders: [] }
    }

    const orders = products.map((product) => ({
      productId: product.id,
      productName: product.name,
      quantity: Math.max(product.minimum_stock * 2, 10), // Order 2x minimum or at least 10 units
      reason:
        product.main_warehouse_stock === 0 ? "Stock agotado en bodega principal" : "Stock bajo, reposición automática",
    }))

    return { success: true, orders }
  } catch (error) {
    console.error("Error generating purchase orders:", error)
    return { success: false, orders: [] }
  }
}
