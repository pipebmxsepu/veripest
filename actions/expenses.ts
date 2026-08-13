"use server"

import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { revalidatePath } from "next/cache"

export async function getExpenses() {
  const supabase = await createClient()

  const { data: expenses, error } = await supabase
    .from("expenses")
    .select(`
      *,
      expense_categories!category_id (
        id,
        category_name,
        category_code,
        updates_inventory,
        expense_type
      ),
      suppliers (
        id,
        supplier_name,
        supplier_rut
      )
    `)
    .order("created_at", { ascending: false })

  if (error) {
    console.error("[v0] Error fetching expenses:", error)
    return []
  }

  console.log("[v0] Fetched expenses:", expenses?.length || 0)
  return expenses || []
}

export async function getExpenseCategories() {
  const supabase = await createClient()

  const { data: categories, error } = await supabase
    .from("expense_categories")
    .select("*")
    .eq("is_active", true)
    .order("category_name")

  if (error) {
    console.error("[v0] Error fetching expense categories:", error)
    return []
  }

  console.log("[v0] Fetched categories:", categories?.length || 0)
  return categories || []
}

export async function getSuppliers() {
  const supabase = await createClient()

  const { data: suppliers, error } = await supabase
    .from("suppliers")
    .select("*")
    .eq("is_active", true)
    .order("supplier_name")

  if (error) {
    console.error("[v0] Error fetching suppliers:", error)
    return []
  }

  return suppliers || []
}

export async function getIncompleteSuppliersCount() {
  const supabase = await createClient()

  const { count, error } = await supabase
    .from("suppliers")
    .select("*", { count: "exact", head: true })
    .eq("is_active", true)
    .eq("is_complete", false)

  if (error) {
    console.error("[v0] Error fetching incomplete suppliers count:", error)
    return 0
  }

  return count || 0
}

