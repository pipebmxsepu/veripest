"use server"

import { cache } from "react"
import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { sendEmail, buildPaymentReminderEmail, buildBulkPaymentReminderEmail } from "@/lib/email"
import { parseEmailRecipients } from "@/lib/email-recipients"
import { notifyCompanyAdmins } from "@/actions/notifications"
import type {
  FinancialSummary,
  MonthlyData,
  ClientIncome,
  TechnicianIncome,
  CategoryExpense,
  IncomeRecord,
  IncomeRegisterFilters,
  IncomeRegisterPage,
  FinancialReport,
  DateFilter,
} from "@/types/financial"

// Get company ID for current user
const getCompanyId = cache(async () => {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return null

  const { data: profile } = await supabase.from("user_profiles").select("company_id").eq("id", user.id).single()

  return profile?.company_id
})

// ─── Conecta el editor de "Plantillas de Notificación" de /admin/settings
// (categoria "payment_reminder") con el correo real que se envia. Antes ese
// editor no tenia ningun efecto -- un admin podia crear/editar plantillas
// pero el codigo siempre usaba el HTML fijo de buildPaymentReminderEmail.
// Si existe una plantilla activa (type=email, category=payment_reminder),
// se usa su asunto/contenido (con variables {{cliente}}, {{monto}}, etc.
// reemplazadas) envuelto en el mismo estilo visual que el resto de los
// correos del sistema. Si no hay ninguna, se cae al diseño fijo de siempre
// -- asi que una empresa que nunca toca esa pantalla no nota diferencia.
async function resolveTemplate(
  supabase: Awaited<ReturnType<typeof createClient>>,
  category: string,
  variables: Record<string, string>,
): Promise<{ subject: string; html: string } | null> {
  const { data: template } = await supabase
    .from("notification_templates")
    .select("subject, content")
    .eq("type", "email")
    .eq("category", category)
    .eq("is_active", true)
    .limit(1)
    .maybeSingle()

  if (!template) return null

  const substitute = (text: string) => text.replace(/\{\{(\w+)\}\}/g, (_, key) => variables[key] ?? "")

  const subject = substitute(template.subject)
  const bodyHtml = substitute(template.content).replace(/\n/g, "<br>")
  const html = `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"></head>
    <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: #f8f9fa; border-radius: 8px; padding: 24px; border: 1px solid #e9ecef;">
        ${bodyHtml}
        <hr style="border: none; border-top: 1px solid #e9ecef; margin: 24px 0;">
        <p style="color: #666; font-size: 12px;">Correo automático de ${variables.empresa || "VeriPest"}. Si tienes dudas, responde a este correo.</p>
      </div>
    </body>
    </html>
  `

  return { subject, html }
}

// Calculate date range based on filter
function getDateRange(filter: DateFilter): { startDate: string; endDate: string } {
  const now = new Date()
  let startDate: Date
  let endDate: Date = now

  switch (filter.range) {
    case "week":
      startDate = new Date(now)
      startDate.setDate(now.getDate() - 7)
      break
    case "month":
      startDate = new Date(now.getFullYear(), now.getMonth(), 1)
      break
    case "quarter":
      const quarter = Math.floor(now.getMonth() / 3)
      startDate = new Date(now.getFullYear(), quarter * 3, 1)
      break
    case "year":
      startDate = new Date(now.getFullYear(), 0, 1)
      break
    case "custom":
      startDate = filter.startDate ? new Date(filter.startDate) : new Date(now.getFullYear(), 0, 1)
      endDate = filter.endDate ? new Date(filter.endDate) : now
      break
    default:
      startDate = new Date(now.getFullYear(), now.getMonth(), 1)
  }

  return {
    startDate: startDate.toISOString().split("T")[0],
    endDate: endDate.toISOString().split("T")[0],
  }
}

// ─── Ingresos: servicios completados + boleta/factura asociada (si existe) ────
//
// Antes esta consulta vivia solo en service_executions.payment_status/
// payment_date/invoice_url -- columnas que "Asociar Boleta/Factura" (el
// modal real que usa el admin en el detalle del servicio) nunca escribe.
// Ese modal inserta en financial_incomes, una tabla completamente distinta,
// asi que el modulo Ingresos jamas mostraba el folio, el PDF ni el estado
// real de una boleta ya registrada -- invoiceNumber/invoiceUrl quedaban
// hardcodeados en null en el codigo, literalmente.
//
// Ahora la fuente de verdad es financial_incomes. Se listan TODOS los
// servicios completados del periodo (para no perder de vista los que
// todavia no se facturan) y se cruzan con su fila de financial_incomes si
// existe. Sin fila -> "unbilled" (monto estimado desde el servicio, sin
// folio). Con fila -> los datos reales de la boleta/factura.
export async function getIncomeRecords(filter: DateFilter = { range: "month" }) {
  try {
    const { startDate, endDate } = getDateRange(filter)
    return await readIncomeRecords(startDate, endDate)
  } catch {
    return { success: false, error: "El período seleccionado no es válido" }
  }
}

