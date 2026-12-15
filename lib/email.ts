import { Resend } from "resend"
import nodemailer from "nodemailer"

const resendApiKey = process.env.RESEND_API_KEY
const gmailUser = process.env.GMAIL_USER
const gmailAppPassword = process.env.GMAIL_APP_PASSWORD
const fromEmail = process.env.EMAIL_FROM || (gmailUser ? `VeriPest <${gmailUser}>` : "VeriPest <noreply@veripest.cl>")

let resendClient: Resend | null = null
let gmailTransport: nodemailer.Transporter | null = null

function getResendClient(): Resend | null {
  if (!resendApiKey) return null
  if (!resendClient) resendClient = new Resend(resendApiKey)
  return resendClient
}

// Envio por SMTP de Gmail -- alternativa mientras no hay un dominio propio
// verificado en Resend (Resend exige DNS de un dominio que uno controle;
// una direccion @gmail.com no se puede verificar ahi). Requiere una
// "Contraseña de aplicacion" de Google (con verificacion en 2 pasos
// activada), NO la contraseña normal de la cuenta. Limite de Gmail:
// ~500 correos/dia, mas que suficiente en esta etapa.
function getGmailTransport(): nodemailer.Transporter | null {
  if (!gmailUser || !gmailAppPassword) return null
  if (!gmailTransport) {
    gmailTransport = nodemailer.createTransport({
      service: "gmail",
      auth: { user: gmailUser, pass: gmailAppPassword },
    })
  }
  return gmailTransport
}

export interface SendEmailOptions {
  to: string | string[]
  subject: string
  html: string
  replyTo?: string
  attachments?: { filename: string; content: Buffer }[]
  requireDelivery?: boolean
}

export async function sendEmail(opts: SendEmailOptions): Promise<{ success: boolean; error?: string }> {
  // Prioridad: Resend (cuando haya dominio propio verificado) > Gmail SMTP
  // (mientras tanto) > solo loguear a consola (sin nada configurado).
  const resend = getResendClient()
  if (resend) {
    try {
      const { error } = await resend.emails.send({
        from: fromEmail,
        to: Array.isArray(opts.to) ? opts.to : [opts.to],
        subject: opts.subject,
        html: opts.html,
        replyTo: opts.replyTo,
        attachments: opts.attachments,
      })
      if (error) {
        console.error("[email] Resend error:", error)
        return { success: false, error: error.message }
      }
      console.log("[email] Sent via Resend to:", opts.to)
      return { success: true }
    } catch (e: any) {
      console.error("[email] Resend exception:", e.message)
      return { success: false, error: e.message }
    }
  }

  const gmail = getGmailTransport()
  if (gmail) {
    try {
      await gmail.sendMail({
        from: fromEmail,
        to: opts.to,
        subject: opts.subject,
        html: opts.html,
        replyTo: opts.replyTo,
        attachments: opts.attachments,
      })
      console.log("[email] Sent via Gmail SMTP to:", opts.to)
      return { success: true }
    } catch (e: any) {
      console.error("[email] Gmail SMTP exception:", e.message)
      return { success: false, error: e.message }
    }
  }

  if (opts.requireDelivery) {
    return { success: false, error: "El envío de documentos no tiene un proveedor de correo configurado." }
  }

  console.warn("[email] Ni RESEND_API_KEY ni GMAIL_USER/GMAIL_APP_PASSWORD configurados — solo se loguea, no se envia de verdad")
  console.log("[email] Would send email:", {
    to: opts.to,
    subject: opts.subject,
    htmlLength: opts.html.length,
  })
  return { success: true }
}

export function buildCertificateEmail(opts: {
  clientName: string
  serviceName: string
  serviceDate: string
  locationName: string
  certificateNumber: string
  certificateUrl: string
  companyName: string
  invoiceUrl?: string
}): string {
  return `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"></head>
    <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: #f8f9fa; border-radius: 8px; padding: 24px; border: 1px solid #e9ecef;">
        <h2 style="color: #1a1a2e; margin-top: 0;">Certificado de Servicio - ${opts.companyName}</h2>
        <p>Estimado/a <strong>${opts.clientName}</strong>,</p>
        <p>Se ha generado el certificado del servicio realizado:</p>
        <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
          <tr><td style="padding: 8px; color: #666;">Servicio:</td><td style="padding: 8px; font-weight: bold;">${opts.serviceName}</td></tr>
          <tr><td style="padding: 8px; color: #666;">Sede:</td><td style="padding: 8px;">${opts.locationName}</td></tr>
          <tr><td style="padding: 8px; color: #666;">Fecha:</td><td style="padding: 8px;">${opts.serviceDate}</td></tr>
          <tr><td style="padding: 8px; color: #666;">N° Certificado:</td><td style="padding: 8px; font-weight: bold;">${opts.certificateNumber}</td></tr>
        </table>
        <a href="${opts.certificateUrl}" style="display: inline-block; background: #1a1a2e; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">Descargar Certificado</a>
        ${opts.invoiceUrl ? `<a href="${opts.invoiceUrl}" style="display: inline-block; margin-left: 12px; background: #ffffff; color: #1a1a2e; border: 1px solid #1a1a2e; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">Descargar Boleta/Factura</a>` : ""}
        <hr style="border: none; border-top: 1px solid #e9ecef; margin: 24px 0;">
        <p style="color: #666; font-size: 12px;">Este es un correo automático de ${opts.companyName}. Si tienes dudas, responde a este correo.</p>
      </div>
    </body>
    </html>
  `
}