export async function createExpense(formData: FormData) {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return { success: false, message: "No autenticado" }
  }

  const { data: userData } = await supabase.from("user_profiles").select("company_id").eq("id", user.id).single()

  if (!userData) {
    return { success: false, message: "Usuario no encontrado" }
  }

  const categoryId = formData.get("category_id") as string
  const supplierId = formData.get("supplier_id") as string
  const newSupplierName = formData.get("new_supplier_name") as string
  const invoiceNumber = formData.get("invoice_number") as string
  const purchaseDate = formData.get("purchase_date") as string
  const dueDate = formData.get("due_date") as string
  const notes = formData.get("description") as string
  const totalAmount = Number.parseFloat(formData.get("total_amount") as string) || 0
  const isPaid = formData.get("is_paid") === "true"
  const paymentDate = formData.get("payment_date") as string
  const paymentMethod = formData.get("payment_method") as string
  const updateInventory = formData.get("update_inventory") === "true"
  const itemsJson = formData.get("items") as string
  const items = itemsJson ? JSON.parse(itemsJson) : []

  console.log("[v0] Creating expense with items count:", items.length)
  console.log("[v0] Items JSON received:", itemsJson)
  console.log("[v0] Parsed items:", JSON.stringify(items, null, 2))

  if (!categoryId) {
    return { success: false, message: "La categoría es requerida" }
  }

  let finalSupplierId: string | null = null

  // Only set finalSupplierId if it's a valid UUID (not "new" or empty)
  if (supplierId && supplierId !== "new" && supplierId.length > 10) {
    finalSupplierId = supplierId
  }

  if (newSupplierName) {
    const { data: newSupplier, error: supplierError } = await supabase
      .from("suppliers")
      .insert({
        company_id: userData.company_id,
        supplier_name: newSupplierName,
        is_complete: false,
      })
      .select()
      .single()

    if (supplierError) {
      console.error("[v0] Error creating supplier:", supplierError)
    } else {
      finalSupplierId = newSupplier.id
    }
  }

  // Get category info to check if it updates inventory
  const { data: category } = await supabase
    .from("expense_categories")
    .select("updates_inventory, category_code")
    .eq("id", categoryId)
    .single()

  const { data: expense, error: expenseError } = await supabase
    .from("expenses")
    .insert({
      company_id: userData.company_id,
      category_id: categoryId,
      supplier_id: finalSupplierId,
      invoice_number: invoiceNumber || null,
      invoice_date: purchaseDate || null,
      due_date: dueDate || null,
      total_amount: totalAmount,
      notes: notes || null,
      payment_status: isPaid ? "paid" : "pending",
      payment_date: isPaid && paymentDate ? paymentDate : null,
      payment_method: isPaid && paymentMethod ? paymentMethod : null,
      created_by: user.id,
    })
    .select()
    .single()

  if (expenseError) {
    console.error("[v0] Error creating expense:", expenseError)
    return { success: false, message: expenseError.message }
  }

  console.log("[v0] Expense created with ID:", expense.id)

  // Create expense items
  if (items.length > 0) {
    const expenseItems = items.map((item: any) => {
      const mappedItem = {
        expense_id: expense.id,
        product_id: item.product_id || null,
        item_description: item.product_name || item.description || item.item_description || "Item",
        purchase_unit: item.purchase_unit || null,
        content_per_unit: Number(item.content_per_unit) || null,
        quantity: Number(item.quantity_purchased) || Number(item.quantity) || 0,
        quantity_purchased: Number(item.quantity_purchased) || null,
        unit_price: Number(item.unit_price) || 0,
        subtotal: Number(item.subtotal) || Number(item.total_price) || 0,
        total_to_inventory: Number(item.total_to_inventory) || 0,
        storage_unit: item.storage_unit || null,
      }
      console.log("[v0] Mapped expense item:", mappedItem)
      return mappedItem
    })

    console.log("[v0] Inserting expense items:", JSON.stringify(expenseItems, null, 2))

    const { data: insertedItems, error: itemsError } = await supabase
      .from("expense_items")
      .insert(expenseItems)
      .select()

    if (itemsError) {
      console.error("[v0] Error creating expense items:", itemsError)
      // Return error so user knows items weren't saved
      return {
        success: true,
        message: "Gasto creado pero hubo un error al guardar los items: " + itemsError.message,
        data: expense,
      }
    }

    console.log("[v0] Expense items inserted successfully:", insertedItems?.length || 0, "items")

    // Update inventory if category is configured for it
    if (category?.updates_inventory && updateInventory) {
      for (const item of items) {
        if (item.product_id && item.total_to_inventory > 0) {
          // Get current product stock and cost
          const { data: product } = await supabase
            .from("inventory_products")
            .select("id, main_warehouse_stock, average_cost_per_unit, minimum_stock")
            .eq("id", item.product_id)
            .single()

          if (product) {
            const currentStock = product.main_warehouse_stock || 0
            const quantity = Number(item.total_to_inventory)
            const newStock = currentStock + quantity
            const unitPrice = item.unit_price || 0

            // Calculate weighted average cost
            const currentTotalValue = currentStock * (product.average_cost_per_unit || 0)
            const newTotalValue = currentTotalValue + quantity * unitPrice
            const newAverageCost = newStock > 0 ? newTotalValue / newStock : unitPrice

            // Update product stock, cost and alerts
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
              console.error("[v0] Error updating inventory:", updateError)
            } else {
              // Register inventory movement with full data
              await supabase.from("inventory_movements").insert({
                company_id: userData.company_id,
                product_id: item.product_id,
                movement_type: "purchase",
                quantity: quantity,
                unit_cost: unitPrice,
                reference_type: "expense",
                reference_id: expense.id,
                stock_after: newStock,
                performed_by: user.id,
                notes: `Compra registrada - Factura: ${invoiceNumber}`,
              })
            }
          }
        }
      }
    }
  } else {
    console.log("[v0] No items to insert")
  }

  revalidatePath("/dashboard/expenses")
  revalidatePath("/dashboard/inventory")
  return { success: true, message: "Gasto registrado exitosamente", data: expense }
}

export async function getExpenseById(expenseId: string) {
  const supabase = await createClient()

  const { data: expense, error } = await supabase
    .from("expenses")
    .select(`
      *,
      expense_categories!category_id (
        id,
        category_name,
        category_code,
        updates_inventory,
        expense_type
      ),
      suppliers (
        id,
        supplier_name,
        supplier_rut
      )
    `)
    .eq("id", expenseId)
    .single()

  if (error) {
    console.error("[v0] Error fetching expense:", error)
    return null
  }

  // Get expense items
  const items = await getExpenseItems(expenseId)

  return { ...expense, items }
}