const INCOME_PAGE_SIZE = 50
const INCOME_EXPORT_BATCH = 250

function incomeRegisterQuery(
  supabase: Awaited<ReturnType<typeof createClient>>,
  startDate: string,
  endDate: string,
  filters: IncomeRegisterFilters = {},
) {
  return supabase.rpc("search_income_register", {
    start_date: startDate,
    end_date: endDate,
    search_term: filters.search?.trim().slice(0, 100) || "",
    status_filter: filters.status || "all",
  }).select("record").order("service_date", { ascending: false }).order("service_id", { ascending: false })
}

export async function getIncomePage(
  filter: DateFilter,
  page = 1,
  filters: IncomeRegisterFilters = {},
): Promise<{ success: true; data: IncomeRegisterPage } | { success: false; error: string }> {
  if (!Number.isSafeInteger(page) || page < 1 || page > Math.floor(2147483647 / INCOME_PAGE_SIZE)) {
    return { success: false, error: "Página inválida" }
  }
  try {
    const { startDate, endDate } = getDateRange(filter)
    const supabase = await createClient()
    const offset = (page - 1) * INCOME_PAGE_SIZE
    const { data, error } = await incomeRegisterQuery(supabase, startDate, endDate, filters)
      .range(offset, offset + INCOME_PAGE_SIZE)
    if (error) throw error
    if (!Array.isArray(data)) throw new Error("Respuesta inválida del registro de ingresos")
    const rows = data.map((item) => item.record as IncomeRecord)
    return { success: true, data: { rows: rows.slice(0, INCOME_PAGE_SIZE), hasMore: rows.length > INCOME_PAGE_SIZE } }
  } catch (error) {
    console.error("Error al cargar la página de ingresos:", error)
    return { success: false, error: "No se pudo cargar el registro" }
  }
}

const readIncomeRecords = cache(async (
  startDate: string,
  endDate: string,
  search = "",
  status: IncomeRegisterFilters["status"] = "all",
): Promise<{ success: boolean; data?: IncomeRecord[]; error?: string }> => {
  try {
    const supabase = await createClient()
    const rows: IncomeRecord[] = []

    for (let offset = 0; ; offset += INCOME_EXPORT_BATCH) {
      const { data, error } = await incomeRegisterQuery(supabase, startDate, endDate, { search, status })
        .range(offset, offset + INCOME_EXPORT_BATCH - 1)
      if (error) throw error
      if (!Array.isArray(data)) throw new Error("Respuesta inválida del registro de ingresos")
      const batch = data
      rows.push(...batch.map((item) => item.record as IncomeRecord))
      if (batch.length < INCOME_EXPORT_BATCH) break
    }
    return { success: true, data: rows }
  } catch (error) {
    console.error("Error al cargar los ingresos:", error)
    return { success: false, error: "No se pudieron cargar los ingresos" }
  }
})

