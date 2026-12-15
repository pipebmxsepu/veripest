"use server"

import { revalidatePath } from "next/cache"
import { serviceDocumentLink } from "@/lib/service-document-file"
import { getServiceDocumentContext, ownsServiceDocumentPath, readServicePdf } from "@/lib/service-documents-server"
import { sendEmail } from "@/lib/email"
import { getCertificateData } from "@/actions/certificates"

type DeliveryKind = "certificate" | "invoice" | "both"
type DeliveryResult = { success: true; warning?: string } | { success: false; error: string }

function refreshDocumentViews(serviceId: string) {
  revalidatePath(`/dashboard/services/${serviceId}`)
  revalidatePath("/dashboard/services")
  revalidatePath("/dashboard/income")
}

export async function reserveCertificate(executionId: string, validUntil: string, requesterRUT: string, requesterAddress: string) {
  const context = await getServiceDocumentContext(executionId)
  if (!context) return { success: false as const, error: "No tienes acceso a esta visita." }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(validUntil)) {
    return { success: false as const, error: "Indica la fecha de término de vigencia." }
  }

  const result = await getCertificateData(executionId)
  if (!result.success || !result.data) {
    return { success: false as const, error: "No se pudieron verificar los datos del certificado." }
  }
  const data = result.data
  const rut = requesterRUT.trim() || data.requesterRUT || ""
  const address = requesterAddress.trim() || data.requesterAddress || ""
  const missing = [
    [data.companyRUT && data.companyAddress && data.companyPhone, "RUT, domicilio y teléfono de la empresa"],
    [data.sanitaryResolution?.number && data.sanitaryResolution.date, "número y fecha de la resolución sanitaria"],
    [data.legalRepresentative?.name && data.legalRepresentative.rut, "nombre y RUT del representante legal"],
    [data.technicianName && data.technicianRUT && data.technicianSignature, "nombre, RUT y firma del técnico aplicador"],
    [data.technicalManager?.name && data.technicalManager.rut && data.technicalManager.signature, "nombre, RUT y firma del responsable técnico"],
    [data.clientSignerName && data.clientSignerRUT && data.clientPosition && data.clientSignature, "nombre, RUT, cargo y firma de quien recibe"],
    [data.propertyAddress && data.propertyOwner && data.clientRUT && data.propertyOwnerAddress, "identificación y domicilio del inmueble y su propietario"],
    [data.requestedByName && rut && address, "nombre, RUT y domicilio del solicitante"],
  ].filter(([value]) => !value).map(([, label]) => label)
  if (missing.length) return { success: false as const, error: `Completa los datos de emisión: ${missing.join("; ")}.` }

  const { data: folio, error } = await context.supabase.rpc("reserve_service_certificate", {
    execution_id: executionId, valid_until: validUntil, requester_rut: rut, requester_address: address,
  })
  if (error || typeof folio !== "string") {
    return { success: false as const, error: error?.message || "No se pudo reservar el folio." }
  }
  return { success: true as const, folio, companyId: context.companyId }
}

export async function publishCertificate(executionId: string, folio: string, validUntil: string, path: string): Promise<DeliveryResult> {
  const context = await getServiceDocumentContext(executionId)
  if (!context || !ownsServiceDocumentPath(path, context.companyId, executionId)) {
    return { success: false, error: "No tienes acceso al documento." }
  }
  const { supabase, execution } = context
  if (context.service.status !== "completed" ||
    execution.certificate_number !== folio || execution.certificate_valid_until !== validUntil) {
    return { success: false, error: "Cambió la preparación del certificado. Vuelve a revisar el folio y la vigencia." }
  }

  try {
    await readServicePdf(supabase, path)
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "No se pudo verificar el PDF." }
  }

  const { data, error } = await supabase.from("service_executions")
    .update({
      certificate_generated: true,
      certificate_object_path: path,
      certificate_url: serviceDocumentLink(executionId, "certificate"),
    })
    .eq("id", executionId).eq("certificate_number", folio).eq("certificate_valid_until", validUntil)
    .is("certificate_object_path", null)
    .select("id").maybeSingle()
  if (error || !data) return { success: false, error: "No se pudo emitir. Revisa si ya existe un certificado para esta visita." }
  refreshDocumentViews(execution.scheduled_service_id)
  return { success: true }
}

export async function attachServiceInvoice(executionId: string, path: string): Promise<DeliveryResult> {
  const context = await getServiceDocumentContext(executionId)
  if (!context || !ownsServiceDocumentPath(path, context.companyId, executionId)) {
    return { success: false, error: "No tienes acceso al documento." }
  }
  const { supabase, income, execution } = context
  if (income?.document_type !== "factura" || !income.invoice_number?.trim()) {
    return { success: false, error: "Registra primero el folio de la factura en Cobranza." }
  }

  try {
    await readServicePdf(supabase, path)
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "No se pudo verificar la factura." }
  }

  const { data, error } = await supabase.from("financial_incomes")
    .update({ invoice_object_path: path, invoice_url: serviceDocumentLink(executionId, "invoice") })
    .eq("id", income.id).eq("company_id", context.companyId).eq("document_type", "factura")
    .eq("invoice_number", income.invoice_number).select("id").maybeSingle()
  if (error || !data) return { success: false, error: "La factura cambió o no se pudo guardar. Vuelve a cargar la visita." }

  refreshDocumentViews(execution.scheduled_service_id)
  return { success: true }
}

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[c]!)
const filenameFolio = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 70)

