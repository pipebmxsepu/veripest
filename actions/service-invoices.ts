"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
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

  const service_execution_id = formData.get("service_execution_id") as string
  const invoice_number = formData.get("invoice_number") as string
  const invoice_date = formData.get("invoice_date") as string
  const due_date = formData.get("due_date") as string
  const subtotal = Number.parseFloat(formData.get("subtotal") as string)
  const tax_amount = Number.parseFloat(formData.get("tax_amount") as string)
  const total_amount = Number.parseFloat(formData.get("total_amount") as string)
  const currency = (formData.get("currency") as string) || "CLP"
  const notes = formData.get("notes") as string
  const internal_notes = formData.get("internal_notes") as string

  // Obtener datos del servicio
  const { data: execution, error: execError } = await supabase
    .from("service_executions")
    .select("scheduled_service_id, scheduled_services(client_id, location_id)")
    .eq("id", service_execution_id)
    .single()

  if (execError || !execution) {
    return { success: false, error: "Servicio no encontrado" }
  }

  const scheduledService = execution.scheduled_services as any

  // Crear la factura
  const { data: invoice, error } = await supabase
    .from("service_invoices")
    .insert({
      service_execution_id,
      scheduled_service_id: execution.scheduled_service_id,
      client_id: scheduledService.client_id,
      location_id: scheduledService.location_id,
      invoice_number,
      invoice_date,
      due_date,
      subtotal,
      tax_amount,
      total_amount,
      currency,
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

  const { data: payment, error } = await supabase
    .from("service_invoice_payments")
    .insert({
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

  const { data: reminder, error } = await supabase
    .from("service_invoice_reminders")
    .insert({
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