// Get financial summary
export async function getFinancialSummary(filter: DateFilter = { range: "month" }): Promise<{
  success: boolean
  data?: FinancialSummary
  error?: string
}> {
  try {
    const { startDate, endDate } = getDateRange(filter)
    const [supabase, companyId] = await Promise.all([createClient(), getCompanyId()])
    if (!companyId) return { success: false, error: "No se encontró la empresa" }

    const [recordsResult, { data: expensesData, error: expensesError }] = await Promise.all([
      readIncomeRecords(startDate, endDate),
      supabase
        .from("expenses")
        .select("id,total_amount,invoice_date,payment_status,expense_categories!inner(id,category_name)")
        .eq("company_id", companyId)
        .gte("invoice_date", startDate)
        .lte("invoice_date", endDate),
    ])
    if (!recordsResult.success || !recordsResult.data) {
      return { success: false, error: recordsResult.error }
    }
    if (expensesError) throw expensesError
    const records = recordsResult.data

    let totalIncome = 0
    let pendingIncome = 0
    let overdueIncome = 0
    let unbilledAmount = 0
    let unbilledCount = 0
    const incomeByClient: Record<string, ClientIncome> = {}
    const incomeByTechnician: Record<string, TechnicianIncome> = {}
    const incomeByMonth: Record<string, MonthlyData> = {}

    for (const r of records) {
      // "Total Facturado" (totalIncome) solo cuenta lo que ya tiene boleta
      // o factura emitida -- un servicio sin facturar todavia no es un
      // ingreso reconocido, es trabajo pendiente de cobrar administrativo.
      // Con abonos parciales, lo cobrado es amountPaid (puede ser > 0 aunque
      // el estado siga "pending"/"overdue") y lo pendiente es el saldo
      // (amountDue), no el monto total de la boleta.
      if (r.paymentStatus !== "unbilled") {
        totalIncome += r.amount
        if (r.paymentStatus === "pending" || r.paymentStatus === "partial") pendingIncome += r.amountDue
        if (r.paymentStatus === "overdue") overdueIncome += r.amountDue
      } else {
        unbilledAmount += r.amount
        unbilledCount++
      }

      if (!incomeByClient[r.clientId]) {
        incomeByClient[r.clientId] = {
          clientId: r.clientId,
          clientName: r.clientName,
          totalIncome: 0,
          paidIncome: 0,
          pendingIncome: 0,
          servicesCount: 0,
        }
      }
      incomeByClient[r.clientId].servicesCount++
      // Mismo criterio que el resumen general (totalIncome/pendingIncome
      // arriba): un servicio sin boleta emitida ("unbilled") no es ingreso
      // reconocido ni saldo pendiente de cobro todavia, asi que se excluye
      // de estos totales por cliente -- de lo contrario "Ingresos por
      // Cliente" mostraba montos que no cuadraban con el resumen impreso.
      if (r.paymentStatus !== "unbilled") {
        incomeByClient[r.clientId].totalIncome += r.amount
        incomeByClient[r.clientId].paidIncome += r.amountPaid
        incomeByClient[r.clientId].pendingIncome += r.amountDue
      }

      // Ingreso por tecnico: cuanto representa el trabajo de cada uno,
      // facturado o no -- util para medir productividad, no solo cobranza.
      const techKey = r.technicianId || "sin-asignar"
      if (!incomeByTechnician[techKey]) {
        incomeByTechnician[techKey] = {
          technicianId: techKey,
          technicianName: r.technicianName,
          totalIncome: 0,
          servicesCount: 0,
        }
      }
      incomeByTechnician[techKey].totalIncome += r.amount
      incomeByTechnician[techKey].servicesCount++

      // Ingreso por mes: valor de todos los servicios completados (se
      // hayan facturado o no), agrupado por fecha del servicio.
      const date = new Date(r.serviceDate)
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`
      if (!incomeByMonth[monthKey]) {
        incomeByMonth[monthKey] = {
          month: monthKey,
          year: date.getFullYear(),
          monthName: date.toLocaleString("es-CL", { month: "short" }),
          amount: 0,
        }
      }
      incomeByMonth[monthKey].amount += r.amount
    }

    // Calculate expenses totals
    let totalExpenses = 0
    let unpaidExpenses = 0
    const expensesByCategory: Record<string, CategoryExpense> = {}
    const expensesByMonth: Record<string, MonthlyData> = {}

    expensesData?.forEach((expense) => {
      const amount = Number(expense.total_amount)
      totalExpenses += amount

      if (expense.payment_status !== "paid") {
        unpaidExpenses += amount
      }

      const category = expense.expense_categories as any
      if (category) {
        if (!expensesByCategory[category.id]) {
          expensesByCategory[category.id] = {
            category: category.id,
            categoryName: category.category_name,
            totalAmount: 0,
            count: 0,
            percentage: 0,
          }
        }
        expensesByCategory[category.id].totalAmount += amount
        expensesByCategory[category.id].count++
      }

      const date = new Date(expense.invoice_date)
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`
      if (!expensesByMonth[monthKey]) {
        expensesByMonth[monthKey] = {
          month: monthKey,
          year: date.getFullYear(),
          monthName: date.toLocaleString("es-CL", { month: "short" }),
          amount: 0,
        }
      }
      expensesByMonth[monthKey].amount += amount
    })

    Object.values(expensesByCategory).forEach((cat) => {
      cat.percentage = totalExpenses > 0 ? (cat.totalAmount / totalExpenses) * 100 : 0
    })

    const netProfit = totalIncome - totalExpenses
    const profitMargin = totalIncome > 0 ? (netProfit / totalIncome) * 100 : 0

    return {
      success: true,
      data: {
        totalIncome,
        totalExpenses,
        netProfit,
        profitMargin,
        incomeByMonth: Object.values(incomeByMonth).sort((a, b) => a.month.localeCompare(b.month)),
        expensesByMonth: Object.values(expensesByMonth).sort((a, b) => a.month.localeCompare(b.month)),
        incomeByClient: Object.values(incomeByClient).sort((a, b) => b.totalIncome - a.totalIncome),
        incomeByTechnician: Object.values(incomeByTechnician).sort((a, b) => b.totalIncome - a.totalIncome),
        expensesByCategory: Object.values(expensesByCategory).sort((a, b) => b.totalAmount - a.totalAmount),
        pendingIncome,
        overdueIncome,
        unpaidExpenses,
        unbilledAmount,
        unbilledCount,
      },
    }
  } catch (error: any) {
    console.error("[v0] Error getting financial summary:", error)
    return { success: false, error: error.message }
  }
}

