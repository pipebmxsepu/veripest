import { Resend } from "resend"

const resendApiKey = process.env.RESEND_API_KEY
const fromEmail = process.env.EMAIL_FROM || "VeriPest <noreply@veripest.cl>"

let resendClient: Resend | null = null

function getResendClient(): Resend | null {
  if (!resendApiKey) {
    console.warn("[email] RESEND_API_KEY not set — emails will be logged only")
    return null
  }
  if (!resendClient) {
    resendClient = new Resend(resendApiKey)
  }
  return resendClient
}

export interface SendEmailOptions {
  to: string | string[]
  subject: string
  html: string
  replyTo?: string
}

export async function sendEmail(opts: SendEmailOptions): Promise<{ success: boolean; error?: string }> {
  const client = getResendClient()

  if (!client) {
    console.log("[email] Would send email:", {
      to: opts.to,
      subject: opts.subject,
      htmlLength: opts.html.length,
    })
    return { success: true }
  }

  try {
    const { error } = await client.emails.send({
      from: fromEmail,
      to: Array.isArray(opts.to) ? opts.to : [opts.to],
      subject: opts.subject,
      html: opts.html,
      replyTo: opts.replyTo,
    })

    if (error) {
      console.error("[email] Resend error:", error)
      return { success: false, error: error.message }
    }

    console.log("[email] Sent successfully to:", opts.to)
    return { success: true }
  } catch (e: any) {
    console.error("[email] Exception:", e.message)
    return { success: false, error: e.message }
  }
}

export function buildCertificateEmail(opts: {
  clientName: string
  serviceName: string
  serviceDate: string
  locationName: string
  certificateNumber: string
  certificateUrl: string
  companyName: string
}): string {
  return `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"></head>
    <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: #f8f9fa; border-radius: 8px; padding: 24px; border: 1px solid #e9ecef;">
        <h2 style="color: #2d6a4f; margin-top: 0;">Certificado de Servicio - ${opts.companyName}</h2>
        <p>Estimado/a <strong>${opts.clientName}</strong>,</p>
        <p>Se ha generado el certificado del servicio realizado:</p>
        <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
          <tr><td style="padding: 8px; color: #666;">Servicio:</td><td style="padding: 8px; font-weight: bold;">${opts.serviceName}</td></tr>
          <tr><td style="padding: 8px; color: #666;">Sede:</td><td style="padding: 8px;">${opts.locationName}</td></tr>
          <tr><td style="padding: 8px; color: #666;">Fecha:</td><td style="padding: 8px;">${opts.serviceDate}</td></tr>
          <tr><td style="padding: 8px; color: #666;">N° Certificado:</td><td style="padding: 8px; font-weight: bold;">${opts.certificateNumber}</td></tr>
        </table>
        <a href="${opts.certificateUrl}" style="display: inline-block; background: #2d6a4f; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">Descargar Certificado</a>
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
