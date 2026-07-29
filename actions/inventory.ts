"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import type {
  InventoryProduct,
  InventoryMovement,
  InventoryAlert,
  TechnicianWarehouse,
  WarehouseTransfer,
  MovementType,
  TransferType,
} from "@/types/operational"

// =====================================================
// PRODUCTOS DE INVENTARIO
// =====================================================

export async function getInventoryProducts(): Promise<InventoryProduct[]> {
  const supabase = await createClient()

  const { data: products, error } = await supabase
    .from("inventory_products")
    .select("*")
    .eq("is_active", true)
    .order("name")

  if (error) {
    console.error("Error fetching inventory products:", error)
    return []
  }

  return products || []
}

export async function getInventoryProductById(productId: string): Promise<InventoryProduct | null> {
  const supabase = await createClient()

  const { data: product, error } = await supabase.from("inventory_products").select("*").eq("id", productId).single()

  if (error) {
    console.error("Error fetching inventory product:", error)
    return null
  }

  return product
}

export async function createInventoryProduct(productData: {
  name: string
  internal_code?: string
  brand?: string
  service_category?: string
  isp_registry?: string
  sag_registry?: string
  active_ingredient?: string
  concentration?: string
  toxicity_level?: number
  storage_unit: string
  application_unit: string
  conversion_factor?: number
  minimum_stock?: number
  description?: string
  safety_instructions?: string
  storage_conditions?: string
  expiration_months?: number
}): Promise<{ success: boolean; error?: string; product?: InventoryProduct }> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return { success: false, error: "No autenticado" }
  }

  const { data: profile } = await supabase.from("user_profiles").select("company_id").eq("id", user.id).single()

  if (!profile?.company_id) {
    return { success: false, error: "No se encontró la empresa" }
  }

  const { data: product, error } = await supabase
    .from("inventory_products")
    .insert({
      company_id: profile.company_id,
      ...productData,
      conversion_factor: productData.conversion_factor || 1,
      main_warehouse_stock: 0,
      minimum_stock: productData.minimum_stock || 0,
      average_cost_per_unit: 0,
      low_stock_alert: false,
      requires_reorder: false,
      is_active: true,
    })
    .select()
    .single()

  if (error) {
    console.error("Error creating inventory product:", error)
    return { success: false, error: error.message }
  }

  revalidatePath("/dashboard/inventory")
  return { success: true, product }
}

export async function updateInventoryProduct(
  productId: string,
  productData: Partial<InventoryProduct>,
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  const { error } = await supabase
    .from("inventory_products")
    .update({
      ...productData,
      updated_at: new Date().toISOString(),
    })
    .eq("id", productId)

  if (error) {
    console.error("Error updating inventory product:", error)
    return { success: false, error: error.message }
  }

  revalidatePath("/dashboard/inventory")
  return { success: true }
}

export async function deleteInventoryProduct(productId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  // Soft delete - mark as inactive
  const { error } = await supabase
    .from("inventory_products")
    .update({ is_active: false, updated_at: new Date().toISOString() })
    .eq("id", productId)

  if (error) {
    console.error("Error deleting inventory product:", error)
    return { success: false, error: error.message }
  }

  revalidatePath("/dashboard/inventory")
  return { success: true }
}

// =====================================================
// MOVIMIENTOS DE INVENTARIO
// =====================================================

export async function getInventoryMovements(productId?: string): Promise<InventoryMovement[]> {
  const supabase = await createClient()

  let query = supabase
    .from("inventory_movements")
    .select(`
      *,
      product:inventory_products(id, name, internal_code, storage_unit),
      user:user_profiles!performed_by(full_name)
    `)
    .order("created_at", { ascending: false })
    .limit(100)

  if (productId) {
    query = query.eq("product_id", productId)
  }

  const { data: movements, error } = await query

  if (error) {
    console.error("Error fetching inventory movements:", error)
    return []
  }

  return movements || []
}