// Generate financial report
export async function generateFinancialReport(filter: DateFilter): Promise<{
  success: boolean
  data?: FinancialReport
  error?: string
}> {
  try {
    const summary = await getFinancialSummary(filter)
    if (!summary.success || !summary.data) {
      return { success: false, error: summary.error }
    }

    const { startDate, endDate } = getDateRange(filter)
    const data = summary.data

    // Calculate cash flow (only paid items)
    const paidIncome = data.totalIncome - data.pendingIncome - data.overdueIncome
    const paidExpenses = data.totalExpenses - data.unpaidExpenses

    const report: FinancialReport = {
      period: {
        startDate,
        endDate,
        label: `${new Date(startDate).toLocaleDateString("es-CL")} - ${new Date(endDate).toLocaleDateString("es-CL")}`,
      },
      summary: {
        totalIncome: data.totalIncome,
        totalExpenses: data.totalExpenses,
        netProfit: data.netProfit,
        profitMargin: data.profitMargin,
      },
      incomeDetails: {
        paid: paidIncome,
        pending: data.pendingIncome,
        overdue: data.overdueIncome,
        byClient: data.incomeByClient,
      },
      expenseDetails: {
        paid: paidExpenses,
        pending: data.unpaidExpenses,
        byCategory: data.expensesByCategory,
      },
      cashFlow: {
        inflows: paidIncome,
        outflows: paidExpenses,
        netCashFlow: paidIncome - paidExpenses,
      },
    }

    return { success: true, data: report }
  } catch (error: any) {
    console.error("[v0] Error generating report:", error)
    return { success: false, error: error.message }
  }
}

// Export income data to CSV
export async function exportIncomeToCSV(filter: DateFilter, filters: IncomeRegisterFilters = {}): Promise<{
  success: boolean
  data?: string
  error?: string
}> {
  try {
    const { startDate, endDate } = getDateRange(filter)
    const result = await readIncomeRecords(startDate, endDate, filters.search || "", filters.status || "all")
    if (!result.success || !result.data) {
      return { success: false, error: result.error }
    }

    const headers = [
      "Cliente",
      "Sede",
      "Técnico",
      "Fecha Servicio",
      "Monto",
      "Estado",
      "Folio",
      "Fecha Pago",
      "Método Pago",
    ]

    const statusLabel = (s: IncomeRecord["paymentStatus"]) =>
      s === "paid" ? "Pagado" : s === "overdue" ? "Vencido" : s === "unbilled" ? "Sin facturar" : s === "partial" ? "Abono parcial" : "Pendiente"

    const rows = result.data.map((record) => [
      record.clientName,
      record.locationName,
      record.technicianName,
      record.serviceDate,
      record.amount.toString(),
      statusLabel(record.paymentStatus),
      record.invoiceNumber || "",
      record.paymentDate || "",
      record.paymentMethod || "",
    ])

    function csvCell(value: string, numeric: boolean) {
      const safe = !numeric && /^[\s]*[=+@-]|^[\t\r\n]/.test(value) ? `'${value}` : value
      return `"${safe.replaceAll('"', '""')}"`
    }
    const csv = [headers.join(","), ...rows.map((row) => row.map((cell, i) => csvCell(cell, i === 4)).join(","))].join("\n")

    return { success: true, data: csv }
  } catch (error: any) {
    console.error("[v0] Error exporting CSV:", error)
    return { success: false, error: error.message }
  }
}

// ─── Marcar una boleta/factura como pagada directamente desde el modulo de
// Ingresos, sin pasar por el panel completo del servicio (ese sigue siendo
// el lugar para adjuntar el comprobante o corregir el monto). Uso rapido:
// "llego la transferencia, marcar pagado".
export async function markIncomeAsPaid(
  incomeId: string,
  fields: {
    payment_date?: string
    payment_method?: string
    payment_reference?: string
    // Monto abonado en este cobro. Si se omite, se asume pago total del
    // saldo pendiente (comportamiento anterior). Si es menor al saldo, el
    // registro queda en "partial" en vez de "paid" y se puede volver a
    // cobrar el resto despues.
    payment_amount?: number
  } = {},
) {
  const supabase = await createClient()

  const { data: current, error: fetchError } = await supabase
    .from("financial_incomes")
    .select("amount, amount_paid, company_id, client_id")
    .eq("id", incomeId)
    .single()

  if (fetchError || !current) return { success: false, error: fetchError?.message || "Registro no encontrado" }

  const totalAmount = Number(current.amount)
  const previouslyPaid = Number(current.amount_paid) || 0
  const remaining = totalAmount - previouslyPaid
  if (remaining <= 0) return { success: false, error: "No queda saldo pendiente para este registro" }

  const paymentAmount = fields.payment_amount ?? remaining
  if (!Number.isFinite(paymentAmount) || paymentAmount <= 0) {
    return { success: false, error: "El monto del abono debe ser mayor a cero" }
  }
  if (paymentAmount > remaining) {
    return { success: false, error: "El monto del abono supera el saldo pendiente" }
  }

  const newAmountPaid = previouslyPaid + paymentAmount
  const isFullyPaid = newAmountPaid >= totalAmount

  const update = supabase
    .from("financial_incomes")
    .update({
      amount_paid: newAmountPaid,
      payment_status: isFullyPaid ? "paid" : "partial",
      payment_date: fields.payment_date || new Date().toISOString().split("T")[0],
      payment_method: fields.payment_method || null,
      payment_reference: fields.payment_reference || null,
    })
    .eq("id", incomeId)
    .eq("amount", current.amount)

  const { data: updated, error } = await (
    current.amount_paid == null
      ? update.is("amount_paid", null)
      : update.eq("amount_paid", current.amount_paid)
  ).select("id").maybeSingle()

  if (error) return { success: false, error: error.message }
  if (!updated) {
    return { success: false, error: "El saldo cambió. Actualiza la página y vuelve a intentar." }
  }

  if (current.company_id) {
    const { data: client } = await supabase.from("clients").select("client_name").eq("id", current.client_id).single()
    const clientName = client?.client_name || "Cliente"
    await notifyCompanyAdmins(current.company_id, {
      type: "payment_received",
      title: isFullyPaid ? "Pago recibido" : "Abono recibido",
      body: `${clientName} — $${paymentAmount.toLocaleString("es-CL")}`,
      link: "/dashboard/income",
    })
  }

  revalidatePath("/dashboard/income")
  revalidatePath("/dashboard/services")
  return { success: true }
}

