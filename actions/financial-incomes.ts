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

// ─── Upload a file to the invoices bucket and return its public URL ───────────
async function uploadToStorage(
  supabase: Awaited<ReturnType<typeof createClient>>,
  file: File,
  folder: string,
): Promise<string | null> {
  const ext = file.name.split(".").pop() ?? "pdf"
  const timestamp = Date.now()
  const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 60)
  const filePath = `service-payments/${folder}/${timestamp}_${safe}`

  const { error } = await supabase.storage.from("invoices").upload(filePath, file, {
    cacheControl: "3600",
    upsert: false,
  })

  if (error) {
    console.error("[v0] Storage upload error:", error.message)
    return null
  }

  const { data } = supabase.storage.from("invoices").getPublicUrl(filePath)
  return data.publicUrl
}

// ─── Create income record for a completed service ─────────────────────────────
export async function createServiceIncome(
  payload: CreateIncomePayload,
  files?: { invoiceFile?: File | null; receiptFile?: File | null },
) {
  const supabase = await createClient()

  const { data: userData } = await supabase.auth.getUser()

  // Upload files if provided
  let invoiceUrl = payload.invoice_url ?? null
  let receiptUrl = payload.receipt_url ?? null

  if (files?.invoiceFile && files.invoiceFile.size > 0) {
    invoiceUrl = await uploadToStorage(supabase, files.invoiceFile, "documents")
  }
  if (files?.receiptFile && files.receiptFile.size > 0) {
    receiptUrl = await uploadToStorage(supabase, files.receiptFile, "receipts")
  }

  const { data, error } = await supabase
    .from("financial_incomes")
    .insert({
      work_order_id: payload.work_order_id,
      client_id: payload.client_id,
      amount: payload.amount,
      document_type: payload.document_type,
      invoice_number: payload.invoice_number || null,
      invoice_url: invoiceUrl,
      due_date: payload.due_date || null,
      payment_status: payload.payment_status,
      payment_method: payload.payment_method || null,
      payment_date: payload.payment_status === "paid" ? (payload.payment_date || new Date().toISOString().split("T")[0]) : null,
      description: payload.payment_reference
        ? JSON.stringify({ payment_reference: payload.payment_reference, receipt_url: receiptUrl })
        : (receiptUrl ? JSON.stringify({ receipt_url: receiptUrl }) : null),
      created_by: userData.user?.id || null,
    })
    .select("id")
    .single()

  if (error) return { success: false, error: error.message }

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
  files?: { invoiceFile?: File | null; receiptFile?: File | null },
) {
  const supabase = await createClient()

  // Upload new files if provided
  if (files?.invoiceFile && files.invoiceFile.size > 0) {
    const url = await uploadToStorage(supabase, files.invoiceFile, "documents")
    if (url) fields.invoice_url = url
  }
  if (files?.receiptFile && files.receiptFile.size > 0) {
    const url = await uploadToStorage(supabase, files.receiptFile, "receipts")
    if (url) fields.receipt_url = url
  }

  const descUpdate: Record<string, unknown> = {}
  if (fields.payment_reference || fields.receipt_url) {
    descUpdate.description = JSON.stringify({
      payment_reference: fields.payment_reference,
      receipt_url: fields.receipt_url,
    })
  }

  const { error } = await supabase
    .from("financial_incomes")
    .update({ ...fields, ...descUpdate })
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
