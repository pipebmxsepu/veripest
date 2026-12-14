"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import {
  Award,
  CheckCircle2,
  Download,
  Hash,
  Loader2,
  Mail,
  Pencil,
  Send,
  FileCheck,
} from "lucide-react"
import { getCertificateData, getDetailedCertificateData, saveCertificateNumber, sendServiceEmail } from "@/actions/certificates"
import { toast } from "sonner"

interface CertificatePanelProps {
  service: any
  onServiceUpdated: () => void
}

type Step = "review" | "generate" | "send"

export function CertificatePanel({ service, onServiceUpdated }: CertificatePanelProps) {
  // pending_validation = técnico completó y está en revisión del admin → habilitar certificado
  // completed = admin validó y finalizó
  const isCompleted = service.status === "completed" || service.status === "pending_validation" || service.execution_status === "completed"
  const isFinalized = service.status === "completed"

  // Step state
  const [step, setStep] = useState<Step>("review")
  const [folioValue, setFolioValue] = useState(
    service.certificate_number ||
    `VP-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${service.id?.slice(0, 4).toUpperCase()}`
  )
  const [editingFolio, setEditingFolio] = useState(false)
  const [sendEmail, setSendEmail] = useState(service?.client?.contact_email || "")
  const [sendingEmail, setSendingEmail] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [preview, setPreview] = useState<{ url: string; fileName: string } | null>(null)
  const [certGenerated, setCertGenerated] = useState(service.certificate_generated || false)

  useEffect(() => {
    if (!preview) return
    return () => URL.revokeObjectURL(preview.url)
  }, [preview])

  async function handleGenerate(docType: "simple" | "detailed" = "simple", previewOnly = false) {
    if (!service?.execution_id) { toast.error("Sin ejecución registrada"); return }
    setGenerating(true)
    try {
      // QR de verificacion: antes qrCodeUrl siempre llegaba vacio desde
      // getCertificateData, asi que el bloque de QR en el PDF (ya escrito,
      // con su texto "Escanea el código para validar...") nunca se
      // dibujaba. No existe todavia una pagina publica de verificacion por
      // folio -- por ahora el QR codifica el folio en texto plano, util
      // para verificar manualmente. Una pagina de verificacion real
      // ("/verify/FOLIO") queda como mejora futura, requiere decidir que
      // datos del servicio se exponen publicamente.
      const QRCode = (await import("qrcode")).default
      const qrCodeUrl = await QRCode.toDataURL(`Certificado VeriPest N° ${folioValue}`, { width: 200, margin: 1 })

      let blob: Blob
      let fileName: string
      if (docType === "detailed") {
        const { success, data, error } = await getDetailedCertificateData(service.execution_id)
        if (!success || !data) { toast.error(error || "Error al obtener datos"); return }
        const { CertificateGenerator } = await import("@/lib/pdf/certificate-generator")
        const gen = new CertificateGenerator()
        blob = gen.generateDetailedCertificate({ ...data, folioNumber: folioValue, qrCodeUrl })
        fileName = `Certificado-Detallado-${folioValue}.pdf`
      } else {
        const { success, data, error } = await getCertificateData(service.execution_id)
        if (!success || !data) { toast.error(error || "Error al obtener datos"); return }
        const { CertificateGenerator } = await import("@/lib/pdf/certificate-generator")
        const gen = new CertificateGenerator()
        blob = gen.generateSimplifiedCertificate({ ...data, folioNumber: folioValue, qrCodeUrl })
        fileName = `Certificado-${folioValue}.pdf`
      }

      if (previewOnly) {
        setPreview({ url: URL.createObjectURL(blob), fileName })
        return
      }

      const { downloadPDF } = await import("@/lib/pdf/certificate-generator")
      downloadPDF(blob, fileName)

      // Sube el PDF para que el link "Descargar Certificado" del correo al
      // cliente tenga adonde apuntar -- antes el certificado se generaba y
      // descargaba solo en el navegador del administrador, nunca quedaba
      // en ningun lado accesible por el cliente, y ese link siempre
      // quedaba en "#".
      const { uploadCertificatePDF } = await import("@/lib/upload-certificate")
      const certificateUrl = await uploadCertificatePDF(service.execution_id, blob, fileName)
      if (!certificateUrl) {
        toast.error("El certificado se descargó, pero no se pudo guardar una copia para enviar por correo")
      }

      // Save the folio (y la URL, si se subio bien) a la DB
      await saveCertificateNumber(service.execution_id, folioValue, certificateUrl || undefined)
      if (!certGenerated) {
        setCertGenerated(true)
        onServiceUpdated()
      }

      toast.success("Certificado descargado")
    } catch (e) {
      console.error("[v0] Certificate generation error:", e)
      toast.error("Error al generar certificado")
    } finally {
      setGenerating(false)
    }
  }

  async function handleSend() {
    if (!sendEmail) { toast.error("Ingresa un correo"); return }
    if (!service?.execution_id) { toast.error("Sin ejecución registrada"); return }
    setSendingEmail(true)
    const res = await sendServiceEmail({
      executionId: service.execution_id,
      serviceId: service.id,
      recipientEmail: sendEmail,
      includeInvoice: false,
      invoiceUrl: undefined,
    })
    setSendingEmail(false)
    if (res.success) {
      toast.success("Servicio finalizado — correo registrado")
      onServiceUpdated()
    } else {
      toast.error(res.error || "Error al finalizar")
    }
  }

  // Not completed yet
  if (!isCompleted) {
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-[#2c3e50]" />
          <h2 className="text-sm font-semibold">Certificado</h2>
        </div>
        <p className="text-xs text-muted-foreground">
          Disponible cuando el técnico complete el servicio.
        </p>
      </div>
    )
  }

  const issuedCertificate = service.service_executions?.[0]?.certificate_url
  const issuedUrl = typeof issuedCertificate === "string" && /^https:\/\//i.test(issuedCertificate) ? issuedCertificate : null

  // Already finalized
  if (isFinalized && certGenerated) {
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-[#2c3e50]" />
          <h2 className="text-sm font-semibold">Certificado</h2>
        </div>
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-green-600" />
          <span className="text-sm text-green-700 font-medium">Servicio finalizado</span>
        </div>
        {service.certificate_number && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Hash className="h-3.5 w-3.5" />
            <span className="font-mono">{service.certificate_number}</span>
          </div>
        )}
        <Separator />
        <div className="space-y-2">
          {issuedUrl && (
            <Button asChild className="w-full">
              <a href={issuedUrl} target="_blank" rel="noopener noreferrer">Abrir PDF emitido</a>
            </Button>
          )}

          <Button size="sm" variant="outline" className="w-full" onClick={() => handleGenerate("simple", true)} disabled={generating}>
            Preparar vista previa
          </Button>
          {preview && (
            <div className="flex flex-wrap gap-2 rounded-lg border p-2">
              <Button asChild size="sm" variant="outline">
                <a href={preview.url} target="_blank" rel="noopener noreferrer">Abrir PDF</a>
              </Button>
              <Button asChild size="sm" variant="ghost">
                <a href={preview.url} download={preview.fileName}>Descargar vista previa</a>
              </Button>
            </div>
          )}
          <Button size="sm" className="w-full bg-[#2c3e50] hover:bg-[#1e293b] text-white" onClick={() => handleGenerate("simple")} disabled={generating}>
            {generating ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />}
            Generar y descargar estándar
          </Button>
          <Button size="sm" variant="outline" className="w-full bg-transparent" onClick={() => handleGenerate("detailed")} disabled={generating}>
            {generating ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />}
            Generar y descargar detallado
          </Button>
        </div>
      </div>
    )
  }

  // Step 1: Review — prompt to generate certificate
  if (step === "review") {
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-[#2c3e50]" />
          <h2 className="text-sm font-semibold">Certificado</h2>
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          Revisa la información del servicio, observaciones y representante antes de generar el certificado.
        </p>
        <Button
          size="sm"
          className="w-full bg-[#2c3e50] hover:bg-[#1e293b] text-white"
          onClick={() => setStep("generate")}
        >
          <FileCheck className="h-4 w-4 mr-2" />
          Generar certificado
        </Button>
      </div>
    )
  }

  // Step 2: Generate — set folio, download
  if (step === "generate") {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-[#2c3e50]" />
          <h2 className="text-sm font-semibold">Generar Certificado</h2>
        </div>

        {/* Folio */}
        <div className="space-y-1.5">
          <Label className="text-xs flex items-center gap-1.5">
            <Hash className="h-3 w-3" />
            Folio del certificado
          </Label>
          {editingFolio ? (
            <div className="flex gap-2">
              <Input
                value={folioValue}
                onChange={(e) => setFolioValue(e.target.value)}
                className="h-8 text-sm font-mono"
              />
              <Button size="sm" variant="outline" onClick={() => setEditingFolio(false)}>OK</Button>
            </div>
          ) : (
            <div className="flex items-center gap-2 bg-muted/50 rounded-md px-3 py-2">
              <span className="text-sm font-mono flex-1">{folioValue}</span>
              <button
                type="button"
                onClick={() => setEditingFolio(true)}
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <Button size="sm" variant="outline" className="w-full" onClick={() => handleGenerate("simple", true)} disabled={generating}>
            Preparar vista previa
          </Button>
          {preview && (
            <div className="flex flex-wrap gap-2 rounded-lg border p-2">
              <Button asChild size="sm" variant="outline">
                <a href={preview.url} target="_blank" rel="noopener noreferrer">Abrir PDF</a>
              </Button>
              <Button asChild size="sm" variant="ghost">
                <a href={preview.url} download={preview.fileName}>Descargar vista previa</a>
              </Button>
            </div>
          )}
          <Button size="sm" className="w-full bg-[#2c3e50] hover:bg-[#1e293b] text-white" onClick={() => handleGenerate("simple")} disabled={generating}>
            {generating ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />}
            Descargar certificado
          </Button>
          <Button size="sm" variant="outline" className="w-full bg-transparent" onClick={() => handleGenerate("detailed")} disabled={generating}>
            {generating ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />}
            Descargar certificado detallado
          </Button>
        </div>

        {certGenerated && (
          <>
            <Separator />
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-green-600" />
              <span className="text-xs text-green-700 font-medium">Certificado generado · {folioValue}</span>
            </div>
            <Button
              size="sm"
              className="w-full bg-[#2c3e50] hover:bg-[#1e293b] text-white"
              onClick={() => setStep("send")}
            >
              <Mail className="h-4 w-4 mr-2" />
              Continuar — enviar al cliente
            </Button>
          </>
        )}

        <button
          type="button"
          onClick={() => setStep("review")}
          className="text-xs text-muted-foreground hover:text-foreground underline w-full text-center"
        >
          Volver
        </button>
      </div>
    )
  }

  // Step 3: Send — confirm email and finalize
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Award className="h-4 w-4 text-[#2c3e50]" />
        <h2 className="text-sm font-semibold">Enviar al Cliente</h2>
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs">Correo del cliente</Label>
        <Input
          type="email"
          value={sendEmail}
          onChange={(e) => setSendEmail(e.target.value)}
          placeholder="correo@empresa.cl"
          className="h-8 text-sm"
        />
      </div>

      <div className="text-xs text-muted-foreground space-y-1 bg-muted/40 rounded-md px-3 py-2">
        <p className="font-medium text-foreground">Se enviará:</p>
        <p>· Certificado PDF ({folioValue})</p>
        <p className="text-muted-foreground/70">· La factura se envía por separado desde el panel de pago</p>
      </div>

      <Button
        size="sm"
        className="w-full bg-[#2c3e50] hover:bg-[#1e293b] text-white"
        onClick={handleSend}
        disabled={sendingEmail || !sendEmail}
      >
        {sendingEmail
          ? <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          : <Send className="h-4 w-4 mr-2" />}
        Enviar y finalizar servicio
      </Button>

      <button
        type="button"
        onClick={() => setStep("generate")}
        className="text-xs text-muted-foreground hover:text-foreground underline w-full text-center"
      >
        Volver
      </button>
    </div>
  )
}