// ─── Enviar recordatorio de cobranza por email al cliente, desde el panel
// de Alertas de Cobranza. Disparo manual (no hay cron) -- queda registrado
// en financial_income_reminders para mostrar cuantas veces y cuando se le
// recordo a cada cliente.
export async function getCollectionRecipient(clientId: string) {
  const companyId = await getCompanyId()
  if (!companyId) return null
  const supabase = await createClient()
  const { data } = await supabase.from("clients").select("billing_email, contact_email")
    .eq("company_id", companyId).eq("id", clientId).maybeSingle()
  return data?.billing_email?.trim() || data?.contact_email?.trim() || ""
}

type CollectionReminderResult =
  | { success: true; warning: string; failedRecipients: string[] }
  | { success: false; error: string }

async function deliverCollectionReminder(
  supabase: Awaited<ReturnType<typeof createClient>>,
  incomeIds: string[],
  userId: string,
  addresses: string[],
  subject: string,
  html: string,
): Promise<CollectionReminderResult> {
  const accepted: string[] = []
  const rejected: string[] = []
  let error = ""
  for (const to of addresses) {
    const result = await sendEmail({ to, subject, html, requireDelivery: true })
    if (result.success) accepted.push(to)
    else {
      rejected.push(to)
      error = result.error || "El proveedor no confirmó el envío."
    }
  }
  if (!accepted.length) return { success: false as const, error }

  const { error: logError } = await supabase.from("financial_income_reminders").insert(
    incomeIds.map(id => ({ financial_income_id: id, sent_by: userId, recipient_email: accepted.join(", ") })),
  )
  const warning = [
    rejected.length ? `El proveedor aceptó ${accepted.length} correos. Reintenta solo los pendientes: ${rejected.join(", ")}.` : "",
    logError ? "El proveedor aceptó el envío, pero no se pudo guardar en el historial. Evita reenviar sin verificar." : "",
  ].filter(Boolean).join(" ")
  return { success: true as const, warning, failedRecipients: rejected }
}

export async function sendCollectionReminder(incomeId: string, recipients?: string): Promise<CollectionReminderResult> {
  const tenantId = await getCompanyId()
  if (!tenantId) return { success: false as const, error: "No se encontró la empresa." }
  const supabase = await createClient()

  const { data: userData } = await supabase.auth.getUser()
  if (!userData.user) return { success: false, error: "No autenticado" }

  const { data: income, error: incomeError } = await supabase
    .from("financial_incomes")
    .select("amount, amount_paid, invoice_number, due_date, client_id, company_id")
    .eq("id", incomeId).eq("company_id", tenantId)
    .single()

  if (incomeError || !income) return { success: false, error: incomeError?.message || "Registro no encontrado" }

  const [{ data: client }, { data: company }] = await Promise.all([
    supabase.from("clients").select("client_name, billing_email, contact_email").eq("id", income.client_id).single(),
    supabase.from("companies").select("name").eq("id", income.company_id).single(),
  ])

  const targets = parseEmailRecipients(recipients ?? (client?.billing_email?.trim() || client?.contact_email || ""))
  if (targets.error) return { success: false as const, error: targets.error }

  const amountDue = Number(income.amount) - (Number(income.amount_paid) || 0)
  if (!(amountDue > 0)) return { success: false as const, error: "El documento ya no tiene saldo por cobrar." }
  const isOverdue = !!income.due_date && new Date(income.due_date) < new Date()
  const companyName = company?.name || "VeriPest"
  const dueDateLabel = income.due_date ? new Date(income.due_date).toLocaleDateString("es-CL") : "Sin fecha"

  // Se ofrecen los nombres en español e ingles para la misma variable --
  // no sabemos de antemano cual convencion uso el admin al escribir la
  // plantilla en /admin/settings (el placeholder del formulario ahi usa
  // ejemplos en ingles, ej. {{user_name}}).
  const custom = await resolveTemplate(supabase, "payment_reminder", {
    cliente: client?.client_name || "Cliente",
    client_name: client?.client_name || "Cliente",
    empresa: companyName,
    company_name: companyName,
    factura: income.invoice_number || "Sin folio",
    invoice_number: income.invoice_number || "Sin folio",
    monto: `$${amountDue.toLocaleString("es-CL")}`,
    amount: amountDue.toLocaleString("es-CL"),
    vencimiento: dueDateLabel,
    due_date: dueDateLabel,
    estado: isOverdue ? "Vencida" : "Pendiente",
    status: isOverdue ? "Vencida" : "Pendiente",
  })

  const { subject, html } = custom ?? {
    subject: isOverdue ? `Boleta/Factura Vencida — ${companyName}` : `Recordatorio de Pago — ${companyName}`,
    html: buildPaymentReminderEmail({
      companyName,
      contactName: client?.client_name || "Cliente",
      invoiceNumber: income.invoice_number || "",
      amount: amountDue,
      dueDate: dueDateLabel,
      daysOverdue: isOverdue,
    }),
  }

  const result = await deliverCollectionReminder(supabase, [incomeId], userData.user.id, targets.addresses, subject, html)
  if (result.success) revalidatePath("/dashboard/income")
  return result
}