export async function getExpenseItems(expenseId: string) {
  const supabase = await createClient()

  const { data: items, error } = await supabase
    .from("expense_items")
    .select(`
      *,
      inventory_products:product_id (
        id,
        name
      )
    `)
    .eq("expense_id", expenseId)
    .order("created_at")

  if (error) {
    console.error("[v0] Error fetching expense items:", error)
    return []
  }

  return items || []
}

export async function getSupplierStats(supplierId: string) {
  const supabase = await createClient()

  const { data: expenses, error } = await supabase
    .from("expenses")
    .select("total_amount, payment_status, invoice_date")
    .eq("supplier_id", supplierId)

  if (error) {
    console.error("[v0] Error fetching supplier stats:", error)
    return {
      totalPurchases: 0,
      totalAmount: 0,
      pendingAmount: 0,
      lastPurchase: null,
    }
  }

  const totalAmount = expenses?.reduce((sum, e) => sum + (e.total_amount || 0), 0) || 0
  const pendingAmount =
    expenses?.filter((e) => e.payment_status === "pending").reduce((sum, e) => sum + (e.total_amount || 0), 0) || 0
  const lastPurchase =
    expenses?.length > 0
      ? expenses.sort((a, b) => new Date(b.invoice_date || 0).getTime() - new Date(a.invoice_date || 0).getTime())[0]
          ?.invoice_date
      : null

  return {
    totalPurchases: expenses?.length || 0,
    totalAmount,
    pendingAmount,
    lastPurchase,
  }
}

export async function getSupplierHistory(supplierId: string) {
  const supabase = await createClient()

  const { data: expenses, error } = await supabase
    .from("expenses")
    .select(`
      *,
      expense_categories!category_id (category_name)
    `)
    .eq("supplier_id", supplierId)
    .order("invoice_date", { ascending: false })

  if (error) {
    console.error("[v0] Error fetching supplier history:", error)
    return []
  }

  return expenses || []
}

export async function deleteSupplier(supplierId: string) {
  const supabase = await createClient()

  // Check if supplier is in use
  const { data: expensesWithSupplier } = await supabase
    .from("expenses")
    .select("id")
    .eq("supplier_id", supplierId)
    .limit(1)

  if (expensesWithSupplier && expensesWithSupplier.length > 0) {
    // Deactivate instead of delete
    const { error } = await supabase
      .from("suppliers")
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq("id", supplierId)

    if (error) {
      console.error("[v0] Error deactivating supplier:", error)
      return { success: false, message: error.message }
    }

    revalidatePath("/dashboard/expenses")
    return { success: true, message: "Proveedor desactivado (tiene gastos asociados)" }
  }

  const { error } = await supabase.from("suppliers").delete().eq("id", supplierId)

  if (error) {
    console.error("[v0] Error deleting supplier:", error)
    return { success: false, message: error.message }
  }

  revalidatePath("/dashboard/expenses")
  return { success: true, message: "Proveedor eliminado exitosamente" }
}

export async function updateSupplier(
  supplierId: string,
  formData: {
    supplier_name: string
    supplier_rut?: string
    contact_person?: string
    contact_phone?: string
    contact_email?: string
    address?: string
    city?: string
    payment_terms?: string
    notes?: string
  },
) {
  const supabase = await createClient()

  const isComplete = !!(formData.supplier_rut || formData.contact_phone || formData.contact_email)

  const { data, error } = await supabase
    .from("suppliers")
    .update({
      supplier_name: formData.supplier_name,
      supplier_rut: formData.supplier_rut || null,
      contact_person: formData.contact_person || null,
      contact_phone: formData.contact_phone || null,
      contact_email: formData.contact_email || null,
      address: formData.address || null,
      city: formData.city || null,
      payment_terms: formData.payment_terms || null,
      notes: formData.notes || null,
      is_complete: isComplete,
      updated_at: new Date().toISOString(),
    })
    .eq("id", supplierId)
    .select()
    .single()

  if (error) {
    console.error("[v0] Error updating supplier:", error)
    return { success: false, message: error.message }
  }

  revalidatePath("/dashboard/expenses")
  return { success: true, message: "Proveedor actualizado exitosamente", data }
}