export async function createInventoryMovement(movementData: {
  product_id: string
  movement_type: MovementType
  quantity: number
  unit_cost?: number
  reference_type?: string
  reference_id?: string
  notes?: string
}): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return { success: false, error: "No autenticado" }
  }

  const { data: profile } = await supabase.from("user_profiles").select("company_id").eq("id", user.id).single()

  if (!profile?.company_id) {
    return { success: false, error: "No se encontró la empresa" }
  }

  // Get current product stock
  const { data: product } = await supabase
    .from("inventory_products")
    .select("main_warehouse_stock")
    .eq("id", movementData.product_id)
    .single()

  if (!product) {
    return { success: false, error: "Producto no encontrado" }
  }

  const currentStock = product.main_warehouse_stock || 0
  const isAddition = ["purchase", "transfer_in", "return_to_supplier"].includes(movementData.movement_type)
  const newStock = isAddition ? currentStock + movementData.quantity : currentStock - movementData.quantity

  if (newStock < 0) {
    return { success: false, error: "Stock insuficiente" }
  }

  // Create movement
  const { error: movementError } = await supabase.from("inventory_movements").insert({
    company_id: profile.company_id,
    product_id: movementData.product_id,
    movement_type: movementData.movement_type,
    quantity: movementData.quantity,
    unit_cost: movementData.unit_cost || 0,
    reference_type: movementData.reference_type,
    reference_id: movementData.reference_id,
    stock_after: newStock,
    performed_by: user.id,
    notes: movementData.notes,
  })

  if (movementError) {
    console.error("Error creating movement:", movementError)
    return { success: false, error: movementError.message }
  }

  // Update product stock
  const { error: updateError } = await supabase
    .from("inventory_products")
    .update({
      main_warehouse_stock: newStock,
      updated_at: new Date().toISOString(),
    })
    .eq("id", movementData.product_id)

  if (updateError) {
    console.error("Error updating product stock:", updateError)
    return { success: false, error: updateError.message }
  }

  // Check for low stock alert
  const { data: updatedProduct } = await supabase
    .from("inventory_products")
    .select("minimum_stock")
    .eq("id", movementData.product_id)
    .single()

  if (updatedProduct && newStock <= (updatedProduct.minimum_stock || 0)) {
    await supabase
      .from("inventory_products")
      .update({ low_stock_alert: true, requires_reorder: true })
      .eq("id", movementData.product_id)
  }

  revalidatePath("/dashboard/inventory")
  return { success: true }
}

// =====================================================
// ALERTAS DE INVENTARIO
// =====================================================

export async function getInventoryAlerts(): Promise<InventoryAlert[]> {
  const supabase = await createClient()

  const { data: alerts, error } = await supabase
    .from("inventory_alerts")
    .select(`
      *,
      product:inventory_products(id, name, internal_code)
    `)
    .eq("is_resolved", false)
    .order("created_at", { ascending: false })

  if (error) {
    console.error("Error fetching inventory alerts:", error)
    return []
  }

  return alerts || []
}

export async function resolveInventoryAlert(alertId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return { success: false, error: "No autenticado" }
  }

  const { error } = await supabase
    .from("inventory_alerts")
    .update({
      is_resolved: true,
      resolved_at: new Date().toISOString(),
      resolved_by: user.id,
    })
    .eq("id", alertId)

  if (error) {
    console.error("Error resolving alert:", error)
    return { success: false, error: error.message }
  }

  revalidatePath("/dashboard/inventory")
  return { success: true }
}

// =====================================================
// BODEGAS DE TÉCNICOS
// =====================================================

export async function getTechnicianWarehouses(): Promise<TechnicianWarehouse[]> {
  const supabase = await createClient()

  const { data: warehouses, error } = await supabase
    .from("technician_warehouses")
    .select(`
      *,
      technician:user_profiles!technician_id(id, full_name, email)
    `)
    .eq("is_active", true)
    .order("warehouse_name")

  if (error) {
    console.error("Error fetching technician warehouses:", error)
    return []
  }

  return warehouses || []
}

export async function createTechnicianWarehouse(warehouseData: {
  technician_id: string
  warehouse_name: string
}): Promise<{ success: boolean; error?: string; warehouse?: TechnicianWarehouse }> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return { success: false, error: "No autenticado" }
  }

  const { data: profile } = await supabase.from("user_profiles").select("company_id").eq("id", user.id).single()

  if (!profile?.company_id) {
    return { success: false, error: "No se encontró la empresa" }
  }

  const { data: warehouse, error } = await supabase
    .from("technician_warehouses")
    .insert({
      company_id: profile.company_id,
      technician_id: warehouseData.technician_id,
      warehouse_name: warehouseData.warehouse_name,
      is_active: true,
    })
    .select()
    .single()

  if (error) {
    console.error("Error creating technician warehouse:", error)
    return { success: false, error: error.message }
  }

  revalidatePath("/dashboard/inventory")
  return { success: true, warehouse }
}

// =====================================================
// TRANSFERENCIAS
// =====================================================

export async function getWarehouseTransfers(): Promise<WarehouseTransfer[]> {
  const supabase = await createClient()

  const { data: transfers, error } = await supabase
    .from("warehouse_transfers")
    .select(`
      *,
      product:inventory_products(id, name, internal_code, storage_unit),
      from_warehouse:technician_warehouses!from_warehouse_id(id, warehouse_name, technician:user_profiles!technician_id(full_name)),
      to_warehouse:technician_warehouses!to_warehouse_id(id, warehouse_name, technician:user_profiles!technician_id(full_name)),
      authorized_by_user:user_profiles!authorized_by(full_name)
    `)
    .order("created_at", { ascending: false })
    .limit(50)

  if (error) {
    console.error("Error fetching warehouse transfers:", error)
    return []
  }

  return transfers || []
}

