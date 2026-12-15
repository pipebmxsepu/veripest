"use client"

import { useEffect, useState } from "react"
import { Award, FileText, Loader2, Send } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { EmailRecipientsField } from "@/components/email-recipients-field"
import { parseEmailRecipients, type ServiceDocumentKind } from "@/lib/email-recipients"
import { getCertificateData, getDetailedCertificateData } from "@/actions/certificates"
import {
  attachServiceInvoice, getServiceDocumentDeliveries, publishCertificate, reserveCertificate, sendServiceDocuments,
} from "@/actions/service-documents"
import { createClient } from "@/lib/supabase/client"
import { isServiceDocumentLink, MAX_SERVICE_PDF_BYTES, SERVICE_DOCUMENT_BUCKET } from "@/lib/service-document-file"
import type { CertificateData } from "@/types/certificate"

interface CertificatePanelProps {
  service: {
    company_id: string
    execution_id?: string
    status: string
    execution_status?: string
    certificate_generated?: boolean
    certificate_number?: string
    client_contact_email?: string
    client_billing_email?: string
    service_executions?: { certificate_url?: string | null }[]
  }
  income?: { invoice_number?: string | null; invoice_url?: string | null; document_type?: string } | null
  onServiceUpdated: () => void
}

const labels = { certificate: "Certificado", invoice: "Factura", both: "Certificado y factura" }
const statusLabels: Record<string, string> = { sent: "Enviado", failed: "Falló el envío", pending: "Sin confirmación" }

async function embedAsset(value?: string, required = false, label = "responsable técnico") {
  if (value?.startsWith("data:image/")) return value
  if (value?.startsWith("https://")) {
    try {
      const response = await fetch(value, { credentials: "omit", signal: AbortSignal.timeout(8000) })
      if (!response.ok) throw new Error()
      const blob = await response.blob()
      if (!/^image\/(png|jpeg|webp)$/.test(blob.type) || blob.size > 2 * 1024 * 1024) throw new Error()
      return await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onerror = reject
        reader.onload = () => resolve(String(reader.result))
        reader.readAsDataURL(blob)
      })
    } catch {
      if (required) throw new Error(`No se pudo incorporar la firma de ${label} al PDF.`)
    }
  }
  if (required) throw new Error(`Falta la firma de ${label} en formato de imagen.`)
  return undefined
}

async function prepareAssets(data: CertificateData, issued: boolean): Promise<CertificateData> {
  const [logo, technicalSignature, technicianSignature, clientSignature] = await Promise.all([
    embedAsset(data.companyLogo),
    embedAsset(data.technicalManager?.signature, issued),
    embedAsset(data.technicianSignature, issued, "técnico aplicador"),
    embedAsset(data.clientSignature, issued, "quien recibe"),
  ])
  return {
    ...data,
    companyLogo: logo, technicianSignature, clientSignature,
    technicalManager: data.technicalManager ? { ...data.technicalManager, signature: technicalSignature } : undefined,
  }
}

async function uploadPdf(companyId: string, executionId: string, file: Blob) {
  if (file.size === 0 || file.size > MAX_SERVICE_PDF_BYTES || await file.slice(0, 5).text() !== "%PDF-") {
    throw new Error("Selecciona un PDF válido de hasta 10 MB.")
  }
  const path = `${companyId}/${executionId}/${crypto.randomUUID()}.pdf`
  const { error } = await createClient().storage.from(SERVICE_DOCUMENT_BUCKET)
    .upload(path, file, { contentType: "application/pdf", cacheControl: "0", upsert: false })
  if (error) throw new Error("No se pudo guardar el PDF. Vuelve a intentarlo.")
  return path
}

