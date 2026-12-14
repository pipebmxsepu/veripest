"use server"

import ExcelJS from "exceljs"
import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { portfolioSheets, readPortfolioWorkbook } from "@/lib/portfolio-import"

export type PortfolioImportResult = {
  new_codes: Record<string, number>
  reused_codes: Record<string, number>
  document_total: number
  amount_paid: number
  balance: number
  imported_receipts: number
  unapplied_receipts: number
}

export async function createPortfolioTemplate() {
  const book = new ExcelJS.Workbook()
  const instructions = book.addWorksheet("Instrucciones")
  instructions.columns = [{ width: 110 }]
  const notes = [
    "Migración histórica de VeriPest",
    "Completa las hojas que correspondan y conserva sus encabezados. Los códigos distinguen mayúsculas.",
    "Usa un código estable por fila y el mismo origen si cargas archivos en varios lotes.",
    "Registra Clientes antes que Sedes, y Sedes antes que Zonas y Unidades. Las hojas se procesan automáticamente en ese orden.",
    "Una unidad es un dispositivo individual. Si hay tres estaciones, usa tres filas con sus números.",
    "Tipo de documento: factura, boleta o saldo. Para un saldo sin historial, completa solo el saldo documentado.",
    "Para UF, usa el valor histórico publicado para la fecha del documento. Se conserva el monto original y su conversión a CLP.",
    "Abonado sin fecha CLP se usa solo para un abono acumulado sin detalle. No repitas ese monto en Pagos ni Aplicaciones.",
    "Registra cada transferencia una vez en Pagos. Usa varias filas en Aplicaciones para repartirla entre documentos del mismo cliente.",
    "El monto recibido que quede sin aplicar se informa por separado del saldo de facturas.",
    "En Costos registra los costos directos históricos y su sede o técnico cuando corresponda. Divide un costo compartido en filas con sus partes.",
    "Para técnico, usa el correo de su cuenta en VeriPest. Deja vacía una dimensión si el origen no la identifica.",
    "Usa fechas AAAA-MM-DD y CLP en pesos enteros. Completa como valores, sin fórmulas.",
    "Si estás migrando por lotes, usa los mismos códigos y la misma fecha de corte. Cada lote admite hasta 3.000 filas.",
  ]
  for (const line of notes) instructions.addRow([line])
  for (const { name, fields } of Object.values(portfolioSheets)) {
    const sheet = book.addWorksheet(name)
    sheet.columns = fields.map(() => ({ width: 25, style: { numFmt: "@" } }))
    sheet.addRow(fields.map((field) => field[1])).font = { bold: true }
    sheet.views = [{ state: "frozen", ySplit: 1 }]
  }
  return Buffer.from(await book.xlsx.writeBuffer()).toString("base64")
}

export async function processPortfolioWorkbook(formData: FormData, confirm: boolean): Promise<{
  result?: PortfolioImportResult
  errors?: string[]
}> {
  const file = formData.get("file")
  const source = String(formData.get("source") ?? "")
  const cutoff = String(formData.get("cutoff") ?? "")
  if (!(file instanceof File) || !file.name.toLowerCase().endsWith(".xlsx") || file.size === 0) {
    return { errors: ["Selecciona una planilla .xlsx."] }
  }
  if (file.size > 900_000) return { errors: ["Divide el archivo en lotes de hasta 900 KB."] }
  if (!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/.test(source.trim()) || !/^\d{4}-\d{2}-\d{2}$/.test(cutoff)) {
    return { errors: ["Completa el código de origen y la fecha de corte."] }
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { errors: ["Tu sesión ha expirado."] }
  const { data: profile } = await supabase.from("user_profiles").select("role,is_active").eq("id", user.id).maybeSingle()
  if (!profile?.is_active || profile.role !== "company_admin") return { errors: ["Se requiere una cuenta de administración de empresa activa."] }

  let parsed: ReturnType<typeof readPortfolioWorkbook>
  try {
    const book = new ExcelJS.Workbook()
    await book.xlsx.load(Buffer.from(await file.arrayBuffer()) as Parameters<typeof book.xlsx.load>[0])
    parsed = readPortfolioWorkbook(book, source, cutoff)
  } catch {
    return { errors: ["No se pudo abrir el Excel. Verifica que sea una planilla .xlsx válida."] }
  }
  if (parsed.errors.length) return { errors: parsed.errors }

  const { data, error } = await supabase.rpc("import_customer_portfolio", {
    workbook: parsed.payload,
    validate_only: !confirm,
  })
  if (error || !data) {
    const message = error?.message || "No se pudo procesar el lote."
    const [section, ...rest] = message.split(" · ")
    const sheet = portfolioSheets[section as keyof typeof portfolioSheets]
    return { errors: [sheet && rest.length ? [sheet.name, ...rest].join(" · ") : message] }
  }

  if (confirm) {
    revalidatePath("/dashboard/clients", "layout")
    revalidatePath("/dashboard/income")
  }
  return { result: data as PortfolioImportResult }
}
