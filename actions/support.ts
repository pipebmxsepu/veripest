"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import type {
  SupportTicket,
  CreateSupportTicketData,
  UpdateSupportTicketData,
  SupportFilters,
  SupportMetrics,
} from "@/types/support"

// ADMIN: Contar tickets de soporte abiertos de la empresa
// (para badge en sidebar del admin -- mismo patron que
// getPendingStockRequestsCount en actions/stock-requests.ts). Se apoya en
// las RLS de support_tickets (acotadas por company_id) para no necesitar
// filtrar manualmente por empresa.
export async function getPendingSupportTicketsCount(): Promise<number> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return 0

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id, role")
    .eq("id", user.id)
    .single()

  if (!profile?.company_id) return 0
  if (!["company_admin", "global_admin"].includes(profile.role)) return 0

  const { count } = await supabase
    .from("support_tickets")
    .select("id", { count: "exact", head: true })
    .eq("company_id", profile.company_id)
    .in("status", ["open", "in_progress"])

  return count || 0
}

export async function getSupportTickets(filters?: SupportFilters): Promise<SupportTicket[]> {
  const supabase = await createClient()

  try {
    // Verificar autenticación
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError) {
      console.error("Error de autenticación:", authError)
      return []
    }

    if (!user) {
      console.error("Usuario no autenticado")
      return []
    }

    // Primero, intentar una consulta simple sin JOINs
    const { data: simpleTickets, error: simpleError } = await supabase
      .from("support_tickets")
      .select("*")
      .order("created_at", { ascending: false })

    if (simpleError) {
      console.error("Error en consulta simple:", simpleError)
      return []
    }

    if (!simpleTickets || simpleTickets.length === 0) {
      return []
    }

    // Si la consulta simple funciona, intentar con JOINs
    let query = supabase
      .from("support_tickets")
      .select(`
        *,
        support_ticket_responses (
          id,
          message,
          author_name,
          author_email,
          response_type,
          created_at,
          attachments
        ),
        support_attachments (
          id,
          file_name,
          file_size,
          mime_type,
          file_path,
          created_at
        )
      `)
      .order("created_at", { ascending: false })

    // Aplicar filtros solo si están definidos
    if (filters?.search && filters.search.trim()) {
      const searchTerm = filters.search.trim()
      query = query.or(
        `subject.ilike.%${searchTerm}%,description.ilike.%${searchTerm}%,user_name.ilike.%${searchTerm}%,user_email.ilike.%${searchTerm}%,ticket_number.ilike.%${searchTerm}%`,
      )
    }

    if (filters?.status && filters.status !== "all") {
      query = query.eq("status", filters.status)
    }

    if (filters?.priority && filters.priority !== "all") {
      query = query.eq("priority", filters.priority)
    }

    if (filters?.category && filters.category !== "all") {
      query = query.eq("category", filters.category)
    }

    if (filters?.company_id) {
      query = query.eq("company_id", filters.company_id)
    }

    if (filters?.date_from) {
      query = query.gte("created_at", filters.date_from)
    }

    if (filters?.date_to) {
      query = query.lte("created_at", filters.date_to)
    }

    const { data: tickets, error } = await query

    if (error) {
      console.error("Error en consulta con relaciones:", error)
      console.error("Detalles del error:", {
        message: error.message,
        details: error.details,
        hint: error.hint,
        code: error.code,
      })

      // Si falla la consulta con relaciones, devolver la consulta simple
      return simpleTickets.map((ticket: any) => ({
        ...ticket,
        subject: ticket.subject || ticket.title || "Sin título",
        support_ticket_responses: [],
        support_attachments: [],
      }))
    }

    if (!tickets) {
      return simpleTickets.map((ticket: any) => ({
        ...ticket,
        subject: ticket.subject || ticket.title || "Sin título",
        support_ticket_responses: [],
        support_attachments: [],
      }))
    }

    // Normalizar los datos - usar title o subject como subject
    const normalizedTickets = tickets.map((ticket: any) => ({
      ...ticket,
      subject: ticket.subject || ticket.title || "Sin título",
    }))

    return normalizedTickets
  } catch (error) {
    console.error("Error crítico en getSupportTickets:", error)
    console.error("Stack trace:", error instanceof Error ? error.stack : "No stack trace")

    // Como último recurso, intentar una consulta muy básica
    try {
      const { data: emergencyTickets } = await supabase
        .from("support_tickets")
        .select(
          "id, ticket_number, subject, description, status, priority, category, user_name, user_email, company_name, created_at, updated_at",
        )
        .order("created_at", { ascending: false })
        .limit(50)

      if (emergencyTickets) {
        return emergencyTickets.map((ticket: any) => ({
          ...ticket,
          subject: ticket.subject || "Sin título",
          support_ticket_responses: [],
          support_attachments: [],
        }))
      }
    } catch (emergencyError) {
      console.error("Error en consulta de emergencia:", emergencyError)
    }

    return []
  }
}

