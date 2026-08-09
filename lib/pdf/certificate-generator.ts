import jsPDF from "jspdf"
import { applyPlugin } from "jspdf-autotable"
import type { CertificateData, DetailedCertificateData, DeviceInspectionRow } from "@/types/certificate"

// jspdf-autotable v5 dejo de garantizar que el import de solo efectos
// secundarios ("import 'jspdf-autotable'") parche jsPDF.prototype.autoTable
// de forma confiable bajo el code-splitting de Next.js -- el import se
// resolvia, pero el metodo nunca terminaba adjuntado a la clase que este
// archivo instancia ("TypeError: this.doc.autoTable is not a function"),
// asi que NINGUN certificado (simple ni detallado) se generaba nunca,
// aunque los datos ya llegaran bien. applyPlugin() hace el parche de forma
// explicita, sin depender de que el bundler ejecute el side effect a tiempo.
applyPlugin(jsPDF)

// Extend jsPDF type
declare module "jspdf" {
  interface jsPDF {
    autoTable: (options: any) => jsPDF
    lastAutoTable: { finalY: number }
  }
}

const BRAND_COLOR: [number, number, number] = [0, 100, 150]
const FOOTER_COLOR: [number, number, number] = [0, 120, 100]

export class CertificateGenerator {
  private doc: jsPDF
  private readonly MARGIN = 18
  // A4: 210x297 en portrait. Antes estos eran "readonly" fijos en 210/297
  // incluso para generateDetailedCertificate, que crea el doc en landscape
  // (297x210 reales) -- el pie de pagina se dibujaba en Y=297-15=282mm,
  // fuera de una hoja que solo mide 210mm de alto (por eso no se veia), y
  // el titulo del encabezado se alineaba a la derecha usando 210mm en vez
  // de los 297mm reales, dejando todo el bloque de titulo/folio corrido
  // hacia la izquierda. Ahora se recalculan segun la orientacion real.
  private PAGE_WIDTH = 210
  private PAGE_HEIGHT = 297
  private currentY = this.MARGIN

