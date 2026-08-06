"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { calcularIVA, getUFValue } from "@/lib/uf"
import type { ServiceInvoice, CollectionSummary } from "@/types/service-invoices"

// Obtener todas las facturas de servicios
export async function getServiceInvoices() {
  const supabase = await createClient()

  const { data: invoices, error } = await supabase
    .from("service_invoices")
    .select(`
      *,
      client:clients(id, name, email, phone),
      location:client_locations(id, name, address),
      service_execution:service_executions(id, completed_at),
      scheduled_service:scheduled_services(id, service_date, service_types),
      payments:service_invoice_payments(*)
    `)
    .order("created_at", { ascending: false })

  if (error) {
    console.error("Error fetching service invoices:", error)
    return { success: false, error: error.message }
  }

  return { success: true, data: invoices as ServiceInvoice[] }
}

// Obtener una factura específica
export async function getServiceInvoice(invoiceId: string) {
  const supabase = await createClient()

  const { data: invoice, error } = await supabase
    .from("service_invoices")
    .select(`
      *,
      client:clients(id, name, email, phone, rut),
      location:client_locations(id, name, address),
      service_execution:service_executions(id, completed_at, work_description, observations),
      scheduled_service:scheduled_services(id, service_date, service_types),
      payments:service_invoice_payments(*)
    `)
    .eq("id", invoiceId)
    .single()

  if (error) {
    console.error("Error fetching service invoice:", error)
    return { success: false, error: error.message }
  }

  return { success: true, data: invoice as ServiceInvoice }
}

