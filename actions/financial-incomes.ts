"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"

export interface CreateIncomePayload {
  work_order_id: string
  client_id: string
  amount: number
  document_type: "factura" | "boleta" | "none"
  invoice_number?: string
  invoice_url?: string
  due_date?: string
  payment_status: "pending" | "paid"
  payment_method?: string
  payment_date?: string
  payment_reference?: string
  receipt_url?: string
  description?: string
}

// ─── Create income record for a completed service ─────────────────────────────
export async function createServiceIncome(payload: CreateIncomePayload) {
  const supabase = await createClient()

  const { data: userData } = await supabase.auth.getUser()

  const { data, error } = await supabase
    .from("financial_incomes")
    .insert({
      work_order_id: payload.work_order_id,
      client_id: payload.client_id,
      amount: payload.amount,
      document_type: payload.document_type,
      invoice_number: payload.invoice_number || null,
      invoice_url: payload.invoice_url || null,
      due_date: payload.due_date || null,
      payment_status: payload.payment_status,
      payment_method: payload.payment_method || null,
      payment_date: payload.payment_status === "paid" ? (payload.payment_date || new Date().toISOString().split("T")[0]) : null,
      description: payload.description || null,
      created_by: userData.user?.id || null,
    })
    .select("id")
    .single()

  if (error) return { success: false, error: error.message }

  // Store payment_reference and receipt_url in description as JSON fallback
  // until the ALTER TABLE columns are confirmed in the DB
  if (payload.payment_reference || payload.receipt_url) {
    const extra = JSON.stringify({
      payment_reference: payload.payment_reference,
      receipt_url: payload.receipt_url,
    })
    await supabase
      .from("financial_incomes")
      .update({ description: extra })
      .eq("id", data.id)
  }

  revalidatePath("/dashboard/services")
  revalidatePath("/dashboard/ingresos")
  return { success: true, data }
}

// ─── Fetch income record linked to a work order ───────────────────────────────
export async function getServiceIncome(workOrderId: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("financial_incomes")
    .select("*")
    .eq("work_order_id", workOrderId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) return { success: false, error: error.message, data: null }
  return { success: true, data }
}

// ─── Update existing income (e.g. mark as paid later) ────────────────────────
export async function updateServiceIncome(
  incomeId: string,
  fields: Partial<{
    payment_status: string
    payment_method: string
    payment_date: string
    payment_reference: string
    receipt_url: string
    invoice_url: string
    invoice_number: string
    amount: number
    due_date: string
    document_type: string
  }>,
) {
  const supabase = await createClient()

  // Persist payment_reference / receipt_url in description as JSON
  let descUpdate: Record<string, unknown> = {}
  if (fields.payment_reference || fields.receipt_url) {
    descUpdate = {
      description: JSON.stringify({
        payment_reference: fields.payment_reference,
        receipt_url: fields.receipt_url,
      }),
    }
  }

  const { error } = await supabase
    .from("financial_incomes")
    .update({
      ...fields,
      ...descUpdate,
    })
    .eq("id", incomeId)

  if (error) return { success: false, error: error.message }

  revalidatePath("/dashboard/services")
  revalidatePath("/dashboard/ingresos")
  return { success: true }
}

// ─── Fetch available payment methods ─────────────────────────────────────────
export async function getPaymentMethods() {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("payment_methods")
    .select("id, name, code, description")
    .eq("is_active", true)
    .order("sort_order")

  if (error) return { success: false, data: [] }
  return { success: true, data: data || [] }
}