  constructor() {
    this.doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    })
  }

  // ─── Certificado formal (documento legal, respaldado por el Responsable
  // Técnico de la empresa) ──────────────────────────────────────────────
  generateSimplifiedCertificate(data: CertificateData): Blob {
    this.doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" })
    this.PAGE_WIDTH = 210
    this.PAGE_HEIGHT = 297
    this.currentY = this.MARGIN

    this.renderCertificateBody(data)

    return this.doc.output("blob")
  }

  // Contenido completo del certificado formal -- extraido a un metodo
  // aparte para poder reutilizarlo como primera pagina del "Monitoreo
  // Detallado" (generateDetailedCertificate), que ahora es: pagina 1 =
  // certificado igual al simplificado, paginas siguientes = tabla de
  // inspeccion por unidad en landscape, igual a como lo entrega la
  // competencia (un solo PDF con ambas partes, no un documento aparte).
  private renderCertificateBody(data: CertificateData) {
    this.addHeader(data, "Certificado por Aplicación de Servicios de Saneamiento Ambiental")
    this.addSpacer(6)

    this.addBodyText(
      `Se otorga el presente certificado por prestación de servicios de saneamiento ambiental en el siguiente inmueble:`,
    )
    this.addSpacer(5)

    this.addTwoColumnSection(
      {
        title: "Identificación del Inmueble Tratado",
        items: [
          { label: "Nombre", value: data.clientName },
          { label: "Dirección", value: data.propertyAddress },
          { label: "Tipo Inmueble", value: data.propertyType },
        ],
      },
      {
        title: "Identificación del Propietario",
        items: [
          { label: "Nombre/Razón Social", value: data.propertyOwner },
          { label: "RUT", value: data.clientRUT || "—" },
          { label: "Dirección", value: data.propertyOwnerAddress },
        ],
      },
    )

    this.addSpacer(6)

    this.addTwoColumnSection(
      {
        title: "Entidad o Persona que Solicitó el Trabajo",
        items: [{ label: "Nombre", value: data.requestedByName }],
      },
      {
        title: "Diagnóstico Previo",
        items: [
          { label: "Especies a controlar", value: data.pestSpecies || "Sin diagnóstico registrado" },
          { label: "Grado de infestación", value: data.infestationGrade || "—" },
        ],
      },
    )

    this.addSpacer(6)

    this.addTwoColumnSection(
      {
        title: "Tratamientos Realizados",
        items: [
          { label: "", value: data.serviceCategoryNames.length ? data.serviceCategoryNames.join(", ") : data.treatmentType },
          { label: "Lugares Tratados", value: data.areasTreated.length ? data.areasTreated.join(", ") : "Interior, Exterior" },
        ],
      },
      {
        title: "Metodología Aplicada",
        items: [
          { label: "", value: "M.I.P (Manejo Integrado de Plagas)" },
          { label: "Fecha inicio tratamiento", value: data.treatmentDate },
          { label: "Fecha término vigencia", value: data.expirationDate },
        ],
      },
    )

    this.addSpacer(8)

    // Una tabla por tratamiento (Desratización, Higienización, etc.) en
    // vez de una unica lista generica -- igual que el certificado de
    // referencia. Cuando no hay categoria conocida, todo cae bajo un solo
    // grupo "Tratamiento Aplicado".
    if (data.productApplicationsByTreatment.length > 0) {
      for (const group of data.productApplicationsByTreatment) {
        this.ensureSpace(30)
        this.addSectionTitle(group.treatmentName)
        this.addProductsTable(group.products)
        this.addSpacer(4)
      }
    }

    this.ensureSpace(20)
    this.addSectionTitle("Observaciones")
    this.addBodyText(data.observations, true)
    this.addSpacer(6)

    this.addSectionTitle("Recomendaciones")
    this.addBodyText(data.recommendations, true)
    this.addSpacer(6)

    this.addReentryTimes(data.reentryTimes)

    this.ensureSpace(45)
    this.addSpacer(10)
    this.addCertificateSignature(data)
    this.addLegalDisclaimer()
    this.addFooter(data)
  }

  // ─── Reporte de Servicio (documento operativo: GPS, insumos, 3 firmas) ──
  generateServiceReport(data: CertificateData): Blob {
    this.doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" })
    this.PAGE_WIDTH = 210
    this.PAGE_HEIGHT = 297
    this.currentY = this.MARGIN

    this.addHeader(data, "Reporte de Servicio")
    this.addSpacer(6)

    this.addTwoColumnSection(
      {
        title: "Cliente",
        items: [
          { label: "", value: data.clientName },
          { label: "Razón Social", value: data.propertyOwner },
          { label: "RUT", value: data.clientRUT || "—" },
          { label: "Dirección", value: data.propertyAddress },
        ],
      },
      {
        title: "Servicio",
        items: [
          { label: "Fecha", value: data.serviceDate },
          { label: "Tipo", value: data.serviceCategoryNames.length ? data.serviceCategoryNames.join(", ") : data.treatmentType },
          { label: "Metodología", value: "M.I.P (Manejo Integrado de Plagas)" },
        ],
      },
    )

    this.addSpacer(6)

    // GPS de inicio y termino -- prueba de presencia fisica del tecnico en
    // terreno, capturado por su celular pero antes nunca se mostraba en
    // ningun documento.
    const gpsItems: { label: string; value: string }[] = []
    if (data.gpsVerification) {
      const g = data.gpsVerification
      gpsItems.push({ label: "Inicio", value: `${g.timestamp || "—"}  (${g.latitude.toFixed(6)}, ${g.longitude.toFixed(6)})` })
    }
    if (data.gpsVerificationEnd) {
      const g = data.gpsVerificationEnd
      gpsItems.push({ label: "Término", value: `${g.timestamp || "—"}  (${g.latitude.toFixed(6)}, ${g.longitude.toFixed(6)})` })
    }
    if (gpsItems.length > 0) {
      this.addSectionTitle("Verificación GPS de la Visita")
      for (const item of gpsItems) {
        this.doc.setFontSize(8)
        this.doc.setFont("helvetica", "bold")
        this.doc.text(`${item.label}:`, this.MARGIN, this.currentY)
        this.doc.setFont("helvetica", "normal")
        this.doc.text(item.value, this.MARGIN + 20, this.currentY)
        this.currentY += 4.5
      }
      this.addSpacer(4)
    }

    if (data.pestSpecies || data.infestationGrade) {
      this.addSectionTitle("Diagnóstico Técnico")
      this.addBodyText(`Especies a controlar: ${data.pestSpecies || "—"}`, true)
      this.addBodyText(`Grado de infestación: ${data.infestationGrade || "—"}`, true)
      this.addSpacer(4)
    }

    if (data.productApplicationsByTreatment.length > 0) {
      for (const group of data.productApplicationsByTreatment) {
        this.ensureSpace(30)
        this.addSectionTitle(group.treatmentName)
        this.addProductsTable(group.products)
        this.addSpacer(4)
      }
    }

    this.ensureSpace(20)
    this.addSectionTitle("Actividades Realizadas")
    this.addBodyText(data.observations, true)
    this.addSpacer(4)

    this.addSectionTitle("Recomendaciones y/o Observaciones")
    this.addBodyText(data.recommendations, true)
    this.addSpacer(6)

    this.addReentryTimes(data.reentryTimes)

    this.ensureSpace(55)
    this.addSpacer(10)
    this.addThreeSignatures(data)
    this.addFooter(data)

    return this.doc.output("blob")
  }

  // Certificado + monitoreo detallado por unidad, igual a como lo entrega
  // la competencia: la primera hoja es el certificado formal completo
  // (identica al que genera generateSimplifiedCertificate), y a
  // continuación una o mas hojas en landscape con la tabla de inspeccion
  // de cada unidad. Antes este documento SOLO tenia la tabla landscape,
  // sin ningun contexto del servicio ni datos de la empresa/cliente.
  generateDetailedCertificate(data: DetailedCertificateData): Blob {
    this.doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" })
    this.PAGE_WIDTH = 210
    this.PAGE_HEIGHT = 297
    this.currentY = this.MARGIN

    this.renderCertificateBody(data)

    // Pagina(s) siguientes: monitoreo por unidad, en landscape (297x210
    // reales -- ver commit anterior sobre por que hay que reasignar
    // PAGE_WIDTH/PAGE_HEIGHT al cambiar de orientacion).
    this.doc.addPage("a4", "landscape")
    this.PAGE_WIDTH = 297
    this.PAGE_HEIGHT = 210
    this.currentY = this.MARGIN

    this.addHeader(data, "Monitoreo Detallado de Unidades")
    this.addSpacer(3)
    this.addBodyText(`Estación ${data.clientName}`)
    this.addSpacer(6)

    this.addReentryTimes(data.reentryTimes)

    // Device inspections table
    this.addDeviceInspectionsTable(data.deviceInspections)

    // Registro fotografico: evidencia visual por unidad, cuando el
    // tecnico registro fotos (hoy solo algunos tipos de dispositivo
    // tienen un campo de foto configurado). Va en su propia pagina
    // landscape para no apretar la tabla de arriba.
    this.addPhotoAnnex(data.deviceInspections)

    // Cierre con firma del Responsable Técnico + QR, igual que el
    // certificado formal -- antes la tabla terminaba el documento sin
    // ningun respaldo ni verificacion.
    this.ensureSpace(40)
    this.addSpacer(6)
    this.addCertificateSignature(data)

    // Footer
    this.addFooter(data)

    return this.doc.output("blob")
  }

  private addHeader(data: CertificateData, title: string) {
    let leftY = this.MARGIN

    // Logo (si la empresa cargo uno en Ajustes)
    if (data.companyLogo) {
      try {
        this.doc.addImage(data.companyLogo, "PNG", this.MARGIN, leftY, 24, 16)
      } catch {
        // Formato de imagen no soportado por jsPDF (ej. SVG) -- se omite
        // silenciosamente, el resto del encabezado sigue funcionando.
      }
    }

    const textX = data.companyLogo ? this.MARGIN + 28 : this.MARGIN
    this.doc.setFontSize(10)
    this.doc.setFont("helvetica", "bold")
    this.doc.text(data.companyName, textX, leftY + 4)

    this.doc.setFontSize(7.5)
    this.doc.setFont("helvetica", "normal")
    this.doc.text(`RUT: ${data.companyRUT}`, textX, leftY + 8.5)
    this.doc.text(data.companyAddress, textX, leftY + 12.5)
    this.doc.text(`Tel: ${data.companyPhone}`, textX, leftY + 16.5)

    let legalY = leftY + 21
    if (data.sanitaryResolution) {
      this.doc.setFont("helvetica", "bold")
      this.doc.text("Resoluciones Sanitarias:", textX, legalY)
      this.doc.setFont("helvetica", "normal")
      const resLine = `N° ${data.sanitaryResolution.number}${data.sanitaryResolution.authority ? " " + data.sanitaryResolution.authority : ""}${data.sanitaryResolution.date ? " del " + data.sanitaryResolution.date : ""}`
      const resLines = this.doc.splitTextToSize(resLine, 80)
      this.doc.text(resLines, textX, legalY + 3.5)
      legalY += 3.5 + resLines.length * 3.2
    }
    if (data.legalRepresentative) {
      this.doc.setFont("helvetica", "bold")
      this.doc.text("Representante Legal:", textX, legalY)
      this.doc.setFont("helvetica", "normal")
      this.doc.text(
        `${data.legalRepresentative.name}${data.legalRepresentative.rut ? " RUT: " + data.legalRepresentative.rut : ""}`,
        textX,
        legalY + 3.5,
      )
      legalY += 7
    }

    // Titulo + folio, alineados a la derecha
    this.doc.setFontSize(13)
    this.doc.setFont("helvetica", "bold")
    const titleLines = this.doc.splitTextToSize(title, 78)
    this.doc.text(titleLines, this.PAGE_WIDTH - this.MARGIN, this.MARGIN + 6, { align: "right" })

    this.doc.setFontSize(11)
    this.doc.text(
      `Folio N° ${data.folioNumber}`,
      this.PAGE_WIDTH - this.MARGIN,
      this.MARGIN + 6 + titleLines.length * 5.5 + 4,
      { align: "right" },
    )

    this.currentY = Math.max(legalY, this.MARGIN + 30) + 2
    this.doc.setDrawColor(...BRAND_COLOR)
    this.doc.setLineWidth(0.4)
    this.doc.line(this.MARGIN, this.currentY, this.PAGE_WIDTH - this.MARGIN, this.currentY)
    this.currentY += 6
  }

  private addSectionTitle(title: string) {
    this.doc.setFontSize(10)
    this.doc.setFont("helvetica", "bold")
    this.doc.setTextColor(...BRAND_COLOR)
    this.doc.text(title, this.MARGIN, this.currentY)
    this.doc.setTextColor(0, 0, 0)
    this.currentY += 6
  }

  private addBodyText(text: string, small = false) {
    this.doc.setFontSize(small ? 8 : 9)
    this.doc.setFont("helvetica", "normal")

    const lines = this.doc.splitTextToSize(text, this.PAGE_WIDTH - 2 * this.MARGIN)
    this.doc.text(lines, this.MARGIN, this.currentY)
    this.currentY += lines.length * (small ? 4 : 5)
  }

  private addTwoColumnSection(
    leftColumn: { title: string; items: Array<{ label: string; value: string }> },
    rightColumn: { title: string; items: Array<{ label: string; value: string }> },
  ) {
    const startY = this.currentY
    const columnWidth = (this.PAGE_WIDTH - 2 * this.MARGIN - 10) / 2

    // Left column
    this.doc.setFontSize(9)
    this.doc.setFont("helvetica", "bold")
    this.doc.setTextColor(...BRAND_COLOR)
    this.doc.text(leftColumn.title, this.MARGIN, this.currentY)

    this.currentY += 5
    this.doc.setFontSize(8)
    this.doc.setTextColor(0, 0, 0)

    leftColumn.items.forEach((item) => {
      this.doc.setFont("helvetica", "bold")
      if (item.label) {
        this.doc.text(`${item.label}:`, this.MARGIN, this.currentY)
      }
      this.doc.setFont("helvetica", "normal")
      const textLines = this.doc.splitTextToSize(item.value || "—", columnWidth - 5)
      this.doc.text(textLines, this.MARGIN + (item.label ? 35 : 0), this.currentY)
      this.currentY += textLines.length * 4
    })

    // Right column
    const rightY = startY
    this.doc.setFontSize(9)
    this.doc.setFont("helvetica", "bold")
    this.doc.setTextColor(...BRAND_COLOR)
    this.doc.text(rightColumn.title, this.PAGE_WIDTH / 2 + 5, rightY)

    let tempY = rightY + 5
    this.doc.setFontSize(8)
    this.doc.setTextColor(0, 0, 0)

    rightColumn.items.forEach((item) => {
      this.doc.setFont("helvetica", "bold")
      if (item.label) {
        this.doc.text(`${item.label}:`, this.PAGE_WIDTH / 2 + 5, tempY)
      }
      this.doc.setFont("helvetica", "normal")
      const textLines = this.doc.splitTextToSize(item.value || "—", columnWidth - 5)
      this.doc.text(textLines, this.PAGE_WIDTH / 2 + 5 + (item.label ? 35 : 0), tempY)
      tempY += textLines.length * 4
    })

    this.currentY = Math.max(this.currentY, tempY)
  }

  private addProductsTable(
    products: Array<{
      productName: string
      brand: string
      ispRegistry: string
      presentation: string
      dose: string
      activeIngredient: string
      concentration: string
      quantity: string
      applicationArea: string
    }>,
  ) {
    this.doc.autoTable({
      startY: this.currentY,
      head: [["Nombre comercial", "Registro ISP", "Presentación", "Dosis aplicada", "Ingrediente activo", "Concentración", "Área tratada", "Cantidad"]],
      body: products.map((p) => [
        p.productName,
        p.ispRegistry || "Genérico",
        p.presentation || "—",
        p.dose || "—",
        p.activeIngredient || "Genérico",
        p.concentration || "Genérico",
        p.applicationArea || "—",
        p.quantity,
      ]),
      theme: "grid",
      headStyles: { fillColor: BRAND_COLOR, textColor: [255, 255, 255], fontSize: 7.5, fontStyle: "bold", halign: "center" },
      bodyStyles: { fontSize: 7.5 },
      margin: { left: this.MARGIN, right: this.MARGIN },
    })

    this.currentY = this.doc.lastAutoTable.finalY + 5
  }

  // Tiempo de reingreso: informacion de seguridad para el cliente (cuando
  // puede volver a entrar al area tratada). Se resalta con fondo amarillo,
  // igual que la tarjeta de seguridad del resumen del tecnico, para que no
  // se pueda confundir con una observacion mas.
  private addReentryTimes(reentryTimes: CertificateData["reentryTimes"]) {
    if (!reentryTimes || reentryTimes.length === 0) return

    this.ensureSpace(10 + reentryTimes.length * 5)
    this.addSectionTitle("Tiempo de Reingreso")
    const boxY = this.currentY
    const boxHeight = 4 + reentryTimes.length * 5
    this.doc.setFillColor(255, 247, 224)
    this.doc.rect(this.MARGIN, boxY, this.PAGE_WIDTH - 2 * this.MARGIN, boxHeight, "F")

    let y = boxY + 4
    this.doc.setFontSize(8)
    for (const t of reentryTimes) {
      const h = Math.floor(t.minutes / 60)
      const m = t.minutes % 60
      const formatted = h === 0 ? `${m} minutos` : m === 0 ? `${h} hora${h > 1 ? "s" : ""}` : `${h}h ${m}min`
      this.doc.setFont("helvetica", "bold")
      this.doc.text(t.treatmentName, this.MARGIN + 3, y)
      this.doc.setFont("helvetica", "normal")
      this.doc.text(
        `No reingresar antes de: ${formatted}`,
        this.PAGE_WIDTH - this.MARGIN - 3,
        y,
        { align: "right" },
      )
      y += 5
    }

    this.currentY = boxY + boxHeight + 5
  }

  private addDeviceInspectionsTable(inspections: DeviceInspectionRow[]) {
    const tableData = inspections.map((inspection) => [
      inspection.date,
      inspection.area,
      inspection.perimeter,
      inspection.deviceCode,
      inspection.technician,
      inspection.stationType,
      inspection.stationPresent ? "Sí" : "No",
      inspection.activityPresent ? "Sí" : "No",
      inspection.consumptionPercentage.toString(),
      inspection.conservationState,
      inspection.baitRepositioned ? "Sí" : "No",
      inspection.baitRepositionedCount.toString(),
      inspection.cableReplaced ? "Sí" : "No",
      inspection.cableReplacedCount.toString(),
      inspection.maintenanceType,
      inspection.stationOperational ? "Sí" : "No",
      inspection.notes,
    ])

    // Calculate totals
    const totalDevices = inspections.length || 1
    const totalPresent = inspections.filter((i) => i.stationPresent).length
    const totalActivity = inspections.filter((i) => i.activityPresent).length
    const avgConsumption = (inspections.reduce((sum, i) => sum + i.consumptionPercentage, 0) / totalDevices).toFixed(2)

    // Add totals row
    tableData.push([
      "TOTALES",
      "",
      "",
      "",
      "",
      "",
      `${totalPresent} (${((totalPresent / totalDevices) * 100).toFixed(0)}%)`,
      `${totalActivity} (${((totalActivity / totalDevices) * 100).toFixed(0)}%)`,
      avgConsumption,
      "",
      "",
      inspections.reduce((sum, i) => sum + i.baitRepositionedCount, 0).toString(),
      "",
      inspections.reduce((sum, i) => sum + i.cableReplacedCount, 0).toString(),
      "",
      `${inspections.filter((i) => i.stationOperational).length} (${((inspections.filter((i) => i.stationOperational).length / totalDevices) * 100).toFixed(0)}%)`,
      "",
    ])

    this.doc.autoTable({
      startY: this.currentY,
      head: [
        [
          { content: "Información General", colSpan: 5 },
          { content: "Monitoreo | Inspección de la estación", colSpan: 4 },
          { content: "Mantenimiento de la estación", colSpan: 7 },
          "Notas",
        ],
        [
          "Fecha",
          "Área",
          "Perímetro",
          "PDC N°-Cod",
          "Técnico",
          "Tipo Estación",
          "Estación Presente",
          "Presencia Actividad",
          "(%) Consumo",
          "Estado de Conservación",
          "Reposicione Cebadero",
          "N° Cebo Repuesto (u)",
          "Reposición de Cabo",
          "Cantidad Repuesta (g)",
          "Tipo de Mantenimiento",
          "Estación Queda Operativa",
          "Notas",
        ],
      ],
      body: tableData,
      theme: "grid",
      // tableWidth: "auto" reparte el ancho sobrante entre columnas para
      // llenar la hoja de margen a margen -- antes cada columna tenia un
      // cellWidth fijo que sumaba menos que el ancho disponible, asi que
      // la tabla quedaba pegada a la izquierda con una franja en blanco a
      // la derecha.
      tableWidth: "auto",
      headStyles: {
        fillColor: BRAND_COLOR,
        // textColor explicito: sin esto, la segunda fila del encabezado
        // (los nombres de columna individuales, a diferencia de la
        // primera fila que son los titulos agrupados con colSpan) salia
        // con texto oscuro sobre un relleno gris por defecto, casi
        // ilegible -- exactamente lo que se reporto al revisar el PDF.
        textColor: [255, 255, 255],
        fontSize: 7,
        fontStyle: "bold",
        halign: "center",
        valign: "middle",
      },
      bodyStyles: { fontSize: 6.5, cellPadding: 1.2 },
      columnStyles: {
        0: {},
        1: {},
        2: {},
        3: {},
        4: {},
        5: {},
        6: { halign: "center" },
        7: { halign: "center" },
        8: { halign: "center" },
        9: {},
        10: { halign: "center" },
        11: { halign: "center" },
        12: { halign: "center" },
        13: { halign: "center" },
        14: {},
        15: { halign: "center" },
        16: {},
      },
      margin: { left: 5, right: 5 },
      didParseCell: (hookData: any) => {
        // Refuerzo del estilo de encabezado: sin esto, la segunda fila
        // del head (los nombres de columna individuales, a diferencia de
        // la primera fila que son titulos agrupados con colSpan) salia
        // con texto oscuro sobre un relleno gris por defecto, casi
        // ilegible -- exactamente lo que se reporto al revisar el PDF.
        if (hookData.section === "head") {
          hookData.cell.styles.fillColor = BRAND_COLOR
          hookData.cell.styles.textColor = [255, 255, 255]
          return
        }
        // Highlight totals row
        if (hookData.row.index === tableData.length - 1) {
          hookData.cell.styles.fontStyle = "bold"
          hookData.cell.styles.fillColor = [240, 240, 240]
        }
      },
    })

    this.currentY = this.doc.lastAutoTable.finalY + 5
  }

  // Registro fotografico por unidad: hoy solo se llena si el tipo de
  // dispositivo tiene un campo de foto configurado (ej. "foto_lamina") --
  // el tecnico la toma con la camara y queda como data URL dentro de
  // custom_data. Se omiten en silencio los dispositivos sin fotos, y
  // cualquier imagen invalida/inaccesible cae a un recuadro vacio en vez
  // de romper la generacion de todo el documento.
  private addPhotoAnnex(inspections: DeviceInspectionRow[]) {
    const withPhotos = inspections.filter((i) => i.photos && i.photos.length > 0)
    if (withPhotos.length === 0) return

    this.ensureSpace(20)
    this.addSpacer(4)
    this.addSectionTitle("Registro Fotográfico")

    const cols = 3
    const gap = 6
    const cellWidth = (this.PAGE_WIDTH - 2 * this.MARGIN - (cols - 1) * gap) / cols
    const imgHeight = 42
    const rowHeight = imgHeight + 10

    withPhotos.forEach((insp, i) => {
      const col = i % cols
      if (col === 0) this.ensureSpace(rowHeight)

      const x = this.MARGIN + col * (cellWidth + gap)
      const y = this.currentY
      const photo = insp.photos[0]

      try {
        this.doc.addImage(photo, this.getImageFormat(photo), x, y, cellWidth, imgHeight)
      } catch {
        this.doc.setDrawColor(200, 200, 200)
        this.doc.rect(x, y, cellWidth, imgHeight)
        this.doc.setFontSize(6)
        this.doc.setTextColor(150, 150, 150)
        this.doc.text("Imagen no disponible", x + cellWidth / 2, y + imgHeight / 2, { align: "center" })
        this.doc.setTextColor(0, 0, 0)
      }

      this.doc.setFontSize(7)
      this.doc.setFont("helvetica", "bold")
      this.doc.text(`#${insp.deviceCode || "—"} ${insp.stationType || ""}`.trim(), x, y + imgHeight + 4, { maxWidth: cellWidth })

      if (col === cols - 1 || i === withPhotos.length - 1) {
        this.currentY += rowHeight
      }
    })

    this.addSpacer(2)
  }

  private getImageFormat(src: string): string {
    const dataUrlMatch = src.match(/^data:image\/(\w+);/)
    const ext = (dataUrlMatch?.[1] || src.split("?")[0].split(".").pop() || "jpeg").toUpperCase()
    return ext === "JPG" ? "JPEG" : ext
  }

  // Firma del Responsable Técnico -- el certificado formal (documento
  // legal) solo lo respalda el Responsable Técnico de la empresa (ej.
  // Ingeniero Agrónomo), no el técnico que ejecuto el servicio en terreno
  // ni el cliente. Si la empresa aun no configuro su Responsable Técnico
  // en Ajustes, se usa el técnico de terreno como respaldo para no dejar
  // el certificado sin firma.
  private addCertificateSignature(data: CertificateData) {
    const signatureY = this.currentY
    const centerX = this.PAGE_WIDTH / 2

    if (data.qrCodeUrl) {
      this.doc.addImage(data.qrCodeUrl, "PNG", this.MARGIN, signatureY, 25, 25)
      this.doc.setFontSize(6)
      this.doc.text("Escanee para descargar y validar la", this.MARGIN, signatureY + 28)
      this.doc.text("autenticidad de este documento", this.MARGIN, signatureY + 31)
    }

    const signer = data.technicalManager || { name: data.technicianName, rut: "", title: data.technicianTitle }
    if (data.technicianSignature && !data.technicalManager) {
      this.doc.addImage(data.technicianSignature, "PNG", centerX - 20, signatureY - 5, 40, 20)
    }
    this.doc.setFontSize(9)
    this.doc.setFont("helvetica", "bold")
    this.doc.text(signer.name, centerX, signatureY + 20, { align: "center" })
    this.doc.setFontSize(8)
    this.doc.setFont("helvetica", "normal")
    if (signer.rut) this.doc.text(`RUT: ${signer.rut}`, centerX, signatureY + 24, { align: "center" })
    this.doc.text(signer.title, centerX, signatureY + (signer.rut ? 28 : 24), { align: "center" })

    this.currentY = signatureY + 35
  }

  // Tres firmas (Técnico Aplicador, Responsable Técnico, y quien Recibe el
  // servicio) -- formato del Reporte de Servicio, distinto del certificado
  // formal que solo lleva la firma del Responsable Técnico.
  private addThreeSignatures(data: CertificateData) {
    const signatureY = this.currentY
    const colWidth = (this.PAGE_WIDTH - 2 * this.MARGIN) / 3
    const cols = [
      {
        x: this.MARGIN + colWidth / 2,
        name: data.technicianName,
        subtitle: data.technicianTitle,
        signature: data.technicianSignature,
      },
      {
        x: this.MARGIN + colWidth + colWidth / 2,
        name: data.technicalManager?.name || "",
        subtitle: data.technicalManager?.title || "",
        signature: undefined,
      },
      {
        x: this.MARGIN + 2 * colWidth + colWidth / 2,
        name: data.clientName,
        subtitle: `${data.clientPosition} · Recibe`,
        signature: data.clientSignature,
      },
    ]

    for (const col of cols) {
      if (!col.name) continue
      if (col.signature) {
        this.doc.addImage(col.signature, "PNG", col.x - 20, signatureY - 5, 40, 20)
      }
      this.doc.setFontSize(8.5)
      this.doc.setFont("helvetica", "bold")
      this.doc.text(col.name, col.x, signatureY + 20, { align: "center" })
      this.doc.setFontSize(7.5)
      this.doc.setFont("helvetica", "normal")
      this.doc.text(col.subtitle, col.x, signatureY + 24, { align: "center" })
    }

    this.currentY = signatureY + 32

    if (data.qrCodeUrl) {
      this.doc.addImage(data.qrCodeUrl, "PNG", this.MARGIN, this.currentY, 20, 20)
      this.doc.setFontSize(6)
      this.doc.text("Escanee para descargar y validar", this.MARGIN, this.currentY + 23)
      this.doc.text("la autenticidad de este documento", this.MARGIN, this.currentY + 26)
      this.currentY += 30
    }
  }

  // Advertencia legal contra falsificacion -- presente en el certificado
  // de referencia (articulos 193, 197 y 198 del Codigo Penal), ausente
  // por completo en nuestro documento hasta ahora.
  private addLegalDisclaimer() {
    this.ensureSpace(10)
    this.doc.setFontSize(6)
    this.doc.setFont("helvetica", "bold")
    this.doc.setTextColor(120, 0, 0)
    const text =
      "LA ADULTERACIÓN O FALSIFICACIÓN DE ESTE CERTIFICADO Y EL USO DE UN CERTIFICADO FALSO, ES UN DELITO PENADO POR LA LEY, DESCRITO EN LOS ARTÍCULOS 193, 197 Y 198 DEL CÓDIGO PENAL"
    const lines = this.doc.splitTextToSize(text, this.PAGE_WIDTH - 2 * this.MARGIN)
    this.doc.text(lines, this.PAGE_WIDTH / 2, this.currentY, { align: "center" })
    this.doc.setTextColor(0, 0, 0)
    this.currentY += lines.length * 3
  }

  private addFooter(data: CertificateData) {
    // Green footer bar
    this.doc.setFillColor(...FOOTER_COLOR)
    this.doc.rect(0, this.PAGE_HEIGHT - 15, this.PAGE_WIDTH, 15, "F")

    // Footer text
    this.doc.setTextColor(255, 255, 255)
    this.doc.setFontSize(9)
    this.doc.setFont("helvetica", "bold")
    this.doc.text(data.companyName, this.PAGE_WIDTH / 2, this.PAGE_HEIGHT - 10, { align: "center" })

    this.doc.setFontSize(7)
    this.doc.setFont("helvetica", "normal")
    this.doc.text(data.companyAddress, this.PAGE_WIDTH / 2, this.PAGE_HEIGHT - 6, { align: "center" })

    this.doc.text(
      `Teléfono: ${data.companyPhone} | Correo: ${data.companyEmail}`,
      this.PAGE_WIDTH / 2,
      this.PAGE_HEIGHT - 3,
      { align: "center" },
    )
    this.doc.setTextColor(0, 0, 0)
  }

  private addSpacer(space: number) {
    this.currentY += space
  }

  // Salto de pagina manual cuando no queda suficiente espacio vertical
  // para el proximo bloque -- sin esto, tablas largas o el bloque de
  // firmas podian quedar cortados a mitad en el borde inferior de la hoja.
  private ensureSpace(needed: number) {
    if (this.currentY + needed > this.PAGE_HEIGHT - 20) {
      this.doc.addPage()
      this.currentY = this.MARGIN
    }
  }
}

// Helper function to download PDF
export function downloadPDF(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