// ─── Clientes con más deuda ────────────────────────────────────────────────
//
// Distinto de incomeByClient (dentro de getFinancialSummary): ese solo mira
// el periodo filtrado en pantalla ("este mes", etc.), asi que una factura
// vencida de hace 3 meses desaparecia del ranking en cuanto se cambiaba el
// filtro. Esto recorre TODA la deuda acumulada del cliente, sin filtro de
// fecha -- es lo que realmente se necesita para priorizar cobranza.
export interface DebtorSummary {
  clientId: string
  clientName: string
  totalDue: number
  overdueDue: number
  invoiceCount: number
}

export async function getTopDebtors(limit = 15): Promise<{ success: boolean; data?: DebtorSummary[]; error?: string }> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc("get_income_debtor_ranking", { max_rows: limit })
    if (error) throw error
    if (!Array.isArray(data)) throw new Error("Respuesta inválida del ranking")

    return {
      success: true,
      data: data.map((row) => ({
        clientId: row.client_id,
        clientName: row.client_name,
        totalDue: Number(row.total_due),
        overdueDue: Number(row.overdue_due),
        invoiceCount: Number(row.invoice_count),
      })),
    }
  } catch (error: any) {
    console.error("[v0] Error getting top debtors:", error)
    return { success: false, error: error.message }
  }
}

