"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { MAX_SERVICE_PDF_BYTES, SERVICE_DOCUMENT_BUCKET, serviceDocumentLink } from "@/lib/service-document-file"

export interface CreateIncomePayload {
  work_order_id: string
  client_id: string
  amount: number
  document_type: "factura" | "boleta" | "none"
  tax_exempt?: boolean
  invoice_number?: string
  invoice_url?: string
  issued_on?: string | null
  due_date?: string
  payment_status: "pending" | "paid" | "partial"
  amount_paid?: number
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
    console.error("Storage upload error:", error.message)
    return null
  }

  const { data } = supabase.storage.from("invoices").getPublicUrl(filePath)
  return data.publicUrl
}

async function storeInvoicePdf(
  supabase: Awaited<ReturnType<typeof createClient>>,
  file: File,
  companyId: string,
  workOrderId: string | null,
) {
  if (file.size > MAX_SERVICE_PDF_BYTES || await file.slice(0, 5).text() !== "%PDF-") return null
  if (workOrderId) {
    const { data: execution } = await supabase.from("service_executions").select("id,scheduled_services!inner(company_id)")
      .eq("scheduled_service_id", workOrderId).eq("scheduled_services.company_id", companyId)
      .order("created_at", { ascending: false }).limit(1).maybeSingle()
    if (execution) {
      const path = `${companyId}/${execution.id}/${crypto.randomUUID()}.pdf`
      const { error } = await supabase.storage.from(SERVICE_DOCUMENT_BUCKET)
        .upload(path, file, { contentType: "application/pdf", upsert: false, cacheControl: "0" })
      return error ? null : { url: serviceDocumentLink(execution.id, "invoice"), path }
    }
  }
  const url = await uploadToStorage(supabase, file, "documents")
  return url ? { url, path: null } : null
}

