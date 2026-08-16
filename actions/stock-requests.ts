"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import type { StockRequest, StockRequestStatus } from "@/types/operational"
import { createWarehouseTransfer } from "@/actions/inventory"
import { notifyCompanyAdmins } from "@/actions/notifications"

// =====================================================
// TÉCNICO: Crear solicitud de stock
// =====================================================

export async function createStockRequest(data: {
  product_id: string
  quantity_requested: number
  reason?: string
}): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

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
  if (profile.role !== "technician") return { success: false, error: "Solo los técnicos pueden solicitar stock" }

  const [{ error }, { data: technician }, { data: product }] = await Promise.all([
    supabase.from("stock_requests").insert({
      company_id: profile.company_id,
      technician_id: user.id,
      product_id: data.product_id,
      quantity_requested: data.quantity_requested,
      reason: data.reason || null,
      status: "pending",
    }),
    supabase.from("user_profiles").select("full_name").eq("id", user.id).single(),
    supabase.from("inventory_products").select("name").eq("id", data.product_id).single(),
  ])

  if (error) return { success: false, error: error.message }

  await notifyCompanyAdmins(profile.company_id, {
    type: "stock_request_created",
    title: "Nueva solicitud de stock",
    body: `${technician?.full_name || "Técnico"} solicitó ${data.quantity_requested} × ${product?.name || "producto"}`,
    link: "/dashboard/inventory?tab=requests",
  })

  revalidatePath("/tecnico/stock")
  revalidatePath("/dashboard/inventory")
  return { success: true }
}

// =====================================================
// TÉCNICO: Ver sus propias solicitudes
// =====================================================

export async function getMyStockRequests(): Promise<StockRequest[]> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return []

  const { data, error } = await supabase
    .from("stock_requests")
    .select(`
      *,
      product:inventory_products(id, name, storage_unit, brand),
      reviewed_by_user:user_profiles!reviewed_by(id, full_name)
    `)
    .eq("technician_id", user.id)
    .order("created_at", { ascending: false })

  if (error) {
    console.error("Error fetching stock requests:", error)
    return []
  }

  return data || []
}

// =====================================================
// TÉCNICO: Ver su stock actual en bodega propia
// =====================================================

export async function getMyWarehouseStock(): Promise<{
  warehouse: { id: string; warehouse_name: string } | null
  stock: Array<{
    id: string
    current_stock: number
    product: { id: string; name: string; storage_unit: string; brand?: string; minimum_stock: number }
  }>
}> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { warehouse: null, stock: [] }

  // Obtener bodega del técnico
  const { data: warehouse } = await supabase
    .from("technician_warehouses")
    .select("id, warehouse_name")
    .eq("technician_id", user.id)
    .eq("is_active", true)
    .single()

  if (!warehouse) return { warehouse: null, stock: [] }

  // Obtener stock de esa bodega
  const { data: stock, error } = await supabase
    .from("technician_warehouse_stock")
    .select(`
      id,
      current_stock,
      product:inventory_products(id, name, storage_unit, brand, minimum_stock)
    `)
    .eq("warehouse_id", warehouse.id)
    .gt("current_stock", 0)
    .order("current_stock", { ascending: false })

  if (error) {
    console.error("Error fetching warehouse stock:", error)
    return { warehouse, stock: [] }
  }

  return { warehouse, stock: (stock as any[]) || [] }
}

// =====================================================
// TÉCNICO: Contar solicitudes pendientes/rechazadas
// (para badge en el sidebar)
// =====================================================

export async function getMyStockRequestsBadge(): Promise<{
  pending: number
  rejected: number
}> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { pending: 0, rejected: 0 }

  const { data } = await supabase
    .from("stock_requests")
    .select("status")
    .eq("technician_id", user.id)
    .in("status", ["pending", "rejected"])

  const counts = (data || []).reduce(
    (acc, r) => {
      acc[r.status as "pending" | "rejected"] = (acc[r.status as "pending" | "rejected"] || 0) + 1
      return acc
    },
    { pending: 0, rejected: 0 },
  )

  return counts
}

// =====================================================
// ADMIN: Ver todas las solicitudes de la empresa
// =====================================================

