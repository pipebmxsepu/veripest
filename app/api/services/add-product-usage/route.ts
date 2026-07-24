import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const body = await request.json()

    const { execution_id, product_id, quantity, unit, material_type, device_type_name } = body

    if (!execution_id || !product_id || !quantity) {
      return NextResponse.json(
        { success: false, error: "execution_id, product_id y quantity son requeridos" },
        { status: 400 },
      )
    }

    const { error } = await supabase.from("service_product_usage").insert({
      service_execution_id: execution_id,
      product_id,
      quantity_used: quantity,
      quantity_unit: unit || "unidades",
      application_method: material_type || "manual",
      target_pest: device_type_name || null,
    })

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 400 })
    }

    // Deduct from technician warehouse stock
    try {
      const { data: execution } = await supabase
        .from("service_executions")
        .select("executed_by, scheduled_services(assigned_technician_id)")
        .eq("id", execution_id)
        .single()

      const technicianId = execution?.scheduled_services?.assigned_technician_id || execution?.executed_by

      if (technicianId) {
        const { data: warehouse } = await supabase
          .from("technician_warehouses")
          .select("id")
          .eq("technician_id", technicianId)
          .eq("is_active", true)
          .single()

        if (warehouse) {
          const { data: stock } = await supabase
            .from("technician_warehouse_stock")
            .select("id, current_stock")
            .eq("warehouse_id", warehouse.id)
            .eq("product_id", product_id)
            .single()

          if (stock && stock.current_stock >= quantity) {
            await supabase
              .from("technician_warehouse_stock")
              .update({ current_stock: stock.current_stock - quantity })
              .eq("id", stock.id)
          }
        }
      }
    } catch (_) {
      // Stock deduction is best-effort; don't fail the usage record
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error adding product usage:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
