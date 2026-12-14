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

const BRAND_COLOR: [number, number, number] = [0, 100, 150]
const FOOTER_COLOR: [number, number, number] = [0, 120, 100]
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
    this.addHeader(data, "Certificado por Aplicación de Servicios de Saneamiento Ambiental")
    this.addSpacer(2)

    this.addBodyText(
      `Se otorga el presente certificado por prestación de servicios de saneamiento ambiental en el siguiente inmueble:`,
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
          { label: "Vigencia", value: `${data.treatmentDate} al ${data.expirationDate}` },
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

    // Observaciones y Recomendaciones son texto libre de largo
    // impredecible -- se les calcula el espacio que les queda de verdad
    // antes del bloque de firmas (reingreso + GPS + firmas + disclaimer,
    // todos con alto conocido de antemano) y se ajusta el tamaño de fuente
    // para que entren ahi, truncando como ultimo recurso. Las firmas de la
    // primera plana nunca se mueven a una segunda hoja.
    const reentryH = this.measureReentryHeight(data.reentryTimes)
    const gpsH = this.measureGpsHeight(data)
    const signatureReserve = 70 // 3 firmas + QR (~62mm) + disclaimer legal (~8mm)
    // Sin piso artificial: si lo que queda de verdad es poco (o negativo),
    // eso es exactamente lo que renderFlexibleText tiene que respetar. Un
    // "Math.max(budget, N)" aca garantizaba desbordar por construccion en
    // servicios con mucho contenido fijo (varias categorias + tabla de
    // productos + reingreso + GPS): forzaba a reservar N mm para texto
    // aunque solo quedaran de verdad menos de N.
    // Mismo limite inferior que usa ensureSpace (PAGE_HEIGHT - 20) -- antes
    // este calculo usaba -18, 2mm mas optimista que el limite real que
    // ensureSpace aplica al final, asi que un presupuesto que "alcanzaba
    // por poco" en realidad no alcanzaba y el salto de pagina disparaba
    // igual.
    const budget = (this.PAGE_HEIGHT - 20) - this.currentY - reentryH - gpsH - signatureReserve
    this.renderFlexibleText(data.observations, data.recommendations, budget)

    this.addReentryTimes(data.reentryTimes)
    this.addGpsVerification(data)

    // Las 3 firmas (Técnico Aplicador, Responsable Técnico y Cliente)
    // van siempre en la primera plana del certificado -- antes solo
    // firmaba el Responsable Técnico aca (siguiendo el formato del
    // certificado de referencia de la competencia), dejando afuera al
    // tecnico que ejecuto el servicio y al cliente que lo recibio.
    // ensureSpace aca es un respaldo defensivo nada mas -- con el
    // presupuesto de arriba, Observaciones/Recomendaciones ya se ajustaron
    // para que este bloque quepa sin necesidad de saltar de pagina.
    this.ensureSpace(signatureReserve)
    this.addSpacer(4)
    this.addThreeSignatures(data)
    this.addLegalDisclaimer()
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

    // Tiempo de Reingreso ya se muestra en la primera plana
    // (renderCertificateBody) -- no se repite aca, la info es la misma y
    // duplicarla en las dos planas no aporta nada.

    // Device inspections table + resumen visual -- solo si el servicio
    // tuvo dispositivos fisicos (un servicio 100% tratamientos de area no
    // tiene nada que mostrar aca).
    this.addDeviceInspectionsTable(data.deviceInspections)
    this.addVisualSummary(data.deviceInspections, data.previousVisit)
    this.addSpeciesPieChart(data.speciesCaptured)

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
    this.doc.text(`RUT: ${data.companyRUT}`, textX, leftY + 8)
    this.doc.text(data.companyAddress, textX, leftY + 11.5)
    this.doc.text(`Tel: ${data.companyPhone}`, textX, leftY + 15)

    let legalY = leftY + 19
    if (data.sanitaryResolution) {
      this.doc.setFont("helvetica", "bold")
      this.doc.text("Resoluciones Sanitarias:", textX, legalY)
      this.doc.setFont("helvetica", "normal")
      const resLine = `N° ${data.sanitaryResolution.number}${data.sanitaryResolution.authority ? " " + data.sanitaryResolution.authority : ""}${data.sanitaryResolution.date ? " del " + data.sanitaryResolution.date : ""}`
      const resLines = this.doc.splitTextToSize(resLine, 80)
      this.doc.text(resLines, textX, legalY + 3.2)
      legalY += 3.2 + resLines.length * 3
    }
    if (data.legalRepresentative) {
      this.doc.setFont("helvetica", "bold")
      this.doc.text("Representante Legal:", textX, legalY)
      this.doc.setFont("helvetica", "normal")
      this.doc.text(
        `${data.legalRepresentative.name}${data.legalRepresentative.rut ? " RUT: " + data.legalRepresentative.rut : ""}`,
        textX,
        legalY + 3.2,
      )
      legalY += 6.2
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

    this.currentY = Math.max(legalY, this.MARGIN + 27) + 1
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
  private measureReentryHeight(reentryTimes: CertificateData["reentryTimes"]): number {
    if (!reentryTimes || reentryTimes.length === 0) return 0
    return 6 /* addSectionTitle */ + (4 + reentryTimes.length * 5) /* caja */ + 3 /* spacer final */
  }

  private measureGpsHeight(data: CertificateData): number {
    if (!data.gpsVerification && !data.gpsVerificationEnd) return 0
    return 4.5 /* una sola linea */ + 2 /* spacer final */
  }

  // Verificacion GPS de que el tecnico estuvo fisicamente en el lugar --
  // antes solo aparecia en el "Reporte de Servicio", un tercer documento
  // aparte. Al reducir a 2 tipos de certificado (con/sin detalle), esta
  // seccion se fusiona al cuerpo compartido de ambos: una sola linea
  // compacta (sin titulo de seccion propio, para no gastar espacio que el
  // certificado no tiene de sobra), omitida por completo si el servicio no
  // tiene coordenadas capturadas.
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

  // Observaciones y Recomendaciones son texto libre de largo impredecible
  // -- el resto del certificado (tarjetas, tabla de productos, reingreso,
  // GPS) tiene una altura acotada, pero estas dos secciones podian ser
  // arbitrariamente largas y empujar las firmas a una segunda hoja casi en
  // blanco. En vez de eso, se calcula cuanto espacio queda de verdad antes
  // del bloque de firmas y se reduce el tamaño de fuente (8 -> 6pt) hasta
  // que el texto entre en ese presupuesto. El certificado es un documento
  // de una plana por diseño: las firmas nunca se mueven de la primera hoja.
  private renderFlexibleText(observations: string, recommendations: string, budget: number) {
    const maxWidth = this.PAGE_WIDTH - 2 * this.MARGIN
    const titleH = 5 // addSectionTitle
    const fontSizes = [8, 7.5, 7, 6.5, 6]

    let chosenSize = fontSizes[fontSizes.length - 1]
    let obsLines = this.doc.splitTextToSize(observations, maxWidth)
    let recLines = this.doc.splitTextToSize(recommendations, maxWidth)
    let fits = false
    for (const fs of fontSizes) {
      const lineH = this.lineHeightFor(fs)
      this.doc.setFontSize(fs)
      const oLines = this.doc.splitTextToSize(observations, maxWidth)
      const rLines = this.doc.splitTextToSize(recommendations, maxWidth)
      const needed = 2 * titleH + 4 + (oLines.length + rLines.length) * lineH // +4: spacer entre secciones + spacer final
      chosenSize = fs
      obsLines = oLines
      recLines = rLines
      if (needed <= budget) { fits = true; break }
    }

    // Ultimo recurso: ni siquiera al tamaño minimo (6pt) entra en el
    // presupuesto disponible -- pasa con servicios que combinan varias
    // categorias, texto libre muy largo, tabla de productos y GPS/reingreso
    // a la vez, donde el resto del certificado (tarjetas, encabezado legal,
    // firmas) ya deja muy poco margen, a veces literalmente cero o negativo.
    // En vez de recortar las dos secciones a fragmentos ilegibles, se
    // prioriza Recomendaciones (va dirigida al cliente, es la mas relevante
    // en la practica) y se omite Observaciones por completo -- ese
    // contenido ya esta disponible integro en la pestaña Ejecucion del
    // portal y en el Certificado Detallado. Si ni siquiera queda espacio
    // para una linea de Recomendaciones, se omite tambien: las firmas de la
    // primera plana nunca se mueven a una segunda hoja por darle espacio a
    // texto libre.
    let showObservations = true
    let showRecommendations = true
    if (!fits) {
      showObservations = false
      const lineH = this.lineHeightFor(chosenSize)
      const recOnlyBudget = budget - titleH - 2 // -2: el spacer que se agrega despues del texto
      if (recOnlyBudget < lineH) {
        showRecommendations = false
      } else {
        const recMaxLines = Math.max(1, Math.floor(recOnlyBudget / lineH))
        if (recLines.length > recMaxLines) {
          recLines = recLines.slice(0, Math.max(1, recMaxLines - 1)).concat("(el texto completo está disponible en el sistema)")
        }
      }
    }

    if (showObservations) {
      this.addSectionTitle("Observaciones")
      this.doc.setFontSize(chosenSize)
      this.doc.setFont("helvetica", "normal")
      this.doc.text(obsLines, this.MARGIN, this.currentY)
      this.currentY += obsLines.length * this.lineHeightFor(chosenSize)
      this.addSpacer(2)
    }

    if (!showRecommendations) return

    this.addSectionTitle("Recomendaciones")
    this.doc.setFontSize(chosenSize)
    this.doc.setFont("helvetica", "normal")
    this.doc.text(recLines, this.MARGIN, this.currentY)
    this.currentY += recLines.length * this.lineHeightFor(chosenSize)
    this.addSpacer(2)
  }

  private addDeviceInspectionsTable(inspections: DeviceInspectionRow[]) {
    if (inspections.length === 0) return
    const tableData = inspections.map((inspection) => [
      inspection.date,
      inspection.area,
      inspection.perimeter,
      inspection.deviceCode,
      inspection.technician,
      inspection.stationType,
      inspection.stationPresent === null ? "Sin dato" : inspection.stationPresent ? "Sí" : "No",
      inspection.activityPresent === null ? "Sin dato" : inspection.activityPresent ? "Sí" : "No",
      inspection.consumptionPercentage?.toString() ?? "Sin dato",
      inspection.conservationState,
      inspection.baitRepositioned ? "Sí" : "No",
      inspection.baitRepositionedCount.toString(),
      inspection.cableReplaced ? "Sí" : "No",
      inspection.baitGramsReplaced.toString(),
      inspection.maintenanceType,
      inspection.stationOperational === null ? "Sin dato" : inspection.stationOperational ? "Sí" : "No",
      inspection.notes,
    ])

    // Calculate totals
    const ratio = (key: "stationPresent" | "activityPresent" | "stationOperational") => {
      const known = inspections.filter((item) => typeof item[key] === "boolean")
      const count = known.filter((item) => item[key] === true).length
      return known.length ? `${count}/${known.length} (${Math.round(count * 100 / known.length)}%)` : "Sin dato"
    }
    const recordedConsumption = inspections.flatMap((item) => item.consumptionPercentage === null ? [] : [item.consumptionPercentage])
    const avgConsumption = recordedConsumption.length
      ? (recordedConsumption.reduce((sum, value) => sum + value, 0) / recordedConsumption.length).toFixed(2)
      : "Sin dato"

    // Add totals row
    tableData.push([
      "TOTALES",
      "",
      "",
      "",
      "",
      "",
      ratio("stationPresent"),
      ratio("activityPresent"),
      avgConsumption,
      "",
      "",
      inspections.reduce((sum, i) => sum + i.baitRepositionedCount, 0).toString(),
      "",
      inspections.reduce((sum, i) => sum + i.baitGramsReplaced, 0).toString(),
      "",
      ratio("stationOperational"),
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
          // "Reposición de Cabo" no correspondia al dato real que muestra
          // (cambio_tubo = "¿Se cambió el Tubo UV?", un campo especifico
          // de Equipo TUV) -- "cabo" en español no es "tubo".
          "Reposición Tubo UV",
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
      alternateRowStyles: { fillColor: [245, 248, 250] },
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

  // Tratamientos de area (Desinsectacion quimica / Higienizado /
  // Sanitizado): no tienen dispositivo fisico, asi que antes vivian
  // mezclados en la tabla de estaciones con casi todas las columnas en
  // blanco ("N° Cebo Repuesto", "Reposicion Tubo UV" no significan nada
  // para un tratamiento de area). Tabla propia, con columnas que si les
  // aplican a las 3 categorias por igual.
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
  private addVisualSummary(inspections: DeviceInspectionRow[], previousVisit: DetailedCertificateData["previousVisit"]) {
    if (inspections.length === 0 || inspections.some((item) => item.stationPresent === null || item.activityPresent === null || item.stationOperational === null)) return

    const total = inspections.length
    const metrics = [
      { label: "Estaciones Presentes", count: inspections.filter((i) => i.stationPresent).length, prevPct: previousVisit?.stationsPresentPct },
      { label: "Con Actividad Detectada", count: inspections.filter((i) => i.activityPresent).length, prevPct: previousVisit?.activityPct },
      { label: "Operativas al Cierre", count: inspections.filter((i) => i.stationOperational).length, prevPct: previousVisit?.operationalPct },
    ]

    this.ensureSpace(6 + metrics.length * 9 + 10)
    this.addSectionTitle("Resumen Visual")
    if (previousVisit) {
      this.doc.setFontSize(7)
      this.doc.setFont("helvetica", "italic")
      this.doc.setTextColor(120, 120, 120)
      this.doc.text(`Comparado con la visita anterior (${previousVisit.date})`, this.MARGIN, this.currentY)
      this.doc.setTextColor(0, 0, 0)
      this.currentY += 5
    }
    this.addSpacer(2)

    const labelWidth = 42
    const trendWidth = previousVisit ? 20 : 0
    const pctWidth = 16
    const barX = this.MARGIN + labelWidth
    const barWidth = this.PAGE_WIDTH - this.MARGIN - barX - pctWidth - trendWidth
    const barHeight = 4.5

    for (const m of metrics) {
      const pct = total > 0 ? m.count / total : 0
      const y = this.currentY

      this.doc.setFontSize(8)
      this.doc.setFont("helvetica", "normal")
      this.doc.setTextColor(60, 60, 60)
      this.doc.text(m.label, this.MARGIN, y + barHeight - 1)

      // Riel de fondo
      this.doc.setFillColor(...CARD_FILL)
      this.doc.setDrawColor(...CARD_BORDER)
      this.doc.roundedRect(barX, y, barWidth, barHeight, 1, 1, "FD")

      // Relleno proporcional -- verde si >=80%, ambar si >=50%, rojo si menos,
      // mismo criterio semaforo que el resto de la app.
      const fillColor: [number, number, number] = pct >= 0.8 ? [35, 135, 75] : pct >= 0.5 ? [195, 140, 15] : [190, 40, 40]
      if (pct > 0) {
        this.doc.setFillColor(...fillColor)
        this.doc.roundedRect(barX, y, Math.max(barWidth * pct, barHeight), barHeight, 1, 1, "F")
      }

      this.doc.setFontSize(8)
      this.doc.setFont("helvetica", "bold")
      this.doc.setTextColor(0, 0, 0)
      this.doc.text(`${(pct * 100).toFixed(0)}%`, barX + barWidth + pctWidth, y + barHeight - 1, { align: "right" })

      if (previousVisit && m.prevPct !== undefined) {
        const currentPctRounded = Math.round(pct * 100)
        const delta = currentPctRounded - m.prevPct
        const trendColor: [number, number, number] = delta > 0 ? [35, 135, 75] : delta < 0 ? [190, 40, 40] : [120, 120, 120]
        const deltaText = `${delta === 0 ? "=" : (delta > 0 ? "+" : "") + delta}pp`

        this.doc.setFontSize(7.5)
        this.doc.setFont("helvetica", "bold")
        this.doc.setTextColor(...trendColor)
        const textRightX = barX + barWidth + pctWidth + trendWidth
        this.doc.text(deltaText, textRightX, y + barHeight - 1, { align: "right" })

        // Triangulo dibujado, no caracter unicode ▲/▼ -- la fuente por
        // defecto de jsPDF (helvetica) no trae esos glifos y los
        // reemplazaba por caracteres de relleno ilegibles ("%²" en vez de
        // una flecha). delta === 0 no dibuja nada (ya dice "=pp").
        if (delta !== 0) {
          const textWidth = this.doc.getTextWidth(deltaText)
          const triX = textRightX - textWidth - 4.5
          const triY = y + barHeight - 1
          this.doc.setFillColor(...trendColor)
          if (delta > 0) {
            this.doc.triangle(triX, triY - 0.3, triX + 1.6, triY - 3, triX + 3.2, triY - 0.3, "F")
          } else {
            this.doc.triangle(triX, triY - 2.7, triX + 1.6, triY + 0.3, triX + 3.2, triY - 2.7, "F")
          }
        }
      }

      this.currentY += barHeight + 4.5
    }

    this.doc.setTextColor(0, 0, 0)
    this.addSpacer(3)
  }

  // Colores para el grafico de torta -- misma paleta de marca del resto
  // del certificado (azul, verde) mas 4 tonos complementarios, ciclados si
  // hay mas de 6 especies (caso raro pero no imposible).
  private static readonly PIE_COLORS: [number, number, number][] = [
    BRAND_COLOR,
    FOOTER_COLOR,
    [195, 140, 15],
    [190, 40, 40],
    [130, 80, 170],
    [90, 90, 90],
  ]

  // Dibuja un "gajo" de torta a mano: jsPDF no trae graficos, asi que se
  // arma como un poligono de muchos puntos cortos siguiendo el arco
  // (uno cada ~4°, suficientemente suave a ojo) y se rellena. doc.lines()
  // dibuja desde (x,y) usando deltas relativos, no coordenadas absolutas.
  private drawPieSlice(cx: number, cy: number, r: number, startDeg: number, endDeg: number, color: [number, number, number]) {
    const steps = Math.max(2, Math.ceil((endDeg - startDeg) / 4))
    const points: [number, number][] = []
    for (let i = 0; i <= steps; i++) {
      const deg = startDeg + (endDeg - startDeg) * (i / steps)
      const rad = (deg * Math.PI) / 180
      points.push([cx + r * Math.cos(rad), cy + r * Math.sin(rad)])
    }
    const deltas: [number, number][] = [[points[0][0] - cx, points[0][1] - cy]]
    for (let i = 1; i < points.length; i++) {
      deltas.push([points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]])
    }
    const last = points[points.length - 1]
    deltas.push([cx - last[0], cy - last[1]])

    this.doc.setFillColor(...color)
    this.doc.setDrawColor(...color)
    this.doc.lines(deltas, cx, cy, [1, 1], "F", true)
  }

  // Especies capturadas en la visita, como torta + leyenda -- construido a
  // partir de "especie_capturada"/"cantidad_capturada" en las inspecciones
  // de Captura Viva / Captura Viva con Lámina / Trampa de Golpe. Se omite
  // por completo si no hubo capturas (no tiene sentido mostrar una torta
  // vacia).
  private addSpeciesPieChart(species: { species: string; count: number }[]) {
    if (species.length === 0) return

    const radius = 13
    const rowH = 5
    const legendH = species.length * rowH
    const blockH = Math.max(radius * 2 + 6, legendH + 4)
    this.ensureSpace(5 + blockH + 4)
    this.addSectionTitle("Especies Capturadas")
    this.addSpacer(2)

    const total = species.reduce((sum, s) => sum + s.count, 0)
    const cx = this.MARGIN + radius + 2
    const cy = this.currentY + radius

    let cumulativeDeg = -90
    species.forEach((s, i) => {
      const sliceDeg = (s.count / total) * 360
      const color = CertificateGenerator.PIE_COLORS[i % CertificateGenerator.PIE_COLORS.length]
      // Un solo gajo (100% de un tipo) no tiene angulo final distinto del
      // inicial al dar la vuelta completa -- se fuerza un circulo entero
      // en vez de un arco de 0°.
      this.drawPieSlice(cx, cy, radius, cumulativeDeg, sliceDeg >= 359.9 ? cumulativeDeg + 359.9 : cumulativeDeg + sliceDeg, color)
      cumulativeDeg += sliceDeg
    })

    // Leyenda a la derecha de la torta
    const legendX = this.MARGIN + radius * 2 + 14
    let legendY = this.currentY + 2
    this.doc.setFontSize(8)
    species.forEach((s, i) => {
      const color = CertificateGenerator.PIE_COLORS[i % CertificateGenerator.PIE_COLORS.length]
      const pct = ((s.count / total) * 100).toFixed(0)
      this.doc.setFillColor(...color)
      this.doc.rect(legendX, legendY - 2.8, 3, 3, "F")
      this.doc.setFont("helvetica", "normal")
      this.doc.setTextColor(0, 0, 0)
      this.doc.text(`${s.species} — ${s.count} (${pct}%)`, legendX + 5, legendY)
      legendY += rowH
    })

    this.doc.setTextColor(0, 0, 0)
    this.currentY += blockH
    this.addSpacer(3)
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

  // Tres firmas (Técnico Aplicador, Responsable Técnico, y quien Recibe el
  // servicio) -- las 3 entidades van siempre en la primera plana de
  // cualquier tipo de certificado (Certificado, Reporte de Servicio,
  // Monitoreo Detallado), a pedido explicito -- antes el certificado
  // formal solo llevaba la firma del Responsable Técnico, siguiendo el
  // formato de un solo firmante del certificado de referencia de la
  // competencia.
  private addThreeSignatures(data: CertificateData) {
    const signatureY = this.currentY
    const colWidth = (this.PAGE_WIDTH - 2 * this.MARGIN) / 3
    const cols = [
      {
        x: this.MARGIN + colWidth / 2,
        name: data.technicianName,
        subtitle: data.technicianTitle,
        rut: data.technicianRUT,
        signature: data.technicianSignature,
      },
      {
        x: this.MARGIN + colWidth + colWidth / 2,
        name: data.technicalManager?.name || "",
        subtitle: data.technicalManager?.title || "",
        rut: data.technicalManager?.rut,
        signature: data.technicalManager?.signature,
      },
      {
        x: this.MARGIN + 2 * colWidth + colWidth / 2,
        // clientSignerName = quien firmo (execution.client_name_signed,
        // ej. "Carlos Vega") -- data.clientName es la razon social de la
        // empresa cliente (ej. "Supermercado El Roble"), mostrarla aca
        // hacia parecer que la EMPRESA firmo en vez de la persona.
        name: data.clientSignerName,
        subtitle: `${data.clientPosition} · Recibe`,
        rut: data.clientRUT,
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
      if (col.rut) {
        this.doc.text(`RUT: ${col.rut}`, col.x, signatureY + 28, { align: "center" })
      }
    }

    this.currentY = signatureY + 36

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

  // Pie de pagina de 2 columnas en vez de 3 lineas centradas -- antes solo
  // repetia nombre/direccion/telefono de la empresa (ya visibles en el
  // encabezado), sin aportar nada nuevo. Ahora la izquierda mantiene los
  // datos de contacto y la derecha agrega folio + fecha de emision, util
  // como referencia rapida al pie de cada hoja de un documento de varias
  // paginas.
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
    this.doc.text(data.companyName, this.MARGIN, this.PAGE_HEIGHT - 9)
    this.doc.setFontSize(6.5)
    this.doc.setFont("helvetica", "normal")
    // Solo une con "·" las partes que existen -- una empresa sin
    // direccion cargada mostraba "· Tel: ... ·" con puntos huerfanos.
    const contactParts = [
      data.companyAddress,
      data.companyPhone ? `Tel: ${data.companyPhone}` : "",
      data.companyEmail,
    ].filter(Boolean)
    this.doc.text(contactParts.join(" · "), this.MARGIN, this.PAGE_HEIGHT - 4.5)

    // Columna derecha: folio + fecha de emision, referencia rapida al pie
    // de cada hoja en documentos de varias paginas.
    this.doc.setFontSize(7.5)
    this.doc.setFont("helvetica", "bold")
    this.doc.text(`Folio N° ${data.folioNumber}`, this.PAGE_WIDTH - this.MARGIN, this.PAGE_HEIGHT - 9, { align: "right" })
    this.doc.setFontSize(6.5)
    this.doc.setFont("helvetica", "normal")
    this.doc.text(
      `Emitido el ${new Date().toLocaleDateString("es-CL")}`,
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