// Correo automatico al cliente cuando el tecnico marca que se fue de la
// sede -- distinto del correo de certificado (buildCertificateEmail), que
// lo envia un admin manualmente mas adelante. Este sale solo, en el
// momento real de salida, con la duracion real de la visita.
export function buildServiceCompletedEmail(opts: {
  clientName: string
  technicianName: string
  serviceName: string
  locationName: string
  departureTime: string
  durationMinutes: number
  companyName: string
}): string {
  const hours = Math.floor(opts.durationMinutes / 60)
  const minutes = opts.durationMinutes % 60
  const durationLabel = hours > 0 ? `${hours}h ${minutes}min` : `${minutes} min`

  return `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"></head>
    <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: #f8f9fa; border-radius: 8px; padding: 24px; border: 1px solid #e9ecef;">
        <h2 style="color: #1a1a2e; margin-top: 0;">Servicio finalizado - ${opts.companyName}</h2>
        <p>Estimado/a <strong>${opts.clientName}</strong>,</p>
        <p>Le informamos que el técnico <strong>${opts.technicianName}</strong> finalizó el servicio y se retiró de sus instalaciones a las <strong>${opts.departureTime}</strong>.</p>
        <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
          <tr><td style="padding: 8px; color: #666;">Servicio:</td><td style="padding: 8px; font-weight: bold;">${opts.serviceName}</td></tr>
          <tr><td style="padding: 8px; color: #666;">Sede:</td><td style="padding: 8px;">${opts.locationName}</td></tr>
          <tr><td style="padding: 8px; color: #666;">Duración de la visita:</td><td style="padding: 8px; font-weight: bold;">${durationLabel}</td></tr>
        </table>
        <p>El certificado del servicio será enviado por separado una vez generado.</p>
        <hr style="border: none; border-top: 1px solid #e9ecef; margin: 24px 0;">
        <p style="color: #666; font-size: 12px;">Este es un correo automático de ${opts.companyName}. Si tienes dudas, responde a este correo.</p>
      </div>
    </body>
    </html>
  `
}

export function buildReminderEmail(opts: {
  clientName: string
  serviceName: string
  serviceDate: string
  locationName: string
  daysUntil: number
  companyName: string
}): string {
  return `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"></head>
    <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: #f8f9fa; border-radius: 8px; padding: 24px; border: 1px solid #e9ecef;">
        <h2 style="color: #e67e22; margin-top: 0;">Recordatorio de Servicio - ${opts.companyName}</h2>
        <p>Estimado/a <strong>${opts.clientName}</strong>,</p>
        <p>Le informamos que se tiene programado un servicio para los próximos días:</p>
        <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
          <tr><td style="padding: 8px; color: #666;">Servicio:</td><td style="padding: 8px; font-weight: bold;">${opts.serviceName}</td></tr>
          <tr><td style="padding: 8px; color: #666;">Sede:</td><td style="padding: 8px;">${opts.locationName}</td></tr>
          <tr><td style="padding: 8px; color: #666;">Fecha programada:</td><td style="padding: 8px; font-weight: bold;">${opts.serviceDate}</td></tr>
        </table>
        <p>Si necesita reprogramar, por favor contactarnos con anticipación.</p>
        <hr style="border: none; border-top: 1px solid #e9ecef; margin: 24px 0;">
        <p style="color: #666; font-size: 12px;">Correo automático de ${opts.companyName}.</p>
      </div>
    </body>
    </html>
  `
}

