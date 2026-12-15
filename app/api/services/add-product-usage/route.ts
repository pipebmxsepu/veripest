import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const body = await request.json()

    const { execution_id, product_id, quantity, unit, material_type, device_type_name, operation_id } = body

    if (operation_id != null && (typeof operation_id !== "string" || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(operation_id))) {
      return NextResponse.json({ success: false, error: "Identificador de operación inválido" }, { status: 400 })
    }

    if (!execution_id || !product_id || !Number.isFinite(Number(quantity)) || Number(quantity) <= 0) {
      return NextResponse.json(
        { success: false, error: "execution_id, product_id y quantity son requeridos" },
        { status: 400 },
      )
    }

    // Look up technician's active warehouse
    const { data: execution } = await supabase
      .from("service_executions")
      .select("technician_id")
      .eq("id", execution_id)
      .single()

    const technicianId = execution?.technician_id

    if (!technicianId) {
      return NextResponse.json(
        { success: false, error: "No se encontró técnico para esta ejecución" },
        { status: 400 },
      )
    }

    const { data: warehouse } = await supabase
      .from("technician_warehouses")
      .select("id")
      .eq("technician_id", technicianId)
      .eq("is_active", true)
      .single()

    if (!warehouse) {
      return NextResponse.json(
        { success: false, error: "No se encontró bodega activa para el técnico" },
        { status: 400 },
      )
    }

    // Check current stock to detect deficit
    const { data: stockRow } = await supabase
      .from("technician_warehouse_stock")
      .select("current_stock")
      .eq("warehouse_id", warehouse.id)
      .eq("product_id", product_id)
      .maybeSingle()

    const currentStock = stockRow?.current_stock ?? 0
    const hasDeficit = quantity > currentStock

    // Insert with warehouse_id — the DB trigger handles stock deduction
    const usage = {
      service_execution_id: execution_id,
      product_id,
      warehouse_id: warehouse.id,
      quantity_used: quantity,
      quantity_unit: unit || "unidades",
      application_method: material_type || "manual",
      target_pest: device_type_name || null,
      stock_deficit: hasDeficit,
    }
    const table = supabase.from("service_product_usage")
    const { error } = await (operation_id
      ? table.upsert({ ...usage, id: operation_id }, { onConflict: "id", ignoreDuplicates: true })
      : table.insert(usage))

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 400 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error adding product usage:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
