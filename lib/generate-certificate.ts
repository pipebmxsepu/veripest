"use client"

import jsPDF from "jspdf"
import autoTable from "jspdf-autotable"

export interface CertificateData {
  // Service info
  serviceNumber: string
  serviceDate: string
  serviceType: string
  // Client/location
  clientName: string
  locationName: string
  locationAddress: string
  // Technician
  technicianName: string
  // Inspections
  devices: {
    number: number
    typeName: string
    inspected: boolean
    conservationState?: string
    hasActivity?: boolean
    baitConsumed?: string
    baitReplenished?: boolean
    captured?: boolean
    capturedSpecies?: string
    capturedCount?: number
    observations?: string
  }[]
  // Materials
  materials: {
    name: string
    quantity: number
    unit: string
  }[]
  // Summary
  observations: string
  recommendations: string
  // Client representative
  clientRepName: string
  clientRepRut: string
  clientRepEmail: string
  signatureDataUrl: string | null
  // Completion
  completedAt: string
}

export function generateServiceCertificate(data: CertificateData): void {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" })
  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()
  const margin = 15
  const contentW = pageW - margin * 2

  // ── Colors ──────────────────────────────────────────────────────────────
  const green = [45, 106, 79] as [number, number, number]
  const darkGreen = [27, 67, 50] as [number, number, number]
  const lightGray = [245, 247, 245] as [number, number, number]
  const midGray = [120, 130, 120] as [number, number, number]
  const textDark = [30, 40, 35] as [number, number, number]

  let y = 0

  // ── Header banner ────────────────────────────────────────────────────────
  doc.setFillColor(...green)
  doc.rect(0, 0, pageW, 38, "F")

  doc.setFillColor(...darkGreen)
  doc.rect(0, 33, pageW, 5, "F")

  doc.setFont("helvetica", "bold")
  doc.setFontSize(20)
  doc.setTextColor(255, 255, 255)
  doc.text("VERIPEST", margin, 17)

  doc.setFont("helvetica", "normal")
  doc.setFontSize(9)
  doc.setTextColor(200, 230, 215)
  doc.text("Control de Plagas Profesional", margin, 24)

  // Certificate title (right side)
  doc.setFont("helvetica", "bold")
  doc.setFontSize(13)
  doc.setTextColor(255, 255, 255)
  doc.text("CERTIFICADO DE SERVICIO", pageW - margin, 14, { align: "right" })

  doc.setFont("helvetica", "normal")
  doc.setFontSize(9)
  doc.setTextColor(200, 230, 215)
  doc.text(`N° ${data.serviceNumber}`, pageW - margin, 21, { align: "right" })
  doc.text(data.serviceDate, pageW - margin, 27, { align: "right" })

  y = 48

  // ── Service info strip ───────────────────────────────────────────────────
  doc.setFillColor(...lightGray)
  doc.roundedRect(margin, y, contentW, 24, 2, 2, "F")

  doc.setFont("helvetica", "bold")
  doc.setFontSize(8)
  doc.setTextColor(...midGray)
  doc.text("TIPO DE SERVICIO", margin + 5, y + 6)
  doc.text("FECHA DE REALIZACIÓN", margin + 70, y + 6)
  doc.text("COMPLETADO A LAS", margin + 140, y + 6)

  doc.setFont("helvetica", "bold")
  doc.setFontSize(10)
  doc.setTextColor(...textDark)
  doc.text(data.serviceType, margin + 5, y + 14)
  doc.text(data.serviceDate, margin + 70, y + 14)
  doc.text(data.completedAt, margin + 140, y + 14)

  y += 30

  // ── Two-column block: Client + Location ──────────────────────────────────
  const colW = (contentW - 5) / 2

  // Client box
  doc.setFillColor(255, 255, 255)
  doc.setDrawColor(...green)
  doc.setLineWidth(0.5)
  doc.roundedRect(margin, y, colW, 28, 2, 2, "FD")

  doc.setFont("helvetica", "bold")
  doc.setFontSize(7)
  doc.setTextColor(...green)
  doc.text("CLIENTE", margin + 4, y + 6)

  doc.setFont("helvetica", "bold")
  doc.setFontSize(10)
  doc.setTextColor(...textDark)
  doc.text(data.clientName, margin + 4, y + 13, { maxWidth: colW - 8 })

  // Location box
  const col2X = margin + colW + 5
  doc.setFillColor(255, 255, 255)
  doc.setDrawColor(...green)
  doc.roundedRect(col2X, y, colW, 28, 2, 2, "FD")

  doc.setFont("helvetica", "bold")
  doc.setFontSize(7)
  doc.setTextColor(...green)
  doc.text("SEDE / DIRECCIÓN", col2X + 4, y + 6)

  doc.setFont("helvetica", "bold")
  doc.setFontSize(9)
  doc.setTextColor(...textDark)
  doc.text(data.locationName, col2X + 4, y + 13, { maxWidth: colW - 8 })

  doc.setFont("helvetica", "normal")
  doc.setFontSize(8)
  doc.setTextColor(...midGray)
  const addrLines = doc.splitTextToSize(data.locationAddress, colW - 8) as string[]
  doc.text(addrLines[0] ?? "", col2X + 4, y + 20)

  y += 34

  // ── Devices table ────────────────────────────────────────────────────────
  doc.setFont("helvetica", "bold")
  doc.setFontSize(10)
  doc.setTextColor(...green)
  doc.text("Detalle de Dispositivos Inspeccionados", margin, y + 5)
  y += 9

  const deviceRows = data.devices.map((d) => {
    const status = d.inspected ? "Inspeccionado" : "Sin inspeccionar"
    const activity = d.hasActivity == null ? "—" : d.hasActivity ? "Si" : "No"
    const bait = d.baitConsumed ?? "—"
    const detail = d.captured
      ? `Capturado: ${d.capturedSpecies ?? "—"} (${d.capturedCount ?? 1})`
      : d.conservationState ?? "—"
    return [
      d.number.toString(),
      d.typeName,
      status,
      activity,
      bait,
      detail,
    ]
  })

  autoTable(doc, {
    startY: y,
    head: [["#", "Tipo", "Estado", "Actividad", "Consumo", "Detalle"]],
    body: deviceRows,
    theme: "striped",
    styles: { fontSize: 7.5, cellPadding: 2.5, textColor: textDark },
    headStyles: { fillColor: green, textColor: [255, 255, 255], fontStyle: "bold", fontSize: 7.5 },
    alternateRowStyles: { fillColor: [249, 252, 250] },
    columnStyles: {
      0: { cellWidth: 10 },
      1: { cellWidth: 38 },
      2: { cellWidth: 28 },
      3: { cellWidth: 20 },
      4: { cellWidth: 20 },
      5: { cellWidth: "auto" },
    },
    margin: { left: margin, right: margin },
  })

  y = (doc as any).lastAutoTable.finalY + 8

  // ── Materials used ────────────────────────────────────────────────────────
  if (data.materials.length > 0) {
    // Check if we need a new page
    if (y > pageH - 70) {
      doc.addPage()
      y = 20
    }

    doc.setFont("helvetica", "bold")
    doc.setFontSize(10)
    doc.setTextColor(...green)
    doc.text("Materiales Utilizados", margin, y + 5)
    y += 9

    autoTable(doc, {
      startY: y,
      head: [["Material", "Cantidad", "Unidad"]],
      body: data.materials.map((m) => [m.name, m.quantity.toString(), m.unit]),
      theme: "striped",
      styles: { fontSize: 8, cellPadding: 2.5, textColor: textDark },
      headStyles: { fillColor: green, textColor: [255, 255, 255], fontStyle: "bold", fontSize: 8 },
      alternateRowStyles: { fillColor: [249, 252, 250] },
      margin: { left: margin, right: margin },
    })

    y = (doc as any).lastAutoTable.finalY + 8
  }

  // ── Observations & Recommendations ──────────────────────────────────────
  if (data.observations || data.recommendations) {
    if (y > pageH - 60) {
      doc.addPage()
      y = 20
    }

    if (data.observations) {
      doc.setFont("helvetica", "bold")
      doc.setFontSize(9)
      doc.setTextColor(...green)
      doc.text("Observaciones", margin, y)
      y += 5

      doc.setFont("helvetica", "normal")
      doc.setFontSize(8.5)
      doc.setTextColor(...textDark)
      const obsLines = doc.splitTextToSize(data.observations, contentW) as string[]
      doc.text(obsLines, margin, y)
      y += obsLines.length * 4.5 + 4
    }

    if (data.recommendations) {
      doc.setFont("helvetica", "bold")
      doc.setFontSize(9)
      doc.setTextColor(...green)
      doc.text("Recomendaciones", margin, y)
      y += 5

      doc.setFont("helvetica", "normal")
      doc.setFontSize(8.5)
      doc.setTextColor(...textDark)
      const recLines = doc.splitTextToSize(data.recommendations, contentW) as string[]
      doc.text(recLines, margin, y)
      y += recLines.length * 4.5 + 4
    }
  }

  // ── Signature block ──────────────────────────────────────────────────────
  const sigBlockH = data.signatureDataUrl ? 50 : 38
  if (y > pageH - sigBlockH - 20) {
    doc.addPage()
    y = 20
  }

  y += 4
  doc.setDrawColor(...green)
  doc.setLineWidth(0.3)
  doc.line(margin, y, pageW - margin, y)
  y += 6

  doc.setFont("helvetica", "bold")
  doc.setFontSize(9)
  doc.setTextColor(...green)
  doc.text("Conformidad del Cliente", margin, y)
  y += 5

  // Client rep details
  if (data.clientRepName) {
    doc.setFont("helvetica", "normal")
    doc.setFontSize(8.5)
    doc.setTextColor(...textDark)
    doc.text(`Representante: ${data.clientRepName}`, margin, y)
    y += 4.5
    if (data.clientRepRut) {
      doc.text(`RUT: ${data.clientRepRut}`, margin, y)
      y += 4.5
    }
    if (data.clientRepEmail) {
      doc.text(`Correo: ${data.clientRepEmail}`, margin, y)
      y += 4.5
    }
  }

  // Signature image
  if (data.signatureDataUrl) {
    y += 2
    doc.setFont("helvetica", "normal")
    doc.setFontSize(7.5)
    doc.setTextColor(...midGray)
    doc.text("Firma:", margin, y)
    y += 2
    try {
      doc.addImage(data.signatureDataUrl, "PNG", margin, y, 70, 22)
      y += 24
    } catch {
      // signature image failed — skip
    }
  } else {
    // Blank signature line
    y += 8
    doc.setDrawColor(...midGray)
    doc.setLineWidth(0.3)
    doc.line(margin, y, margin + 80, y)
    doc.setFont("helvetica", "normal")
    doc.setFontSize(7.5)
    doc.setTextColor(...midGray)
    doc.text("Firma del representante", margin, y + 4)
    y += 10
  }

  // Technician name
  doc.setFont("helvetica", "normal")
  doc.setFontSize(8)
  doc.setTextColor(...midGray)
  doc.text(`Técnico responsable: ${data.technicianName}`, pageW - margin, y, { align: "right" })

  // ── Footer on every page ─────────────────────────────────────────────────
  const totalPages = (doc.internal as any).getNumberOfPages()
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i)
    doc.setFillColor(...lightGray)
    doc.rect(0, pageH - 10, pageW, 10, "F")
    doc.setFont("helvetica", "normal")
    doc.setFontSize(7)
    doc.setTextColor(...midGray)
    doc.text("VeriPest — Control de Plagas Profesional", margin, pageH - 4)
    doc.text(`Página ${i} de ${totalPages}`, pageW - margin, pageH - 4, { align: "right" })
    doc.text(`Certificado generado el ${data.completedAt}`, pageW / 2, pageH - 4, { align: "center" })
  }

  // ── Open PDF ─────────────────────────────────────────────────────────────
  // Use bloburl + window.open so the PDF renders in a new tab on mobile and
  // inside iframes, instead of triggering a silent download via doc.save().
  const blobUrl = doc.output("bloburl")
  const win = window.open(blobUrl as unknown as string, "_blank")
  // Fallback: if the browser blocked the popup, force a download instead
  if (!win) {
    const fileName = `certificado-${data.serviceNumber}-${data.serviceDate.replace(/\//g, "-")}.pdf`
    doc.save(fileName)
  }
}