// ─── Todas las facturas/boletas pendientes o con abono parcial de un
// cliente, sin filtro de fecha (a diferencia de getIncomeRecords, que solo
// mira el periodo seleccionado en la pantalla de Ingresos). Es la deuda
// completa acumulada -- usado en el perfil del cliente y al entrar al
// detalle de un deudor desde el ranking.
export async function getClientOutstandingInvoices(clientId: string): Promise<{
  success: boolean
  data?: IncomeRecord[]
  error?: string
}> {
  try {
    const companyId = await getCompanyId()
    if (!companyId) return { success: false, error: "No se encontró la empresa" }

    const supabase = await createClient()

    // Verifica que el cliente pertenezca a la empresa del que llama antes de
    // exponer su informacion financiera.
    const { data: client, error: clientError } = await supabase
      .from("clients")
      .select("id, client_name, fantasy_name")
      .eq("id", clientId)
      .eq("company_id", companyId)
      .single()

    if (clientError || !client) return { success: false, error: "Cliente no encontrado" }

    const { data: incomes, error } = await supabase
      .from("financial_incomes")
      .select("*")
      .eq("company_id", companyId)
      .eq("client_id", clientId)
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: true })

    if (error) throw error

    // Mantiene cada lectura acotada y permite reportar qué parte falla, sin
    // depender de una única consulta con varias relaciones anidadas.
    const workOrderIds = [...new Set((incomes || []).map((income: any) => income.work_order_id).filter(Boolean))]
    const { data: serviceRows, error: servicesError } = workOrderIds.length
      ? await supabase
          .from("scheduled_services")
          .select("id, scheduled_date, location_id, technician_id")
          .eq("company_id", companyId)
          .eq("client_id", clientId)
          .in("id", workOrderIds)
      : { data: [], error: null }
    if (servicesError) throw servicesError

    const serviceById = new Map((serviceRows || []).map((service: any) => [service.id, service]))
    const locationIds = [...new Set([
      ...(incomes || []).map((income: any) => income.portfolio_location_id),
      ...(serviceRows || []).map((service: any) => service.location_id),
    ].filter(Boolean))]
    const technicianIds = [...new Set((serviceRows || []).map((service: any) => service.technician_id).filter(Boolean))]
    const [{ data: locationRows, error: locationsError }, { data: technicianRows, error: techniciansError }] = await Promise.all([
      locationIds.length
        ? supabase.from("client_locations").select("id, location_name").eq("client_id", clientId).in("id", locationIds)
        : Promise.resolve({ data: [], error: null }),
      technicianIds.length
        ? supabase.from("user_profiles").select("id, full_name").eq("company_id", companyId).in("id", technicianIds)
        : Promise.resolve({ data: [], error: null }),
    ])
    if (locationsError) throw locationsError
    if (techniciansError) throw techniciansError
    const locationById = new Map((locationRows || []).map((location: any) => [location.id, location]))
    const technicianById = new Map((technicianRows || []).map((technician: any) => [technician.id, technician]))

    const incomeIds = (incomes || []).map((inc) => inc.id)
    const { data: reminders } = incomeIds.length
      ? await supabase
          .from("financial_income_reminders")
          .select("financial_income_id, sent_at")
          .in("financial_income_id", incomeIds)
          .order("sent_at", { ascending: false })
      : { data: [] as any[] }

    const remindersByIncomeId = new Map<string, { count: number; lastSentAt: string }>()
    for (const r of reminders || []) {
      const existing = remindersByIncomeId.get(r.financial_income_id)
      if (existing) existing.count++
      else remindersByIncomeId.set(r.financial_income_id, { count: 1, lastSentAt: r.sent_at })
    }

    const today = new Date()
    const clientName = client.fantasy_name || client.client_name

    const records: IncomeRecord[] = (incomes || [])
      .map((income: any) => {
        const amount = Number(income.amount) || 0
        const amountPaid = Math.min(Number(income.amount_paid) || 0, amount)
        const amountDue = Math.max(amount - amountPaid, 0)
        const isFullyPaid = amountDue === 0 && amountPaid > 0

        let daysOverdue = 0
        let isOverdue = false
        if (!isFullyPaid) {
          if (income.due_date) {
            const dueDate = new Date(income.due_date)
            const diff = Math.floor((today.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24))
            if (diff > 0) {
              isOverdue = true
              daysOverdue = diff
            }
          } else {
            const created = new Date(income.created_at)
            const diff = Math.floor((today.getTime() - created.getTime()) / (1000 * 60 * 60 * 24))
            if (diff > 30) {
              isOverdue = true
              daysOverdue = diff - 30
            }
          }
        }

        const paymentStatus: IncomeRecord["paymentStatus"] = isFullyPaid
          ? "paid"
          : isOverdue
            ? "overdue"
            : amountPaid > 0
              ? "partial"
              : "pending"

        const reminderInfo = remindersByIncomeId.get(income.id)
        const service = serviceById.get(income.work_order_id) as any
        const location = locationById.get(income.portfolio_location_id || service?.location_id) as any
        const technician = technicianById.get(service?.technician_id) as any

        const record: IncomeRecord = {
          id: income.id,
          serviceId: income.work_order_id,
          clientId,
          clientName,
          locationName: location?.location_name || "—",
          technicianId: technician?.id || null,
          technicianName: technician?.full_name || "Sin asignar",
          serviceDate: service?.scheduled_date || income.portfolio_issued_on || income.created_at,
          completedDate: service?.scheduled_date || income.portfolio_issued_on || income.created_at,
          amount,
          amountPaid,
          amountDue,
          paymentStatus,
          paymentDate: income.payment_date,
          paymentMethod: income.payment_method,
          documentType: income.document_type,
          invoiceNumber: income.invoice_number,
          invoiceUrl: income.invoice_url,
          receiptUrl: income.receipt_url,
          dueDate: income.due_date,
          collectionCreatedAt: income.created_at,
          daysOverdue,
          reminderCount: reminderInfo?.count || 0,
          lastReminderAt: reminderInfo?.lastSentAt || null,
        }
        return record
      })
      // Solo lo que todavia tiene saldo real -- las ya pagadas no son
      // "deuda", y filas en $0 (boletas huerfanas/de prueba sin monto)
      // no deberian aparecer como "pendientes" tampoco.
      .filter((r) => r.paymentStatus !== "paid" && r.amountDue > 0)

    return { success: true, data: records }
  } catch (error: any) {
    console.error("[v0] Error getting client outstanding invoices:", error)
    return { success: false, error: error.message }
  }
}

