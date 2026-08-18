"use server"

import { createClient } from "@/lib/supabase/server"

interface ValidationResult {
  is_valid: boolean
  warnings: ValidationWarning[]
  blockers: ValidationBlocker[]
}

interface ValidationWarning {
  type: "warning"
  category: "inventory" | "scheduling" | "location" | "technician"
  message: string
  severity: "low" | "medium" | "high"
  action_required?: string
}

interface ValidationBlocker {
  type: "blocker"
  category: "inventory" | "scheduling" | "location" | "technician"
  message: string
  action_required: string
}

/**
 * Sistema de validación preventiva antes de ejecutar un servicio
 * Detecta problemas antes de que el técnico llegue a la sede
 */
export async function validateServiceExecution(service_id: string): Promise<{
  success: boolean
  data?: ValidationResult
  error?: string
}> {
  const supabase = await createClient()

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return { success: false, error: "No autenticado" }

    const { data: profile } = await supabase
      .from("user_profiles")
      .select("company_id, role")
      .eq("id", user.id)
      .single()

    if (!profile?.company_id) return { success: false, error: "No se encontró la empresa" }

    // Get service details
    const { data: service, error: serviceError } = await supabase
      .from("scheduled_services")
      .select(`
        *,
        client_locations!inner (
          id,
          location_name,
          latitude,
          longitude
        ),
        service_types (
          id,
          name,
          category
        ),
        technician:user_profiles!scheduled_services_technician_id_fkey (
          id,
          full_name
        )
      `)
      .eq("id", service_id)
      .eq("company_id", profile.company_id)
      .single()

    if (serviceError || !service) {
      return { success: false, error: "Servicio no encontrado" }
    }

    const warnings: ValidationWarning[] = []
    const blockers: ValidationBlocker[] = []

    // 1. VALIDACIÓN DE TÉCNICO
    if (!service.technician_id) {
      blockers.push({
        type: "blocker",
        category: "technician",
        message: "No hay técnico asignado al servicio",
        action_required: "Asignar un técnico antes de continuar",
      })
    } else {
      // Check technician workload
      const { data: techWorkload } = await supabase
        .from("scheduled_services")
        .select("id")
        .eq("technician_id", service.technician_id)
        .eq("scheduled_date", service.scheduled_date)
        .in("status", ["scheduled", "confirmed", "in_progress"])

      if (techWorkload && techWorkload.length >= 4) {
        warnings.push({
          type: "warning",
          category: "technician",
          message: `El técnico tiene ${techWorkload.length} servicios programados ese día`,
          severity: "high",
          action_required: "Considerar reasignar a otro técnico",
        })
      }
    }

    // 2. VALIDACIÓN DE INVENTARIO
    // Check if there are products commonly used for this service type
    const { data: commonProducts } = await supabase
      .from("service_product_usage")
      .select(`
        product_id,
        quantity_used
      `)
      .eq("service_execution_id", service.id)
      .limit(10)

    if (commonProducts && commonProducts.length > 0) {
      // Get product stock levels
      const productIds = [...new Set(commonProducts.map((p) => p.product_id))]

      const { data: products } = await supabase
        .from("inventory_products")
        .select("id, name, main_warehouse_stock, minimum_stock")
        .in("id", productIds)

      if (products) {
        for (const product of products) {
          if ((product.main_warehouse_stock || 0) <= (product.minimum_stock || 0)) {
            warnings.push({
              type: "warning",
              category: "inventory",
              message: `Stock bajo de ${product.name}`,
              severity: "high",
              action_required: "Reabastecer antes del servicio",
            })
          } else if ((product.main_warehouse_stock || 0) <= (product.minimum_stock || 0) * 2) {
            warnings.push({
              type: "warning",
              category: "inventory",
              message: `Stock medio de ${product.name}`,
              severity: "medium",
              action_required: "Considerar reabastecimiento pronto",
            })
          }
        }
      }
    }

    // 3. VALIDACIÓN DE DISPOSITIVOS EN LA SEDE
    const { data: devices, error: devicesError } = await supabase
      .from("client_location_devices")
      .select("id, device_number, device_name, is_active")
      .eq("location_id", service.location_id)
      .eq("is_active", true)

    if (!devicesError && devices) {
      if (devices.length === 0) {
        warnings.push({
          type: "warning",
          category: "location",
          message: "La sede no tiene dispositivos registrados",
          severity: "high",
          action_required: "Verificar que la sede esté configurada correctamente",
        })
      }

      // Check for recent inspections
      const thirtyDaysAgo = new Date()
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

      const { data: recentInspections } = await supabase
        .from("device_inspections")
        .select("device_id")
        .in(
          "device_id",
          devices.map((d) => d.id),
        )
        .gte("inspection_date", thirtyDaysAgo.toISOString())

      const inspectedDeviceIds = new Set(recentInspections?.map((i) => i.device_id) || [])
      const uninspectedCount = devices.length - inspectedDeviceIds.size

      if (uninspectedCount > devices.length * 0.5) {
        warnings.push({
          type: "warning",
          category: "location",
          message: `${uninspectedCount} dispositivos sin inspección en 30 días`,
          severity: "medium",
        })
      }
    }

    // 4. VALIDACIÓN DE PROGRAMACIÓN
    const serviceDate = new Date(service.scheduled_date)
    const today = new Date()
    const daysUntil = Math.ceil((serviceDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))

    if (daysUntil < 0) {
      blockers.push({
        type: "blocker",
        category: "scheduling",
        message: "La fecha del servicio ya pasó",
        action_required: "Reprogramar el servicio",
      })
    } else if (daysUntil === 0) {
      warnings.push({
        type: "warning",
        category: "scheduling",
        message: "El servicio es hoy",
        severity: "high",
      })
    } else if (daysUntil === 1) {
      warnings.push({
        type: "warning",
        category: "scheduling",
        message: "El servicio es mañana",
        severity: "medium",
      })
    }

    // 5. VALIDACIÓN DE UBICACIÓN
    if (!service.client_locations.latitude || !service.client_locations.longitude) {
      warnings.push({
        type: "warning",
        category: "location",
        message: "La sede no tiene coordenadas GPS",
        severity: "medium",
        action_required: "Agregar coordenadas para optimización de rutas",
      })
    }

    const is_valid = blockers.length === 0

    return {
      success: true,
      data: {
        is_valid,
        warnings,
        blockers,
      },
    }
  } catch (error) {
    console.error("[v0] Error in service validation:", error)
    return {
      success: false,
      error: "Error al validar servicio",
    }
  }
}

