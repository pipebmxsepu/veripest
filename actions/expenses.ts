"use server"

import { createClient } from "@/lib/supabase/server"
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
  const description = formData.get("description") as string
  const subtotal = Number.parseFloat(formData.get("subtotal") as string) || 0
  const taxAmount = Number.parseFloat(formData.get("tax_amount") as string) || 0
  const totalAmount = Number.parseFloat(formData.get("total_amount") as string) || 0
  const isPaid = formData.get("is_paid") === "true"
  const paymentDate = formData.get("payment_date") as string
  const updateInventory = formData.get("update_inventory") === "true"
  const itemsJson = formData.get("items") as string
  const items = itemsJson ? JSON.parse(itemsJson) : []

  console.log("[v0] Creating expense with categoryId:", categoryId)
  console.log("[v0] Items:", items)

  if (!categoryId) {
    return { success: false, message: "La categoría es requerida" }
  }

  // Create supplier if new supplier name is provided
  let finalSupplierId = supplierId || null
  if (newSupplierName && !supplierId) {
    const { data: newSupplier, error: supplierError } = await supabase
      .from("suppliers")
      .insert({
        company_id: userData.company_id,
        supplier_name: newSupplierName,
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

  // Create the expense
  const { data: expense, error: expenseError } = await supabase
    .from("expenses")
    .insert({
      company_id: userData.company_id,
      category_id: categoryId,
      supplier_id: finalSupplierId,
      invoice_number: invoiceNumber,
      purchase_date: purchaseDate || null,
      due_date: dueDate || null,
      subtotal: subtotal,
      tax_amount: taxAmount,
      total_amount: totalAmount,
      description: description || null,
      payment_status: isPaid ? "paid" : "pending",
      payment_date: isPaid && paymentDate ? paymentDate : null,
      created_by: user.id,
    })
    .select()
    .single()

  if (expenseError) {
    console.error("[v0] Error creating expense:", expenseError)
    return { success: false, message: expenseError.message }
  }

  // Create expense items
  if (items.length > 0) {
    const expenseItems = items.map((item: any) => ({
      expense_id: expense.id,
      product_id: item.product_id || null,
      description: item.description || item.item_description || "Item",
      purchase_unit: item.purchase_unit || null,
      content_per_unit: item.content_per_unit || null,
      quantity: item.quantity || 0,
      unit_price: item.unit_price || 0,
      subtotal: item.subtotal || item.total_price || 0,
      total_to_inventory: item.total_to_inventory || 0,
    }))

    const { error: itemsError } = await supabase.from("expense_items").insert(expenseItems)

    if (itemsError) {
      console.error("[v0] Error creating expense items:", itemsError)
      // Don't fail the whole operation, expense was created
    }

    // Update inventory if category is configured for it
    if (category?.updates_inventory && updateInventory) {
      for (const item of items) {
        if (item.product_id && item.total_to_inventory > 0) {
          // Get current product stock
          const { data: product } = await supabase
            .from("inventory_products")
            .select("id, current_stock")
            .eq("id", item.product_id)
            .single()

          if (product) {
            // Update product stock
            const newStock = (product.current_stock || 0) + item.total_to_inventory
            const { error: updateError } = await supabase
              .from("inventory_products")
              .update({
                current_stock: newStock,
                updated_at: new Date().toISOString(),
              })
              .eq("id", item.product_id)

            if (updateError) {
              console.error("[v0] Error updating inventory:", updateError)
            } else {
              // Register inventory movement
              await supabase.from("inventory_movements").insert({
                company_id: userData.company_id,
                product_id: item.product_id,
                movement_type: "purchase",
                quantity: item.total_to_inventory,
                reference_type: "expense",
                reference_id: expense.id,
                notes: `Compra registrada - Factura: ${invoiceNumber}`,
                created_by: user.id,
              })
            }
          }
        }
      }
    }
  }

  revalidatePath("/dashboard/expenses")
  revalidatePath("/dashboard/inventory")
  return { success: true, message: "Gasto registrado exitosamente", data: expense }
}

export async function updateExpensePayment(
  expenseId: string,
  paymentData: {
    payment_date: string
    payment_method: string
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

export async function registerExpensePayment(
  expenseId: string,
  paymentData: {
    payment_date: string
    payment_method: string
    amount_paid: number
    payment_reference?: string
  },
) {
  return updateExpensePayment(expenseId, {
    payment_date: paymentData.payment_date,
    payment_method: paymentData.payment_method,
  })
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