export function buildWelcomeEmail(opts: {
  companyName: string
  planName: string
  contactName: string
  adminUrl: string
}): string {
  return `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"></head>
    <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: #f8f9fa; border-radius: 8px; padding: 24px; border: 1px solid #e9ecef;">
        <h2 style="color: #1a1a2e; margin-top: 0;">Bienvenido a VeriPest</h2>
        <p>Hola <strong>${opts.contactName}</strong>,</p>
        <p>Tu empresa <strong>${opts.companyName}</strong> ha sido registrada exitosamente en el plan <strong>${opts.planName}</strong>.</p>
        <p>Ya puedes acceder al portal de administración para comenzar a gestionar tus servicios:</p>
        <a href="${opts.adminUrl}" style="display: inline-block; background: #1a1a2e; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; margin: 16px 0;">Acceder al Portal</a>
        <h3 style="margin-top: 24px;">Próximos pasos:</h3>
        <ol style="padding-left: 20px;">
          <li style="margin-bottom: 8px;">Crea los usuarios administradores de tu empresa</li>
          <li style="margin-bottom: 8px;">Registra tus técnicos con sus credenciales</li>
          <li style="margin-bottom: 8px;">Agrega tus clientes y sedes</li>
          <li style="margin-bottom: 8px;">Programa tu primer servicio</li>
        </ol>
        <hr style="border: none; border-top: 1px solid #e9ecef; margin: 24px 0;">
        <p style="color: #666; font-size: 12px;">Si tienes dudas, responde a este correo o contacta a soporte.</p>
      </div>
    </body>
    </html>
  `
}

export function buildInvoiceEmail(opts: {
  companyName: string
  contactName: string
  invoiceNumber: string
  amount: number
  dueDate: string
  periodStart: string
  periodEnd: string
  pdfUrl?: string
}): string {
  return `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"></head>
    <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: #f8f9fa; border-radius: 8px; padding: 24px; border: 1px solid #e9ecef;">
        <h2 style="color: #1a56db; margin-top: 0;">Nueva Factura - ${opts.companyName}</h2>
        <p>Estimado/a <strong>${opts.contactName}</strong>,</p>
        <p>Se ha generado una nueva factura para tu empresa:</p>
        <table style="width: 100%; border-collapse: collapse; margin: 16px 0; background: white; border-radius: 6px;">
          <tr><td style="padding: 10px; color: #666; border-bottom: 1px solid #e9ecef;">N° Factura:</td><td style="padding: 10px; font-weight: bold; border-bottom: 1px solid #e9ecef;">${opts.invoiceNumber || "Sin número"}</td></tr>
          <tr><td style="padding: 10px; color: #666; border-bottom: 1px solid #e9ecef;">Período:</td><td style="padding: 10px; border-bottom: 1px solid #e9ecef;">${opts.periodStart} al ${opts.periodEnd}</td></tr>
          <tr><td style="padding: 10px; color: #666; border-bottom: 1px solid #e9ecef;">Monto:</td><td style="padding: 10px; font-weight: bold; color: #1a56db; border-bottom: 1px solid #e9ecef;">$${opts.amount.toLocaleString("es-CL")}</td></tr>
          <tr><td style="padding: 10px; color: #666;">Vencimiento:</td><td style="padding: 10px; font-weight: bold;">${opts.dueDate}</td></tr>
        </table>
        ${opts.pdfUrl ? `<a href="${opts.pdfUrl}" style="display: inline-block; background: #1a56db; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">Descargar Factura</a>` : ""}
        <hr style="border: none; border-top: 1px solid #e9ecef; margin: 24px 0;">
        <p style="color: #666; font-size: 12px;">Este es un correo automático de ${opts.companyName}. Si tienes dudas, responde a este correo.</p>
      </div>
    </body>
    </html>
  `
}

export function buildPaymentReminderEmail(opts: {
  companyName: string
  contactName: string
  invoiceNumber: string
  amount: number
  dueDate: string
  daysOverdue: boolean
}): string {
  const color = opts.daysOverdue ? "#dc2626" : "#e67e22"
  const title = opts.daysOverdue ? "Factura Vencida" : "Recordatorio de Pago"
  return `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"></head>
    <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: #f8f9fa; border-radius: 8px; padding: 24px; border: 1px solid #e9ecef;">
        <h2 style="color: ${color}; margin-top: 0;">${title} - ${opts.companyName}</h2>
        <p>Estimado/a <strong>${opts.contactName}</strong>,</p>
        <p>${opts.daysOverdue ? "Tu factura se encuentra vencida. Por favor regulariza tu pago lo antes posible." : "Te recordamos que tienes una factura próxima a vencer."}</p>
        <table style="width: 100%; border-collapse: collapse; margin: 16px 0; background: white; border-radius: 6px;">
          <tr><td style="padding: 10px; color: #666; border-bottom: 1px solid #e9ecef;">N° Factura:</td><td style="padding: 10px; font-weight: bold; border-bottom: 1px solid #e9ecef;">${opts.invoiceNumber || "Sin número"}</td></tr>
          <tr><td style="padding: 10px; color: #666; border-bottom: 1px solid #e9ecef;">Monto:</td><td style="padding: 10px; font-weight: bold; color: ${color}; border-bottom: 1px solid #e9ecef;">$${opts.amount.toLocaleString("es-CL")}</td></tr>
          <tr><td style="padding: 10px; color: #666;">Vencimiento:</td><td style="padding: 10px; font-weight: bold; color: ${color};">${opts.dueDate}</td></tr>
        </table>
        <p>Si ya realizaste el pago, puedes ignorar este mensaje.</p>
        <hr style="border: none; border-top: 1px solid #e9ecef; margin: 24px 0;">
        <p style="color: #666; font-size: 12px;">Correo automático de ${opts.companyName}. Si tienes dudas, responde a este correo.</p>
      </div>
    </body>
    </html>
  `
}

