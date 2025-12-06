"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

export async function getExpenses() {
  const supabase = await createClient()

  const { data: expenses, error } = await supabase
    .from("expenses")
    .select(`
      *,
      expense_categories (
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
      ),
      expense_items (
        id,
        product_id,
        item_description,
        quantity,
        unit_price,
        subtotal,
        products (
          id,
          name
        )
      )
    `)
    .order("invoice_date", { ascending: false })

  if (error) {
    console.error("[v0] Error fetching expenses:", error)
    return []
  }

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
    throw new Error(error.message)
  }

  return suppliers
}

export async function createExpense(formData: {
  expense_category_id: string
  supplier_id?: string
  invoice_number: string
  invoice_date: string
  due_date?: string
  total_amount: number
  description?: string
  notes?: string
  items: Array<{
    product_id?: string
    item_description: string
    quantity: number
    unit_price: number
    subtotal: number
  }>
  invoice_document_url?: string
}) {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error("No autenticado")

  const { data: userData } = await supabase.from("user_profiles").select("company_id").eq("id", user.id).single()

  if (!userData) throw new Error("Usuario no encontrado")

  const { data: category } = await supabase
    .from("expense_categories")
    .select("updates_inventory, category_code")
    .eq("id", formData.expense_category_id)
    .single()

  const { data: expense, error: expenseError } = await supabase
    .from("expenses")
    .insert({
      company_id: userData.company_id,
      category_id: formData.expense_category_id,
      supplier_id: formData.supplier_id || null,
      invoice_number: formData.invoice_number,
      invoice_date: formData.invoice_date,
      due_date: formData.due_date || null,
      total_amount: formData.total_amount,
      payment_status: "pending",
      notes: formData.notes || null,
      invoice_document_url: formData.invoice_document_url || null,
      created_by: user.id,
    })
    .select()
    .single()

  if (expenseError) {
    console.error("[v0] Error creating expense:", expenseError)
    throw new Error(expenseError.message)
  }

  // Crear los items del gasto
  if (formData.items.length > 0) {
    const { error: itemsError } = await supabase.from("expense_items").insert(
      formData.items.map((item) => ({
        expense_id: expense.id,
        product_id: item.product_id || null,
        item_description: item.item_description,
        quantity: item.quantity,
        unit_price: item.unit_price,
        subtotal: item.subtotal,
      })),
    )

    if (itemsError) {
      console.error("[v0] Error creating expense items:", itemsError)
      throw new Error(itemsError.message)
    }

    if (category?.updates_inventory) {
      for (const item of formData.items) {
        if (item.product_id) {
          const { data: product } = await supabase
            .from("products")
            .select("current_stock, unit_cost")
            .eq("id", item.product_id)
            .single()

          if (product) {
            const { error: updateError } = await supabase
              .from("products")
              .update({
                current_stock: product.current_stock + item.quantity,
                unit_cost: item.unit_price,
                updated_at: new Date().toISOString(),
              })
              .eq("id", item.product_id)

            if (updateError) {
              console.error("[v0] Error updating inventory:", updateError)
            }
          }
        }
      }
    }
  }

  revalidatePath("/dashboard/expenses")
  return expense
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
