"use server"

import { createClient } from "@/lib/supabase/server"

export async function getServiceExecutionsWithPaymentStatus() {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("service_executions")
    .select(`
      *,
      scheduled_services!inner (
        id,
        service_price,
        additional_costs,
        scheduled_date,
        clients!inner (
          id,
          client_name,
          contact_email,
          client_rut
        ),
        client_locations!inner (
          id,
          location_name,
          address
        )
      )
    `)
    .eq("execution_status", "validated")
    .order("completed_at", { ascending: false })

  return { data, error }
}

export async function registerPayment(formData: FormData) {
  const supabase = await createClient()

  try {
    const executionId = formData.get("execution_id") as string
    const paymentMethod = formData.get("payment_method") as string
    const amount = formData.get("amount") as string
    const paymentDate = formData.get("payment_date") as string
    const reference = formData.get("reference") as string
    const notes = formData.get("notes") as string
    const proofFile = formData.get("proof_file") as File | null
    const invoiceFile = formData.get("invoice_file") as File | null

    let proofUrl = null
    let invoiceUrl = null

    // Upload proof file if provided
    if (proofFile && proofFile.size > 0) {
      const fileName = `payment-proof-${executionId}-${Date.now()}.${proofFile.name.split(".").pop()}`
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from("documents")
        .upload(fileName, proofFile)

      if (uploadError) throw uploadError

      const {
        data: { publicUrl },
      } = supabase.storage.from("documents").getPublicUrl(fileName)

      proofUrl = publicUrl
    }

    // Upload invoice file if provided
    if (invoiceFile && invoiceFile.size > 0) {
      const fileName = `invoice-${executionId}-${Date.now()}.pdf`
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from("documents")
        .upload(fileName, invoiceFile)

      if (uploadError) throw uploadError

      const {
        data: { publicUrl },
      } = supabase.storage.from("documents").getPublicUrl(fileName)

      invoiceUrl = publicUrl
    }

    // Update service execution with payment info
    const { error: updateError } = await supabase
      .from("service_executions")
      .update({
        payment_status: "paid",
        payment_date: paymentDate,
        payment_method: paymentMethod,
        payment_reference: reference,
        payment_proof_url: proofUrl,
        invoice_url: invoiceUrl,
        payment_notes: notes,
      })
      .eq("id", executionId)

    if (updateError) throw updateError

    return { success: true }
  } catch (error: any) {
    console.error("[v0] Error registering payment:", error)
    return { success: false, error: error.message }
  }
}

export async function sendPaymentReminder(data: {
  execution_id: string
  client_email: string
  message: string
}) {
  // This would integrate with an email service like Resend or SendGrid
  // For now, return success simulation

  console.log("[v0] Sending payment reminder:", data)

  // Simulate email sending delay
  await new Promise((resolve) => setTimeout(resolve, 1000))

  return { success: true }
}
