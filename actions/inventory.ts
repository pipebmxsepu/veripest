"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { getPlanLimits } from "@/lib/plan-limits"
import type {
  InventoryProduct,
  InventoryMovement,
  InventoryAlert,
  TechnicianWarehouse,
  WarehouseTransfer,
  MovementType,
  TransferType,
} from "@/types/operational"

async function checkAuth() {
  try {
    const supabase = await createClient()
    const { data: { user }, error } = await supabase.auth.getUser()
    if (error || !user) return { success: false }
    return { success: true, userId: user.id }
  } catch {
    return { success: false }
  }
}

// =====================================================
// PRODUCTOS DE INVENTARIO
// =====================================================

export async function getInventoryProducts(): Promise<InventoryProduct[]> {
  const auth = await checkAuth()
  if (!auth.success) return []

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

export async function getInventoryProductsPaginated(
  page: number = 1,
  pageSize: number = 20,
  filters?: {
    search?: string
    category?: string
    stockStatus?: string
    toxicityLevel?: number
  }
): Promise<{ products: InventoryProduct[]; total: number; page: number; pageSize: number }> {
  const auth = await checkAuth()
  if (!auth.success) return { products: [], total: 0, page, pageSize }

  const supabase = await createClient()
  let query = supabase
    .from("inventory_products")
    .select("*", { count: "exact" })
    .eq("is_active", true)

  if (filters?.search) {
    query = query.or(`name.ilike.%${filters.search}%,internal_code.ilike.%${filters.search}%,brand.ilike.%${filters.search}%,laboratory.ilike.%${filters.search}%`)
  }
  if (filters?.category && filters.category !== "all") {
    query = query.contains("service_categories", [filters.category])
  }
  if (filters?.toxicityLevel) {
    query = query.eq("toxicity_level", filters.toxicityLevel)
  }

  const from = (page - 1) * pageSize
  const to = from + pageSize - 1

  const { data, error, count } = await query
    .order("name")
    .range(from, to)

  if (error) {
    console.error("Error fetching paginated products:", error)
    return { products: [], total: 0, page, pageSize }
  }

  let products = data || []

  // Stock status filter must be done in JS since it's computed
  if (filters?.stockStatus && filters.stockStatus !== "all") {
    products = products.filter((p) => {
      const stock = p.main_warehouse_stock || 0
      const min = p.minimum_stock || 0
      if (filters.stockStatus === "out") return stock === 0
      if (filters.stockStatus === "low") return stock > 0 && stock <= min
      if (filters.stockStatus === "normal") return stock > min
      return true
    })
  }

  return {
    products,
    total: count || 0,
    page,
    pageSize,
  }
}

export async function getInventoryProductById(productId: string): Promise<InventoryProduct | null> {
  const auth = await checkAuth()
  if (!auth.success) return null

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
  laboratory?: string
  service_categories?: string[]
  isp_registry?: string
  isp_link?: string
  manufacturer_link?: string
  sag_registry?: string
  active_ingredient?: string
  formulation?: string
  concentration?: string
  dose?: string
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
  const auth = await checkAuth()
  if (!auth.success) return { success: false, error: "No autenticado" }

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
  const auth = await checkAuth()
  if (!auth.success) return { success: false, error: "No autenticado" }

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
  const auth = await checkAuth()
  if (!auth.success) return { success: false, error: "No autenticado" }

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
  const auth = await checkAuth()
  if (!auth.success) return []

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
  const auth = await checkAuth()
  if (!auth.success) return { success: false, error: "No autenticado" }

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

export async function adjustInventoryStock(
  productId: string,
  newStock: number,
  reason: string
): Promise<{ success: boolean; error?: string }> {
  const auth = await checkAuth()
  if (!auth.success) return { success: false, error: "No autenticado" }

  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { success: false, error: "No autenticado" }

  const { data: profile } = await supabase.from("user_profiles").select("company_id").eq("id", user.id).single()
  if (!profile?.company_id) return { success: false, error: "No se encontró la empresa" }

  const { data: product } = await supabase
    .from("inventory_products")
    .select("main_warehouse_stock, name")
    .eq("id", productId)
    .single()

  if (!product) return { success: false, error: "Producto no encontrado" }

  const currentStock = product.main_warehouse_stock || 0
  const difference = newStock - currentStock

  if (difference === 0) return { success: false, error: "El stock ya es ese valor" }

  // Update product stock
  const { error: updateError } = await supabase
    .from("inventory_products")
    .update({ main_warehouse_stock: newStock })
    .eq("id", productId)

  if (updateError) {
    console.error("Error adjusting stock:", updateError)
    return { success: false, error: "Error al ajustar el stock" }
  }

  // Create movement record
  const { error: movementError } = await supabase.from("inventory_movements").insert({
    company_id: profile.company_id,
    product_id: productId,
    movement_type: "adjustment",
    quantity: Math.abs(difference),
    unit_cost: 0,
    stock_after: newStock,
    performed_by: user.id,
    notes: `Ajuste manual: ${currentStock} → ${newStock}. Motivo: ${reason}`,
  })

  if (movementError) {
    console.error("Error creating adjustment movement:", movementError)
  }

  revalidatePath("/dashboard/inventory")
  return { success: true }
}

// =====================================================
// ALERTAS DE INVENTARIO
// =====================================================

export async function getInventoryAlerts(): Promise<InventoryAlert[]> {
  const auth = await checkAuth()
  if (!auth.success) return []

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
  const auth = await checkAuth()
  if (!auth.success) return { success: false, error: "No autenticado" }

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
  const auth = await checkAuth()
  if (!auth.success) return []

  const supabase = await createClient()

  const { data: warehouses, error } = await supabase
    .from("technician_warehouses")
    .select(`
      *,
      technician:user_profiles!technician_id(id, full_name)
    `)
    .eq("is_active", true)
    .order("warehouse_name")

  if (error) {
    console.error("Error fetching technician warehouses:", error)
    return []
  }

  return warehouses || []
}

export async function getTechnicianWarehouseStock(warehouseId: string): Promise<Array<{
  product_id: string
  product_name: string
  product_code: string | null
  current_stock: number
  application_unit: string
  minimum_stock: number
}>> {
  const auth = await checkAuth()
  if (!auth.success) return []

  const supabase = await createClient()

  const { data, error } = await supabase
    .from("technician_warehouse_stock")
    .select(`
      product_id,
      current_stock,
      application_unit:inventory_products(application_unit),
      minimum_stock:inventory_products(minimum_stock),
      product_name:inventory_products(name),
      product_code:inventory_products(internal_code)
    `)
    .eq("warehouse_id", warehouseId)
    .gt("current_stock", 0)
    .order("current_stock", { ascending: false })

  if (error) {
    console.error("Error fetching warehouse stock:", error)
    return []
  }

  return (data || []).map((item: any) => ({
    product_id: item.product_id,
    product_name: item.product_name || "Producto",
    product_code: item.product_code,
    current_stock: item.current_stock || 0,
    application_unit: item.application_unit || "unit",
    minimum_stock: item.minimum_stock || 0,
  }))
}

export async function createTechnicianWarehouse(warehouseData: {
  technician_id: string
  warehouse_name: string
}): Promise<{ success: boolean; error?: string; warehouse?: TechnicianWarehouse }> {
  const auth = await checkAuth()
  if (!auth.success) return { success: false, error: "No autenticado" }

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

  // Validate warehouse limit (1 bodega per technician, max = maxTechnicians)
  const planLimits = await getPlanLimits(profile.company_id)
  if (planLimits.maxTechnicians !== null) {
    const { count: currentWarehouses } = await supabase
      .from("technician_warehouses")
      .select("*", { count: "exact", head: true })
      .eq("company_id", profile.company_id)
      .eq("is_active", true)

    if (currentWarehouses !== null && currentWarehouses >= planLimits.maxTechnicians) {
      return {
        success: false,
        error: `Has alcanzado el límite de ${planLimits.maxTechnicians} bodegas en tu plan ${planLimits.planName || ""}. Cada técnico puede tener una bodega.`,
      }
    }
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
  const auth = await checkAuth()
  if (!auth.success) return []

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

export async function revertWarehouseTransfer(transferId: string): Promise<{ success: boolean; error?: string }> {
  const auth = await checkAuth()
  if (!auth.success) return { success: false, error: "No autenticado" }

  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { success: false, error: "No autenticado" }

  // Get the transfer
  const { data: transfer, error: fetchError } = await supabase
    .from("warehouse_transfers")
    .select("*")
    .eq("id", transferId)
    .single()

  if (fetchError || !transfer) return { success: false, error: "Transferencia no encontrada" }

  // Check if transfer is recent (within 24 hours)
  const transferDate = new Date(transfer.created_at)
  const now = new Date()
  const hoursDiff = (now.getTime() - transferDate.getTime()) / (1000 * 60 * 60)
  if (hoursDiff > 24) return { success: false, error: "Solo se pueden revertir transferencias de las últimas 24 horas" }

  // Reverse the transfer
  const reverseType = transfer.transfer_type === "main_to_technician" ? "technician_to_main" : "main_to_technician"

  const { error: reverseError } = await supabase.from("warehouse_transfers").insert({
    company_id: transfer.company_id,
    product_id: transfer.product_id,
    transfer_type: reverseType,
    from_warehouse_id: transfer.to_warehouse_id,
    to_warehouse_id: transfer.from_warehouse_id,
    quantity: transfer.quantity,
    reason: `Reversión de transferencia ${transferId.slice(0, 8)}`,
    authorized_by: user.id,
  })

  if (reverseError) {
    console.error("Error reverting transfer:", reverseError)
    return { success: false, error: "Error al revertir la transferencia" }
  }

  revalidatePath("/dashboard/inventory")
  return { success: true }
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
  const auth = await checkAuth()
  if (!auth.success) return { success: false, error: "No autenticado" }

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

    // Technician warehouse stock is auto-updated by DB trigger (trigger_process_warehouse_transfer)

    // Create movement record
    await createInventoryMovement({
      product_id: transferData.product_id,
      movement_type: "transfer_out",
      quantity: transferData.quantity,
      reference_type: "warehouse_transfer",
      notes: `Transferencia a bodega de técnico`,
    })
  } else if (transferData.transfer_type === "technician_to_main") {
    // Decrease technician warehouse stock
    if (transferData.from_warehouse_id) {
      const { data: existing } = await supabase
        .from("technician_warehouse_stock")
        .select("id, current_stock")
        .eq("warehouse_id", transferData.from_warehouse_id)
        .eq("product_id", transferData.product_id)
        .maybeSingle()

      if (existing) {
        const newStock = Math.max(0, existing.current_stock - transferData.quantity)
        await supabase
          .from("technician_warehouse_stock")
          .update({ current_stock: newStock, last_updated: new Date().toISOString() })
          .eq("id", existing.id)
      }
    }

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
  } else if (transferData.transfer_type === "technician_to_technician") {
    // Decrease from source technician
    if (transferData.from_warehouse_id) {
      const { data: fromStock } = await supabase
        .from("technician_warehouse_stock")
        .select("id, current_stock")
        .eq("warehouse_id", transferData.from_warehouse_id)
        .eq("product_id", transferData.product_id)
        .maybeSingle()

      if (!fromStock || fromStock.current_stock < transferData.quantity) {
        return { success: false, error: "Stock insuficiente en bodega del técnico origen" }
      }

      await supabase
        .from("technician_warehouse_stock")
        .update({ current_stock: fromStock.current_stock - transferData.quantity, last_updated: new Date().toISOString() })
        .eq("id", fromStock.id)
    }

    // Increase in destination technician
    if (transferData.to_warehouse_id) {
      const { data: toStock } = await supabase
        .from("technician_warehouse_stock")
        .select("id, current_stock")
        .eq("warehouse_id", transferData.to_warehouse_id)
        .eq("product_id", transferData.product_id)
        .maybeSingle()

      if (toStock) {
        await supabase
          .from("technician_warehouse_stock")
          .update({ current_stock: toStock.current_stock + transferData.quantity, last_updated: new Date().toISOString() })
          .eq("id", toStock.id)
      } else {
        await supabase.from("technician_warehouse_stock").insert({
          warehouse_id: transferData.to_warehouse_id,
          product_id: transferData.product_id,
          current_stock: transferData.quantity,
        })
      }
    }
  }

  revalidatePath("/dashboard/inventory")
  return { success: true }
}

// =====================================================
// REPORTE DE GASTOS POR TÉCNICO
// =====================================================

export async function getTechnicianSpendingReport(): Promise<
  Array<{
    technician_id: string
    technician_name: string
    total_spent: number
    product_count: number
    service_count: number
    top_products: Array<{ name: string; quantity: number; cost: number }>
  }>
> {
  const auth = await checkAuth()
  if (!auth.success) return []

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

  // Get all product usage with technician and cost info
  const { data: usageData, error } = await supabase
    .from("service_product_usage")
    .select(`
      id,
      product_id,
      quantity_used,
      unit_cost,
      total_cost,
      warehouse:technician_warehouses(
        technician_id,
        technician:user_profiles!technician_id(id, full_name)
      ),
      product:inventory_products(name, average_cost_per_unit),
      service_execution:service_executions(
        scheduled_service:scheduled_services(id)
      )
    `)
    .not("unit_cost", "is", null)

  if (error || !usageData) {
    console.error("Error fetching spending data:", error)
    return []
  }

  // Group by technician
  const techMap = new Map<
    string,
    {
      technician_id: string
      technician_name: string
      total_spent: number
      product_count: number
      service_ids: Set<string>
      products: Map<string, { name: string; quantity: number; cost: number }>
    }
  >()

  for (const row of usageData as any[]) {
    const techId = row.warehouse?.technician_id || ""
    const techName = row.warehouse?.technician?.full_name || "Sin técnico"
    if (!techId) continue

    if (!techMap.has(techId)) {
      techMap.set(techId, {
        technician_id: techId,
        technician_name: techName,
        total_spent: 0,
        product_count: 0,
        service_ids: new Set(),
        products: new Map(),
      })
    }

    const tech = techMap.get(techId)!
    const cost = row.total_cost || (row.quantity_used * (row.unit_cost || row.product?.average_cost_per_unit || 0))
    tech.total_spent += cost
    tech.product_count++

    const serviceId = row.service_execution?.scheduled_service?.id
    if (serviceId) tech.service_ids.add(serviceId)

    // Track product usage
    const productName = row.product?.name || "Producto"
    const existing = tech.products.get(row.product_id) || { name: productName, quantity: 0, cost: 0 }
    existing.quantity += row.quantity_used
    existing.cost += cost
    tech.products.set(row.product_id, existing)
  }

  // Convert to array and sort by spending
  return Array.from(techMap.values())
    .map((t) => ({
      technician_id: t.technician_id,
      technician_name: t.technician_name,
      total_spent: t.total_spent,
      product_count: t.product_count,
      service_count: t.service_ids.size,
      top_products: Array.from(t.products.values())
        .sort((a, b) => b.cost - a.cost)
        .slice(0, 5),
    }))
    .sort((a, b) => b.total_spent - a.total_spent)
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
  stockTrend: number[]
  purchasesTrend: number[]
}> {
  const auth = await checkAuth()
  if (!auth.success) return { totalProducts: 0, totalStockValue: 0, lowStockProducts: 0, outOfStockProducts: 0, pendingAlerts: 0, stockTrend: [], purchasesTrend: [] }

  const supabase = await createClient()

  const { data: products } = await supabase
    .from("inventory_products")
    .select("main_warehouse_stock, average_cost_per_unit, minimum_stock, low_stock_alert")
    .eq("is_active", true)

  const { data: alerts } = await supabase.from("inventory_alerts").select("id").eq("is_resolved", false)

  // Get last 7 days of movements for sparklines
  const sevenDaysAgo = new Date()
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)

  const { data: movements } = await supabase
    .from("inventory_movements")
    .select("movement_type, quantity, created_at")
    .gte("created_at", sevenDaysAgo.toISOString())
    .order("created_at", { ascending: true })

  if (!products) {
    return {
      totalProducts: 0,
      totalStockValue: 0,
      lowStockProducts: 0,
      outOfStockProducts: 0,
      pendingAlerts: 0,
      stockTrend: [],
      purchasesTrend: [],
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

  // Build 7-day stock trend (cumulative stock changes per day)
  const stockTrend: number[] = []
  const purchasesTrend: number[] = []
  for (let i = 6; i >= 0; i--) {
    const dayStart = new Date()
    dayStart.setDate(dayStart.getDate() - i)
    dayStart.setHours(0, 0, 0, 0)
    const dayEnd = new Date(dayStart)
    dayEnd.setHours(23, 59, 59, 999)

    const dayMovements = (movements || []).filter((m) => {
      const d = new Date(m.created_at)
      return d >= dayStart && d <= dayEnd
    })

    const stockChange = dayMovements.reduce((sum, m) => {
      if (["purchase", "transfer_in", "return_to_supplier"].includes(m.movement_type)) return sum + m.quantity
      if (["transfer_out", "waste"].includes(m.movement_type)) return sum - m.quantity
      if (m.movement_type === "adjustment") return sum + m.quantity
      return sum
    }, 0)

    const purchases = dayMovements
      .filter((m) => m.movement_type === "purchase")
      .reduce((sum, m) => sum + m.quantity, 0)

    stockTrend.push(stockChange)
    purchasesTrend.push(purchases)
  }

  return {
    totalProducts,
    totalStockValue,
    lowStockProducts,
    outOfStockProducts,
    pendingAlerts,
    stockTrend,
    purchasesTrend,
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
    applied_at: string
  }>
> {
  const auth = await checkAuth()
  if (!auth.success) return []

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
    .order("applied_at", { ascending: false })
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
    created_at: row.applied_at,
  }))
}