// Crear factura desde servicio completado
export async function createServiceInvoice(formData: FormData) {
  const supabase = await createClient()

  // Una factura puede cubrir varios servicios: es el caso del cliente con
  // varias sedes que pide un solo documento. Se acepta la forma plural y se
  // mantiene la singular para no romper los formularios existentes.
  const idsRaw = formData.get("service_execution_ids") as string | null
  const service_execution_ids: string[] = idsRaw
    ? JSON.parse(idsRaw)
    : [formData.get("service_execution_id") as string].filter(Boolean)

  if (service_execution_ids.length === 0) {
    return { success: false, error: "Debes seleccionar al menos un servicio" }
  }

  const invoice_number = formData.get("invoice_number") as string
  const invoice_date = formData.get("invoice_date") as string
  const due_date = formData.get("due_date") as string
  const currency = (formData.get("currency") as string) || "CLP"
  const notes = formData.get("notes") as string
  const internal_notes = formData.get("internal_notes") as string

  const subtotal = Number.parseFloat(formData.get("subtotal") as string)
  if (!Number.isFinite(subtotal) || subtotal < 0) {
    return { success: false, error: "El subtotal no es válido" }
  }

  // El IVA se recalcula en el servidor. Lo que llega del formulario es una
  // sugerencia: el navegador puede mandar cualquier monto.
  const tasaRaw = Number.parseFloat(formData.get("tax_rate") as string)
  const tasa = Number.isFinite(tasaRaw) ? tasaRaw / 100 : undefined
  const { tax_amount, total_amount } = calcularIVA(subtotal, tasa)

  // Monto por linea, opcional. Sin el, una factura de un solo servicio toma
  // el total y una de varios queda en 0 para que el usuario los complete.
  const amountsRaw = formData.get("item_amounts") as string | null
  const itemAmounts: Record<string, number> = amountsRaw ? JSON.parse(amountsRaw) : {}

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return { success: false, error: "Sesión no válida" }
  }

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id")
    .eq("id", user.id)
    .single()

  if (!profile?.company_id) {
    return { success: false, error: "Tu cuenta no está asociada a una empresa" }
  }

  const { data: executions, error: execError } = await supabase
    .from("service_executions")
    .select("id, scheduled_service_id, scheduled_services(client_id, location_id)")
    .in("id", service_execution_ids)

  if (execError || !executions || executions.length === 0) {
    return { success: false, error: "Servicio no encontrado" }
  }

  if (executions.length !== service_execution_ids.length) {
    return { success: false, error: "Alguno de los servicios seleccionados no existe" }
  }

  // Una factura es siempre a un solo cliente, aunque cubra varias sedes.
  const clientIds = new Set(executions.map((e) => (e.scheduled_services as any)?.client_id))
  if (clientIds.size > 1) {
    return { success: false, error: "Todos los servicios deben ser del mismo cliente" }
  }

  // En UF hay que congelar el valor del dia: si se recalculara despues, los
  // montos historicos cambiarian solos. Se acepta el que venga del formulario
  // y, si no viene, se consulta. Nunca se inventa uno.
  let uf_value: number | null = null
  if (currency === "UF") {
    const manual = Number.parseFloat(formData.get("uf_value") as string)
    if (Number.isFinite(manual) && manual > 0) {
      uf_value = manual
    } else {
      const uf = await getUFValue()
      if (!uf.ok) {
        return { success: false, error: `${uf.error}. Ingresa el valor de la UF manualmente.` }
      }
      uf_value = uf.value
    }
  }

  const { data: invoice, error } = await supabase
    .from("service_invoices")
    .insert({
      company_id: profile.company_id,
      client_id: (executions[0].scheduled_services as any).client_id,
      invoice_number,
      invoice_date,
      due_date,
      subtotal,
      tax_amount,
      total_amount,
      currency,
      uf_value,
      uf_date: currency === "UF" ? invoice_date : null,
      notes: notes || null,
      internal_notes: internal_notes || null,
      status: "pending",
    })
    .select()
    .single()

  if (error) {
    console.error("Error creating service invoice:", error)
    return { success: false, error: error.message }
  }

  const { error: itemsError } = await supabase.from("service_invoice_items").insert(
    executions.map((exec) => ({
      company_id: profile.company_id,
      invoice_id: invoice.id,
      service_execution_id: exec.id,
      scheduled_service_id: exec.scheduled_service_id,
      location_id: (exec.scheduled_services as any)?.location_id ?? null,
      amount: itemAmounts[exec.id] ?? (executions.length === 1 ? total_amount : 0),
    })),
  )

  if (itemsError) {
    // Sin lineas la factura no sirve para nada: se revierte para no dejar
    // una cabecera huerfana ocupando el folio, que es unico por empresa.
    await supabase.from("service_invoices").delete().eq("id", invoice.id)
    console.error("Error creating invoice items:", itemsError)
    return { success: false, error: itemsError.message }
  }

  revalidatePath("/dashboard/income")
  return { success: true, data: invoice }
}

// Registrar pago de factura
export async function recordInvoicePayment(formData: FormData) {
  const supabase = await createClient()

  const invoice_id = formData.get("invoice_id") as string
  const payment_date = formData.get("payment_date") as string
  const amount = Number.parseFloat(formData.get("amount") as string)
  const payment_method = formData.get("payment_method") as string
  const payment_reference = formData.get("payment_reference") as string
  const notes = formData.get("notes") as string

  // company_id es NOT NULL y ademas lo exige el WITH CHECK de la politica RLS.
  // Se toma de la factura para que el pago no pueda quedar en otra empresa.
  const { data: invoice, error: invoiceError } = await supabase
    .from("service_invoices")
    .select("company_id")
    .eq("id", invoice_id)
    .single()

  if (invoiceError || !invoice) {
    return { success: false, error: "Factura no encontrada" }
  }

  const { data: payment, error } = await supabase
    .from("service_invoice_payments")
    .insert({
      company_id: invoice.company_id,
      invoice_id,
      payment_date,
      amount,
      payment_method,
      payment_reference: payment_reference || null,
      notes: notes || null,
    })
    .select()
    .single()

  if (error) {
    console.error("Error recording payment:", error)
    return { success: false, error: error.message }
  }

  revalidatePath("/dashboard/income")
  return { success: true, data: payment }
}

