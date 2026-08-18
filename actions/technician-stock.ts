"use server"

import { createClient } from "@/lib/supabase/server"

export interface TechnicianStockItem {
  product_id: string
  product_name: string
  product_code: string
  current_stock: number
  application_unit: string
  storage_unit: string
  low_stock: boolean
  estimated_services_remaining: number
}

export interface TechnicianStockSummary {
  technicianId: string
  technicianName: string
  warehouseId: string
  warehouseName: string
  totalProducts: number
  lowStockProducts: number
  outOfStockProducts: number
  estimatedValue: number
  items: TechnicianStockItem[]
}

async function getAuthedProfile(supabase: Awaited<ReturnType<typeof createClient>>) {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id, role")
    .eq("id", user.id)
    .single()

  return profile?.company_id ? profile : null
}

// Get stock summary for a specific technician
export async function getTechnicianStock(technicianId: string): Promise<TechnicianStockSummary | null> {
  const supabase = await createClient()

  try {
    const profile = await getAuthedProfile(supabase)
    if (!profile) return null

    const { data: technicianInCompany } = await supabase
      .from("user_profiles")
      .select("id")
      .eq("id", technicianId)
      .eq("company_id", profile.company_id)
      .single()
    if (!technicianInCompany) return null

    // Get technician's warehouse
    const { data: warehouse } = await supabase
      .from("technician_warehouses")
      .select(`
        id,
        warehouse_name,
        technician:user_profiles!technician_id(
          id,
          full_name
        )
      `)
      .eq("technician_id", technicianId)
      .eq("is_active", true)
      .single()

    if (!warehouse) {
      return null
    }

    // Get all stock items for this warehouse
    const { data: stockItems } = await supabase
      .from("technician_warehouse_stock")
      .select(`
        product_id,
        current_stock,
        product:inventory_products(
          id,
          name,
          internal_code,
          application_unit,
          storage_unit,
          average_cost_per_unit,
          minimum_stock
        )
      `)
      .eq("warehouse_id", warehouse.id)

    if (!stockItems) {
      return {
        technicianId,
        technicianName: warehouse.technician?.full_name || "Técnico",
        warehouseId: warehouse.id,
        warehouseName: warehouse.warehouse_name,
        totalProducts: 0,
        lowStockProducts: 0,
        outOfStockProducts: 0,
        estimatedValue: 0,
        items: [],
      }
    }

    // Calculate metrics
    const items: TechnicianStockItem[] = stockItems.map((item) => {
      const product = item.product as any
      const currentStock = item.current_stock || 0

      // No existe un umbral de "minimo" propio de la bodega de cada tecnico
      // -- product.minimum_stock es el punto de reorden de la bodega
      // PRINCIPAL (el que usa Gastos/Inventario central), una escala
      // totalmente distinta a lo que un tecnico lleva en su kit de campo.
      // Compararlos generaba falsos positivos/negativos segun el producto
      // (ej. un tecnico con 100 unidades marcado "stock bajo" porque el
      // minimo central es mucho mayor). Sin un umbral valido por tecnico,
      // solo se marca "bajo" cuando literalmente no queda nada.
      return {
        product_id: item.product_id,
        product_name: product?.name || "Producto",
        product_code: product?.internal_code || "",
        current_stock: currentStock,
        application_unit: product?.application_unit || "unit",
        storage_unit: product?.storage_unit || "unit",
        low_stock: currentStock === 0,
        estimated_services_remaining: Math.floor(currentStock / 100), // Estimate: 100 units per service average
      }
    })

    const totalProducts = items.length
    const lowStockProducts = items.filter((i) => i.low_stock).length
    const outOfStockProducts = items.filter((i) => i.current_stock === 0).length
    const estimatedValue = stockItems.reduce((sum, item: any) => {
      return sum + (item.current_stock || 0) * (item.product?.average_cost_per_unit || 0)
    }, 0)

    return {
      technicianId,
      technicianName: warehouse.technician?.full_name || "Técnico",
      warehouseId: warehouse.id,
      warehouseName: warehouse.warehouse_name,
      totalProducts,
      lowStockProducts,
      outOfStockProducts,
      estimatedValue,
      items,
    }
  } catch (error) {
    console.error("Error getting technician stock:", error)
    return null
  }
}

