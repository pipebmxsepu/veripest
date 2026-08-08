"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { FileText, Download, Loader2 } from "lucide-react"
import { getCertificateData, getDetailedCertificateData, saveCertificateNumber } from "@/actions/certificates"
import { CertificateGenerator, downloadPDF } from "@/lib/pdf/certificate-generator"
import { toast } from "sonner"

export default function CertificatesView({ serviceId, executionId }: { serviceId: string; executionId: string }) {
  const [loadingSimple, setLoadingSimple] = useState(false)
  const [loadingDetailed, setLoadingDetailed] = useState(false)
  const [loadingReport, setLoadingReport] = useState(false)

  const handleDownloadSimplified = async () => {
    setLoadingSimple(true)
    try {
      const { success, data, error } = await getCertificateData(executionId)

      if (!success || !data) {
        toast.error(error || "Error al generar certificado")
        return
      }

      const QRCode = (await import("qrcode")).default
      const qrCodeUrl = await QRCode.toDataURL(`Certificado VeriPest N° ${data.folioNumber}`, { width: 200, margin: 1 })

      const generator = new CertificateGenerator()
      const pdfBlob = generator.generateSimplifiedCertificate({ ...data, qrCodeUrl })
      const fileName = `Certificado-${data.folioNumber}.pdf`
      downloadPDF(pdfBlob, fileName)

      // Igual que en certificate-panel.tsx: sube el PDF para que el link
      // del correo al cliente ("Descargar Certificado") tenga adonde
      // apuntar, y guarda el folio.
      const { uploadCertificatePDF } = await import("@/lib/upload-certificate")
      const certificateUrl = await uploadCertificatePDF(executionId, pdfBlob, fileName)
      await saveCertificateNumber(executionId, data.folioNumber, certificateUrl || undefined)

      toast.success("Certificado descargado")
    } catch (error) {
      console.error("Error generating certificate:", error)
      toast.error("Error al generar certificado")
    } finally {
      setLoadingSimple(false)
    }
  }

  const handleDownloadReport = async () => {
    setLoadingReport(true)
    try {
      const { success, data, error } = await getCertificateData(executionId)

      if (!success || !data) {
        toast.error(error || "Error al generar reporte")
        return
      }

      const QRCode = (await import("qrcode")).default
      const qrCodeUrl = await QRCode.toDataURL(`Certificado VeriPest N° ${data.folioNumber}`, { width: 200, margin: 1 })

      const generator = new CertificateGenerator()
      const pdfBlob = generator.generateServiceReport({ ...data, qrCodeUrl })
      const fileName = `Reporte-Servicio-${data.folioNumber}.pdf`
      downloadPDF(pdfBlob, fileName)

      const { uploadCertificatePDF } = await import("@/lib/upload-certificate")
      const certificateUrl = await uploadCertificatePDF(executionId, pdfBlob, fileName)
      await saveCertificateNumber(executionId, data.folioNumber, certificateUrl || undefined)

      toast.success("Reporte de servicio descargado")
    } catch (error) {
      console.error("Error generating service report:", error)
      toast.error("Error al generar reporte de servicio")
    } finally {
      setLoadingReport(false)
    }
  }

  const handleDownloadDetailed = async () => {
    setLoadingDetailed(true)
    try {
      const { success, data, error } = await getDetailedCertificateData(executionId)

      if (!success || !data) {
        toast.error(error || "Error al generar certificado detallado")
        return
      }

      const QRCode = (await import("qrcode")).default
      const qrCodeUrl = await QRCode.toDataURL(`Certificado VeriPest N° ${data.folioNumber}`, { width: 200, margin: 1 })

      const generator = new CertificateGenerator()
      const pdfBlob = generator.generateDetailedCertificate({ ...data, qrCodeUrl })
      const fileName = `Certificado-Detallado-${data.folioNumber}.pdf`
      downloadPDF(pdfBlob, fileName)

      const { uploadCertificatePDF } = await import("@/lib/upload-certificate")
      const certificateUrl = await uploadCertificatePDF(executionId, pdfBlob, fileName)
      await saveCertificateNumber(executionId, data.folioNumber, certificateUrl || undefined)

      toast.success("Certificado detallado descargado")
    } catch (error) {
      console.error("Error generating detailed certificate:", error)
      toast.error("Error al generar certificado detallado")
    } finally {
      setLoadingDetailed(false)
    }
  }

  return (
    <div className="p-4 md:p-8 space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold">Certificados de Servicio</h1>
        <p className="text-sm md:text-base text-muted-foreground mt-1">
          Descarga los certificados del servicio completado
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Certificate */}
        <Card className="p-6">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-primary/10 rounded-lg">
              <FileText className="h-6 w-6 text-primary" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-lg">Certificado</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Documento legal para el cliente: resolución sanitaria, diagnóstico, tratamientos y firma del
                Responsable Técnico.
              </p>
              <Button onClick={handleDownloadSimplified} disabled={loadingSimple} className="mt-4 w-full md:w-auto">
                {loadingSimple ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Generando...
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4 mr-2" />
                    Descargar Certificado
                  </>
                )}
              </Button>
            </div>
          </div>
        </Card>

        {/* Service Report */}
        <Card className="p-6">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-amber-500/10 rounded-lg">
              <FileText className="h-6 w-6 text-amber-600" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-lg">Reporte de Servicio</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Documento operativo con GPS de inicio y término, insumos utilizados y firmas del técnico, responsable
                técnico y quien recibe.
              </p>
              <Button onClick={handleDownloadReport} disabled={loadingReport} variant="outline" className="mt-4 w-full md:w-auto">
                {loadingReport ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Generando...
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4 mr-2" />
                    Descargar Reporte
                  </>
                )}
              </Button>
            </div>
          </div>
        </Card>

        {/* Detailed Certificate */}
        <Card className="p-6">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-green-500/10 rounded-lg">
              <FileText className="h-6 w-6 text-green-600" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-lg">Certificado Detallado</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Reporte completo con tabla de inspección de todos los dispositivos, estado, mantenimiento y
                observaciones.
              </p>
              <Button
                onClick={handleDownloadDetailed}
                disabled={loadingDetailed}
                variant="outline"
                className="mt-4 w-full md:w-auto bg-transparent"
              >
                {loadingDetailed ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Generando...
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4 mr-2" />
                    Descargar Detallado
                  </>
                )}
              </Button>
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}