export async function createWarehouseTransfer(transferData: {
  product_id: string
  transfer_type: TransferType
  from_warehouse_id?: string
  to_warehouse_id?: string
  quantity: number
  unit_cost?: number
  reason?: string
}): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return { success: false, error: "No autenticado" }
  }

  const { data: profile } = await supabase.from("user_profiles").select("company_id").eq("id", user.id).single()

  if (!profile?.company_id) {
    return { success: false, error: "No se encontró la empresa" }
  }

  // Validate stock availability based on transfer type
  if (transferData.transfer_type === "main_to_technician") {
    const { data: product } = await supabase
      .from("inventory_products")
      .select("main_warehouse_stock")
      .eq("id", transferData.product_id)
      .single()

    if (!product || (product.main_warehouse_stock || 0) < transferData.quantity) {
      return { success: false, error: "Stock insuficiente en bodega principal" }
    }
  }

  // Create transfer record
  const { error: transferError } = await supabase.from("warehouse_transfers").insert({
    company_id: profile.company_id,
    product_id: transferData.product_id,
    transfer_type: transferData.transfer_type,
    from_warehouse_id: transferData.from_warehouse_id,
    to_warehouse_id: transferData.to_warehouse_id,
    quantity: transferData.quantity,
    unit_cost: transferData.unit_cost,
    reason: transferData.reason,
    authorized_by: user.id,
  })

  if (transferError) {
    console.error("Error creating transfer:", transferError)
    return { success: false, error: transferError.message }
  }

  // Update stock based on transfer type
  if (transferData.transfer_type === "main_to_technician") {
    // Decrease main warehouse stock
    const { data: product } = await supabase
      .from("inventory_products")
      .select("main_warehouse_stock")
      .eq("id", transferData.product_id)
      .single()

    if (product) {
      await supabase
        .from("inventory_products")
        .update({
          main_warehouse_stock: (product.main_warehouse_stock || 0) - transferData.quantity,
          updated_at: new Date().toISOString(),
        })
        .eq("id", transferData.product_id)
    }

    // Create movement record
    await createInventoryMovement({
      product_id: transferData.product_id,
      movement_type: "transfer_out",
      quantity: transferData.quantity,
      reference_type: "warehouse_transfer",
      notes: `Transferencia a bodega de técnico`,
    })
  } else if (transferData.transfer_type === "technician_to_main") {
    // Increase main warehouse stock
    const { data: product } = await supabase
      .from("inventory_products")
      .select("main_warehouse_stock")
      .eq("id", transferData.product_id)
      .single()

    if (product) {
      await supabase
        .from("inventory_products")
        .update({
          main_warehouse_stock: (product.main_warehouse_stock || 0) + transferData.quantity,
          updated_at: new Date().toISOString(),
        })
        .eq("id", transferData.product_id)
    }

    // Create movement record
    await createInventoryMovement({
      product_id: transferData.product_id,
      movement_type: "transfer_in",
      quantity: transferData.quantity,
      reference_type: "warehouse_transfer",
      notes: `Devolución desde bodega de técnico`,
    })
  }

  revalidatePath("/dashboard/inventory")
  return { success: true }
}

// =====================================================
// INTEGRACIÓN CON GASTOS
// =====================================================

export async function updateInventoryFromExpense(
  items: Array<{
    product_id: string
    quantity: number
    unit_price: number
    batch_number?: string
    expiration_date?: string
  }>,
  expenseId: string,
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return { success: false, error: "No autenticado" }
  }

  const { data: profile } = await supabase.from("user_profiles").select("company_id").eq("id", user.id).single()

  if (!profile?.company_id) {
    return { success: false, error: "No se encontró la empresa" }
  }

  for (const item of items) {
    // Get current product
    const { data: product, error: fetchError } = await supabase
      .from("inventory_products")
      .select("*")
      .eq("id", item.product_id)
      .single()

    if (fetchError || !product) {
      console.error("Error fetching product:", fetchError)
      continue
    }

    const currentStock = product.main_warehouse_stock || 0
    const newStock = currentStock + item.quantity

    // Calculate new average cost
    const currentTotalValue = currentStock * (product.average_cost_per_unit || 0)
    const newTotalValue = currentTotalValue + item.quantity * item.unit_price
    const newAverageCost = newStock > 0 ? newTotalValue / newStock : item.unit_price

    // Update product stock and cost
    const { error: updateError } = await supabase
      .from("inventory_products")
      .update({
        main_warehouse_stock: newStock,
        average_cost_per_unit: newAverageCost,
        low_stock_alert: newStock <= (product.minimum_stock || 0),
        requires_reorder: newStock <= (product.minimum_stock || 0),
        updated_at: new Date().toISOString(),
      })
      .eq("id", item.product_id)

    if (updateError) {
      console.error("Error updating inventory:", updateError)
      continue
    }

    // Create movement record
    await supabase.from("inventory_movements").insert({
      company_id: profile.company_id,
      product_id: item.product_id,
      movement_type: "purchase",
      quantity: item.quantity,
      unit_cost: item.unit_price,
      reference_type: "expense",
      reference_id: expenseId,
      stock_after: newStock,
      performed_by: user.id,
      notes: `Compra registrada desde gasto`,
    })

    // Create product purchase record
    await supabase.from("product_purchases").insert({
      expense_id: expenseId,
      product_id: item.product_id,
      quantity_purchased: item.quantity,
      unit_price: item.unit_price,
      total_cost: item.quantity * item.unit_price,
      batch_number: item.batch_number,
      expiration_date: item.expiration_date,
    })
  }

  revalidatePath("/dashboard/inventory")
  revalidatePath("/dashboard/expenses")
  return { success: true }
}