// Obtener resumen de cobranza
export async function getCollectionSummary(): Promise<{ success: boolean; data?: CollectionSummary; error?: string }> {
  const supabase = await createClient()

  const { data: invoices, error } = await supabase.from("service_invoices").select("status, total_amount, days_overdue")

  if (error) {
    console.error("Error fetching collection summary:", error)
    return { success: false, error: error.message }
  }

  const summary: CollectionSummary = {
    total_invoices: invoices.length,
    total_amount: invoices.reduce((sum, inv) => sum + inv.total_amount, 0),
    pending_amount: invoices.filter((inv) => inv.status === "pending").reduce((sum, inv) => sum + inv.total_amount, 0),
    paid_amount: invoices.filter((inv) => inv.status === "paid").reduce((sum, inv) => sum + inv.total_amount, 0),
    overdue_amount: invoices.filter((inv) => inv.status === "overdue").reduce((sum, inv) => sum + inv.total_amount, 0),
    overdue_count: invoices.filter((inv) => inv.status === "overdue").length,
    overdue_1_7_days: invoices
      .filter((inv) => inv.days_overdue >= 1 && inv.days_overdue <= 7)
      .reduce((sum, inv) => sum + inv.total_amount, 0),
    overdue_8_15_days: invoices
      .filter((inv) => inv.days_overdue >= 8 && inv.days_overdue <= 15)
      .reduce((sum, inv) => sum + inv.total_amount, 0),
    overdue_16_30_days: invoices
      .filter((inv) => inv.days_overdue >= 16 && inv.days_overdue <= 30)
      .reduce((sum, inv) => sum + inv.total_amount, 0),
    overdue_30_plus_days: invoices
      .filter((inv) => inv.days_overdue > 30)
      .reduce((sum, inv) => sum + inv.total_amount, 0),
  }

  return { success: true, data: summary }
}

// Obtener facturas vencidas que necesitan recordatorio
export async function getInvoicesNeedingReminders() {
  const supabase = await createClient()

  const today = new Date().toISOString().split("T")[0]

  const { data: invoices, error } = await supabase
    .from("service_invoices")
    .select(`
      *,
      client:clients(id, name, email, phone),
      location:client_locations(id, name)
    `)
    .in("status", ["pending", "overdue"])
    .order("days_overdue", { ascending: false })

  if (error) {
    console.error("Error fetching invoices needing reminders:", error)
    return { success: false, error: error.message }
  }

  return { success: true, data: invoices as ServiceInvoice[] }
}

// Enviar recordatorio de pago (placeholder - integrar con email/WhatsApp)
export async function sendPaymentReminder(formData: FormData) {
  const supabase = await createClient()

  const invoice_id = formData.get("invoice_id") as string
  const reminder_type = (formData.get("reminder_type") as string) || "manual"
  const channel = formData.get("channel") as string
  const sent_to = formData.get("sent_to") as string
  const message_content = formData.get("message_content") as string

  const { data: reminderInvoice, error: reminderInvoiceError } = await supabase
    .from("service_invoices")
    .select("company_id")
    .eq("id", invoice_id)
    .single()

  if (reminderInvoiceError || !reminderInvoice) {
    return { success: false, error: "Factura no encontrada" }
  }

  const { data: reminder, error } = await supabase
    .from("service_invoice_reminders")
    .insert({
      company_id: reminderInvoice.company_id,
      invoice_id,
      reminder_type,
      channel,
      sent_to,
      message_content,
      status: "sent",
    })
    .select()
    .single()

  if (error) {
    console.error("Error sending reminder:", error)
    return { success: false, error: error.message }
  }

  revalidatePath("/dashboard/income")
  return { success: true, data: reminder }
}

// Cancelar factura
export async function cancelInvoice(invoiceId: string) {
  const supabase = await createClient()

  const { error } = await supabase
    .from("service_invoices")
    .update({ status: "cancelled", updated_at: new Date().toISOString() })
    .eq("id", invoiceId)

  if (error) {
    console.error("Error cancelling invoice:", error)
    return { success: false, error: error.message }
  }

  revalidatePath("/dashboard/income")
  return { success: true }
}