export async function createSupplier(formData: {
  supplier_name: string
  supplier_rut?: string
  contact_person?: string
  contact_phone?: string
  contact_email?: string
  address?: string
  city?: string
  region?: string
  payment_terms?: string
  notes?: string
}) {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error("No autenticado")

  const { data: userData } = await supabase.from("user_profiles").select("company_id").eq("id", user.id).single()

  if (!userData) throw new Error("Usuario no encontrado")

  const isComplete = !!(formData.supplier_rut || formData.contact_phone || formData.contact_email)

  const { data, error } = await supabase
    .from("suppliers")
    .insert({
      company_id: userData.company_id,
      supplier_name: formData.supplier_name,
      supplier_rut: formData.supplier_rut,
      contact_person: formData.contact_person,
      contact_phone: formData.contact_phone,
      contact_email: formData.contact_email,
      address: formData.address,
      city: formData.city,
      payment_terms: formData.payment_terms,
      notes: formData.notes,
      is_complete: isComplete,
    })
    .select()
    .single()

  if (error) {
    console.error("[v0] Error creating supplier:", error)
    throw new Error(error.message)
  }

  revalidatePath("/dashboard/expenses")
  return data
}

export async function createExpenseCategory(formData: {
  name: string
  code: string
  updates_inventory: boolean
  expense_type: "direct" | "indirect"
}) {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return { success: false, message: "No autenticado" }
  }

  const { data: userData } = await supabase.from("user_profiles").select("company_id").eq("id", user.id).single()

  if (!userData) {
    return { success: false, message: "Usuario no encontrado" }
  }

  const { data, error } = await supabase
    .from("expense_categories")
    .insert({
      company_id: userData.company_id,
      category_name: formData.name,
      category_code: formData.code,
      updates_inventory: formData.updates_inventory,
      expense_type: formData.expense_type,
    })
    .select()
    .single()

  if (error) {
    console.error("[v0] Error creating category:", error)
    return { success: false, message: error.message }
  }

  revalidatePath("/dashboard/expenses")
  return { success: true, message: "Categoría creada exitosamente", data }
}

export async function updateExpenseCategory(
  categoryId: string,
  formData: {
    name: string
    code: string
    updates_inventory: boolean
    expense_type: "direct" | "indirect"
  },
) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("expense_categories")
    .update({
      category_name: formData.name,
      category_code: formData.code,
      updates_inventory: formData.updates_inventory,
      expense_type: formData.expense_type,
      updated_at: new Date().toISOString(),
    })
    .eq("id", categoryId)
    .select()
    .single()

  if (error) {
    console.error("[v0] Error updating category:", error)
    return { success: false, message: error.message }
  }

  revalidatePath("/dashboard/expenses")
  return { success: true, message: "Categoría actualizada exitosamente", data }
}

export async function deleteExpenseCategory(categoryId: string) {
  const supabase = await createClient()

  // Check if category is in use
  const { data: expensesWithCategory } = await supabase
    .from("expenses")
    .select("id")
    .eq("category_id", categoryId)
    .limit(1)

  if (expensesWithCategory && expensesWithCategory.length > 0) {
    return {
      success: false,
      message: "No se puede eliminar una categoría que tiene gastos asociados. Desactívala en su lugar.",
    }
  }

  const { error } = await supabase.from("expense_categories").delete().eq("id", categoryId)

  if (error) {
    console.error("[v0] Error deleting category:", error)
    return { success: false, message: error.message }
  }

  revalidatePath("/dashboard/expenses")
  return { success: true, message: "Categoría eliminada exitosamente" }
}