export async function getSupportTicketById(id: string): Promise<SupportTicket | null> {
  const supabase = await createClient()

  try {
    const { data: ticket, error } = await supabase
      .from("support_tickets")
      .select(`
        *,
        support_ticket_responses (
          id,
          message,
          author_name,
          author_email,
          response_type,
          created_at,
          attachments
        ),
        support_attachments (
          id,
          file_name,
          file_size,
          mime_type,
          file_path,
          created_at
        )
      `)
      .eq("id", id)
      .single()

    if (error) {
      console.error("Error al obtener ticket:", error)
      return null
    }

    if (!ticket) {
      return null
    }

    // Normalizar los datos
    const normalizedTicket = {
      ...ticket,
      subject: ticket.subject || ticket.title || "Sin título",
    }

    return normalizedTicket
  } catch (error) {
    console.error("Error crítico en getSupportTicketById:", error)
    return null
  }
}

export async function createSupportTicket(data: CreateSupportTicketData) {
  const supabase = await createClient()

  try {
    // Obtener información del usuario actual
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      console.error("Error de autenticación al crear ticket:", authError)
      return { success: false, error: "Usuario no autenticado" }
    }

    // Preparar datos del ticket
    const ticketData: any = {
      subject: data.subject,
      priority: data.priority,
      category: data.category,
      status: "open" as const,
      user_name: data.user_name,
      user_email: data.user_email,
      company_name: data.company_name,
      company_id: data.company_id,
      description: data.description,
      metadata: data.metadata || {},
    }

    const { data: ticket, error } = await supabase.from("support_tickets").insert([ticketData]).select().single()

    if (error) {
      console.error("Error al crear ticket:", error)
      return { success: false, error: error.message }
    }

    // Si hay archivos adjuntos, procesarlos
    if (data.attachments && data.attachments.length > 0) {
      const attachmentPromises = data.attachments.map(async (attachment) => {
        return supabase.from("support_attachments").insert({
          ticket_id: ticket.id,
          file_name: attachment.file_name,
          file_size: attachment.file_size,
          mime_type: attachment.file_type,
          file_path: attachment.file_url,
          uploaded_by: user.id,
        })
      })

      await Promise.all(attachmentPromises)
    }

    revalidatePath("/admin/support")
    return { success: true, data: ticket }
  } catch (error) {
    console.error("Error crítico en createSupportTicket:", error)
    return { success: false, error: "Error interno del servidor" }
  }
}

export async function updateSupportTicket(id: string, data: UpdateSupportTicketData) {
  const supabase = await createClient()

  try {
    const updateData: any = {
      ...data,
      updated_at: new Date().toISOString(),
    }

    const { data: ticket, error } = await supabase
      .from("support_tickets")
      .update(updateData)
      .eq("id", id)
      .select()
      .single()

    if (error) {
      console.error("Error al actualizar ticket:", error)
      return { success: false, error: error.message }
    }

    revalidatePath("/admin/support")
    return { success: true, data: ticket }
  } catch (error) {
    console.error("Error crítico en updateSupportTicket:", error)
    return { success: false, error: "Error interno del servidor" }
  }
}

export async function deleteSupportTicket(id: string) {
  const supabase = await createClient()

  try {
    const { error } = await supabase.from("support_tickets").delete().eq("id", id)

    if (error) {
      console.error("Error al eliminar ticket:", error)
      return { success: false, error: error.message }
    }

    revalidatePath("/admin/support")
    return { success: true }
  } catch (error) {
    console.error("Error crítico en deleteSupportTicket:", error)
    return { success: false, error: "Error interno del servidor" }
  }
}