// Get stock for all technicians
export async function getAllTechniciansStock(): Promise<TechnicianStockSummary[]> {
  const supabase = await createClient()

  try {
    const profile = await getAuthedProfile(supabase)
    if (!profile) return []

    const { data: technicians } = await supabase
      .from("user_profiles")
      .select("id")
      .eq("role", "technician")
      .eq("is_active", true)
      .eq("company_id", profile.company_id)

    if (!technicians) {
      return []
    }

    const stockPromises = technicians.map((tech) => getTechnicianStock(tech.id))
    const results = await Promise.all(stockPromises)

    return results.filter((r) => r !== null) as TechnicianStockSummary[]
  } catch (error) {
    console.error("Error getting all technicians stock:", error)
    return []
  }
}

// Predict required stock for upcoming services
export async function predictTechnicianStockNeeds(
  technicianId: string,
  daysAhead = 7,
): Promise<{
  needs: Array<{
    productId: string
    productName: string
    currentStock: number
    estimatedConsumption: number
    recommendedRecharge: number
    unit: string
  }>
  totalServices: number
}> {
  const supabase = await createClient()

  try {
    const profile = await getAuthedProfile(supabase)
    if (!profile) return { needs: [], totalServices: 0 }

    const { data: technicianInCompany } = await supabase
      .from("user_profiles")
      .select("id")
      .eq("id", technicianId)
      .eq("company_id", profile.company_id)
      .single()
    if (!technicianInCompany) return { needs: [], totalServices: 0 }

    // Get upcoming services for this technician
    const futureDate = new Date()
    futureDate.setDate(futureDate.getDate() + daysAhead)

    const { data: services } = await supabase
      .from("scheduled_services")
      .select(`
        id,
        location_id,
        services
      `)
      .eq("technician_id", technicianId)
      .eq("status", "programado")
      .gte("scheduled_date", new Date().toISOString())
      .lte("scheduled_date", futureDate.toISOString())

    if (!services || services.length === 0) {
      return { needs: [], totalServices: 0 }
    }

    // Get current technician stock
    const currentStock = await getTechnicianStock(technicianId)
    if (!currentStock) {
      return { needs: [], totalServices: services.length }
    }

    // Calculate estimated consumption based on historical data
    const productConsumption = new Map<
      string,
      {
        productId: string
        productName: string
        totalEstimated: number
        unit: string
      }
    >()

    for (const service of services) {
      // Get devices at this location
      const { data: devices } = await supabase
        .from("devices")
        .select(`
          device_type:device_types(
            typical_products:device_type_products(
              product_id,
              typical_quantity_per_service,
              product:inventory_products(name, application_unit)
            )
          )
        `)
        .eq("location_id", service.location_id)
        .eq("is_active", true)

      if (devices) {
        for (const device of devices) {
          const typicalProducts = (device.device_type as any)?.typical_products || []
          for (const tp of typicalProducts) {
            const key = tp.product_id
            const existing = productConsumption.get(key) || {
              productId: tp.product_id,
              productName: tp.product?.name || "Producto",
              totalEstimated: 0,
              unit: tp.product?.application_unit || "unit",
            }
            existing.totalEstimated += tp.typical_quantity_per_service || 0
            productConsumption.set(key, existing)
          }
        }
      }
    }

    // Calculate recharge recommendations
    const needs = Array.from(productConsumption.values()).map((consumption) => {
      const stockItem = currentStock.items.find((i) => i.product_id === consumption.productId)
      const currentQty = stockItem?.current_stock || 0
      const deficit = Math.max(0, consumption.totalEstimated - currentQty)
      const safetyBuffer = consumption.totalEstimated * 0.2 // 20% safety margin

      return {
        productId: consumption.productId,
        productName: consumption.productName,
        currentStock: currentQty,
        estimatedConsumption: consumption.totalEstimated,
        recommendedRecharge: Math.ceil(deficit + safetyBuffer),
        unit: consumption.unit,
      }
    })

    return {
      needs: needs.filter((n) => n.recommendedRecharge > 0),
      totalServices: services.length,
    }
  } catch (error) {
    console.error("Error predicting stock needs:", error)
    return { needs: [], totalServices: 0 }
  }
}