export async function updateExpense(expenseId: string, formData: FormData) {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return { success: false, message: "No autenticado" }
  }

  const { data: userData } = await supabase.from("user_profiles").select("company_id").eq("id", user.id).single()

  if (!userData) {
    return { success: false, message: "Usuario no encontrado" }
  }

  // Get current expense to compare inventory changes
  const currentExpense = await getExpenseById(expenseId)
  if (!currentExpense) {
    return { success: false, message: "Gasto no encontrado" }
  }

  const categoryId = formData.get("category_id") as string
  const supplierId = formData.get("supplier_id") as string
  const newSupplierName = formData.get("new_supplier_name") as string
  const invoiceNumber = formData.get("invoice_number") as string
  const purchaseDate = formData.get("purchase_date") as string
  const dueDate = formData.get("due_date") as string
  const notes = formData.get("description") as string
  const totalAmount = Number.parseFloat(formData.get("total_amount") as string) || 0
  const isPaid = formData.get("is_paid") === "true"
  const paymentDate = formData.get("payment_date") as string
  const updateInventory = formData.get("update_inventory") === "true"
  const itemsJson = formData.get("items") as string
  const newItems = itemsJson ? JSON.parse(itemsJson) : []

  if (!categoryId) {
    return { success: false, message: "La categoría es requerida" }
  }

  let finalSupplierId: string | null = null

  if (supplierId && supplierId !== "new" && supplierId.length > 10) {
    finalSupplierId = supplierId
  }

  if (newSupplierName) {
    const { data: newSupplier, error: supplierError } = await supabase
      .from("suppliers")
      .insert({
        company_id: userData.company_id,
        supplier_name: newSupplierName,
        is_complete: false,
      })
      .select()
      .single()

    if (!supplierError && newSupplier) {
      finalSupplierId = newSupplier.id
    }
  }

  // Get category info
  const { data: category } = await supabase
    .from("expense_categories")
    .select("updates_inventory")
    .eq("id", categoryId)
    .single()

  const oldCategoryUpdatesInventory = currentExpense.expense_categories?.updates_inventory
  const newCategoryUpdatesInventory = category?.updates_inventory

  // Revert old inventory if category was updating inventory
  if (oldCategoryUpdatesInventory && currentExpense.items?.length > 0) {
    for (const item of currentExpense.items) {
      if (item.product_id && item.total_to_inventory > 0) {
        const { data: product } = await supabase
          .from("inventory_products")
          .select("id, main_warehouse_stock, average_cost_per_unit, minimum_stock")
          .eq("id", item.product_id)
          .single()

        if (product) {
          const currentStock = product.main_warehouse_stock || 0
          const quantity = Number(item.total_to_inventory)
          const revertedStock = Math.max(0, currentStock - quantity)

          // Recalculate average cost on revert
          const currentTotalValue = currentStock * (product.average_cost_per_unit || 0)
          const revertedTotalValue = revertedStock > 0
            ? Math.max(0, currentTotalValue - quantity * (item.unit_price || 0))
            : 0
          const newAverageCost = revertedStock > 0 ? revertedTotalValue / revertedStock : 0

          await supabase
            .from("inventory_products")
            .update({
              main_warehouse_stock: revertedStock,
              average_cost_per_unit: newAverageCost,
              low_stock_alert: revertedStock <= (product.minimum_stock || 0),
              requires_reorder: revertedStock <= (product.minimum_stock || 0),
              updated_at: new Date().toISOString(),
            })
            .eq("id", item.product_id)

          // Register reversal movement
          await supabase.from("inventory_movements").insert({
            company_id: userData.company_id,
            product_id: item.product_id,
            movement_type: "adjustment",
            quantity: -quantity,
            unit_cost: item.unit_price || 0,
            reference_type: "expense_edit",
            reference_id: expenseId,
            stock_after: revertedStock,
            performed_by: user.id,
            notes: `Reversión por edición de gasto - Factura: ${currentExpense.invoice_number}`,
          })
        }
      }
    }
  }

  // Update the expense record
  const { data: expense, error: expenseError } = await supabase
    .from("expenses")
    .update({
      category_id: categoryId,
      supplier_id: finalSupplierId,
      invoice_number: invoiceNumber || null,
      invoice_date: purchaseDate || null,
      due_date: dueDate || null,
      total_amount: totalAmount,
      notes: notes || null,
      payment_status: isPaid ? "paid" : "pending",
      payment_date: isPaid && paymentDate ? paymentDate : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", expenseId)
    .select()
    .single()

  if (expenseError) {
    console.error("[v0] Error updating expense:", expenseError)
    return { success: false, message: expenseError.message }
  }

  // Delete old expense items
  await supabase.from("expense_items").delete().eq("expense_id", expenseId)

  // Create new expense items
  if (newItems.length > 0) {
    const expenseItems = newItems.map((item: any) => ({
      expense_id: expenseId,
      product_id: item.product_id || null,
      item_description: item.product_name || item.description || item.item_description || "Item",
      purchase_unit: item.purchase_unit || null,
      content_per_unit: Number(item.content_per_unit) || null,
      quantity: Number(item.quantity_purchased) || Number(item.quantity) || 0,
      unit_price: Number(item.unit_price) || 0,
      subtotal: Number(item.subtotal) || Number(item.total_price) || 0,
      total_to_inventory: Number(item.total_to_inventory) || 0,
      storage_unit: item.storage_unit || null,
    }))

    await supabase.from("expense_items").insert(expenseItems)

    // Apply new inventory if category updates inventory
    if (newCategoryUpdatesInventory && updateInventory) {
      for (const item of newItems) {
        if (item.product_id && item.total_to_inventory > 0) {
          const { data: product } = await supabase
            .from("inventory_products")
            .select("id, main_warehouse_stock, average_cost_per_unit, minimum_stock")
            .eq("id", item.product_id)
            .single()

          if (product) {
            const currentStock = product.main_warehouse_stock || 0
            const quantity = Number(item.total_to_inventory)
            const newStock = currentStock + quantity
            const unitPrice = Number(item.unit_price) || 0

            // Calculate weighted average cost
            const currentTotalValue = currentStock * (product.average_cost_per_unit || 0)
            const newTotalValue = currentTotalValue + quantity * unitPrice
            const newAverageCost = newStock > 0 ? newTotalValue / newStock : unitPrice

            await supabase
              .from("inventory_products")
              .update({
                main_warehouse_stock: newStock,
                average_cost_per_unit: newAverageCost,
                low_stock_alert: newStock <= (product.minimum_stock || 0),
                requires_reorder: newStock <= (product.minimum_stock || 0),
                updated_at: new Date().toISOString(),
              })
              .eq("id", item.product_id)

            // Register new movement
            await supabase.from("inventory_movements").insert({
              company_id: userData.company_id,
              product_id: item.product_id,
              movement_type: "purchase",
              quantity: quantity,
              unit_cost: unitPrice,
              reference_type: "expense",
              reference_id: expenseId,
              stock_after: newStock,
              performed_by: user.id,
              notes: `Compra actualizada - Factura: ${invoiceNumber}`,
            })
          }
        }
      }
    }
  }

  revalidatePath("/dashboard/expenses")
  revalidatePath("/dashboard/inventory")
  return { success: true, message: "Gasto actualizado exitosamente", data: expense }
}

export async function deleteExpense(expenseId: string) {
  const supabase = await createClient()
  const adminClient = await createAdminClient()

  console.log("[v0] Deleting expense:", expenseId)

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    console.log("[v0] Delete failed: Not authenticated")
    return { success: false, message: "No autenticado" }
  }

  const { data: userData } = await supabase.from("user_profiles").select("company_id").eq("id", user.id).single()

  // Get expense with items to revert inventory
  console.log("[v0] Fetching expense by ID...")
  const expense = await getExpenseById(expenseId)
  console.log("[v0] Expense found:", expense ? "yes" : "no")

  if (!expense) {
    console.log("[v0] Delete failed: Expense not found")
    return { success: false, message: "Gasto no encontrado" }
  }

  console.log(
    "[v0] Verifying permissions - expense company:",
    expense.company_id,
    "user company:",
    userData?.company_id,
  )
  if (expense.company_id !== userData?.company_id) {
    console.log("[v0] Delete failed: Permission denied")
    return { success: false, message: "No tienes permiso para eliminar este gasto" }
  }

  if (!adminClient) {
    console.log("[v0] Delete failed: Admin client not available")
    return { success: false, message: "Error de configuración del servidor. Contacta al administrador." }
  }

  // Revert inventory if category updates inventory
  if (expense.expense_categories?.updates_inventory && expense.items?.length > 0) {
    console.log("[v0] Reverting inventory for", expense.items.length, "items")
    for (const item of expense.items) {
      if (item.product_id && item.total_to_inventory > 0) {
        const { data: product } = await adminClient
          .from("inventory_products")
          .select("id, main_warehouse_stock, average_cost_per_unit, minimum_stock")
          .eq("id", item.product_id)
          .single()

        if (product) {
          const currentStock = product.main_warehouse_stock || 0
          const quantity = Number(item.total_to_inventory)
          const revertedStock = Math.max(0, currentStock - quantity)

          // Recalculate average cost on revert
          const currentTotalValue = currentStock * (product.average_cost_per_unit || 0)
          const revertedTotalValue = revertedStock > 0
            ? Math.max(0, currentTotalValue - quantity * (item.unit_price || 0))
            : 0
          const newAverageCost = revertedStock > 0 ? revertedTotalValue / revertedStock : 0

          console.log(
            "[v0] Reverting stock for product",
            item.product_id,
            "from",
            currentStock,
            "to",
            revertedStock,
          )
          await adminClient
            .from("inventory_products")
            .update({
              main_warehouse_stock: revertedStock,
              average_cost_per_unit: newAverageCost,
              low_stock_alert: revertedStock <= (product.minimum_stock || 0),
              requires_reorder: revertedStock <= (product.minimum_stock || 0),
              updated_at: new Date().toISOString(),
            })
            .eq("id", item.product_id)

          // Register reversal movement
          await adminClient.from("inventory_movements").insert({
            company_id: userData?.company_id,
            product_id: item.product_id,
            movement_type: "adjustment",
            quantity: -quantity,
            unit_cost: item.unit_price || 0,
            reference_type: "expense_delete",
            reference_id: expenseId,
            stock_after: revertedStock,
            performed_by: user.id,
            notes: `Eliminación de gasto - Factura: ${expense.invoice_number}`,
          })
        }
      }
    }
  }

  console.log("[v0] Deleting expense items...")
  const { error: itemsError } = await adminClient.from("expense_items").delete().eq("expense_id", expenseId)
  if (itemsError) {
    console.log("[v0] Error deleting expense items:", itemsError)
    return { success: false, message: `Error al eliminar items: ${itemsError.message}` }
  }

  console.log("[v0] Deleting expense record with admin client...")
  const { error } = await adminClient.from("expenses").delete().eq("id", expenseId)

  console.log("[v0] Delete result - error:", error)

  if (error) {
    console.error("[v0] Error deleting expense:", error)
    return { success: false, message: error.message }
  }

  // Verify deletion
  const { data: checkExpense } = await adminClient.from("expenses").select("id").eq("id", expenseId).single()

  if (checkExpense) {
    console.log("[v0] Delete failed: Expense still exists after delete")
    return { success: false, message: "No se pudo eliminar el gasto." }
  }

  console.log("[v0] Expense deleted successfully and verified")
  revalidatePath("/dashboard/expenses")
  revalidatePath("/dashboard/inventory")
  return { success: true, message: "Gasto eliminado exitosamente" }
}