export async function addTicketResponse(
  ticketId: string,
  data: {
    message: string
    is_internal?: boolean
    author_name?: string
    author_email?: string
    response_type?: "user_response" | "admin_response" | "system_note"
    attachments?: any[]
  },
) {
  const supabase = await createClient()

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser()

    const responseData = {
      ticket_id: ticketId,
      message: data.message,
      is_internal: data.is_internal || false,
      author_name: data.author_name || "Administrador",
      author_email: data.author_email || user?.email,
      response_type: data.response_type || "admin_response",
      user_id: user?.id,
      attachments: data.attachments || [],
    }

    const { data: response, error } = await supabase
      .from("support_ticket_responses")
      .insert([responseData])
      .select()
      .single()

    if (error) {
      console.error("Error al agregar respuesta:", error)
      return { success: false, error: error.message }
    }

    // Actualizar el timestamp del ticket
    await supabase.from("support_tickets").update({ updated_at: new Date().toISOString() }).eq("id", ticketId)

    // Enviar email de notificación
    try {
      const { data: ticket } = await supabase
        .from("support_tickets")
        .select("subject, ticket_number, company_id, user_email, user_name")
        .eq("id", ticketId)
        .single()

      if (ticket) {
        const { data: company } = await supabase
          .from("companies")
          .select("name")
          .eq("id", ticket.company_id)
          .single()

        const isFromAdmin = data.response_type === "admin_response"
        const recipientEmail = isFromAdmin ? ticket.user_email : null
        const recipientName = isFromAdmin ? ticket.user_name : "Administrador"

        if (recipientEmail) {
          const { sendEmail, buildTicketResponseEmail } = await import("@/lib/email")
          await sendEmail({
            to: recipientEmail,
            subject: `Re: Ticket #${ticket.ticket_number} - ${ticket.subject}`,
            html: buildTicketResponseEmail({
              ticketNumber: ticket.ticket_number,
              subject: ticket.subject,
              recipientName,
              message: data.message,
              authorName: data.author_name || (isFromAdmin ? "Soporte VeriPest" : "Usuario"),
              companyName: company?.name || "VeriPest",
            }),
          })
        }
      }
    } catch {
      // No fallar la respuesta si el email falla
    }

    revalidatePath("/admin/support")
    revalidatePath("/dashboard/support")
    return { success: true, data: response }
  } catch (error) {
    console.error("Error crítico en addTicketResponse:", error)
    return { success: false, error: "Error interno del servidor" }
  }
}

export async function getSupportMetrics(): Promise<SupportMetrics> {
  const supabase = await createClient()

  try {
    // Verificar autenticación
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      console.error("Error de autenticación en métricas:", authError)
      return getDefaultMetrics()
    }

    // Obtener datos básicos
    const { data: tickets, error } = await supabase
      .from("support_tickets")
      .select("status, priority, category, created_at, resolved_at")

    if (error) {
      console.error("Error al obtener tickets para métricas:", error)
      return getDefaultMetrics()
    }

    if (!tickets) {
      return getDefaultMetrics()
    }

    const now = new Date()
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())

    // Calcular tiempo promedio de respuesta
    const resolvedTickets = tickets.filter((t) => t.resolved_at) || []
    const avgResponseTime =
      resolvedTickets.length > 0
        ? resolvedTickets.reduce((acc, ticket) => {
            const created = new Date(ticket.created_at)
            const resolved = new Date(ticket.resolved_at!)
            return acc + (resolved.getTime() - created.getTime())
          }, 0) /
          resolvedTickets.length /
          (1000 * 60 * 60) // en horas
        : 0

    const metrics: SupportMetrics = {
      total_tickets: tickets.length,
      open_tickets: tickets.filter((t) => t.status === "open").length,
      in_progress_tickets: tickets.filter((t) => t.status === "in_progress").length,
      resolved_today: tickets.filter((t) => {
        const resolvedDate = t.resolved_at ? new Date(t.resolved_at) : null
        return resolvedDate && resolvedDate >= today
      }).length,
      average_response_time: Math.round(avgResponseTime * 100) / 100,
      tickets_by_priority: {
        low: tickets.filter((t) => t.priority === "low").length,
        medium: tickets.filter((t) => t.priority === "medium").length,
        high: tickets.filter((t) => t.priority === "high").length,
        urgent: tickets.filter((t) => t.priority === "urgent").length,
        critical: tickets.filter((t) => t.priority === "critical").length,
      },
      tickets_by_status: {
        open: tickets.filter((t) => t.status === "open").length,
        in_progress: tickets.filter((t) => t.status === "in_progress").length,
        waiting_response: tickets.filter((t) => t.status === "waiting_response").length,
        resolved: tickets.filter((t) => t.status === "resolved").length,
        closed: tickets.filter((t) => t.status === "closed").length,
      },
      tickets_by_category: {
        technical: tickets.filter((t) => t.category === "technical").length,
        billing: tickets.filter((t) => t.category === "billing").length,
        general: tickets.filter((t) => t.category === "general").length,
        feature_request: tickets.filter((t) => t.category === "feature_request").length,
        bug_report: tickets.filter((t) => t.category === "bug_report").length,
      },
    }

    return metrics
  } catch (error) {
    console.error("Error crítico en getSupportMetrics:", error)
    return getDefaultMetrics()
  }
}