// =====================================================
// ESTADÍSTICAS DE INVENTARIO
// =====================================================

export async function getInventoryStats(): Promise<{
  totalProducts: number
  totalStockValue: number
  lowStockProducts: number
  outOfStockProducts: number
  pendingAlerts: number
}> {
  const supabase = await createClient()

  const { data: products } = await supabase
    .from("inventory_products")
    .select("main_warehouse_stock, average_cost_per_unit, minimum_stock, low_stock_alert")
    .eq("is_active", true)

  const { data: alerts } = await supabase.from("inventory_alerts").select("id").eq("is_resolved", false)

  if (!products) {
    return {
      totalProducts: 0,
      totalStockValue: 0,
      lowStockProducts: 0,
      outOfStockProducts: 0,
      pendingAlerts: 0,
    }
  }

  const totalProducts = products.length
  const totalStockValue = products.reduce(
    (sum, p) => sum + (p.main_warehouse_stock || 0) * (p.average_cost_per_unit || 0),
    0,
  )
  const lowStockProducts = products.filter(
    (p) => (p.main_warehouse_stock || 0) <= (p.minimum_stock || 0) && (p.main_warehouse_stock || 0) > 0,
  ).length
  const outOfStockProducts = products.filter((p) => (p.main_warehouse_stock || 0) === 0).length
  const pendingAlerts = alerts?.length || 0

  return {
    totalProducts,
    totalStockValue,
    lowStockProducts,
    outOfStockProducts,
    pendingAlerts,
  }
}

// =====================================================
// CONSUMO DE PRODUCTOS POR SERVICIO
// =====================================================

export async function getServiceProductConsumption(): Promise<
  Array<{
    id: string
    product_name: string
    product_id: string
    technician_name: string
    technician_id: string
    service_date: string
    client_name: string
    location_name: string
    quantity_used: number
    quantity_unit: string
    material_type: string
    stock_deficit: boolean
    created_at: string
  }>
> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return []

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id, role")
    .eq("id", user.id)
    .single()

  if (!["company_admin", "global_admin"].includes(profile?.role || "")) return []

  const { data, error } = await supabase
    .from("service_product_usage")
    .select(`
      id,
      product_id,
      quantity_used,
      quantity_unit,
      application_method,
      stock_deficit,
      applied_at,
      created_at,
      product:inventory_products(name),
      warehouse:technician_warehouses(
        technician:user_profiles!technician_id(id, full_name)
      ),
      service_execution:service_executions(
        started_at,
        scheduled_service:scheduled_services(
          scheduled_date,
          client:clients(client_name),
          location:client_locations(location_name)
        )
      )
    `)
    .order("created_at", { ascending: false })
    .limit(200)

  if (error || !data) {
    console.error("Error fetching service consumption:", error)
    return []
  }

  return data.map((row: any) => ({
    id: row.id,
    product_name: row.product?.name || "Producto",
    product_id: row.product_id,
    technician_name: row.warehouse?.technician?.full_name || "Sin técnico",
    technician_id: row.warehouse?.technician?.id || "",
    service_date: row.service_execution?.scheduled_service?.scheduled_date || row.applied_at,
    client_name: row.service_execution?.scheduled_service?.client?.client_name || "Sin cliente",
    location_name: row.service_execution?.scheduled_service?.location?.location_name || "Sin ubicación",
    quantity_used: row.quantity_used,
    quantity_unit: row.quantity_unit,
    material_type: row.application_method || "manual",
    stock_deficit: row.stock_deficit || false,
    created_at: row.created_at,
  }))
}