// Reparte el pago en orden de vencimiento dentro de una sola transacción.
export async function applyPaymentAcrossInvoices(params: {
  incomeIds: string[]
  totalAmount: number
  payment_date?: string
  payment_method?: string
  payment_reference?: string
}): Promise<{ success: boolean; error?: string; leftoverAmount?: number }> {
  if (!params.incomeIds.length) return { success: false, error: "Selecciona al menos una factura" }
  if (!Number.isFinite(params.totalAmount) || params.totalAmount <= 0) {
    return { success: false, error: "Monto inválido" }
  }

  const supabase = await createClient()
  const { data: payment, error } = await supabase.rpc("apply_invoice_payment", {
    invoice_ids: [...new Set(params.incomeIds)],
    payment_amount: params.totalAmount,
    paid_on: params.payment_date || new Date().toISOString().split("T")[0],
    method: params.payment_method || null,
    reference: params.payment_reference || null,
  }).single<{ company_id: string; client_id: string; applied_amount: number; invoice_count: number; leftover_amount: number }>()

  if (error || !payment) {
    return { success: false, error: error?.message || "No se pudo registrar el pago" }
  }

  try {
    const { data: client } = await supabase.from("clients").select("client_name").eq("id", payment.client_id).single()
    await notifyCompanyAdmins(payment.company_id, {
      type: "payment_received",
      title: "Pago recibido",
      body: `${client?.client_name || "Cliente"} — $${Number(payment.applied_amount).toLocaleString("es-CL")} repartido en ${payment.invoice_count} factura${payment.invoice_count > 1 ? "s" : ""}`,
      link: "/dashboard/income",
    })
  } catch (notificationError) {
    console.error("No se pudo notificar el pago ya registrado:", notificationError)
  }

  revalidatePath("/dashboard/income")
  revalidatePath("/dashboard/services")
  revalidatePath(`/dashboard/clients/${payment.client_id}`)

  const leftoverAmount = Number(payment.leftover_amount)
  return { success: true, leftoverAmount: leftoverAmount > 0 ? leftoverAmount : undefined }
}

// ─── Recordatorio consolidado por email -- una sola factura o varias
// (seleccionadas por el usuario) del mismo cliente, con el detalle de cada
// una y el total. Registra un recordatorio por cada factura incluida en
// financial_income_reminders, igual que sendCollectionReminder, para que el
// contador por factura siga siendo correcto.
export async function sendBulkCollectionReminder(incomeIds: string[], recipients?: string): Promise<CollectionReminderResult> {
  const tenantId = await getCompanyId()
  if (!tenantId) return { success: false as const, error: "No se encontró la empresa." }
  const supabase = await createClient()

  const { data: userData } = await supabase.auth.getUser()
  if (!userData.user) return { success: false, error: "No autenticado" }

  const ids = [...new Set(incomeIds)]
  if (!ids.length) return { success: false as const, error: "Selecciona al menos una factura" }

  const { data: incomes, error } = await supabase
    .from("financial_incomes")
    .select("id, amount, amount_paid, invoice_number, due_date, client_id, company_id")
    .in("id", ids).eq("company_id", tenantId)

  if (error || !incomes || incomes.length !== ids.length) {
    return { success: false, error: error?.message || "Facturas no encontradas" }
  }

  if (incomes.some(income => income.client_id !== incomes[0].client_id || income.company_id !== incomes[0].company_id)) {
    return { success: false, error: "Las facturas seleccionadas pertenecen a distintos clientes" }
  }

  const clientId = incomes[0].client_id as string
  const companyId = incomes[0].company_id as string

  const [{ data: client }, { data: company }] = await Promise.all([
    supabase.from("clients").select("client_name, billing_email, contact_email").eq("id", clientId).single(),
    supabase.from("companies").select("name").eq("id", companyId).single(),
  ])

  const targets = parseEmailRecipients(recipients ?? (client?.billing_email?.trim() || client?.contact_email || ""))
  if (targets.error) return { success: false as const, error: targets.error }

  const today = new Date()
  const items = incomes.map((inc) => {
    const amountDue = Number(inc.amount) - (Number(inc.amount_paid) || 0)
    const isOverdue = !!inc.due_date && new Date(inc.due_date) < today
    return {
      invoiceNumber: inc.invoice_number || "Sin folio",
      amount: amountDue,
      dueDate: inc.due_date ? new Date(inc.due_date).toLocaleDateString("es-CL") : "Sin fecha",
      overdue: isOverdue,
    }
  })
  if (items.some(item => !(item.amount > 0))) {
    return { success: false as const, error: "Hay documentos sin saldo. Actualiza la lista antes de enviar." }
  }
  const totalAmount = items.reduce((s, i) => s + i.amount, 0)
  const anyOverdue = items.some((i) => i.overdue)

  const html = buildBulkPaymentReminderEmail({
    companyName: company?.name || "VeriPest",
    contactName: client?.client_name || "Cliente",
    invoices: items,
    totalAmount,
  })

  const companyName = company?.name || "VeriPest"
  const subject = items.length > 1
    ? `Resumen de facturas pendientes — ${companyName}`
    : `${anyOverdue ? "Boleta/Factura Vencida" : "Recordatorio de Pago"} — ${companyName}`
  const result = await deliverCollectionReminder(supabase, ids, userData.user.id, targets.addresses, subject, html)
  if (result.success) {
    revalidatePath("/dashboard/income")
    revalidatePath(`/dashboard/clients/${clientId}`)
  }
  return result
}