function getDefaultMetrics(): SupportMetrics {
  return {
    total_tickets: 0,
    open_tickets: 0,
    in_progress_tickets: 0,
    resolved_today: 0,
    average_response_time: 0,
    tickets_by_priority: {
      low: 0,
      medium: 0,
      high: 0,
      urgent: 0,
      critical: 0,
    },
    tickets_by_status: {
      open: 0,
      in_progress: 0,
      waiting_response: 0,
      resolved: 0,
      closed: 0,
    },
    tickets_by_category: {
      technical: 0,
      billing: 0,
      general: 0,
      feature_request: 0,
      bug_report: 0,
    },
  }
}

export async function updateTicketStatus(id: string, status: SupportTicket["status"]) {
  const supabase = await createClient()

  try {
    const updateData: any = {
      status,
      updated_at: new Date().toISOString(),
    }

    // Si se marca como resuelto, establecer resolved_at
    if (status === "resolved") {
      updateData.resolved_at = new Date().toISOString()
    }

    // Si se marca como cerrado, establecer closed_at
    if (status === "closed") {
      updateData.closed_at = new Date().toISOString()
    }

    const { error } = await supabase.from("support_tickets").update(updateData).eq("id", id)

    if (error) {
      console.error("Error al actualizar estado:", error)
      return { success: false, error: error.message }
    }

    revalidatePath("/admin/support")
    return { success: true }
  } catch (error) {
    console.error("Error crítico en updateTicketStatus:", error)
    return { success: false, error: "Error interno del servidor" }
  }
}

// CREAR TICKET DESDE EMPRESA (company_admin)
export async function createCompanyTicket(data: {
  subject: string
  description: string
  priority: "low" | "medium" | "high" | "urgent"
  category: string
}) {
  const supabase = await createClient()

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return { success: false, error: "Usuario no autenticado" }
    }

    const { data: profile } = await supabase
      .from("user_profiles")
      .select("company_id, full_name")
      .eq("id", user.id)
      .single()

    if (!profile || !profile.company_id) {
      return { success: false, error: "No se pudo obtener la empresa" }
    }

    const { data: company } = await supabase
      .from("companies")
      .select("name")
      .eq("id", profile.company_id)
      .single()

    const ticketData = {
      subject: data.subject,
      description: data.description,
      priority: data.priority,
      category: data.category,
      status: "open" as const,
      company_id: profile.company_id,
      user_name: profile.full_name || user.email || "Usuario",
      user_email: user.email || "",
      company_name: company?.name || "",
    }

    const { data: ticket, error } = await supabase.from("support_tickets").insert([ticketData]).select().single()

    if (error) {
      return { success: false, error: error.message }
    }

    revalidatePath("/dashboard/support")
    return { success: true, data: ticket }
  } catch (error) {
    return { success: false, error: "Error interno del servidor" }
  }
}

