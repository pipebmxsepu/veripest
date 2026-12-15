import type ExcelJS from "exceljs"
import { normalizeServiceCategory } from "@/lib/import-template"

type Field = readonly [string, string, ("text" | "id" | "date" | "clp" | "decimal")?, boolean?]

export const portfolioSheets = {
  clients: { name: "Clientes", fields: [
    ["ref", "Código cliente", "id", true], ["name", "Nombre", "text", true], ["rut", "RUT"],
    ["contact", "Contacto"], ["email", "Correo"], ["phone", "Teléfono"], ["address", "Dirección"],
  ] },
  locations: { name: "Sedes", fields: [
    ["ref", "Código sede", "id", true], ["client", "Código cliente", "id", true], ["name", "Nombre", "text", true],
    ["address", "Dirección", "text", true], ["city", "Ciudad"], ["region", "Región"],
    ["area", "Metros cuadrados", "decimal"], ["floors", "Pisos", "clp"],
  ] },
  zones: { name: "Zonas", fields: [
    ["ref", "Código zona", "id", true], ["location", "Código sede", "id", true], ["name", "Nombre", "text", true], ["description", "Detalle"],
  ] },
  units: { name: "Unidades", fields: [
    ["ref", "Código unidad", "id", true], ["location", "Código sede", "id", true], ["zone", "Código zona", "id"],
    ["number", "Número visible", "text", true], ["name", "Nombre"], ["category", "Categoría servicio", "text", true],
    ["type", "Tipo dispositivo", "text", true], ["detail", "Ubicación física"],
  ] },
  documents: { name: "Documentos", fields: [
    ["ref", "Código documento", "id", true], ["client", "Código cliente", "id", true], ["location", "Código sede", "id"],
    ["kind", "Tipo", "text", true], ["folio", "Folio"], ["issued", "Fecha documento", "date", true],
    ["due", "Fecha vencimiento", "date"], ["currency", "Moneda", "text", true],
    ["total", "Total original", "decimal", true], ["rate", "Valor UF en CLP", "decimal"],
    ["rate_date", "Fecha valor UF", "date"], ["opening_paid", "Abonado sin fecha CLP", "clp"],
  ] },
  payments: { name: "Pagos", fields: [
    ["ref", "Código pago", "id", true], ["client", "Código cliente", "id", true], ["date", "Fecha pago", "date", true],
    ["amount", "Total CLP", "clp", true], ["method", "Método"], ["reference", "Referencia bancaria"],
  ] },
  allocations: { name: "Aplicaciones", fields: [
    ["ref", "Código aplicación", "id", true], ["payment", "Código pago", "id", true],
    ["document", "Código documento", "id", true], ["amount", "Aplicado CLP", "clp", true],
  ] },
  costs: { name: "Costos", fields: [
    ["ref", "Código costo", "id", true], ["client", "Código cliente", "id"], ["location", "Código sede", "id"],
    ["technician", "Correo técnico"], ["date", "Fecha costo", "date", true], ["amount", "Costo directo CLP", "clp", true],
    ["description", "Concepto", "text", true],
  ] },
} as const satisfies Record<string, { name: string; fields: readonly Field[] }>

export type PortfolioSheet = keyof typeof portfolioSheets
export type PortfolioWorkbook = Partial<Record<PortfolioSheet, Record<string, string | number>[]>> & {
  source: string
  cutoff: string
}

export function readPortfolioWorkbook(book: ExcelJS.Workbook, source: string, cutoff: string) {
  const payload: PortfolioWorkbook = { source: source.trim(), cutoff }
  const errors: string[] = []
  let rowCount = 0
  for (const key of Object.keys(portfolioSheets) as PortfolioSheet[]) {
    const { name, fields } = portfolioSheets[key]
    const sheet = book.getWorksheet(name)
    if (!sheet) continue

    const layout: readonly Field[] = fields
    if (layout.some((field, i) => sheet.getRow(1).getCell(i + 1).text.trim() !== field[1])) {
      errors.push(`${name} · encabezado distinto al de la plantilla`)
      continue
    }

    const rows: Record<string, string | number>[] = []
    sheet.eachRow((row, index) => {
      if (index === 1 || !row.hasValues || rowCount > 3000) return
      rowCount++
      const item: Record<string, string | number> = { row: index }
      layout.forEach(([field, label, kind, required], i) => {
        const cell = row.getCell(i + 1)
        const value = cell.value
        if (value == null || (typeof value === "string" && !value.trim())) {
          if (required) errors.push(`${name} · fila ${index} · falta ${label}`)
          return
        }

        try {
          item[field] = parseCell(value, kind)
        } catch (error) {
          errors.push(`${name} · fila ${index} · ${label}: ${(error as Error).message}`)
        }
      })
      if (key === "units" && typeof item.category === "string") {
        const category = normalizeServiceCategory(item.category)
        if (category) item.category = category
        else errors.push(`${name} · fila ${index} · categoría de servicio desconocida`)
      }
      rows.push(item)
    })
    payload[key] = rows
  }
  if (rowCount === 0) errors.push("El archivo no contiene filas para importar.")
  if (rowCount > 3000) errors.push("El lote supera las 3.000 filas. Sepáralo usando los mismos códigos de origen.")
  return { payload, errors: errors.slice(0, 60) }
}

function parseCell(value: ExcelJS.CellValue, kind: Field[2]): string {
  if (kind === "date" && value instanceof Date) return value.toISOString().slice(0, 10)
  if (typeof value !== "number" && typeof value !== "string") {
    throw new Error("usa un valor simple, sin fórmulas ni enlaces")
  }
  const text = String(value).trim()
  if (kind === "date") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) throw new Error("usa AAAA-MM-DD")
  } else if (kind === "id") {
    if (!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/.test(text)) throw new Error("usa hasta 80 letras, números, puntos o guiones")
  } else if (kind === "clp" || kind === "decimal") {
    const pattern = kind === "clp" ? /^\d{1,12}$/ : /^\d{1,12}(?:[.,]\d{1,6})?$/
    if (!pattern.test(text)) throw new Error("usa una cifra positiva sin separador de miles")
    return text.replace(",", ".")
  } else if (text.length > 500) {
    throw new Error("supera los 500 caracteres")
  }
  return text
}
