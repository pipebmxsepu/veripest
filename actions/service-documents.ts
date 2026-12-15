"use server"

import { revalidatePath } from "next/cache"
import { serviceDocumentLink } from "@/lib/service-document-file"
import { getServiceDocumentContext, ownsServiceDocumentPath, readServicePdf } from "@/lib/service-documents-server"
import { sendEmail } from "@/lib/email"
import { groupServiceDocumentRecipients, parseEmailRecipients, type ServiceDocumentKind } from "@/lib/email-recipients"
import { getCertificateData } from "@/actions/certificates"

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

export async function sendServiceDocuments(executionId: string, recipient: string, kind: ServiceDocumentKind, invoiceRecipient?: string): Promise<DeliveryResult> {
  if (kind !== "certificate" && kind !== "invoice" && kind !== "both") {
    return { success: false, error: "Selecciona qué documento enviar." }
  }
  const certificateDestinations = kind === "invoice" ? { addresses: [] } : parseEmailRecipients(recipient)
  const invoiceDestinations = kind === "certificate" ? { addresses: [] } : parseEmailRecipients(invoiceRecipient ?? recipient)
  if ("error" in certificateDestinations && certificateDestinations.error) return { success: false, error: `Certificado. ${certificateDestinations.error}` }
  if ("error" in invoiceDestinations && invoiceDestinations.error) return { success: false, error: `Factura. ${invoiceDestinations.error}` }
  const routes = groupServiceDocumentRecipients(certificateDestinations.addresses, invoiceDestinations.addresses)

  const context = await getServiceDocumentContext(executionId)
  if (!context) return { success: false, error: "No tienes acceso a esta visita." }
  const { supabase, execution, companyId, income } = context
  const includeCertificate = kind !== "invoice"
  const includeInvoice = kind !== "certificate"
  const certificateFolio = execution.certificate_number?.trim()
  const invoiceFolio = income?.invoice_number?.trim()

  if (includeCertificate && (!execution.certificate_generated || !certificateFolio)) {
    return { success: false, error: "Emite el certificado antes de enviarlo." }
  }
  if (includeInvoice && (!invoiceFolio || income?.document_type !== "factura")) {
    return { success: false, error: "Vincula la factura PDF y su folio antes de enviarla." }
  }

  const files: Partial<Record<"certificate" | "invoice", { filename: string; content: Buffer }>> = {}
  try {
    if (includeCertificate) {
      const pdf = await readServicePdf(supabase, execution.certificate_object_path, execution.certificate_url)
      files.certificate = { filename: `Certificado-${filenameFolio(certificateFolio!)}.pdf`, content: Buffer.from(await pdf.arrayBuffer()) }
    }
    if (includeInvoice) {
      const pdf = await readServicePdf(supabase, income?.invoice_object_path, income?.invoice_url)
      files.invoice = { filename: `Factura-${filenameFolio(invoiceFolio!)}.pdf`, content: Buffer.from(await pdf.arrayBuffer()) }
    }
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Falta un PDF válido." }
  }

  const { data: company } = await supabase.from("companies").select("name").eq("id", companyId).maybeSingle()
  const errors: string[] = []
  const warnings: string[] = []
  let accepted = 0
  let lastCertificate: { recipient: string; sentAt: string } | undefined

  for (const route of routes) {
    const sendsCertificate = route.kind !== "invoice"
    const sendsInvoice = route.kind !== "certificate"
    const title = route.kind === "both" ? "Certificado y factura del servicio" : route.kind === "invoice" ? "Factura del servicio" : "Certificado del servicio"
    const subjectFolio = ((sendsCertificate ? certificateFolio : invoiceFolio) || "").replace(/[\r\n]+/g, " ")
    const { data: delivery, error: logError } = await supabase.from("service_document_deliveries")
      .insert({
        execution_id: executionId, recipient: route.to, document_kind: route.kind,
        certificate_number: certificateFolio || null, invoice_number: sendsInvoice ? invoiceFolio : null,
        certificate_document_ref: sendsCertificate ? (execution.certificate_object_path || execution.certificate_url) : null,
        invoice_document_ref: sendsInvoice ? (income?.invoice_object_path || income?.invoice_url) : null,
      }).select("id").single()

    const destination = `${route.to} (${title.toLowerCase()})`
    if (logError || !delivery) {
      errors.push(logError?.code === "23505"
        ? `${destination}: ya existe un intento sin confirmación. Revisa el historial.`
        : `${destination}: no se pudo registrar el intento.`)
      continue
    }

    const certificateRef = certificateFolio ? `<p>Certificado de referencia: <strong>${escapeHtml(certificateFolio)}</strong>.</p>` : ""
    const invoiceRef = sendsInvoice ? `<p>Folio de la factura: <strong>${escapeHtml(invoiceFolio!)}</strong>.</p>` : ""
    const attachments = [
      ...(sendsCertificate && files.certificate ? [files.certificate] : []),
      ...(sendsInvoice && files.invoice ? [files.invoice] : []),
    ]
    const result = await sendEmail({
      to: route.to, subject: `${title}${subjectFolio ? ` · ${subjectFolio}` : ""}`,
      html: `<div lang="es" style="font-family:Arial,sans-serif;color:#223248"><h2>${title}</h2><p>Adjuntamos ${route.kind === "both" ? "los documentos" : "el PDF"} de la visita del ${escapeHtml(context.service.scheduled_date || "")}.</p>${certificateRef}${invoiceRef}<p>${escapeHtml(company?.name || "VeriPest")}</p></div>`,
      attachments, requireDelivery: true,
    })

    const sentAt = new Date().toISOString()
    const { data: saved } = await supabase.from("service_document_deliveries")
      .update({ status: result.success ? "sent" : "failed", sent_at: result.success ? sentAt : null })
      .eq("id", delivery.id).select("id").maybeSingle()

    if (result.success) {
      accepted++
      if (sendsCertificate) lastCertificate = { recipient: route.to, sentAt }
      if (!saved) warnings.push(`${destination}: el proveedor aceptó el correo, pero no se pudo actualizar el historial. Evita repetirlo sin verificar.`)
    } else {
      errors.push(`${destination}: ${result.error || "El proveedor no confirmó el envío."}`)
    }
  }

  if (lastCertificate) {
    await supabase.from("service_executions")
      .update({ certificate_sent_at: lastCertificate.sentAt, certificate_sent_to: lastCertificate.recipient })
      .eq("id", executionId)
  }
  refreshDocumentViews(execution.scheduled_service_id)
  if (!accepted) return { success: false, error: errors.join(" ") }
  const warning = [
    errors.length ? `El proveedor aceptó ${accepted} correos. Revisa estos envíos pendientes antes de reintentar: ${errors.join(" ")}` : "",
    ...warnings,
  ].filter(Boolean).join(" ")
  return warning ? { success: true, warning } : { success: true }
}

export async function getServiceDocumentDeliveries(executionId: string) {
  const context = await getServiceDocumentContext(executionId)
  if (!context) return []
  const { data } = await context.supabase.from("service_document_deliveries")
    .select("id,recipient,document_kind,status,created_at,sent_at")
    .eq("execution_id", executionId).order("created_at", { ascending: false }).limit(12)
  return data || []
}