export async function getCompanyStockRequests(
  status?: StockRequestStatus,
): Promise<StockRequest[]> {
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

  if (!["company_admin", "global_admin"].includes(profile.role)) return []

  let query = supabase
    .from("stock_requests")
    .select(`
      *,
      product:inventory_products(id, name, storage_unit, brand, main_warehouse_stock),
      technician:user_profiles!technician_id(id, full_name),
      reviewed_by_user:user_profiles!reviewed_by(id, full_name)
    `)
    .order("created_at", { ascending: false })

  // global_admin can see all requests; company_admin only sees their own company
  if (profile.role === "company_admin" && profile.company_id) {
    query = query.eq("company_id", profile.company_id)
  }

  if (status) {
    query = query.eq("status", status)
  }

  const { data, error } = await query

  if (error) {
    console.error("Error fetching company stock requests:", error)
    return []
  }

  return data || []
}

// =====================================================
// ADMIN: Contar solicitudes pendientes
// (para badge en sidebar del admin)
// =====================================================

export async function getPendingStockRequestsCount(): Promise<number> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return 0

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id, role")
    .eq("id", user.id)
    .single()

  if (!profile?.company_id) return 0
  if (!["company_admin", "global_admin"].includes(profile.role)) return 0

  const { count } = await supabase
    .from("stock_requests")
    .select("id", { count: "exact", head: true })
    .eq("company_id", profile.company_id)
    .eq("status", "pending")

  return count || 0
}

// =====================================================
// ADMIN: Aprobar o rechazar solicitud
// Al aprobar: se genera automáticamente la transferencia
// =====================================================

export async function reviewStockRequest(
  requestId: string,
  action: "approved" | "rejected",
  adminNotes?: string,
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { success: false, error: "No autenticado" }

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id, role")
    .eq("id", user.id)
    .single()

  if (!["company_admin", "global_admin"].includes(profile?.role || "")) {
    return { success: false, error: "Sin permisos para revisar solicitudes" }
  }

  // Obtener la solicitud para validar stock y obtener datos
  const { data: request, error: fetchError } = await supabase
    .from("stock_requests")
    .select("*, product:inventory_products(main_warehouse_stock)")
    .eq("id", requestId)
    .single()

  if (fetchError || !request) return { success: false, error: "Solicitud no encontrada" }
  if (request.status !== "pending") return { success: false, error: "La solicitud ya fue procesada" }

  if (action === "approved") {
    const mainStock = (request.product as any)?.main_warehouse_stock || 0
    if (mainStock < request.quantity_requested) {
      return {
        success: false,
        error: `Stock insuficiente. Disponible: ${mainStock} ${request.product ? (request.product as any).storage_unit || "" : ""}`,
      }
    }
  }

  // "Reclamar" la solicitud de forma atomica ANTES de tocar stock -- el
  // check de arriba (status !== "pending") es un SELECT separado del
  // UPDATE final, dejando una ventana de carrera: dos aprobaciones
  // concurrentes (doble click, reintento de red) podian pasar ambas esa
  // validacion y ejecutar la transferencia dos veces, descontando el doble
  // del stock del almacen principal aunque la solicitud solo quedara
  // "approved" una vez. Al condicionar este UPDATE a status="pending" y
  // revisar cuantas filas afecto, solo una de las llamadas concurrentes
  // puede ganar la carrera.
  const { data: claimed, error: claimError } = await supabase
    .from("stock_requests")
    .update({
      status: action,
      admin_notes: adminNotes || null,
      reviewed_by: user.id,
      reviewed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", requestId)
    .eq("status", "pending")
    .select()
    .single()

  if (claimError || !claimed) {
    return { success: false, error: "La solicitud ya fue procesada" }
  }

  // Si se aprueba: ejecutar la transferencia. Si falla, revertir el estado
  // para que la solicitud vuelva a quedar pendiente y se pueda reintentar.
  if (action === "approved") {
    const { data: warehouse } = await supabase
      .from("technician_warehouses")
      .select("id")
      .eq("technician_id", request.technician_id)
      .eq("is_active", true)
      .single()

    if (!warehouse) {
      await supabase.from("stock_requests").update({ status: "pending" }).eq("id", requestId)
      return { success: false, error: "No se encontró la bodega del técnico" }
    }

    const transferResult = await createWarehouseTransfer({
      product_id: request.product_id,
      transfer_type: "main_to_technician",
      to_warehouse_id: warehouse.id,
      quantity: request.quantity_requested,
      reason: `Solicitud aprobada: ${request.reason || "Sin motivo especificado"}`,
    })

    if (!transferResult.success) {
      await supabase.from("stock_requests").update({ status: "pending" }).eq("id", requestId)
      return { success: false, error: transferResult.error }
    }
  }

  revalidatePath("/dashboard/inventory")
  revalidatePath("/tecnico/stock")
  return { success: true }
}