export function buildBulkPaymentReminderEmail(opts: {
  companyName: string
  contactName: string
  invoices: { invoiceNumber: string; amount: number; dueDate: string; overdue: boolean }[]
  totalAmount: number
}): string {
  const anyOverdue = opts.invoices.some((i) => i.overdue)
  const color = anyOverdue ? "#dc2626" : "#e67e22"
  const title = opts.invoices.length > 1 ? "Resumen de Facturas Pendientes" : anyOverdue ? "Factura Vencida" : "Recordatorio de Pago"
  const rows = opts.invoices
    .map(
      (inv) => `
        <tr>
          <td style="padding: 10px; border-bottom: 1px solid #e9ecef;">${inv.invoiceNumber}</td>
          <td style="padding: 10px; border-bottom: 1px solid #e9ecef; ${inv.overdue ? `color: ${color}; font-weight: bold;` : ""}">${inv.dueDate}${inv.overdue ? " (vencida)" : ""}</td>
          <td style="padding: 10px; border-bottom: 1px solid #e9ecef; text-align: right; font-weight: bold;">$${inv.amount.toLocaleString("es-CL")}</td>
        </tr>`,
    )
    .join("")

  return `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"></head>
    <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: #f8f9fa; border-radius: 8px; padding: 24px; border: 1px solid #e9ecef;">
        <h2 style="color: ${color}; margin-top: 0;">${title} - ${opts.companyName}</h2>
        <p>Estimado/a <strong>${opts.contactName}</strong>,</p>
        <p>${anyOverdue ? "Tienes facturas vencidas. Por favor regulariza tu pago lo antes posible." : "Te recordamos el detalle de tus facturas pendientes."}</p>
        <table style="width: 100%; border-collapse: collapse; margin: 16px 0; background: white; border-radius: 6px;">
          <thead>
            <tr style="text-align: left; color: #666; font-size: 13px;">
              <th style="padding: 10px; border-bottom: 2px solid #e9ecef;">N° Factura</th>
              <th style="padding: 10px; border-bottom: 2px solid #e9ecef;">Vencimiento</th>
              <th style="padding: 10px; border-bottom: 2px solid #e9ecef; text-align: right;">Monto</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
          <tfoot>
            <tr>
              <td colspan="2" style="padding: 12px 10px; font-weight: bold;">Total</td>
              <td style="padding: 12px 10px; text-align: right; font-weight: bold; color: ${color}; font-size: 16px;">$${opts.totalAmount.toLocaleString("es-CL")}</td>
            </tr>
          </tfoot>
        </table>
        <p>Si ya realizaste el pago, puedes ignorar este mensaje.</p>
        <hr style="border: none; border-top: 1px solid #e9ecef; margin: 24px 0;">
        <p style="color: #666; font-size: 12px;">Correo automático de ${opts.companyName}. Si tienes dudas, responde a este correo.</p>
      </div>
    </body>
    </html>
  `
}

export function buildTicketResponseEmail(opts: {
  ticketNumber: string
  subject: string
  recipientName: string
  message: string
  authorName: string
  companyName: string
}): string {
  return `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"></head>
    <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: #f8f9fa; border-radius: 8px; padding: 24px; border: 1px solid #e9ecef;">
        <h2 style="color: #1a1a2e; margin-top: 0;">Nueva Respuesta en Ticket #${opts.ticketNumber}</h2>
        <p>Hola <strong>${opts.recipientName}</strong>,</p>
        <p><strong>${opts.authorName}</strong> ha respondido al ticket <strong>${opts.subject}</strong>:</p>
        <div style="background: white; border-left: 4px solid #1a1a2e; padding: 12px 16px; margin: 16px 0; border-radius: 0 6px 6px 0;">
          ${opts.message.replace(/\n/g, "<br>")}
        </div>
        <hr style="border: none; border-top: 1px solid #e9ecef; margin: 24px 0;">
        <p style="color: #666; font-size: 12px;">Correo automático de ${opts.companyName}.</p>
      </div>
    </body>
    </html>
  `
}