// ─── Create income record for a completed service ─────────────────────────────
// Accepts a FormData so that File objects can be passed from client to server action
export async function createServiceIncome(formData: FormData) {
  console.log("[v0] createServiceIncome called")
  const supabase = await createClient()

  const { data: userData } = await supabase.auth.getUser()
  console.log("[v0] user id:", userData.user?.id ?? "NOT FOUND")
  if (!userData.user) return { success: false, error: "No autenticado" }

  // Get the company_id from the user's profile — required by financial_incomes
  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id")
    .eq("id", userData.user.id)
    .single()

  console.log("[v0] profile company_id:", profile?.company_id ?? "NOT FOUND")
  if (!profile?.company_id) return { success: false, error: "No se encontró la empresa del usuario" }

  // Extract scalar fields from FormData
  const work_order_id    = formData.get("work_order_id") as string | null
  const client_id        = formData.get("client_id") as string | null
  const amount           = Number(formData.get("amount"))
  const document_type    = formData.get("document_type") as string
  const tax_exempt       = formData.get("tax_exempt") === "true"
  console.log("[v0] payload — client_id:", client_id, "amount:", amount, "work_order_id:", work_order_id)
  const invoice_number   = formData.get("invoice_number") as string | null
  const issued_on        = document_type === "none" ? null : formData.get("issued_on")?.toString() || null
  const due_date         = formData.get("due_date") as string | null
  // Sin documento tributario todavia no hay ingreso confirmado que registrar
  // como pagado -- se fuerza pendiente sin importar lo que llegue del cliente.
  const payment_status   = document_type === "none" ? "pending" : (formData.get("payment_status") as string)
  const payment_method   = formData.get("payment_method") as string | null
  const payment_date     = formData.get("payment_date") as string | null
  const payment_reference = formData.get("payment_reference") as string | null
  const description      = formData.get("description") as string | null
  const amountPaidRaw    = formData.get("amount_paid") as string | null

  if (!client_id) return { success: false, error: "client_id es requerido" }
  if (!amount || isNaN(amount)) return { success: false, error: "Monto inválido" }

  const amountPaid =
    payment_status === "paid" ? amount
    : payment_status === "partial" ? Math.min(Number(amountPaidRaw) || 0, amount)
    : 0
  if (payment_status === "partial" && amountPaid <= 0) {
    return { success: false, error: "Ingresa el monto abonado para un pago parcial" }
  }

  if (invoice_number && document_type !== "none") {
    const { data: dup } = await supabase
      .from("financial_incomes")
      .select("id")
      .eq("company_id", profile.company_id)
      .eq("document_type", document_type)
      .eq("invoice_number", invoice_number)
      .maybeSingle()
    if (dup) {
      return { success: false, error: `Ya existe una ${document_type} con el folio "${invoice_number}" registrada en otro servicio.` }
    }
  }

  // Upload files if provided
  let invoiceDocument: Awaited<ReturnType<typeof storeInvoicePdf>> = null
  let receiptUrl: string | null = null

  const invoiceFile = formData.get("invoiceFile") as File | null
  const receiptFile = formData.get("receiptFile") as File | null

  if (invoiceFile && invoiceFile.size > 0) {
    invoiceDocument = await storeInvoicePdf(supabase, invoiceFile, profile.company_id, work_order_id)
    if (!invoiceDocument) return { success: false, error: "No se pudo guardar el PDF de la factura." }
  }
  if (receiptFile && receiptFile.size > 0) {
    receiptUrl = await uploadToStorage(supabase, receiptFile, "receipts")
    if (!receiptUrl) return { success: false, error: "No se pudo guardar el comprobante." }
  }

  const { data, error } = await supabase
    .from("financial_incomes")
    .insert({
      company_id:        profile.company_id,
      work_order_id:     work_order_id || null,
      client_id,
      amount,
      amount_paid:       amountPaid,
      document_type:     document_type || null,
      tax_exempt,
      invoice_number:    invoice_number || null,
      invoice_url:       invoiceDocument?.url ?? null,
      invoice_object_path: invoiceDocument?.path ?? null,
      issued_on,
      due_date:          due_date || null,
      payment_status:    payment_status || "pending",
      payment_method:    payment_method || null,
      payment_date:      payment_status === "paid" || payment_status === "partial" ? (payment_date || new Date().toISOString().split("T")[0]) : null,
      payment_reference: payment_reference || null,
      receipt_url:       receiptUrl,
      description:       description || null,
      created_by:        userData.user.id,
    })
    .select("id")
    .single()

  console.log("[v0] insert result — error:", error?.message ?? "none", "data:", data?.id ?? "no id")
  if (error) return { success: false, error: error.message }

  revalidatePath("/dashboard/services")
  revalidatePath("/dashboard/income")
  revalidatePath("/dashboard/income/portfolio")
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
    amount_paid: number
    payment_method: string
    payment_date: string
    payment_reference: string
    receipt_url: string
    invoice_url: string
    invoice_number: string
    amount: number
    issued_on: string | null
    due_date: string
    document_type: string
    tax_exempt: boolean
  }>,
  files?: { invoiceFile?: File | null; receiptFile?: File | null },
) {
  const supabase = await createClient()

  // Sin documento tributario no hay ingreso confirmado que pueda quedar "pagado".
  if (fields.document_type === "none") {
    fields.payment_status = "pending"
    fields.issued_on = null
  }

  if (fields.invoice_number && fields.document_type && fields.document_type !== "none") {
    const { data: current } = await supabase
      .from("financial_incomes")
      .select("company_id")
      .eq("id", incomeId)
      .single()

    if (current) {
      const { data: dup } = await supabase
        .from("financial_incomes")
        .select("id")
        .eq("company_id", current.company_id)
        .eq("document_type", fields.document_type)
        .eq("invoice_number", fields.invoice_number)
        .neq("id", incomeId)
        .maybeSingle()
      if (dup) {
        return { success: false, error: `Ya existe una ${fields.document_type} con el folio "${fields.invoice_number}" registrada en otro servicio.` }
      }
    }
  }

  let invoiceDocument: Awaited<ReturnType<typeof storeInvoicePdf>> = null
  if (files?.invoiceFile && files.invoiceFile.size > 0) {
    const { data: income } = await supabase.from("financial_incomes")
      .select("company_id,work_order_id").eq("id", incomeId).maybeSingle()
    if (!income) return { success: false, error: "No se encontró el registro." }
    invoiceDocument = await storeInvoicePdf(supabase, files.invoiceFile, income.company_id, income.work_order_id)
    if (!invoiceDocument) return { success: false, error: "No se pudo guardar el PDF de la factura." }
  }
  if (files?.receiptFile && files.receiptFile.size > 0) {
    const url = await uploadToStorage(supabase, files.receiptFile, "receipts")
    if (!url) return { success: false, error: "No se pudo guardar el comprobante." }
    fields.receipt_url = url
  }

  const { error } = await supabase
    .from("financial_incomes")
    .update({
      ...fields,
      ...(invoiceDocument ? { invoice_url: invoiceDocument.url, invoice_object_path: invoiceDocument.path } : {}),
    })
    .eq("id", incomeId)

  if (error) return { success: false, error: error.message }

  revalidatePath("/dashboard/services")
  revalidatePath("/dashboard/income")
  revalidatePath("/dashboard/income/portfolio")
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
