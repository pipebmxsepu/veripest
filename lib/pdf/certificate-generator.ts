import jsPDF from "jspdf"
import { applyPlugin } from "jspdf-autotable"
import type { CertificateData, DetailedCertificateData, DeviceInspectionRow, AreaTreatmentRow } from "@/types/certificate"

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

const BRAND_COLOR: [number, number, number] = [38, 64, 85]
const FOOTER_COLOR: [number, number, number] = [27, 70, 64]
const CARD_FILL: [number, number, number] = [248, 250, 251]
const CARD_BORDER: [number, number, number] = [225, 230, 235]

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
  // Paginas donde addFooter() ya dibujo la franja de color -- usado por
  // addPageNumbers() para saber si debe escribir en blanco (sobre la
  // franja) o en gris (sobre pagina en blanco, ej. una pagina extra que
  // autoTable genero solo por paginacion automatica, sin pasar por
  // addFooter()).
  private footerPages = new Set<number>()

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
    this.footerPages = new Set()

    this.renderCertificateBody(data)

    this.addPageNumbers()
    return this.doc.output("blob")
  }

  // Contenido completo del certificado formal -- extraido a un metodo
  // aparte para poder reutilizarlo como primera pagina del "Monitoreo
  // Detallado" (generateDetailedCertificate), que ahora es: pagina 1 =
  // certificado igual al simplificado, paginas siguientes = tabla de
  // inspeccion por unidad en landscape, igual a como lo entrega la
  // competencia (un solo PDF con ambas partes, no un documento aparte).
  private renderCertificateBody(data: CertificateData) {
    this.addHeader(data, "Certificado de saneamiento ambiental")
    this.addSpacer(2)

    this.addBodyText(
      data.isDraft ? "Vista previa del servicio. Este documento todavía no ha sido emitido." :
        "Certificado de los tratamientos realizados en el inmueble identificado a continuación.",
    )
    this.addSpacer(2)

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

    this.addSpacer(2)

    // Se fusionan "Entidad Solicitante" + "Diagnóstico" en una tarjeta y
    // "Tratamientos" + "Metodología" en la otra -- antes eran 2 filas de
    // tarjetas separadas (4 tarjetas), cada una con su propio titulo y
    // padding. El certificado es un documento de una pagina por diseño
    // (igual que el de referencia de la competencia); con 3 filas de
    // tarjetas + tabla de productos + observaciones + firma, cualquier
    // Recomendaciones un poco larga lo hacia desbordar a una segunda hoja
    // casi vacia. 2 filas en vez de 3 deja margen real para texto libre.
    this.addTwoColumnSection(
      {
        title: "Entidad Solicitante y Diagnóstico Previo",
        items: [
          { label: "Solicitado por", value: data.requestedByName },
          { label: "RUT", value: data.requesterRUT || "—" },
          { label: "Domicilio", value: data.requesterAddress || "—" },
          { label: "Especies a controlar", value: data.pestSpecies || "Sin diagnóstico registrado" },
          { label: "Grado de infestación", value: data.infestationGrade || "—", badgeColor: this.infestationBadgeColor(data.infestationGrade) },
        ],
      },
      {
        title: "Tratamiento y Metodología",
        items: [
          { label: "Tipo", value: data.serviceCategoryNames.length ? data.serviceCategoryNames.join(", ") : data.treatmentType },
          { label: "Lugares Tratados", value: data.areasTreated.length ? data.areasTreated.join(", ") : "Interior, Exterior" },
          { label: "Metodología", value: "M.I.P (Manejo Integrado de Plagas)" },
          { label: "Operación", value: data.serviceDate },
          { label: "Inicio", value: data.treatmentDate },
          { label: "Vigencia hasta", value: data.expirationDate || "Por definir" },
        ],
      },
    )

    this.addSpacer(3)

    // Una sola tabla con columna "Tratamiento" cuando el servicio cubre mas
    // de una categoria (Desratización + Desinsectación + ...), en vez de
    // una tabla completa -- con su propio titulo, encabezado y espaciado --
    // por cada una. Con un solo tratamiento se deja la tabla simple de
    // siempre. Antes, un servicio con varios tratamientos (caso real: 4
    // categorias en un mismo servicio) generaba tantas tablas separadas que
    // el certificado desbordaba a una segunda hoja y las firmas quedaban
    // solas ahi.
    if (data.productApplicationsByTreatment.length === 1) {
      this.ensureSpace(30)
      this.addSectionTitle(data.productApplicationsByTreatment[0].treatmentName)
      this.addProductsTable(data.productApplicationsByTreatment[0].products)
      this.addSpacer(2)
    } else if (data.productApplicationsByTreatment.length > 1) {
      this.ensureSpace(30)
      this.addSectionTitle("Productos Aplicados")
      const allProducts = data.productApplicationsByTreatment.flatMap((g) =>
        g.products.map((p) => ({ ...p, treatmentName: g.treatmentName })),
      )
      this.addProductsTable(allProducts, true)
      this.addSpacer(2)
    }

    this.addCompleteNotes("Observaciones", data.observations)
    this.addCompleteNotes("Recomendaciones", data.recommendations)

    this.addReentryTimes(data.reentryTimes)
    this.addGpsVerification(data)

    this.addSpacer(4)
    this.addThreeSignatures(data)
    this.addFooter(data)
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
    this.footerPages = new Set()

    this.renderCertificateBody(data)

    if (!data.deviceInspections.length && !data.areaTreatments.length && !data.speciesCaptured.length) {
      this.addPageNumbers()
      return this.doc.output("blob")
    }

    this.doc.addPage("a4", "landscape")
    this.PAGE_WIDTH = 297
    this.PAGE_HEIGHT = 210
    this.currentY = this.MARGIN
    this.addHeader(data, "Anexo técnico de monitoreo")
    this.addBodyText(`${data.clientName}  |  ${data.propertyAddress}  |  Visita: ${data.serviceDate}`)
    this.addSpacer(5)
    this.addVisualSummary(data.deviceInspections, data.activityHistory ?? [], data.serviceDate)
    this.addSpeciesBars(data.speciesCaptured)
    this.addDeviceInspectionsTable(data.deviceInspections)

    // Tratamientos de area en su propia tabla, con columnas que si les
    // aplican (ver comentario en addAreaTreatmentsTable).
    this.addAreaTreatmentsTable(data.areaTreatments)

    // Registro fotografico: evidencia visual por unidad, cuando el
    // tecnico registro fotos (hoy solo algunos tipos de dispositivo
    // tienen un campo de foto configurado). Va en su propia pagina
    // landscape para no apretar la tabla de arriba.
    this.addPhotoAnnex(data.deviceInspections)

    // Sin firma de cierre aca: las 3 firmas ya estan en la primera plana
    // (renderCertificateBody) y respaldan el documento completo,
    // incluida esta tabla de monitoreo -- firmar dos veces el mismo
    // documento no aporta nada legalmente y se veia redundante.
    this.addFooter(data)

    this.addPageNumbers()
    return this.doc.output("blob")
  }

  private addHeader(data: CertificateData, title: string) {
    const leftY = this.MARGIN
    const headerWidth = this.PAGE_WIDTH - 2 * this.MARGIN
    this.doc.setFillColor(...FOOTER_COLOR)
    this.doc.rect(0, 0, this.PAGE_WIDTH, 4, "F")
    this.doc.setFontSize(9)
    this.doc.setFont("helvetica", "bold")
    this.doc.setTextColor(...FOOTER_COLOR)
    this.doc.text((data.isDraft || data.folioNumber === "EN PREPARACIÓN") ? "VISTA PREVIA" : "DOCUMENTACIÓN DEL SERVICIO", this.MARGIN, leftY - 4)

    let logoWidth = 0
    if (data.companyLogo) {
      try {
        const size = this.doc.getImageProperties(data.companyLogo)
        const scale = Math.min(22 / size.width, 10 / size.height)
        logoWidth = size.width * scale
        this.doc.addImage(data.companyLogo, size.fileType, this.MARGIN, leftY, logoWidth, size.height * scale)
      } catch {
        logoWidth = 0
      }
    }

    const textX = this.MARGIN + (logoWidth ? logoWidth + 4 : 0)
    const leftWidth = headerWidth * 0.54 - (textX - this.MARGIN)
    this.doc.setTextColor(...BRAND_COLOR)
    this.doc.setFontSize(10)
    const name = this.doc.splitTextToSize(data.companyName, leftWidth) as string[]
    this.doc.text(name, textX, leftY + 4)
    this.doc.setTextColor(32, 45, 54)
    this.doc.setFontSize(8)
    this.doc.setFont("helvetica", "normal")
    const contact = [data.companyRUT ? `RUT: ${data.companyRUT}` : "", data.companyAddress,
      data.companyPhone ? `Tel: ${data.companyPhone}` : ""].filter(Boolean)
    let legalY = leftY + 4 + name.length * 4
    for (const line of contact) {
      const lines = this.doc.splitTextToSize(line, leftWidth) as string[]
      this.doc.text(lines, textX, legalY)
      legalY += lines.length * 3.5
    }
    legalY += 2
    if (data.sanitaryResolution) {
      this.doc.setFont("helvetica", "bold")
      this.doc.text("Resoluciones Sanitarias:", textX, legalY)
      this.doc.setFont("helvetica", "normal")
      const resLine = `N° ${data.sanitaryResolution.number}${data.sanitaryResolution.authority ? " " + data.sanitaryResolution.authority : ""}${data.sanitaryResolution.date ? " del " + data.sanitaryResolution.date : ""}`
      const resLines = this.doc.splitTextToSize(resLine, leftWidth)
      this.doc.text(resLines, textX, legalY + 3.2)
      legalY += 3.2 + resLines.length * 3
    }
    if (data.legalRepresentative) {
      this.doc.setFont("helvetica", "bold")
      this.doc.text("Representante Legal:", textX, legalY)
      this.doc.setFont("helvetica", "normal")
      const rep = this.doc.splitTextToSize(`${data.legalRepresentative.name} · RUT: ${data.legalRepresentative.rut}`, leftWidth) as string[]
      this.doc.text(rep, textX, legalY + 3.2)
      legalY += 3.2 + rep.length * 3.2
    }

    // Titulo + folio, alineados a la derecha
    this.doc.setFontSize(13)
    this.doc.setFont("helvetica", "bold")
    const titleLines = this.doc.splitTextToSize(title, headerWidth * 0.42)
    this.doc.text(titleLines, this.PAGE_WIDTH - this.MARGIN, this.MARGIN + 6, { align: "right" })

    this.doc.setFontSize(11)
    this.doc.text(
      `Folio N° ${data.folioNumber}`,
      this.PAGE_WIDTH - this.MARGIN,
      this.MARGIN + 6 + titleLines.length * 5.5 + 4,
      { align: "right" },
    )

    this.currentY = Math.max(legalY, this.MARGIN + 15 + titleLines.length * 5.5) + 2
    this.doc.setDrawColor(...BRAND_COLOR)
    this.doc.setLineWidth(0.4)
    this.doc.line(this.MARGIN, this.currentY, this.PAGE_WIDTH - this.MARGIN, this.currentY)
    this.currentY += 4.5
  }

  private addSectionTitle(title: string) {
    // Pequeño acento de color antes del texto -- rompe la monotonia de
    // puro texto en negrita y ayuda a escanear el documento rapido.
    this.doc.setFillColor(...BRAND_COLOR)
    this.doc.rect(this.MARGIN, this.currentY - 3, 2, 2, "F")
    this.doc.setFontSize(10)
    this.doc.setFont("helvetica", "bold")
    this.doc.setTextColor(...BRAND_COLOR)
    this.doc.text(title, this.MARGIN + 4, this.currentY)
    this.doc.setTextColor(0, 0, 0)
    this.currentY += 5
  }

  // Colores del grado de infestacion, mismo criterio semaforo que se usa
  // en el resto de la app para estados de riesgo.
  private infestationBadgeColor(grade?: string): [number, number, number] {
    const g = (grade || "").toLowerCase()
    if (g === "alto") return [190, 40, 40]
    if (g === "medio") return [195, 140, 15]
    if (g === "bajo") return [35, 135, 75]
    return [120, 120, 120]
  }

  private addBodyText(text: string, small = false, fontSize?: number) {
    const fs = fontSize ?? (small ? 8 : 9)
    this.doc.setFontSize(fs)
    this.doc.setFont("helvetica", "normal")

    const lines = this.doc.splitTextToSize(text, this.PAGE_WIDTH - 2 * this.MARGIN)
    this.doc.text(lines, this.MARGIN, this.currentY)
    this.currentY += lines.length * this.lineHeightFor(fs)
  }

  // Alto de linea aproximado para un tamaño de fuente dado -- usado tanto
  // por addBodyText como por el calculo de presupuesto de
  // renderFlexibleText (deben coincidir, si no la estimacion previa no
  // predice lo que realmente se va a dibujar).
  private lineHeightFor(fontSize: number): number {
    if (fontSize >= 9) return 5
    if (fontSize >= 8) return 4
    if (fontSize >= 7) return 3.6
    return 3.2
  }

  // Cada seccion de dos columnas se dibuja como dos "tarjetas" (fondo gris
  // muy claro, borde fino, franja de color a la izquierda) en vez de texto
  // plano flotando en la pagina -- le da estructura visual al documento y
  // separa claramente cada bloque de informacion, en vez de que todo se
  // lea como un solo parrafo largo dividido en dos columnas invisibles.
  private addTwoColumnSection(
    leftColumn: { title: string; items: Array<{ label: string; value: string; badgeColor?: [number, number, number] }> },
    rightColumn: { title: string; items: Array<{ label: string; value: string; badgeColor?: [number, number, number] }> },
  ) {
    const gap = 8
    const padding = 2.6
    const columnWidth = (this.PAGE_WIDTH - 2 * this.MARGIN - gap) / 2
    const innerWidth = columnWidth - 2 * padding
    const leftX = this.MARGIN
    const rightX = this.MARGIN + columnWidth + gap

    // Ancho real de la etiqueta (en vez de un offset fijo adivinado): con
    // un offset fijo, etiquetas largas como "Fecha inicio tratamiento:"
    // (mas anchas que el offset asumido) se superponian con el valor --
    // "Fecha inicio tratamiento:02-08-2026" pegado, sin espacio.
    const labelWidth = (label: string) => {
      if (!label) return 0
      this.doc.setFont("helvetica", "bold")
      this.doc.setFontSize(8)
      return this.doc.getTextWidth(`${label}:`) + 3
    }

    // Mide la altura que necesita cada columna antes de dibujar nada, para
    // poder trazar las dos tarjetas del mismo alto (el mas alto de los dos).
    const measure = (col: typeof leftColumn) => {
      this.doc.setFontSize(8)
      let h = 7
      col.items.forEach((item) => {
        if (item.badgeColor) {
          h += 5
          return
        }
        const valueWidth = innerWidth - labelWidth(item.label)
        const lines = this.doc.splitTextToSize(item.value || "—", valueWidth)
        h += lines.length * 3.8
      })
      return h + padding
    }

    const boxHeight = Math.max(measure(leftColumn), measure(rightColumn), 14)
    this.ensureSpace(boxHeight)
    const finalBoxY = this.currentY

    this.doc.setFillColor(...CARD_FILL)
    this.doc.setDrawColor(...CARD_BORDER)
    this.doc.setLineWidth(0.25)
    this.doc.roundedRect(leftX, finalBoxY, columnWidth, boxHeight, 1.5, 1.5, "FD")
    this.doc.roundedRect(rightX, finalBoxY, columnWidth, boxHeight, 1.5, 1.5, "FD")
    this.doc.setFillColor(...BRAND_COLOR)
    this.doc.rect(leftX, finalBoxY, 1, boxHeight, "F")
    this.doc.rect(rightX, finalBoxY, 1, boxHeight, "F")

    const renderColumn = (col: typeof leftColumn, x: number) => {
      let y = finalBoxY + padding + 3
      this.doc.setFontSize(9)
      this.doc.setFont("helvetica", "bold")
      this.doc.setTextColor(...BRAND_COLOR)
      this.doc.text(col.title, x + padding, y)
      y += 4.5
      this.doc.setFontSize(8)

      col.items.forEach((item) => {
        this.doc.setTextColor(0, 0, 0)
        this.doc.setFont("helvetica", "bold")
        const lw = labelWidth(item.label)
        const valueX = x + padding + lw
        if (item.label) this.doc.text(`${item.label}:`, x + padding, y)

        if (item.badgeColor) {
          const label = item.value || "—"
          this.doc.setFontSize(7)
          const badgeWidth = this.doc.getTextWidth(label) + 6
          this.doc.setFillColor(...item.badgeColor)
          this.doc.roundedRect(valueX, y - 3.3, badgeWidth, 4.6, 1.2, 1.2, "F")
          this.doc.setTextColor(255, 255, 255)
          this.doc.setFont("helvetica", "bold")
          this.doc.text(label, valueX + 3, y)
          this.doc.setFontSize(8)
          y += 5
        } else {
          this.doc.setFont("helvetica", "normal")
          const valueWidth = innerWidth - lw
          const lines = this.doc.splitTextToSize(item.value || "—", valueWidth)
          this.doc.text(lines, valueX, y)
          y += lines.length * 3.8
        }
      })
    }

    renderColumn(leftColumn, leftX)
    renderColumn(rightColumn, rightX)

    this.doc.setTextColor(0, 0, 0)
    this.currentY = finalBoxY + boxHeight + 4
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
      treatmentName?: string
    }>,
    // Cuando el servicio cubre mas de un tratamiento (Desratizacion +
    // Desinsectacion + ...), antes se dibujaba una tabla completa por
    // tratamiento -- cada una con su propio titulo de seccion, encabezado
    // de tabla y espaciado, lo que consumia espacio vertical extra y era
    // justo lo que hacia desbordar el certificado a una segunda hoja
    // (dejando las firmas solas ahi). Con showTreatmentColumn se junta
    // todo en una sola tabla con una columna "Tratamiento" al inicio.
    showTreatmentColumn = false,
  ) {
    const head = showTreatmentColumn
      ? ["Tratamiento", "Nombre comercial", "Registro ISP", "Presentación", "Dosis aplicada", "Ingrediente activo", "Concentración", "Área tratada", "Cantidad"]
      : ["Nombre comercial", "Registro ISP", "Presentación", "Dosis aplicada", "Ingrediente activo", "Concentración", "Área tratada", "Cantidad"]

    this.doc.autoTable({
      startY: this.currentY,
      head: [head],
      body: products.map((p) => {
        const row = [
          p.productName,
          p.ispRegistry || "Genérico",
          p.presentation || "—",
          p.dose || "—",
          p.activeIngredient || "Genérico",
          p.concentration || "Genérico",
          p.applicationArea || "—",
          p.quantity,
        ]
        return showTreatmentColumn ? [p.treatmentName || "—", ...row] : row
      }),
      theme: "grid",
      styles: { cellPadding: 1.2 },
      headStyles: { fillColor: BRAND_COLOR, textColor: [255, 255, 255], fontSize: 7, fontStyle: "bold", halign: "center" },
      bodyStyles: { fontSize: 7 },
      // Franjas alternadas: sin esto, tablas de mas de 3-4 filas se leen
      // como un bloque solido de texto, cuesta seguir una fila de
      // izquierda a derecha.
      alternateRowStyles: { fillColor: [245, 248, 250] },
      margin: { left: this.MARGIN, right: this.MARGIN },
    })

    this.currentY = this.doc.lastAutoTable.finalY + 3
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

    this.currentY = boxY + boxHeight + 3
  }

  // Alto que va a ocupar addReentryTimes/addGpsVerification SIN dibujarlas
  // todavia -- necesario para calcular cuanto espacio le queda de verdad a
  // Observaciones/Recomendaciones antes del bloque de firmas (ver
  // renderFlexibleText). Debe reflejar exactamente lo que esos metodos
  // dibujan, o el presupuesto calculado no sirve de nada.
  private addGpsVerification(data: CertificateData) {
    const parts: string[] = []
    if (data.gpsVerification) {
      const g = data.gpsVerification
      parts.push(`Inicio ${g.timestamp || "—"} (${g.latitude.toFixed(5)}, ${g.longitude.toFixed(5)})`)
    }
    if (data.gpsVerificationEnd) {
      const g = data.gpsVerificationEnd
      parts.push(`Término ${g.timestamp || "—"} (${g.latitude.toFixed(5)}, ${g.longitude.toFixed(5)})`)
    }
    if (parts.length === 0) return

    this.doc.setFontSize(6.5)
    this.doc.setFont("helvetica", "bold")
    this.doc.text("Verificación GPS:", this.MARGIN, this.currentY)
    this.doc.setFont("helvetica", "normal")
    this.doc.text(parts.join("   ·   "), this.MARGIN + 22, this.currentY)
    this.currentY += 4.5
    this.addSpacer(2)
  }

  private addCompleteNotes(title: string, value: string) {
    this.ensureSpace(14)
    this.addSectionTitle(title)
    this.doc.setFont("helvetica", "normal")
    this.doc.setFontSize(9)
    const lines = this.doc.splitTextToSize(value || "Sin registro.", this.PAGE_WIDTH - 2 * this.MARGIN) as string[]
    for (const line of lines) {
      if (this.currentY + 4.5 > this.PAGE_HEIGHT - 20) {
        this.ensureSpace(4.5)
        this.addSectionTitle(`${title} (continuación)`)
        this.doc.setFont("helvetica", "normal")
        this.doc.setFontSize(9)
      }
      this.doc.text(line, this.MARGIN, this.currentY)
      this.currentY += 4.5
    }
    this.addSpacer(2)
  }

  private addDeviceInspectionsTable(inspections: DeviceInspectionRow[]) {
    if (inspections.length === 0) return
    this.ensureSpace(33)
    this.addSectionTitle("Detalle por unidad")
    const state = (value: boolean | null) => value === null ? "Sin dato" : value ? "Sí" : "No"
    const tableData = inspections.map((row) => [
      row.deviceCode,
      [row.area, row.perimeter].filter(Boolean).join("\n"),
      [row.date, row.technician].filter(Boolean).join("\n"),
      row.stationType,
      state(row.stationPresent),
      state(row.activityPresent),
      state(row.stationOperational),
      [
        row.conservationState,
        row.maintenanceType,
        row.consumptionPercentage === null ? "" : `Consumo: ${row.consumptionPercentage}%`,
        row.baitRepositioned ? `Reposición de cebo: ${row.baitRepositionedCount || "sin cantidad"} u` : "",
        row.baitGramsReplaced > 0 ? `Cebo repuesto: ${row.baitGramsReplaced} g` : "",
        row.cableReplaced ? `Reposición de tubo UV${row.cableReplacedCount ? `: ${row.cableReplacedCount}` : ""}` : "",
      ].filter(Boolean).join("\n"),
      row.notes,
    ])

    this.doc.autoTable({
      startY: this.currentY,
      head: [["Unidad", "Ubicación", "Fecha y técnico", "Dispositivo", "Presente", "Actividad", "Operativa", "Estado y mantención", "Observaciones"]],
      body: tableData,
      theme: "striped",
      rowPageBreak: "avoid",
      headStyles: { fillColor: BRAND_COLOR, textColor: 255, fontSize: 8, valign: "middle" },
      styles: { fontSize: 8, cellPadding: 2, textColor: [40, 51, 61], valign: "top" },
      alternateRowStyles: { fillColor: CARD_FILL },
      columnStyles: { 0: { cellWidth: 15 }, 2: { cellWidth: 34 }, 4: { halign: "center" }, 5: { halign: "center" }, 6: { halign: "center" } },
      margin: { left: this.MARGIN, right: this.MARGIN, top: this.MARGIN, bottom: 20 },
    })
    this.currentY = this.doc.lastAutoTable.finalY + 5
  }

  private addAreaTreatmentsTable(treatments: AreaTreatmentRow[]) {
    if (treatments.length === 0) return

    this.addSectionTitle("Tratamientos de Área")

    const tableData = treatments.map((t) => [
      t.date,
      t.treatmentName,
      t.methodology,
      t.reentryMinutes > 0 ? `${t.reentryMinutes} min` : "—",
      t.controlledAgent,
      t.safetyMeasure,
      t.notes,
    ])

    this.doc.autoTable({
      startY: this.currentY,
      head: [["Fecha", "Tratamiento", "Metodología", "Tiempo Reingreso", "Agente/Plaga Controlado", "Medida de Seguridad", "Notas"]],
      body: tableData,
      theme: "grid",
      tableWidth: "auto",
      headStyles: {
        fillColor: BRAND_COLOR,
        textColor: [255, 255, 255],
        fontSize: 7.5,
        fontStyle: "bold",
        halign: "center",
        valign: "middle",
      },
      bodyStyles: { fontSize: 7, cellPadding: 1.5 },
      alternateRowStyles: { fillColor: [245, 248, 250] },
      columnStyles: {
        3: { halign: "center" },
      },
      margin: { left: this.MARGIN, right: this.MARGIN },
      didParseCell: (hookData: any) => {
        if (hookData.section === "head") {
          hookData.cell.styles.fillColor = BRAND_COLOR
          hookData.cell.styles.textColor = [255, 255, 255]
        }
      },
    })

    this.currentY = this.doc.lastAutoTable.finalY + 6
  }

  // Resumen visual de la tabla de estaciones: 3 barras horizontales (%
  // presentes, % con actividad, % operativas al cierre) en vez de solo la
  // fila TOTALES de la tabla -- un vistazo rapido antes de entrar al
  // detalle fila por fila, y le da al documento el tipo de acabado
  // profesional que se espera de un certificado generado por software
  // (no solo tablas, tambien una lectura visual inmediata). Cuando hay una
  // visita anterior en la misma sede, se agrega ademas una flecha de
  // tendencia (▲/▼/=) comparando el mismo KPI contra esa visita.
  private addVisualSummary(inspections: DeviceInspectionRow[], history: NonNullable<DetailedCertificateData["activityHistory"]>, serviceDate: string) {
    if (!inspections.length) return
    this.ensureSpace(47)
    this.addSectionTitle("Analítica del servicio")
    this.addBodyText(`${inspections.length} unidades inspeccionadas. Las barras muestran la proporción entre las unidades evaluadas.`)
    this.addBodyText("Las unidades sin registro se muestran aparte.")
    const metrics = [
      { label: "Estaciones presentes", key: "stationPresent", color: FOOTER_COLOR },
      { label: "Actividad detectada", key: "activityPresent", color: [154, 80, 35] as [number, number, number] },
      { label: "Unidades operativas al cierre", key: "stationOperational", color: BRAND_COLOR },
    ] as const
    for (const metric of metrics) {
      const assessed = inspections.filter(row => typeof row[metric.key] === "boolean")
      const count = assessed.filter(row => row[metric.key] === true).length
      const missing = inspections.length - assessed.length
      this.addMetricBar(metric.label, count, assessed.length,
        assessed.length ? `${count} de ${assessed.length}${missing ? ` · ${missing} sin registro` : ""}` : "Sin datos suficientes", metric.color)
    }

    const zones = new Map<string, DeviceInspectionRow[]>()
    for (const row of inspections) {
      const zone = row.area?.trim() || "Zona sin identificar"
      zones.set(zone, [...(zones.get(zone) || []), row])
    }
    if (zones.size > 1) {
      this.ensureSpace(26)
      this.addSectionTitle("Actividad por zona")
      for (const [zone, rows] of zones) {
        const assessed = rows.filter(row => typeof row.activityPresent === "boolean")
        const count = assessed.filter(row => row.activityPresent === true).length
        const missing = rows.length - assessed.length
        this.addMetricBar(zone, count, assessed.length,
          assessed.length ? `${count} de ${assessed.length}${missing ? ` · ${missing} sin registro` : ""}` : "Sin datos suficientes", [154, 80, 35])
      }
    }

    if (history.length && inspections.every(row => typeof row.activityPresent === "boolean")) {
      this.ensureSpace(36)
      this.addSectionTitle("Actividad en visitas comparables")
      this.addBodyText("Mismas unidades, sede y tipo de visita. Valores por fecha.")
      for (const reading of [...history, {
        date: serviceDate,
        inspected: inspections.length,
        detected: inspections.filter(row => row.activityPresent === true).length,
      }]) {
        this.addMetricBar(reading.date, reading.detected, reading.inspected,
          `${reading.detected} de ${reading.inspected}`, [154, 80, 35])
      }
    }
  }

  private addMetricBar(label: string, value: number, maximum: number, annotation: string, color: [number, number, number]) {
    this.ensureSpace(9)
    const barX = this.MARGIN + 70
    const barWidth = this.PAGE_WIDTH - this.MARGIN - barX - 42
    this.doc.setFont("helvetica", "normal")
    this.doc.setFontSize(8.5)
    const labelLines = this.doc.splitTextToSize(label, 66) as string[]
    this.ensureSpace(labelLines.length * 3.5 + 4)
    const y = this.currentY
    this.doc.setTextColor(32, 45, 54)
    this.doc.text(labelLines, this.MARGIN, y + 2.5)
    if (maximum > 0) {
      this.doc.setFillColor(...CARD_FILL)
      this.doc.rect(barX, y, barWidth, 3.5, "F")
      if (value > 0) {
        this.doc.setFillColor(...color)
        this.doc.rect(barX, y, barWidth * Math.min(value / maximum, 1), 3.5, "F")
      }
    }
    this.doc.setFont("helvetica", "bold")
    this.doc.text(annotation, this.PAGE_WIDTH - this.MARGIN, y + 2.5, { align: "right" })
    this.currentY += Math.max(8, labelLines.length * 3.5 + 4)
  }

  private addSpeciesBars(species: { species: string; count: number }[]) {
    const records = species.filter(row => row.count > 0)
    if (!records.length) return
    this.ensureSpace(23)
    this.addSectionTitle("Capturas registradas por especie")
    const maximum = Math.max(...records.map(row => row.count))
    for (const { species: name, count } of records) {
      this.addMetricBar(name, count, maximum, `${count} ${count === 1 ? "captura" : "capturas"}`, BRAND_COLOR)
    }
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

  private addThreeSignatures(data: CertificateData) {
    const gap = 4
    const cardWidth = (this.PAGE_WIDTH - 2 * this.MARGIN - 2 * gap) / 3
    const textWidth = cardWidth - 8
    this.doc.setFont("helvetica", "normal")
    this.doc.setFontSize(8)
    const fields = [
      {
        role: "Técnico aplicador",
        name: data.technicianName,
        title: data.technicianTitle,
        rut: data.technicianRUT,
        signature: data.technicianSignature,
      },
      {
        role: "Responsable técnico",
        name: data.technicalManager?.name,
        title: data.technicalManager?.title,
        rut: data.technicalManager?.rut,
        signature: data.technicalManager?.signature,
      },
      {
        role: "Recibe por el cliente",
        name: data.clientSignerName,
        title: data.clientPosition,
        rut: data.clientSignerRUT,
        signature: data.clientSignature,
      },
    ].map((item) => ({
      ...item,
      lines: [
        ...this.doc.splitTextToSize(item.name || "Nombre sin registrar", textWidth),
        ...this.doc.splitTextToSize(`RUT: ${item.rut || "Sin registrar"}`, textWidth),
        ...this.doc.splitTextToSize(`Cargo: ${item.title || "Sin registrar"}`, textWidth),
      ] as string[],
    }))

    const height = 26 + 4 * Math.max(...fields.map(item => item.lines.length))
    this.ensureSpace(9 + height + (data.qrCodeUrl ? 30 : 0))
    this.addSectionTitle("Firmas del servicio")
    this.addSpacer(1)
    const y = this.currentY
    fields.forEach((item, index) => {
      const x = this.MARGIN + index * (cardWidth + gap)
      this.doc.setFillColor(...CARD_FILL)
      this.doc.setDrawColor(...CARD_BORDER)
      this.doc.roundedRect(x, y, cardWidth, height, 2, 2, "FD")
      this.doc.setTextColor(...BRAND_COLOR)
      this.doc.setFont("helvetica", "bold")
      this.doc.setFontSize(9)
      this.doc.text(item.role, x + 4, y + 6)
      if (item.signature) {
        const image = this.doc.getImageProperties(item.signature)
        const scale = Math.min(textWidth / image.width, 11 / image.height)
        const width = image.width * scale
        this.doc.addImage(item.signature, image.fileType, x + (cardWidth - width) / 2, y + 8, width, image.height * scale)
      } else {
        this.doc.setFont("helvetica", "italic")
        this.doc.setFontSize(7.5)
        this.doc.setTextColor(94, 109, 118)
        this.doc.text("Firma sin registrar", x + 4, y + 15)
      }
      this.doc.setDrawColor(...CARD_BORDER)
      this.doc.line(x + 4, y + 20, x + cardWidth - 4, y + 20)
      this.doc.setTextColor(32, 45, 54)
      this.doc.setFont("helvetica", "normal")
      this.doc.setFontSize(8)
      item.lines.forEach((line, i) => this.doc.text(line, x + 4, y + 26 + i * 4))
    })
    this.currentY = y + height + 4

    if (data.qrCodeUrl) {
      this.doc.addImage(data.qrCodeUrl, "PNG", this.MARGIN, this.currentY, 20, 20)
      this.doc.setFontSize(7)
      this.doc.text("Escanee para consultar el folio", this.MARGIN, this.currentY + 24)
      this.currentY += 28
    }
  }

  private addFooter(data: CertificateData) {
    this.footerPages.add(this.doc.getCurrentPageInfo().pageNumber)
    const footerY = this.PAGE_HEIGHT - 15

    // Franja de acento angosta arriba del pie, mismo color de marca del
    // resto del documento -- separa visualmente el pie del contenido.
    this.doc.setFillColor(...BRAND_COLOR)
    this.doc.rect(0, footerY, this.PAGE_WIDTH, 1, "F")

    this.doc.setFillColor(...FOOTER_COLOR)
    this.doc.rect(0, footerY + 1, this.PAGE_WIDTH, 14, "F")

    this.doc.setTextColor(255, 255, 255)

    // Columna izquierda: identidad de la empresa
    this.doc.setFontSize(9)
    this.doc.setFont("helvetica", "bold")
    this.doc.text(this.doc.splitTextToSize(data.companyName, this.PAGE_WIDTH * 0.38)[0], this.MARGIN, this.PAGE_HEIGHT - 9)
    this.doc.setFontSize(6.5)
    this.doc.setFont("helvetica", "normal")
    // Solo une con "·" las partes que existen -- una empresa sin
    // direccion cargada mostraba "· Tel: ... ·" con puntos huerfanos.
    const contactParts = [
      data.companyAddress,
      data.companyPhone ? `Tel: ${data.companyPhone}` : "",
      data.companyEmail,
    ].filter(Boolean)
    this.doc.text(this.doc.splitTextToSize(contactParts.join(" · "), this.PAGE_WIDTH * 0.31)[0] || "", this.MARGIN, this.PAGE_HEIGHT - 4.5)
    this.doc.text("Generado con VeriPest", this.PAGE_WIDTH / 2, this.PAGE_HEIGHT - 9, { align: "center" })

    // Columna derecha: folio + fecha de emision, referencia rapida al pie
    // de cada hoja en documentos de varias paginas.
    this.doc.setFontSize(7.5)
    this.doc.setFont("helvetica", "bold")
    this.doc.text(`Folio N° ${data.folioNumber}`, this.PAGE_WIDTH - this.MARGIN, this.PAGE_HEIGHT - 9, { align: "right" })
    this.doc.setFontSize(6.5)
    this.doc.setFont("helvetica", "normal")
    this.doc.text(
      data.isDraft ? "Vista previa · Sin emisión" : `Emitido el ${new Date().toLocaleDateString("es-CL", { timeZone: "America/Santiago" })}`,
      this.PAGE_WIDTH - this.MARGIN,
      this.PAGE_HEIGHT - 4.5,
      { align: "right" },
    )

    this.doc.setTextColor(0, 0, 0)
  }

  // "Página X de Y" en la esquina inferior derecha, solo cuando el
  // documento tiene mas de una hoja -- antes un PDF de varias paginas
  // (certificado + monitoreo detallado) no daba ninguna pista de cuantas
  // paginas tenia ni en cual iba el lector. Texto gris (no blanco): no
  // todas las paginas tienen la franja verde del pie dibujada -- una
  // tabla larga puede generar paginas extra via la paginacion automatica
  // de autoTable, sin pasar por addFooter(), y texto blanco ahi seria
  // invisible sobre fondo blanco.
  private addPageNumbers() {
    const totalPages = this.doc.getNumberOfPages()
    if (totalPages <= 1) return
    for (let i = 1; i <= totalPages; i++) {
      this.doc.setPage(i)
      const pageW = this.doc.internal.pageSize.getWidth()
      const pageH = this.doc.internal.pageSize.getHeight()
      const hasFooterBar = this.footerPages.has(i)
      this.doc.setFontSize(7)
      this.doc.setFont("helvetica", "normal")
      if (hasFooterBar) {
        this.doc.setTextColor(255, 255, 255)
        // Centrado: el pie ya usa las esquinas para datos de la empresa
        // (izquierda) y folio/fecha de emision (derecha) -- iba a
        // superponerse si tambien se ponia en la esquina.
        this.doc.text(`Página ${i} de ${totalPages}`, pageW / 2, pageH - 4.5, { align: "center" })
      } else {
        this.doc.setTextColor(130, 130, 130)
        this.doc.text(`Página ${i} de ${totalPages}`, pageW - 6, pageH - 5, { align: "right" })
      }
      this.doc.setTextColor(0, 0, 0)
    }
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
