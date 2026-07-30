import { createClient } from "@/lib/supabase/server"

export interface AuditLog {
  action: string
  entity_type: string
  entity_id: string
  user_id?: string
  user_email?: string
  company_id?: string
  details?: Record<string, any>
}

export async function logAuditEvent(log: AuditLog) {
  try {
    const supabase = await createClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()

    // Insertar en tabla audit_log si existe, si no silenciar
    const { error } = await supabase.from("audit_log").insert({
      action: log.action,
      entity_type: log.entity_type,
      entity_id: log.entity_id,
      user_id: log.user_id || user?.id || null,
      user_email: log.user_email || user?.email || null,
      company_id: log.company_id || null,
      details: log.details || {},
      created_at: new Date().toISOString(),
    })

    if (error && error.code !== "42P01") {
      // 42P01 = table doesn't exist — silenciar
      console.error("[audit] Error logging event:", error.message)
    }
  } catch {
    // Nunca fallar por audit
  }
}

// Helpers predefinidos
export async function auditCompanyCreated(companyId: string, name: string) {
  await logAuditEvent({
    action: "company.created",
    entity_type: "company",
    entity_id: companyId,
    details: { name },
  })
}

export async function auditCompanyDeleted(companyId: string, name: string) {
  await logAuditEvent({
    action: "company.deleted",
    entity_type: "company",
    entity_id: companyId,
    details: { name },
  })
}

export async function auditUserCreated(userId: string, email: string, role: string, companyId?: string) {
  await logAuditEvent({
    action: "user.created",
    entity_type: "user",
    entity_id: userId,
    company_id: companyId,
    details: { email, role },
  })
}

export async function auditUserDeleted(userId: string, email: string) {
  await logAuditEvent({
    action: "user.deleted",
    entity_type: "user",
    entity_id: userId,
    details: { email },
  })
}

export async function auditInvoiceCreated(invoiceId: string, companyId: string, amount: number) {
  await logAuditEvent({
    action: "invoice.created",
    entity_type: "invoice",
    entity_id: invoiceId,
    company_id: companyId,
    details: { amount },
  })
}

export async function auditInvoicePaid(invoiceId: string, companyId: string, amount: number) {
  await logAuditEvent({
    action: "invoice.paid",
    entity_type: "invoice",
    entity_id: invoiceId,
    company_id: companyId,
    details: { amount },
  })
}

export async function auditSubscriptionActivated(subscriptionId: string, companyId: string, planName: string) {
  await logAuditEvent({
    action: "subscription.activated",
    entity_type: "subscription",
    entity_id: subscriptionId,
    company_id: companyId,
    details: { planName },
  })
}

export async function auditSubscriptionCancelled(subscriptionId: string, companyId: string) {
  await logAuditEvent({
    action: "subscription.cancelled",
    entity_type: "subscription",
    entity_id: subscriptionId,
    company_id: companyId,
  })
}

export async function auditPlanCreated(planId: string, name: string) {
  await logAuditEvent({
    action: "plan.created",
    entity_type: "plan",
    entity_id: planId,
    details: { name },
  })
}

export async function auditPlanDeleted(planId: string, name: string) {
  await logAuditEvent({
    action: "plan.deleted",
    entity_type: "plan",
    entity_id: planId,
    details: { name },
  })
}

export async function auditTicketCreated(ticketId: string, companyId: string, subject: string) {
  await logAuditEvent({
    action: "ticket.created",
    entity_type: "ticket",
    entity_id: ticketId,
    company_id: companyId,
    details: { subject },
  })
}

export async function auditTicketResolved(ticketId: string) {
  await logAuditEvent({
    action: "ticket.resolved",
    entity_type: "ticket",
    entity_id: ticketId,
  })
}
