"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { sendEmail, buildPaymentReminderEmail, buildBulkPaymentReminderEmail } from "@/lib/email"
import { notifyCompanyAdmins } from "@/actions/notifications"
import type {
  FinancialSummary,
  MonthlyData,
  ClientIncome,
  TechnicianIncome,
  CategoryExpense,
  IncomeRecord,
  FinancialReport,
  DateFilter,
} from "@/types/financial"

// Get company ID for current user
async function getCompanyId() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return null

  const { data: profile } = await supabase.from("user_profiles").select("company_id").eq("id", user.id).single()

  return profile?.company_id
}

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
export async function getIncomeRecords(filter: DateFilter = { range: "month" }): Promise<{
  success: boolean
  data?: IncomeRecord[]
  error?: string
}> {
  try {
    const supabase = await createClient()
    const companyId = await getCompanyId()

    if (!companyId) {
      return { success: false, error: "No se encontró la empresa" }
    }

    const { startDate, endDate } = getDateRange(filter)

    const { data: services, error } = await supabase
      .from("scheduled_services")
      .select(
        `
        id,
        scheduled_date,
        service_price,
        additional_costs,
        client_id,
        location_id,
        clients ( id, client_name, fantasy_name ),
        client_locations ( location_name ),
        technician:user_profiles!scheduled_services_technician_id_fkey ( id, full_name ),
        service_executions ( completed_at )
      `,
      )
      .eq("company_id", companyId)
      .eq("status", "completed")
      .gte("scheduled_date", startDate)
      .lte("scheduled_date", endDate)
      .order("scheduled_date", { ascending: false })

    if (error) throw error

    const serviceIds = (services || []).map((s) => s.id)

    const { data: incomes } = serviceIds.length
      ? await supabase
          .from("financial_incomes")
          .select("*")
          .eq("company_id", companyId)
          .in("work_order_id", serviceIds)
          .order("created_at", { ascending: false })
      : { data: [] as any[] }

    // Si por algun motivo hay mas de una fila de financial_incomes para el
    // mismo servicio (ej. se corrigio un registro creando uno nuevo en vez
    // de editar), se queda con la mas reciente -- ya vienen ordenadas desc.
    const incomeByServiceId = new Map<string, any>()
    for (const inc of incomes || []) {
      if (inc.work_order_id && !incomeByServiceId.has(inc.work_order_id)) {
        incomeByServiceId.set(inc.work_order_id, inc)
      }
    }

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
      if (existing) {
        existing.count++
      } else {
        remindersByIncomeId.set(r.financial_income_id, { count: 1, lastSentAt: r.sent_at })
      }
    }

    const today = new Date()

    const records: IncomeRecord[] = (services || []).map((service) => {
      const client = service.clients as any
      const location = service.client_locations as any
      const technician = service.technician as any
      const completedDate = (service.service_executions as any)?.[0]?.completed_at || service.scheduled_date
      const estimatedAmount = Number(service.service_price || 0) + Number(service.additional_costs || 0)

      const income = incomeByServiceId.get(service.id)

      if (!income) {
        return {
          id: null,
          serviceId: service.id,
          clientId: service.client_id || "",
          clientName: client?.fantasy_name || client?.client_name || "Cliente Desconocido",
          locationName: location?.location_name || "Sede Desconocida",
          technicianId: technician?.id || null,
          technicianName: technician?.full_name || "Sin asignar",
          serviceDate: service.scheduled_date,
          completedDate,
          amount: estimatedAmount,
          amountPaid: 0,
          amountDue: estimatedAmount,
          paymentStatus: "unbilled",
          paymentDate: null,
          paymentMethod: null,
          documentType: null,
          invoiceNumber: null,
          invoiceUrl: null,
          receiptUrl: null,
          dueDate: null,
          daysOverdue: 0,
          reminderCount: 0,
          lastReminderAt: null,
        }
      }

      const reminderInfo = remindersByIncomeId.get(income.id)
      const amount = Number(income.amount) || estimatedAmount
      const amountPaid = Math.min(Number(income.amount_paid) || 0, amount)
      const amountDue = Math.max(amount - amountPaid, 0)
      const isFullyPaid = amountDue === 0 && amountPaid > 0

      // Vencido: si tiene fecha de vencimiento, se compara contra hoy. Sin
      // fecha de vencimiento (campo opcional al registrar la boleta), se
      // usa un respaldo de 30 dias desde que se creo el registro -- mismo
      // criterio que tenia el codigo anterior.
      let daysOverdue = 0
      let isOverdue = false
      if (!isFullyPaid) {
        if (income.due_date) {
          const dueDate = new Date(income.due_date)
          const diff = Math.floor((today.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24))
          if (diff > 0) { isOverdue = true; daysOverdue = diff }
        } else {
          const created = new Date(income.created_at)
          const diff = Math.floor((today.getTime() - created.getTime()) / (1000 * 60 * 60 * 24))
          if (diff > 30) { isOverdue = true; daysOverdue = diff - 30 }
        }
      }

      // Con abonos parciales, el estado ya no es un simple pending/paid
      // guardado en la fila -- se deriva del saldo: sin abono es pending,
      // abono parcial es "partial", saldo en 0 es "paid" (venza o no).
      const paymentStatus = isFullyPaid
        ? "paid"
        : isOverdue
          ? "overdue"
          : amountPaid > 0
            ? "partial"
            : "pending"

      return {
        id: income.id,
        serviceId: service.id,
        clientId: service.client_id || "",
        clientName: client?.fantasy_name || client?.client_name || "Cliente Desconocido",
        locationName: location?.location_name || "Sede Desconocida",
        technicianId: technician?.id || null,
        technicianName: technician?.full_name || "Sin asignar",
        serviceDate: service.scheduled_date,
        completedDate,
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
        daysOverdue,
        reminderCount: reminderInfo?.count || 0,
        lastReminderAt: reminderInfo?.lastSentAt || null,
      }
    })

    return { success: true, data: records }
  } catch (error: any) {
    console.error("[v0] Error getting income records:", error)
    return { success: false, error: error.message }
  }
}