/**
 * Validar todo el servicio incluyendo inventario específico para productos
 */
export async function validateServiceWithInventory(
  service_id: string,
  expected_products: { product_id: string; quantity: number }[],
): Promise<{
  success: boolean
  data?: ValidationResult
  error?: string
}> {
  const supabase = await createClient()

  // Get base validation (this also enforces auth + company ownership of service_id)
  const baseValidation = await validateServiceExecution(service_id)

  if (!baseValidation.success || !baseValidation.data) {
    return baseValidation
  }

  const { warnings, blockers } = baseValidation.data

  // Get service to find assigned technician
  const { data: service } = await supabase
    .from("scheduled_services")
    .select("technician_id")
    .eq("id", service_id)
    .single()

  if (!service?.technician_id) {
    blockers.push({
      type: "blocker",
      category: "technician",
      message: "No hay técnico asignado",
      action_required: "Asignar técnico antes de continuar",
    })
    return {
      success: true,
      data: { is_valid: false, warnings, blockers },
    }
  }

  // Get technician's warehouse
  const { data: warehouse } = await supabase
    .from("technician_warehouses")
    .select("id")
    .eq("technician_id", service.technician_id)
    .eq("is_active", true)
    .single()

  if (!warehouse) {
    warnings.push({
      type: "warning",
      category: "inventory",
      message: "El técnico no tiene bodega asignada",
      severity: "high",
      action_required: "Crear bodega para el técnico",
    })
    return {
      success: true,
      data: { is_valid: blockers.length === 0, warnings, blockers },
    }
  }

  // Validate specific products in technician's warehouse
  for (const expectedProduct of expected_products) {
    const { data: product } = await supabase
      .from("inventory_products")
      .select("name, application_unit")
      .eq("id", expectedProduct.product_id)
      .single()

    if (!product) {
      blockers.push({
        type: "blocker",
        category: "inventory",
        message: "Producto no encontrado en inventario",
        action_required: "Verificar configuración de productos",
      })
      continue
    }

    // Check technician warehouse stock
    const { data: techStock } = await supabase
      .from("technician_warehouse_stock")
      .select("current_stock")
      .eq("warehouse_id", warehouse.id)
      .eq("product_id", expectedProduct.product_id)
      .single()

    const availableStock = techStock?.current_stock || 0

    if (availableStock < expectedProduct.quantity) {
      blockers.push({
        type: "blocker",
        category: "inventory",
        message: `Stock insuficiente de ${product.name} en bodega del técnico. Necesario: ${expectedProduct.quantity}${product.application_unit}, Disponible: ${availableStock}${product.application_unit}`,
        action_required: "Transferir productos a bodega del técnico antes del servicio",
      })
    } else if (availableStock < expectedProduct.quantity * 1.5) {
      warnings.push({
        type: "warning",
        category: "inventory",
        message: `Stock bajo de ${product.name} en bodega del técnico`,
        severity: "medium",
        action_required: "Considerar recarga después del servicio",
      })
    }
  }

  return {
    success: true,
    data: {
      is_valid: blockers.length === 0,
      warnings,
      blockers,
    },
  }
}
