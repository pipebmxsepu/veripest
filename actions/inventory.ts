"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

export async function getInventoryProducts() {
  const supabase = await createClient()

  const { data: products, error } = await supabase
    .from("inventory")
    .select("*")
    .eq("is_active", true)
    .order("product_name")

  if (error) {
    console.error("Error fetching inventory:", error)
    throw new Error("Error al cargar el inventario")
  }

  return products
}

export async function updateInventoryFromExpense(
  items: Array<{
    product_id: string
    quantity: number
    unit_price: number
  }>,
) {
  const supabase = await createClient()

  for (const item of items) {
    // Get current inventory
    const { data: product, error: fetchError } = await supabase
      .from("inventory")
      .select("*")
      .eq("id", item.product_id)
      .single()

    if (fetchError) {
      console.error("Error fetching product:", fetchError)
      continue
    }

    // Update inventory with new quantities and price
    const { error: updateError } = await supabase
      .from("inventory")
      .update({
        quantity_available: (product.quantity_available || 0) + item.quantity,
        unit_cost: item.unit_price,
        updated_at: new Date().toISOString(),
      })
      .eq("id", item.product_id)

    if (updateError) {
      console.error("Error updating inventory:", updateError)
    }
  }

  revalidatePath("/dashboard/inventory")
}
