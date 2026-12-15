"use server"

import { createHmac } from "node:crypto"
import { isIP } from "node:net"
import { headers } from "next/headers"
import { sendEmail } from "@/lib/email"
import { createAdminClient } from "@/lib/supabase/admin"

type RequestState = { status: "idle" | "error" | "success"; message: string }

const contactEmail = "contacto.veripest@gmail.com"
const received: RequestState = {
  status: "success",
  message: "Recibimos tu solicitud. Te escribiremos al correo que ingresaste para coordinar la demo.",
}
const unavailable: RequestState = {
  status: "error",
  message: "Por ahora no pudimos registrar tu solicitud. Intenta de nuevo o escríbenos directamente.",
}

function field(formData: FormData, key: string) {
  const value = formData.get(key)
  return typeof value === "string" ? value.trim() : ""
}

function campaignField(formData: FormData, key: string) {
  return field(formData, key).replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 100) || null
}

function escapeHtml(text: string) {
  const entities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }
  return text.replace(/[&<>"']/g, character => entities[character])
}

export async function submitDemoRequest(_previous: RequestState, formData: FormData): Promise<RequestState> {
  if (field(formData, "website")) return received

  const name = field(formData, "name")
  const company = field(formData, "company")
  const email = field(formData, "email").toLowerCase()

  if (
    name.length < 2 || name.length > 100 || company.length < 2 || company.length > 120 ||
    /[\u0000-\u001f\u007f]/.test(name + company) ||
    email.length > 254 || !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(email)
  ) {
    return { status: "error", message: "Revisa el nombre, la empresa y el correo antes de enviar." }
  }

  const admin = createAdminClient()
  if (!admin) return unavailable

  const requestHeaders = await headers()
  const ip = requestHeaders.get("x-real-ip")?.trim() ?? ""
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY
  const fingerprint = secret && process.env.VERCEL && isIP(ip)
    ? createHmac("sha256", secret).update(ip).digest("hex")
    : null
  const source = campaignField(formData, "utm_source")
  const medium = campaignField(formData, "utm_medium")
  const campaign = campaignField(formData, "utm_campaign")

  const { data, error } = await admin.rpc("submit_web_demo_request", {
    p_name: name,
    p_company: company,
    p_email: email,
    p_source: source,
    p_medium: medium,
    p_campaign: campaign,
    p_ip_fingerprint: fingerprint,
  }).single<{ result: "created" | "duplicate" | "rate_limited"; request_id: string | null }>()

  if (error || !data) {
    console.error("[web demo] Could not save request", error?.code)
    return unavailable
  }
  if (data.result === "duplicate") return received
  if (data.result === "rate_limited") {
    return { status: "error", message: "Hay varias solicitudes recientes. Intenta más tarde o escríbenos directamente." }
  }
  if (!data.request_id) return unavailable

  const attribution = [source, medium, campaign].filter(Boolean).join(" / ")
  const result = await sendEmail({
    to: contactEmail,
    replyTo: email,
    subject: "Nueva solicitud de demo de VeriPest",
    html: `<h1>Nueva solicitud de demo</h1>
      <p><strong>Nombre</strong> ${escapeHtml(name)}</p>
      <p><strong>Empresa</strong> ${escapeHtml(company)}</p>
      <p><strong>Correo</strong> ${escapeHtml(email)}</p>
      ${attribution ? `<p><strong>Origen</strong> ${escapeHtml(attribution)}</p>` : ""}
      <p>Responde a este mensaje para coordinar la demo.</p>`,
    requireDelivery: true,
  })

  const { error: updateError } = await admin.from("web_demo_requests")
    .update({ notification_status: result.success ? "sent" : "failed" })
    .eq("id", data.request_id)

  if (!result.success || updateError) {
    console.error("[web demo] Notification could not be confirmed for", data.request_id)
  }
  return received
}