export async function sendServiceDocuments(executionId: string, recipient: string, kind: DeliveryKind): Promise<DeliveryResult> {
  if (kind !== "certificate" && kind !== "invoice" && kind !== "both") {
    return { success: false, error: "Selecciona qué documento enviar." }
  }
  const to = recipient.trim().toLowerCase()
  if (to.length > 254 || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(to)) {
    return { success: false, error: "Ingresa un solo correo de destino válido." }
  }
  const context = await getServiceDocumentContext(executionId)
  if (!context) return { success: false, error: "No tienes acceso a esta visita." }
  const { supabase, execution, companyId, income } = context
  const includeCertificate = kind !== "invoice"
  const includeInvoice = kind !== "certificate"
  const certificateFolio = execution.certificate_number?.trim()
  const invoiceFolio = income?.invoice_number?.trim()
  const subjectFolio = (certificateFolio || invoiceFolio || "").replace(/[\r\n]+/g, " ")

  if (includeCertificate && (!execution.certificate_generated || !certificateFolio)) {
    return { success: false, error: "Emite el certificado antes de enviarlo." }
  }
  if (includeInvoice && (!invoiceFolio || income?.document_type !== "factura")) {
    return { success: false, error: "Vincula la factura PDF y su folio antes de enviarla." }
  }

  const files: { filename: string; content: Buffer }[] = []
  try {
    if (includeCertificate) {
      const pdf = await readServicePdf(supabase, execution.certificate_object_path, execution.certificate_url)
      files.push({ filename: `Certificado-${filenameFolio(certificateFolio!)}.pdf`, content: Buffer.from(await pdf.arrayBuffer()) })
    }
    if (includeInvoice) {
      const pdf = await readServicePdf(supabase, income?.invoice_object_path, income?.invoice_url)
      files.push({ filename: `Factura-${filenameFolio(invoiceFolio!)}.pdf`, content: Buffer.from(await pdf.arrayBuffer()) })
    }
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Falta un PDF válido." }
  }

  const { data: company } = await supabase.from("companies").select("name").eq("id", companyId).maybeSingle()
  const { data: delivery, error: logError } = await supabase.from("service_document_deliveries")
    .insert({
      execution_id: executionId, recipient: to, document_kind: kind,
      certificate_number: certificateFolio || null, invoice_number: includeInvoice ? invoiceFolio : null,
      certificate_document_ref: includeCertificate ? (execution.certificate_object_path || execution.certificate_url) : null,
      invoice_document_ref: includeInvoice ? (income?.invoice_object_path || income?.invoice_url) : null,
    }).select("id").single()
  if (logError?.code === "23505") {
    return { success: false, error: "Ya hay un intento sin confirmación para este destinatario. Revisa el historial antes de volver a enviar." }
  }
  if (logError || !delivery) return { success: false, error: "No se pudo registrar el intento. El correo no fue enviado." }

  const title = kind === "both" ? "Certificado y factura del servicio" : kind === "invoice" ? "Factura del servicio" : "Certificado del servicio"
  const certificateRef = certificateFolio ? `<p>Certificado de referencia: <strong>${escapeHtml(certificateFolio)}</strong>.</p>` : ""
  const invoiceRef = includeInvoice ? `<p>Folio de la factura: <strong>${escapeHtml(invoiceFolio!)}</strong>.</p>` : ""
  const result = await sendEmail({
    to, subject: `${title}${subjectFolio ? ` · ${subjectFolio}` : ""}`,
    html: `<div lang="es" style="font-family:Arial,sans-serif;color:#223248"><h2>${title}</h2><p>Adjuntamos ${kind === "both" ? "los documentos" : "el PDF"} de la visita del ${escapeHtml(context.service.scheduled_date || "")}.</p>${certificateRef}${invoiceRef}<p>${escapeHtml(company?.name || "VeriPest")}</p></div>`,
    attachments: files, requireDelivery: true,
  })

  const sentAt = new Date().toISOString()
  const { data: saved } = await supabase.from("service_document_deliveries")
    .update({ status: result.success ? "sent" : "failed", sent_at: result.success ? sentAt : null })
    .eq("id", delivery.id).select("id").maybeSingle()
  if (!result.success) {
    return { success: false, error: result.error || "El proveedor no confirmó el envío." }
  }

  if (includeCertificate) {
    await supabase.from("service_executions").update({ certificate_sent_at: sentAt, certificate_sent_to: to }).eq("id", executionId)
  }
  refreshDocumentViews(execution.scheduled_service_id)
  return saved ? { success: true } : { success: true, warning: "El proveedor aceptó el correo, pero no se pudo marcar el envío en el historial. Evita repetirlo sin verificar." }
}

export async function getServiceDocumentDeliveries(executionId: string) {
  const context = await getServiceDocumentContext(executionId)
  if (!context) return []
  const { data } = await context.supabase.from("service_document_deliveries")
    .select("id,recipient,document_kind,status,created_at,sent_at")
    .eq("execution_id", executionId).order("created_at", { ascending: false }).limit(12)
  return data || []
}