// Get financial summary
export async function getFinancialSummary(filter: DateFilter = { range: "month" }): Promise<{
  success: boolean
  data?: FinancialSummary
  error?: string
}> {
  try {
    const companyId = await getCompanyId()
    if (!companyId) {
      return { success: false, error: "No se encontró la empresa" }
    }

    const recordsResult = await getIncomeRecords(filter)
    if (!recordsResult.success || !recordsResult.data) {
      return { success: false, error: recordsResult.error }
    }
    const records = recordsResult.data

    const supabase = await createClient()
    const { startDate, endDate } = getDateRange(filter)

    const { data: expensesData, error: expensesError } = await supabase
      .from("expenses")
      .select(
        `
        id,
        total_amount,
        invoice_date,
        payment_status,
        expense_categories!inner (
          id,
          category_name
        )
      `,
      )
      .eq("company_id", companyId)
      .gte("invoice_date", startDate)
      .lte("invoice_date", endDate)

    if (expensesError) throw expensesError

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
export async function exportIncomeToCSV(filter: DateFilter): Promise<{
  success: boolean
  data?: string
  error?: string
}> {
  try {
    const result = await getIncomeRecords(filter)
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
      s === "paid" ? "Pagado" : s === "overdue" ? "Vencido" : s === "unbilled" ? "Sin facturar" : "Pendiente"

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

    const csv = [headers.join(","), ...rows.map((row) => row.map((cell) => `"${cell}"`).join(","))].join("\n")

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
  const paymentAmount = fields.payment_amount != null ? Math.min(fields.payment_amount, remaining) : remaining

  if (paymentAmount <= 0) return { success: false, error: "No queda saldo pendiente para este registro" }

  const newAmountPaid = previouslyPaid + paymentAmount
  const isFullyPaid = newAmountPaid >= totalAmount

  const { error } = await supabase
    .from("financial_incomes")
    .update({
      amount_paid: newAmountPaid,
      payment_status: isFullyPaid ? "paid" : "partial",
      payment_date: fields.payment_date || new Date().toISOString().split("T")[0],
      payment_method: fields.payment_method || null,
      payment_reference: fields.payment_reference || null,
    })
    .eq("id", incomeId)

  if (error) return { success: false, error: error.message }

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
export async function sendCollectionReminder(incomeId: string) {
  const supabase = await createClient()

  const { data: userData } = await supabase.auth.getUser()
  if (!userData.user) return { success: false, error: "No autenticado" }

  const { data: income, error: incomeError } = await supabase
    .from("financial_incomes")
    .select("amount, amount_paid, invoice_number, due_date, client_id, company_id")
    .eq("id", incomeId)
    .single()

  if (incomeError || !income) return { success: false, error: incomeError?.message || "Registro no encontrado" }

  const [{ data: client }, { data: company }] = await Promise.all([
    supabase.from("clients").select("client_name, billing_email, contact_email").eq("id", income.client_id).single(),
    supabase.from("companies").select("name").eq("id", income.company_id).single(),
  ])

  const recipientEmail = client?.billing_email || client?.contact_email
  if (!recipientEmail) {
    return { success: false, error: "El cliente no tiene un correo de contacto registrado" }
  }

  const amountDue = Number(income.amount) - (Number(income.amount_paid) || 0)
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

  const emailResult = await sendEmail({ to: recipientEmail, subject, html })

  if (!emailResult.success) {
    return { success: false, error: emailResult.error || "No se pudo enviar el correo" }
  }

  await supabase.from("financial_income_reminders").insert({
    financial_income_id: incomeId,
    sent_by: userData.user.id,
    recipient_email: recipientEmail,
  })

  revalidatePath("/dashboard/income")
  return { success: true }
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
    const companyId = await getCompanyId()
    if (!companyId) return { success: false, error: "No se encontró la empresa" }

    const supabase = await createClient()
    const { data: incomes, error } = await supabase
      .from("financial_incomes")
      .select("client_id, amount, amount_paid, due_date")
      .eq("company_id", companyId)

    if (error) throw error

    // financial_incomes.client_id no tiene foreign key formal hacia
    // clients (a diferencia de work_order_id -> scheduled_services), asi
    // que PostgREST no puede resolver un embed clients(...) directamente
    // aqui -- se trae por separado y se cruza en memoria.
    const clientIds = [...new Set((incomes || []).map((i) => i.client_id).filter(Boolean))] as string[]
    const { data: clients } = clientIds.length
      ? await supabase.from("clients").select("id, client_name, fantasy_name").in("id", clientIds)
      : { data: [] as any[] }
    const clientById = new Map((clients || []).map((c) => [c.id, c]))

    const today = new Date()
    const byClient = new Map<string, DebtorSummary>()

    for (const inc of incomes || []) {
      const clientId = inc.client_id as string | null
      if (!clientId) continue

      const amount = Number(inc.amount) || 0
      const amountPaid = Math.min(Number(inc.amount_paid) || 0, amount)
      const due = Math.max(amount - amountPaid, 0)
      if (due <= 0) continue

      const client = clientById.get(clientId)
      const isOverdue = !!inc.due_date && new Date(inc.due_date) < today

      if (!byClient.has(clientId)) {
        byClient.set(clientId, {
          clientId,
          clientName: client?.fantasy_name || client?.client_name || "Cliente Desconocido",
          totalDue: 0,
          overdueDue: 0,
          invoiceCount: 0,
        })
      }
      const entry = byClient.get(clientId)!
      entry.totalDue += due
      if (isOverdue) entry.overdueDue += due
      entry.invoiceCount++
    }

    const ranked = Array.from(byClient.values())
      .sort((a, b) => b.totalDue - a.totalDue)
      .slice(0, limit)

    return { success: true, data: ranked }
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
      .select(
        `
        *,
        scheduled_services (
          id,
          scheduled_date,
          client_locations ( location_name ),
          technician:user_profiles!scheduled_services_technician_id_fkey ( id, full_name )
        )
      `,
      )
      .eq("company_id", companyId)
      .eq("client_id", clientId)
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: true })

    if (error) throw error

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
        const service = income.scheduled_services as any
        const location = service?.client_locations as any
        const technician = service?.technician as any

        const record: IncomeRecord = {
          id: income.id,
          serviceId: income.work_order_id,
          clientId,
          clientName,
          locationName: location?.location_name || "—",
          technicianId: technician?.id || null,
          technicianName: technician?.full_name || "Sin asignar",
          serviceDate: service?.scheduled_date || income.created_at,
          completedDate: service?.scheduled_date || income.created_at,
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

// ─── Registrar un pago repartido entre varias facturas seleccionadas ──────
//
// Ej: el cliente debe $500.000 en 4 facturas de $125.000 y paga $300.000.
// Se reparte en orden (la mas antigua primero): factura 1 y 2 quedan
// pagadas completas ($250.000), a la factura 3 se le abonan los $50.000
// restantes (queda con $75.000 de saldo, estado "partial"), y la factura 4
// no se toca. Reutiliza la misma logica de abono parcial que
// markIncomeAsPaid, aplicada factura por factura.
export async function applyPaymentAcrossInvoices(params: {
  incomeIds: string[]
  totalAmount: number
  payment_date?: string
  payment_method?: string
  payment_reference?: string
}): Promise<{ success: boolean; error?: string; leftoverAmount?: number }> {
  const supabase = await createClient()

  const { data: userData } = await supabase.auth.getUser()
  if (!userData.user) return { success: false, error: "No autenticado" }

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id")
    .eq("id", userData.user.id)
    .single()
  if (!profile?.company_id) return { success: false, error: "No se encontró la empresa" }

  if (!params.incomeIds.length) return { success: false, error: "Selecciona al menos una factura" }
  if (!(params.totalAmount > 0)) return { success: false, error: "Monto inválido" }

  const { data: incomes, error: fetchError } = await supabase
    .from("financial_incomes")
    .select("id, amount, amount_paid, client_id, due_date, created_at, company_id")
    .in("id", params.incomeIds)
    .eq("company_id", profile.company_id)

  if (fetchError || !incomes || incomes.length === 0) {
    return { success: false, error: fetchError?.message || "Facturas no encontradas" }
  }

  // Todas las facturas seleccionadas deben ser del mismo cliente -- un pago
  // consolidado que cruce clientes distintos no tiene sentido contable.
  const clientIds = new Set(incomes.map((i) => i.client_id))
  if (clientIds.size > 1) {
    return { success: false, error: "Las facturas seleccionadas pertenecen a distintos clientes" }
  }

  // Orden FIFO: la mas antigua primero (por fecha de vencimiento, o de
  // creacion si no tiene vencimiento) -- criterio contable estandar, y
  // coincide con como se espera que se reparta un abono que no alcanza
  // para cubrir todo lo seleccionado.
  const sorted = [...incomes].sort((a, b) => {
    const da = a.due_date ? new Date(a.due_date).getTime() : new Date(a.created_at).getTime()
    const db = b.due_date ? new Date(b.due_date).getTime() : new Date(b.created_at).getTime()
    return da - db
  })

  let budget = params.totalAmount
  const updates: { id: string; newAmountPaid: number; isFullyPaid: boolean; applied: number }[] = []

  for (const inc of sorted) {
    if (budget <= 0) break
    const totalAmount = Number(inc.amount)
    const previouslyPaid = Number(inc.amount_paid) || 0
    const remaining = totalAmount - previouslyPaid
    if (remaining <= 0) continue

    const apply = Math.min(budget, remaining)
    updates.push({ id: inc.id, newAmountPaid: previouslyPaid + apply, isFullyPaid: previouslyPaid + apply >= totalAmount, applied: apply })
    budget -= apply
  }

  if (updates.length === 0) {
    return { success: false, error: "No queda saldo pendiente en las facturas seleccionadas" }
  }

  const paymentDate = params.payment_date || new Date().toISOString().split("T")[0]

  for (const u of updates) {
    const { error } = await supabase
      .from("financial_incomes")
      .update({
        amount_paid: u.newAmountPaid,
        payment_status: u.isFullyPaid ? "paid" : "partial",
        payment_date: paymentDate,
        payment_method: params.payment_method || null,
        payment_reference: params.payment_reference || null,
      })
      .eq("id", u.id)
    if (error) return { success: false, error: error.message }
  }

  const totalApplied = updates.reduce((s, u) => s + u.applied, 0)
  const clientId = incomes[0].client_id as string
  const { data: client } = await supabase.from("clients").select("client_name").eq("id", clientId).single()

  await notifyCompanyAdmins(profile.company_id, {
    type: "payment_received",
    title: "Pago recibido",
    body: `${client?.client_name || "Cliente"} — $${totalApplied.toLocaleString("es-CL")} repartido en ${updates.length} factura${updates.length > 1 ? "s" : ""}`,
    link: "/dashboard/income",
  })

  revalidatePath("/dashboard/income")
  revalidatePath("/dashboard/services")
  revalidatePath(`/dashboard/clients/${clientId}`)

  return { success: true, leftoverAmount: budget > 0 ? budget : undefined }
}

// ─── Recordatorio consolidado por email -- una sola factura o varias
// (seleccionadas por el usuario) del mismo cliente, con el detalle de cada
// una y el total. Registra un recordatorio por cada factura incluida en
// financial_income_reminders, igual que sendCollectionReminder, para que el
// contador por factura siga siendo correcto.
export async function sendBulkCollectionReminder(incomeIds: string[]) {
  const supabase = await createClient()

  const { data: userData } = await supabase.auth.getUser()
  if (!userData.user) return { success: false, error: "No autenticado" }

  if (!incomeIds.length) return { success: false, error: "Selecciona al menos una factura" }

  const { data: incomes, error } = await supabase
    .from("financial_incomes")
    .select("id, amount, amount_paid, invoice_number, due_date, client_id, company_id")
    .in("id", incomeIds)

  if (error || !incomes || incomes.length === 0) {
    return { success: false, error: error?.message || "Facturas no encontradas" }
  }

  const clientIds = new Set(incomes.map((i) => i.client_id))
  if (clientIds.size > 1) {
    return { success: false, error: "Las facturas seleccionadas pertenecen a distintos clientes" }
  }

  const clientId = incomes[0].client_id as string
  const companyId = incomes[0].company_id as string

  const [{ data: client }, { data: company }] = await Promise.all([
    supabase.from("clients").select("client_name, billing_email, contact_email").eq("id", clientId).single(),
    supabase.from("companies").select("name").eq("id", companyId).single(),
  ])

  const recipientEmail = client?.billing_email || client?.contact_email
  if (!recipientEmail) {
    return { success: false, error: "El cliente no tiene un correo de contacto registrado" }
  }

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
  const totalAmount = items.reduce((s, i) => s + i.amount, 0)
  const anyOverdue = items.some((i) => i.overdue)

  const html = buildBulkPaymentReminderEmail({
    companyName: company?.name || "VeriPest",
    contactName: client?.client_name || "Cliente",
    invoices: items,
    totalAmount,
  })

  const emailResult = await sendEmail({
    to: recipientEmail,
    subject:
      items.length > 1
        ? anyOverdue
          ? `Facturas Vencidas (${items.length}) — ${company?.name || "VeriPest"}`
          : `Recordatorio de Pago (${items.length} facturas) — ${company?.name || "VeriPest"}`
        : anyOverdue
          ? `Boleta/Factura Vencida — ${company?.name || "VeriPest"}`
          : `Recordatorio de Pago — ${company?.name || "VeriPest"}`,
    html,
  })

  if (!emailResult.success) {
    return { success: false, error: emailResult.error || "No se pudo enviar el correo" }
  }

  await supabase.from("financial_income_reminders").insert(
    incomeIds.map((id) => ({
      financial_income_id: id,
      sent_by: userData.user!.id,
      recipient_email: recipientEmail,
    })),
  )

  revalidatePath("/dashboard/income")
  revalidatePath(`/dashboard/clients/${clientId}`)
  return { success: true }
}