// Crea un ticket de soporte a partir de un crash capturado por un error
// boundary (app/dashboard/error.tsx, app/tecnico/error.tsx). Se distingue
// de createCompanyTicket en que arma el asunto/descripcion/categoria a
// partir del error tecnico -- el usuario no llena ningun formulario.
export async function reportSystemError(details: {
  message: string
  stack?: string
  digest?: string
  url: string
}) {
  const description = [
    `Error automatico reportado desde: ${details.url}`,
    ``,
    `Mensaje: ${details.message}`,
    details.digest ? `Digest: ${details.digest}` : null,
    details.stack ? `\nStack:\n${details.stack.slice(0, 2000)}` : null,
  ]
    .filter(Boolean)
    .join("\n")

  return createCompanyTicket({
    subject: `Error del sistema: ${details.message.slice(0, 80)}`,
    description,
    priority: "high",
    category: "bug_report",
  })
}

// ASIGNAR TICKET (admin global)
export async function assignTicket(ticketId: string, assignedTo: string | null) {
  const supabase = await createClient()

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) return { success: false, error: "Usuario no autenticado" }

    const { data: profile } = await supabase
      .from("user_profiles")
      .select("role")
      .eq("id", user.id)
      .single()

    if (!profile || profile.role !== "global_admin") {
      return { success: false, error: "No tienes permisos" }
    }

    const { error } = await supabase
      .from("support_tickets")
      .update({ assigned_to: assignedTo, updated_at: new Date().toISOString() })
      .eq("id", ticketId)

    if (error) return { success: false, error: error.message }

    revalidatePath("/admin/support")
    return { success: true }
  } catch (error) {
    return { success: false, error: "Error interno del servidor" }
  }
}

// ELIMINAR TICKET CON CASCADE (respuestas + archivos)
export async function deleteSupportTicketCascade(id: string) {
  const supabase = await createClient()

  try {
    // Eliminar respuestas asociadas
    await supabase.from("support_ticket_responses").delete().eq("ticket_id", id)

    // Eliminar archivos adjuntos
    const { data: attachments } = await supabase
      .from("support_attachments")
      .select("file_path")
      .eq("ticket_id", id)

    if (attachments) {
      for (const att of attachments) {
        if (att.file_path) {
          const path = att.file_path.split("/").slice(-2).join("/")
          await supabase.storage.from("support-attachments").remove([path])
        }
      }
    }

    await supabase.from("support_attachments").delete().eq("ticket_id", id)

    // Eliminar ticket
    const { error } = await supabase.from("support_tickets").delete().eq("id", id)

    if (error) return { success: false, error: error.message }

    revalidatePath("/admin/support")
    return { success: true }
  } catch (error) {
    return { success: false, error: "Error interno del servidor" }
  }
}

export async function uploadSupportAttachment(formData: FormData) {
  const supabase = await createClient()

  try {
    const file = formData.get("file") as File
    const ticketId = formData.get("ticketId") as string | null
    const responseId = formData.get("responseId") as string | null

    if (!file || file.size === 0) {
      return { success: false, error: "No se proporcionó archivo" }
    }

    const fileExt = file.name.split(".").pop()
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`
    const filePath = `support/${fileName}`

    const { data: uploadData, error: uploadError } = await supabase.storage
      .from("support-attachments")
      .upload(filePath, file)

    if (uploadError) {
      console.error("Error uploading file:", uploadError)
      return { success: false, error: uploadError.message }
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from("support-attachments").getPublicUrl(filePath)

    const { data: { user } } = await supabase.auth.getUser()

    const attachmentData = {
      ticket_id: ticketId || null,
      response_id: responseId || null,
      file_name: file.name,
      file_size: file.size,
      mime_type: file.type,
      file_path: publicUrl,
      uploaded_by: user?.id,
    }

    const { data: attachment, error: dbError } = await supabase
      .from("support_attachments")
      .insert([attachmentData])
      .select()
      .single()

    if (dbError) {
      console.error("Error saving attachment to DB:", dbError)
      return { success: false, error: dbError.message }
    }

    return { success: true, data: attachment }
  } catch (error) {
    console.error("Error in uploadSupportAttachment:", error)
    return { success: false, error: "Error interno del servidor" }
  }
}