export async function registerExpensePayment(
  expenseId: string,
  paymentData: {
    payment_date: string
    payment_method: string
    payment_reference?: string
    payment_receipt_url?: string | null
  },
) {
  return updateExpensePayment(expenseId, {
    payment_date: paymentData.payment_date,
    payment_method: paymentData.payment_method,
    payment_reference: paymentData.payment_reference,
    payment_receipt_url: paymentData.payment_receipt_url ?? undefined,
  })
}

export async function updateExpensePayment(
  expenseId: string,
  paymentData: {
    payment_date: string
    payment_method: string
    payment_reference?: string
    payment_receipt_url?: string
  },
) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("expenses")
    .update({
      payment_status: "paid",
      payment_date: paymentData.payment_date,
      payment_method: paymentData.payment_method,
      payment_reference: paymentData.payment_reference || null,
      payment_receipt_url: paymentData.payment_receipt_url || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", expenseId)
    .select()
    .single()

  if (error) {
    console.error("[v0] Error updating expense payment:", error)
    throw new Error(error.message)
  }

  revalidatePath("/dashboard/expenses")
  return data
}

export async function getUpcomingPayments() {
  const supabase = await createClient()

  const today = new Date()
  const sevenDaysFromNow = new Date()
  sevenDaysFromNow.setDate(today.getDate() + 7)

  const { data: upcomingPayments, error } = await supabase
    .from("expenses")
    .select(`
      *,
      suppliers (supplier_name),
      expense_categories (category_name)
    `)
    .eq("payment_status", "pending")
    .not("due_date", "is", null)
    .lte("due_date", sevenDaysFromNow.toISOString().split("T")[0])
    .order("due_date")

  if (error) {
    console.error("[v0] Error fetching upcoming payments:", error)
    throw new Error(error.message)
  }

  return upcomingPayments
}
