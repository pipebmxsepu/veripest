import jsPDF from "jspdf"
import "jspdf-autotable"
import type { CertificateData, DetailedCertificateData, DeviceInspectionRow } from "@/types/certificate"

declare module "jspdf" {
  interface jsPDF {
    autoTable: (options: any) => jsPDF
  }
}

const COLORS = {
  primary: [0, 122, 255], // Modern blue
  secondary: [88, 86, 214], // Purple accent
  success: [52, 199, 89], // Green
  warning: [255, 149, 0], // Orange
  danger: [255, 59, 48], // Red
  dark: [28, 28, 30], // Almost black
  gray: [142, 142, 147], // Medium gray
  lightGray: [242, 242, 247], // Background gray
  white: [255, 255, 255],
}

export class ModernCertificateGenerator {
  private doc: jsPDF
  private readonly MARGIN = 15
  private readonly PAGE_WIDTH = 210
  private readonly PAGE_HEIGHT = 297
  private currentY = this.MARGIN

  constructor() {
    this.doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    })
  }

  generateSimplifiedCertificate(data: CertificateData): Blob {
    this.addModernHeader(data)
    this.addCertificateHero(data)
    this.addKPISection(data)
    this.addPropertySection(data)
    this.addTreatmentDetails(data)
    this.addModernProductsTable(data.productApplications)
    this.addObservationsSection(data)
    this.addModernSignatures(data)
    this.addModernFooter(data)

    return this.doc.output("blob")
  }

  generateDetailedCertificate(data: DetailedCertificateData): Blob {
    this.doc = new jsPDF({
      orientation: "landscape",
      unit: "mm",
      format: "a4",
    })

    this.addModernHeader(data)
    this.addReportHeader(data)
    this.addInspectionSummary(data.deviceInspections)
    this.addModernDeviceTable(data.deviceInspections)
    this.addModernFooter(data)

    return this.doc.output("blob")
  }

  private addModernHeader(data: CertificateData) {
    // Subtle background bar
    this.doc.setFillColor(...COLORS.lightGray)
    this.doc.rect(0, 0, this.PAGE_WIDTH, 35, "F")

    // Company logo placeholder
    if (data.companyLogo) {
      this.doc.addImage(data.companyLogo, "PNG", this.MARGIN, this.MARGIN, 25, 15)
    } else {
      // Modern logo placeholder with initials
      this.doc.setFillColor(...COLORS.primary)
      this.doc.roundedRect(this.MARGIN, this.MARGIN, 25, 15, 2, 2, "F")
      this.doc.setTextColor(...COLORS.white)
      this.doc.setFontSize(14)
      this.doc.setFont("helvetica", "bold")
      const initials = data.companyName
        .split(" ")
        .map((w) => w[0])
        .join("")
        .substring(0, 3)
      this.doc.text(initials, this.MARGIN + 12.5, this.MARGIN + 10, { align: "center" })
    }

    // Company info - modern right-aligned
    this.doc.setTextColor(...COLORS.dark)
    this.doc.setFontSize(16)
    this.doc.setFont("helvetica", "bold")
    this.doc.text(data.companyName, this.PAGE_WIDTH - this.MARGIN, this.MARGIN + 5, { align: "right" })

    this.doc.setFontSize(9)
    this.doc.setFont("helvetica", "normal")
    this.doc.setTextColor(...COLORS.gray)
    this.doc.text(`RUT: ${data.companyRUT}`, this.PAGE_WIDTH - this.MARGIN, this.MARGIN + 11, { align: "right" })
    this.doc.text(data.companyAddress, this.PAGE_WIDTH - this.MARGIN, this.MARGIN + 15, { align: "right" })
    this.doc.text(`${data.companyPhone} | ${data.companyEmail}`, this.PAGE_WIDTH - this.MARGIN, this.MARGIN + 19, {
      align: "right",
    })

    this.currentY = 40
  }

  private addCertificateHero(data: CertificateData) {
    // Accent line
    this.doc.setDrawColor(...COLORS.primary)
    this.doc.setLineWidth(0.5)
    this.doc.line(this.MARGIN, this.currentY, this.PAGE_WIDTH - this.MARGIN, this.currentY)

    this.currentY += 10

    // Main title
    this.doc.setTextColor(...COLORS.dark)
    this.doc.setFontSize(20)
    this.doc.setFont("helvetica", "bold")
    this.doc.text("Certificado de Saneamiento Ambiental", this.PAGE_WIDTH / 2, this.currentY, { align: "center" })

    this.currentY += 8

    // Folio badge
    const folioWidth = 50
    const folioX = (this.PAGE_WIDTH - folioWidth) / 2
    this.doc.setFillColor(...COLORS.primary)
    this.doc.roundedRect(folioX, this.currentY - 4, folioWidth, 10, 2, 2, "F")

    this.doc.setTextColor(...COLORS.white)
    this.doc.setFontSize(12)
    this.doc.setFont("helvetica", "bold")
    this.doc.text(`FOLIO N° ${data.folioNumber}`, this.PAGE_WIDTH / 2, this.currentY + 2, { align: "center" })

    this.currentY += 12
  }

  private addKPISection(data: CertificateData) {
    const kpiWidth = (this.PAGE_WIDTH - 2 * this.MARGIN - 10) / 3
    const kpiHeight = 22

    // Service Date KPI
    this.drawKPICard(
      this.MARGIN,
      this.currentY,
      kpiWidth,
      kpiHeight,
      "Fecha de Servicio",
      data.serviceDate,
      COLORS.primary,
    )

    // Service Type KPI
    this.drawKPICard(
      this.MARGIN + kpiWidth + 5,
      this.currentY,
      kpiWidth,
      kpiHeight,
      "Tipo de Tratamiento",
      data.treatmentType,
      COLORS.secondary,
    )

    // Expiration Date KPI
    this.drawKPICard(
      this.MARGIN + 2 * (kpiWidth + 5),
      this.currentY,
      kpiWidth,
      kpiHeight,
      "Vigencia hasta",
      data.expirationDate,
      COLORS.success,
    )

    this.currentY += kpiHeight + 10
  }

  private drawKPICard(
    x: number,
    y: number,
    width: number,
    height: number,
    label: string,
    value: string,
    color: number[],
  ) {
    // Card background
    this.doc.setFillColor(...COLORS.lightGray)
    this.doc.roundedRect(x, y, width, height, 2, 2, "F")

    // Accent bar
    this.doc.setFillColor(...color)
    this.doc.roundedRect(x, y, width, 4, 2, 2, "F")

    // Label
    this.doc.setTextColor(...COLORS.gray)
    this.doc.setFontSize(8)
    this.doc.setFont("helvetica", "normal")
    this.doc.text(label, x + width / 2, y + 10, { align: "center" })

    // Value
    this.doc.setTextColor(...COLORS.dark)
    this.doc.setFontSize(11)
    this.doc.setFont("helvetica", "bold")
    const lines = this.doc.splitTextToSize(value, width - 4)
    this.doc.text(lines, x + width / 2, y + 16, { align: "center" })
  }

  private addPropertySection(data: CertificateData) {
    this.addSectionHeader("Identificación del Inmueble")

    const cardWidth = (this.PAGE_WIDTH - 2 * this.MARGIN - 5) / 2

    // Property card
    this.drawInfoCard(this.MARGIN, this.currentY, cardWidth, "Inmueble Tratado", [
      { label: "Nombre", value: data.clientName },
      { label: "Dirección", value: data.propertyAddress },
      { label: "Tipo", value: data.propertyType },
    ])

    // Owner card
    this.drawInfoCard(this.MARGIN + cardWidth + 5, this.currentY, cardWidth, "Propietario", [
      { label: "Razón Social", value: data.propertyOwner },
      { label: "Dirección", value: data.propertyOwnerAddress },
    ])

    this.currentY += 35
  }

  private drawInfoCard(
    x: number,
    y: number,
    width: number,
    title: string,
    items: Array<{ label: string; value: string }>,
  ) {
    const height = 30 + items.length * 5

    // Card border
    this.doc.setDrawColor(...COLORS.lightGray)
    this.doc.setLineWidth(0.3)
    this.doc.roundedRect(x, y, width, height, 2, 2, "S")

    // Title bar
    this.doc.setFillColor(...COLORS.primary)
    this.doc.roundedRect(x, y, width, 7, 2, 2, "F")

    this.doc.setTextColor(...COLORS.white)
    this.doc.setFontSize(9)
    this.doc.setFont("helvetica", "bold")
    this.doc.text(title, x + 3, y + 5)

    // Items
    let itemY = y + 12
    this.doc.setTextColor(...COLORS.dark)
    items.forEach((item) => {
      this.doc.setFontSize(8)
      this.doc.setFont("helvetica", "bold")
      this.doc.setTextColor(...COLORS.gray)
      this.doc.text(`${item.label}:`, x + 3, itemY)

      this.doc.setFont("helvetica", "normal")
      this.doc.setTextColor(...COLORS.dark)
      const valueLines = this.doc.splitTextToSize(item.value, width - 30)
      this.doc.text(valueLines, x + 25, itemY)

      itemY += valueLines.length * 4 + 1
    })
  }

  private addTreatmentDetails(data: CertificateData) {
    this.addSectionHeader("Detalles del Tratamiento")

    // Areas treated
    this.doc.setFontSize(9)
    this.doc.setFont("helvetica", "bold")
    this.doc.setTextColor(...COLORS.gray)
    this.doc.text("Áreas Tratadas:", this.MARGIN, this.currentY)

    this.doc.setFont("helvetica", "normal")
    this.doc.setTextColor(...COLORS.dark)
    const areasText = data.areasTreated.join(", ")
    const areasLines = this.doc.splitTextToSize(areasText, this.PAGE_WIDTH - 2 * this.MARGIN - 35)
    this.doc.text(areasLines, this.MARGIN + 35, this.currentY)

    this.currentY += areasLines.length * 5 + 3

    // Methodology
    this.doc.setFont("helvetica", "bold")
    this.doc.setTextColor(...COLORS.gray)
    this.doc.text("Metodología:", this.MARGIN, this.currentY)

    this.doc.setFont("helvetica", "normal")
    this.doc.setTextColor(...COLORS.dark)
    this.doc.text("M.I.P (Manejo Integrado de Plagas)", this.MARGIN + 35, this.currentY)

    this.currentY += 10
  }

  private addModernProductsTable(
    products: Array<{
      productName: string
      activeIngredient: string
      concentration: string
      quantity: string
    }>,
  ) {
    this.addSectionHeader("Productos Aplicados")

    this.doc.autoTable({
      startY: this.currentY,
      head: [["Producto", "Ingrediente Activo", "Concentración", "Cantidad"]],
      body: products.map((p) => [p.productName, p.activeIngredient, p.concentration, p.quantity]),
      theme: "grid",
      headStyles: {
        fillColor: COLORS.primary,
        fontSize: 9,
        fontStyle: "bold",
        textColor: COLORS.white,
      },
      bodyStyles: {
        fontSize: 9,
        textColor: COLORS.dark,
      },
      alternateRowStyles: {
        fillColor: COLORS.lightGray,
      },
      margin: { left: this.MARGIN, right: this.MARGIN },
    })

    this.currentY = (this.doc as any).lastAutoTable.finalY + 8
  }

  private addObservationsSection(data: CertificateData) {
    // Observations
    this.addSectionHeader("Observaciones")
    this.addStyledText(data.observations)
    this.currentY += 5

    // Recommendations
    this.addSectionHeader("Recomendaciones")
    this.addStyledText(data.recommendations)
    this.currentY += 12
  }

  private addModernSignatures(data: CertificateData) {
    const signatureY = this.currentY
    const columnWidth = (this.PAGE_WIDTH - 2 * this.MARGIN) / 3

    // QR Code section
    if (data.qrCodeUrl) {
      const qrSize = 30
      this.doc.setFillColor(...COLORS.lightGray)
      this.doc.roundedRect(this.MARGIN, signatureY, qrSize + 4, qrSize + 12, 2, 2, "F")
      this.doc.addImage(data.qrCodeUrl, "PNG", this.MARGIN + 2, signatureY + 2, qrSize, qrSize)

      this.doc.setFontSize(7)
      this.doc.setTextColor(...COLORS.gray)
      this.doc.text("Validar certificado", this.MARGIN + qrSize / 2 + 2, signatureY + qrSize + 6, { align: "center" })
    }

    // Technician signature
    const techX = this.MARGIN + columnWidth
    if (data.technicianSignature) {
      this.doc.addImage(data.technicianSignature, "PNG", techX - 15, signatureY - 5, 35, 20)
    }

    this.doc.setDrawColor(...COLORS.gray)
    this.doc.setLineWidth(0.3)
    this.doc.line(techX - 20, signatureY + 18, techX + 20, signatureY + 18)

    this.doc.setFontSize(10)
    this.doc.setFont("helvetica", "bold")
    this.doc.setTextColor(...COLORS.dark)
    this.doc.text(data.technicianName, techX, signatureY + 23, { align: "center" })

    this.doc.setFontSize(8)
    this.doc.setFont("helvetica", "normal")
    this.doc.setTextColor(...COLORS.gray)
    this.doc.text(data.technicianTitle, techX, signatureY + 27, { align: "center" })

    // Client signature
    const clientX = this.MARGIN + 2 * columnWidth
    if (data.clientSignature) {
      this.doc.addImage(data.clientSignature, "PNG", clientX - 15, signatureY - 5, 35, 20)
    }

    this.doc.setDrawColor(...COLORS.gray)
    this.doc.line(clientX - 20, signatureY + 18, clientX + 20, signatureY + 18)

    this.doc.setFontSize(10)
    this.doc.setFont("helvetica", "bold")
    this.doc.setTextColor(...COLORS.dark)
    this.doc.text(data.clientName, clientX, signatureY + 23, { align: "center" })

    this.doc.setFontSize(8)
    this.doc.setFont("helvetica", "normal")
    this.doc.setTextColor(...COLORS.gray)
    this.doc.text(data.clientPosition, clientX, signatureY + 27, { align: "center" })

    this.currentY = signatureY + 35
  }

  private addInspectionSummary(inspections: DeviceInspectionRow[]) {
    const total = inspections.length
    const ratio = (key: "activityPresent" | "stationOperational") => {
      const known = inspections.filter((item) => typeof item[key] === "boolean")
      const count = known.filter((item) => item[key] === true).length
      return known.length ? `${count}/${known.length} (${Math.round(count * 100 / known.length)}%)` : "Sin dato"
    }
    const recorded = inspections.flatMap((item) => item.consumptionPercentage === null ? [] : [item.consumptionPercentage])
    const avgConsumption = recorded.length ? `${(recorded.reduce((sum, value) => sum + value, 0) / recorded.length).toFixed(1)}%` : "Sin dato"

    this.addSectionHeader("Resumen de Inspección")

    const kpiWidth = 60
    const kpiHeight = 20
    const spacing = 10
    const startX = (297 - (4 * kpiWidth + 3 * spacing)) / 2 // Centered for landscape

    this.drawKPICard(startX, this.currentY, kpiWidth, kpiHeight, "Total Dispositivos", total.toString(), COLORS.primary)
    this.drawKPICard(
      startX + kpiWidth + spacing,
      this.currentY,
      kpiWidth,
      kpiHeight,
      "Con Actividad",
      ratio("activityPresent"),
      COLORS.warning,
    )
    this.drawKPICard(
      startX + 2 * (kpiWidth + spacing),
      this.currentY,
      kpiWidth,
      kpiHeight,
      "Operativos",
      ratio("stationOperational"),
      COLORS.success,
    )
    this.drawKPICard(
      startX + 3 * (kpiWidth + spacing),
      this.currentY,
      kpiWidth,
      kpiHeight,
      "Consumo Promedio",
      avgConsumption,
      COLORS.secondary,
    )

    this.currentY += kpiHeight + 10
  }

  private addModernDeviceTable(inspections: DeviceInspectionRow[]) {
    const tableData = inspections.map((inspection) => [
      inspection.deviceCode,
      inspection.area,
      inspection.perimeter,
      inspection.stationType,
      inspection.stationPresent === null ? "Sin dato" : inspection.stationPresent ? "Sí" : "No",
      inspection.activityPresent === null ? "Sin dato" : inspection.activityPresent ? "Sí" : "No",
      inspection.consumptionPercentage === null ? "Sin dato" : `${inspection.consumptionPercentage}%`,
      inspection.conservationState,
      inspection.baitRepositioned ? "✓" : "✗",
      inspection.notes || "-",
    ])

    this.doc.autoTable({
      startY: this.currentY,
      head: [
        ["PDC", "Área", "Perímetro", "Tipo", "Presente", "Actividad", "Consumo", "Estado", "Cebo Repuesto", "Notas"],
      ],
      body: tableData,
      theme: "grid",
      headStyles: {
        fillColor: COLORS.primary,
        fontSize: 8,
        fontStyle: "bold",
        textColor: COLORS.white,
        halign: "center",
      },
      bodyStyles: {
        fontSize: 7,
        textColor: COLORS.dark,
      },
      alternateRowStyles: {
        fillColor: COLORS.lightGray,
      },
      columnStyles: {
        4: { halign: "center" },
        5: { halign: "center" },
        6: { halign: "center" },
        8: { halign: "center" },
      },
      margin: { left: 10, right: 10 },
      didParseCell: (data: any) => {
        // Color code activity
        if (data.column.index === 5 && data.cell.raw === "✓") {
          data.cell.styles.textColor = COLORS.danger
          data.cell.styles.fontStyle = "bold"
        }
        // Color code operational status
        if (data.column.index === 4 && data.cell.raw === "✓") {
          data.cell.styles.textColor = COLORS.success
        }
      },
    })

    this.currentY = (this.doc as any).lastAutoTable.finalY + 5
  }

  // Helper methods
  private addSectionHeader(title: string) {
    this.doc.setFillColor(...COLORS.primary)
    this.doc.rect(this.MARGIN, this.currentY - 1, 3, 6, "F")

    this.doc.setFontSize(11)
    this.doc.setFont("helvetica", "bold")
    this.doc.setTextColor(...COLORS.dark)
    this.doc.text(title, this.MARGIN + 5, this.currentY + 3)
    this.currentY += 9
  }

  private addStyledText(text: string) {
    this.doc.setFontSize(9)
    this.doc.setFont("helvetica", "normal")
    this.doc.setTextColor(...COLORS.dark)
    const lines = this.doc.splitTextToSize(text, this.PAGE_WIDTH - 2 * this.MARGIN)
    this.doc.text(lines, this.MARGIN, this.currentY)
    this.currentY += lines.length * 4
  }

  private addReportHeader(data: CertificateData) {
    this.doc.setFontSize(16)
    this.doc.setFont("helvetica", "bold")
    this.doc.setTextColor(...COLORS.dark)
    this.doc.text(`Reporte Detallado - ${data.serviceType}`, 148.5, this.currentY, { align: "center" })

    this.currentY += 6

    this.doc.setFontSize(10)
    this.doc.setFont("helvetica", "normal")
    this.doc.setTextColor(...COLORS.gray)
    this.doc.text(`Cliente: ${data.clientName} | Folio: ${data.folioNumber}`, 148.5, this.currentY, { align: "center" })

    this.currentY += 10
  }

  private addModernFooter(data: CertificateData) {
    const footerY = this.PAGE_HEIGHT - 12

    // Modern footer with gradient simulation
    this.doc.setFillColor(...COLORS.primary)
    this.doc.rect(0, footerY, this.PAGE_WIDTH, 12, "F")

    this.doc.setTextColor(...COLORS.white)
    this.doc.setFontSize(8)
    this.doc.setFont("helvetica", "normal")

    const footerText = `${data.companyName} | ${data.companyPhone} | ${data.companyEmail} | ${data.companyAddress}`
    this.doc.text(footerText, this.PAGE_WIDTH / 2, footerY + 7, { align: "center" })
  }
}

export function downloadPDF(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
