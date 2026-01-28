"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Loader2, QrCode } from "lucide-react"
import { getLocationDevicesQR } from "@/actions/device-qr"
import { toast } from "sonner"
import jsPDF from "jspdf"
import QRCode from "qrcode"

interface DownloadQRPDFProps {
  locationId: string
  locationName: string
  clientName?: string
}

export function DownloadQRPDF({ locationId, locationName, clientName }: DownloadQRPDFProps) {
  const [loading, setLoading] = useState(false)

  const handleDownload = async () => {
    setLoading(true)
    try {
      const result = await getLocationDevicesQR(locationId)

      if (!result.success || !result.data || result.data.length === 0) {
        toast.error("No hay dispositivos para generar QR")
        return
      }

      const devices = result.data
      const pdf = new jsPDF("p", "mm", "a4")
      const pageWidth = pdf.internal.pageSize.getWidth()
      const pageHeight = pdf.internal.pageSize.getHeight()

      // Configuración de grid: 3 columnas x 4 filas = 12 QR por página
      const cols = 3
      const rows = 4
      const qrSize = 45
      const marginX = (pageWidth - cols * qrSize) / (cols + 1)
      const marginY = 20
      const cellHeight = (pageHeight - marginY * 2) / rows

      // Título de la primera página
      pdf.setFontSize(16)
      pdf.setFont("helvetica", "bold")
      pdf.text(`Códigos QR - ${locationName}`, pageWidth / 2, 10, { align: "center" })
      if (clientName) {
        pdf.setFontSize(10)
        pdf.setFont("helvetica", "normal")
        pdf.text(clientName, pageWidth / 2, 16, { align: "center" })
      }

      let currentPage = 1
      let deviceIndex = 0

      for (const device of devices) {
        const posInPage = deviceIndex % (cols * rows)
        const col = posInPage % cols
        const row = Math.floor(posInPage / cols)

        // Nueva página si es necesario
        if (posInPage === 0 && deviceIndex > 0) {
          pdf.addPage()
          currentPage++
          pdf.setFontSize(8)
          pdf.text(`Página ${currentPage}`, pageWidth - 15, pageHeight - 5)
        }

        const x = marginX + col * (qrSize + marginX)
        const y = marginY + row * cellHeight

        // Generar QR como data URL
        const qrDataUrl = await QRCode.toDataURL(device.qr_code || "", {
          width: 200,
          margin: 1,
        })

        // Dibujar QR
        pdf.addImage(qrDataUrl, "PNG", x, y, qrSize, qrSize)

        // Texto debajo del QR
        pdf.setFontSize(12)
        pdf.setFont("helvetica", "bold")
        pdf.text(`#${device.device_number}`, x + qrSize / 2, y + qrSize + 5, {
          align: "center",
        })

        pdf.setFontSize(8)
        pdf.setFont("helvetica", "normal")
        const deviceTypeName = (device.device_types as any)?.name || "Dispositivo"
        pdf.text(deviceTypeName, x + qrSize / 2, y + qrSize + 10, {
          align: "center",
        })

        if (device.location_detail) {
          pdf.setFontSize(6)
          pdf.text(device.location_detail.substring(0, 25), x + qrSize / 2, y + qrSize + 14, { align: "center" })
        }

        // Código QR en texto pequeño
        pdf.setFontSize(5)
        pdf.setTextColor(128)
        pdf.text(device.qr_code || "", x + qrSize / 2, y + qrSize + 18, {
          align: "center",
        })
        pdf.setTextColor(0)

        deviceIndex++
      }

      // Número de página en la última
      pdf.setFontSize(8)
      pdf.text(`Página ${currentPage}`, pageWidth - 15, pageHeight - 5)

      // Descargar
      pdf.save(`QR-${locationName.replace(/\s+/g, "-")}.pdf`)
      toast.success(`PDF generado con ${devices.length} códigos QR`)
    } catch (error) {
      console.error("Error generating PDF:", error)
      toast.error("Error al generar el PDF")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Button onClick={handleDownload} disabled={loading} variant="outline">
      {loading ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Generando...
        </>
      ) : (
        <>
          <QrCode className="mr-2 h-4 w-4" />
          Descargar QR (PDF)
        </>
      )}
    </Button>
  )
}