export function CertificatePanel({ service, income, onServiceUpdated }: CertificatePanelProps) {
  const executionId = service.execution_id
  const issuedUrl = service.service_executions?.[0]?.certificate_url
  const hasCertificate = Boolean(service.certificate_generated && isServiceDocumentLink(issuedUrl))
  const hasInvoice = income?.document_type === "factura" && Boolean(income.invoice_number && isServiceDocumentLink(income.invoice_url))
  const hasInvoiceRecord = income?.document_type === "factura" && Boolean(income.invoice_number)
  const [validUntil, setValidUntil] = useState("")
  const [requesterRUT, setRequesterRUT] = useState("")
  const [requesterAddress, setRequesterAddress] = useState("")
  const [detailed, setDetailed] = useState(false)
  const [certificateRecipients, setCertificateRecipients] = useState<string | null>(null)
  const [invoiceRecipients, setInvoiceRecipients] = useState<string | null>(null)
  const certificateTo = certificateRecipients ?? service.client_contact_email ?? service.client_billing_email ?? ""
  const invoiceTo = invoiceRecipients ?? service.client_billing_email ?? service.client_contact_email ?? ""
  const [busy, setBusy] = useState(false)
  const [previewUrl, setPreviewUrl] = useState("")
  const [deliveries, setDeliveries] = useState<Awaited<ReturnType<typeof getServiceDocumentDeliveries>>>([])

  useEffect(() => {
    if (!previewUrl) return
    return () => URL.revokeObjectURL(previewUrl)
  }, [previewUrl])

  useEffect(() => {
    if (executionId) void getServiceDocumentDeliveries(executionId).then(setDeliveries)
  }, [executionId])

  async function generate(issue = false) {
    if (!executionId) return
    setBusy(true)
    try {
      const reserved = issue ? await reserveCertificate(executionId, validUntil, requesterRUT, requesterAddress) : null
      if (reserved && !reserved.success) throw new Error(reserved.error)
      const { CertificateGenerator } = await import("@/lib/pdf/certificate-generator")
      const generator = new CertificateGenerator()
      const formatData = async <T extends CertificateData>(data: T): Promise<T> => ({
        ...data, ...await prepareAssets(data, issue), isDraft: !issue,
        ...(validUntil ? { expirationDate: validUntil.split("-").reverse().join("-") } : {}),
        ...(requesterRUT.trim() ? { requesterRUT: requesterRUT.trim() } : {}),
        ...(requesterAddress.trim() ? { requesterAddress: requesterAddress.trim() } : {}),
        ...(reserved ? { folioNumber: reserved.folio } : {}),
      })
      let pdf: Blob
      if (detailed) {
        const result = await getDetailedCertificateData(executionId)
        if (!result.data) throw new Error(result.error)
        pdf = generator.generateDetailedCertificate(await formatData(result.data))
      } else {
        const result = await getCertificateData(executionId)
        if (!result.data) throw new Error(result.error)
        pdf = generator.generateSimplifiedCertificate(await formatData(result.data))
      }
      if (!reserved) {
        setPreviewUrl(URL.createObjectURL(pdf))
        return
      }
      const path = await uploadPdf(reserved.companyId, executionId, pdf)
      const result = await publishCertificate(executionId, reserved.folio, validUntil, path)
      if (!result.success) throw new Error(result.error)
      setPreviewUrl("")
      toast.success("Certificado emitido")
      onServiceUpdated()
    } catch (error) {
      toast.error(error instanceof Error && error.message ? error.message : "No se pudo preparar el certificado.")
    } finally {
      setBusy(false)
    }
  }

  async function attachInvoice(file?: File) {
    if (!file || !executionId) return
    setBusy(true)
    try {
      const path = await uploadPdf(service.company_id, executionId, file)
      const result = await attachServiceInvoice(executionId, path)
      if (!result.success) throw new Error(result.error)
      toast.success("Factura vinculada a la visita")
      onServiceUpdated()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo adjuntar la factura.")
    } finally {
      setBusy(false)
    }
  }

  async function send(kind: ServiceDocumentKind) {
    if (!executionId || busy) return
    const error = (kind !== "invoice" && parseEmailRecipients(certificateTo).error)
      || (kind !== "certificate" && parseEmailRecipients(invoiceTo).error)
    if (error) {
      toast.error(error)
      return
    }
    setBusy(true)
    try {
      const result = await sendServiceDocuments(executionId, kind === "invoice" ? invoiceTo : certificateTo, kind, invoiceTo)
      setDeliveries(await getServiceDocumentDeliveries(executionId))
      if (!result.success) toast.error(result.error)
      else if (result.warning) toast.warning(result.warning)
      else toast.success("Envío aceptado por el proveedor")
    } catch {
      toast.error("No se pudo confirmar el envío. Revisa el historial antes de reintentar.")
    } finally {
      setBusy(false)
    }
  }

  if (!executionId || service.status !== "completed") {
    return <p className="text-sm text-muted-foreground">Valida la visita para emitir y enviar sus documentos.</p>
  }

  return (
    <div className="space-y-5">
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 font-semibold"><Award className="size-4" /> Certificado sanitario</h2>
        {hasCertificate && (
          <Button asChild variant="outline">
            <a href={issuedUrl!} target="_blank" rel="noopener noreferrer">Abrir PDF emitido</a>
          </Button>
        )}
        {!hasCertificate && (
          <>
            <div className="space-y-2">
              <Label htmlFor="certificate-valid-until">Término de vigencia del tratamiento</Label>
              <Input id="certificate-valid-until" type="date" value={validUntil} onChange={e => setValidUntil(e.target.value)} />
            </div>
            <fieldset className="grid gap-2 sm:grid-cols-2">
              <legend className="mb-2 text-sm">Datos del solicitante si difiere del titular registrado</legend>
              <Input aria-label="RUT del solicitante" placeholder="RUT del solicitante" value={requesterRUT} onChange={e => setRequesterRUT(e.target.value)} />
              <Input aria-label="Domicilio del solicitante" placeholder="Domicilio del solicitante" value={requesterAddress} onChange={e => setRequesterAddress(e.target.value)} />
            </fieldset>
          </>
        )}
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={detailed} onChange={e => setDetailed(e.target.checked)} /> Incluir anexo técnico con analítica del servicio
        </label>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={busy} onClick={() => generate()}>Preparar vista previa</Button>
          {!hasCertificate && <Button disabled={busy || !validUntil} onClick={() => generate(true)}>Emitir certificado</Button>}
          {previewUrl && <Button asChild variant="ghost"><a href={previewUrl} download="Vista-previa-certificado.pdf">Descargar vista previa</a></Button>}
        </div>
      </section>

      <section className="space-y-3 border-t pt-4">
        <h2 className="flex items-center gap-2 font-semibold"><FileText className="size-4" /> Factura asociada</h2>
        {hasInvoice && <Button asChild variant="outline"><a href={income!.invoice_url!} target="_blank" rel="noopener noreferrer">Abrir factura PDF</a></Button>}
        {hasInvoiceRecord ? (
          <div className="space-y-2">
            <Label htmlFor="service-invoice-pdf">{hasInvoice ? "Reemplazar factura PDF" : "Adjuntar factura PDF"}</Label>
            <Input id="service-invoice-pdf" type="file" accept="application/pdf,.pdf" disabled={busy}
              onChange={e => { const file = e.target.files?.[0]; e.target.value = ""; void attachInvoice(file) }} />
          </div>
        ) : <p className="text-sm text-muted-foreground">Registra el folio de la factura en Cobranza para adjuntar el PDF.</p>}
      </section>

      <section className="space-y-3 border-t pt-4">
        <h2 className="flex items-center gap-2 font-semibold"><Send className="size-4" /> Enviar al cliente</h2>
        {(hasCertificate || hasInvoice) && (
          <div className="grid gap-4 sm:grid-cols-2">
            {hasCertificate && <EmailRecipientsField label="Correos para el certificado" value={certificateTo} onChange={setCertificateRecipients} disabled={busy} />}
            {hasInvoice && <EmailRecipientsField label="Correos para la factura" value={invoiceTo} onChange={setInvoiceRecipients} disabled={busy} />}
          </div>
        )}
        {hasCertificate && hasInvoice && <p className="text-xs text-muted-foreground">Si un correo aparece en las dos listas, recibirá ambos PDF juntos.</p>}
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={busy || !hasCertificate || !certificateTo.trim()} onClick={() => send("certificate")}>Enviar certificado</Button>
          <Button variant="outline" disabled={busy || !hasInvoice || !invoiceTo.trim()} onClick={() => send("invoice")}>Enviar factura</Button>
          <Button disabled={busy || !hasCertificate || !hasInvoice || !certificateTo.trim() || !invoiceTo.trim()} onClick={() => send("both")}>Enviar ambos PDF</Button>
          {busy && <Loader2 className="size-4 animate-spin self-center" aria-label="Procesando" />}
        </div>
        {deliveries.length > 0 && (
          <div className="space-y-2 pt-2">
            <h3 className="text-sm font-semibold">Historial de envíos</h3>
            <ul className="space-y-2 text-sm">
              {deliveries.map(entry => (
                <li key={entry.id} className="rounded-md border p-2 break-words">
                  <span className="font-medium">{labels[entry.document_kind as ServiceDocumentKind]} · {statusLabels[entry.status]}</span>
                  <div className="text-muted-foreground">{entry.recipient} · {new Date(entry.sent_at || entry.created_at).toLocaleString("es-CL", { timeZone: "America/Santiago" })}</div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  )
}
