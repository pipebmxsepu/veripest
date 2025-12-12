"use server"

import { createClient } from "@/lib/supabase/server"
import type {
  FinancialSummary,
  MonthlyData,
  ClientIncome,
  CategoryExpense,
  IncomeRecord,
  FinancialReport,
  DateFilter,
} from "@/types/financial"

// Get company ID for current user
async function getCompanyId() {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return null

  const { data: profile } = await supabase.from("user_profiles").select("company_id").eq("id", user.id).single()

  return profile?.company_id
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

// Get financial summary
export async function getFinancialSummary(filter: DateFilter = { range: "month" }): Promise<{
  success: boolean
  data?: FinancialSummary
  error?: string
}> {
  try {
    const supabase = createClient()
    const companyId = await getCompanyId()

    if (!companyId) {
      return { success: false, error: "No se encontró la empresa" }
    }

    const { startDate, endDate } = getDateRange(filter)

    // Get income from service executions
    const { data: incomeData, error: incomeError } = await supabase
      .from("service_executions")
      .select(
        `
        id,
        payment_status,
        payment_date,
        completed_at,
        scheduled_services!inner (
          id,
          service_price,
          additional_costs,
          scheduled_date,
          company_id,
          client_id
        )
      `,
      )
      .eq("scheduled_services.company_id", companyId)
      .eq("execution_status", "validated")
      .gte("completed_at", startDate)
      .lte("completed_at", endDate)

    if (incomeError) throw incomeError

    // Get unique client IDs
    const clientIds = [...new Set(incomeData?.map((exec) => exec.scheduled_services?.client_id).filter(Boolean))]

    // Fetch client data separately
    const { data: clientsData } = await supabase.from("clients").select("id, business_name").in("id", clientIds)

    const clientsMap = new Map(clientsData?.map((c) => [c.id, c]) || [])

    // Get expenses
    const { data: expensesData, error: expensesError } = await supabase
      .from("expenses")
      .select(
        `
        id,
        amount,
        expense_date,
        payment_status,
        expense_categories!inner (
          id,
          name
        )
      `,
      )
      .eq("company_id", companyId)
      .gte("expense_date", startDate)
      .lte("expense_date", endDate)

    if (expensesError) throw expensesError

    // Calculate totals
    let totalIncome = 0
    let pendingIncome = 0
    let overdueIncome = 0
    const incomeByClient: Record<string, ClientIncome> = {}
    const incomeByMonth: Record<string, MonthlyData> = {}

    const now = new Date()

    incomeData?.forEach((exec) => {
      const amount =
        Number(exec.scheduled_services?.service_price || 0) + Number(exec.scheduled_services?.additional_costs || 0)
      totalIncome += amount

      const clientId = exec.scheduled_services?.client_id
      const client = clientId ? clientsMap.get(clientId) : null

      if (client) {
        if (!incomeByClient[client.id]) {
          incomeByClient[client.id] = {
            clientId: client.id,
            clientName: client.business_name,
            totalIncome: 0,
            paidIncome: 0,
            pendingIncome: 0,
            servicesCount: 0,
          }
        }
        incomeByClient[client.id].totalIncome += amount
        incomeByClient[client.id].servicesCount++

        if (exec.payment_status === "paid") {
          incomeByClient[client.id].paidIncome += amount
        } else {
          incomeByClient[client.id].pendingIncome += amount
          pendingIncome += amount

          // Check if overdue (more than 30 days)
          const completedDate = new Date(exec.completed_at)
          const daysDiff = Math.floor((now.getTime() - completedDate.getTime()) / (1000 * 60 * 60 * 24))
          if (daysDiff > 30) {
            overdueIncome += amount
          }
        }
      }

      // Group by month
      const date = new Date(exec.completed_at)
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`
      if (!incomeByMonth[monthKey]) {
        incomeByMonth[monthKey] = {
          month: monthKey,
          year: date.getFullYear(),
          monthName: date.toLocaleString("es-CL", { month: "short" }),
          amount: 0,
        }
      }
      incomeByMonth[monthKey].amount += amount
    })

    // Calculate expenses totals
    let totalExpenses = 0
    let unpaidExpenses = 0
    const expensesByCategory: Record<string, CategoryExpense> = {}
    const expensesByMonth: Record<string, MonthlyData> = {}

    expensesData?.forEach((expense) => {
      const amount = Number(expense.amount)
      totalExpenses += amount

      if (expense.payment_status !== "paid") {
        unpaidExpenses += amount
      }

      const category = expense.expense_categories
      if (category) {
        if (!expensesByCategory[category.id]) {
          expensesByCategory[category.id] = {
            category: category.id,
            categoryName: category.name,
            totalAmount: 0,
            count: 0,
            percentage: 0,
          }
        }
        expensesByCategory[category.id].totalAmount += amount
        expensesByCategory[category.id].count++
      }

      // Group by month
      const date = new Date(expense.expense_date)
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

    // Calculate percentages for categories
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
        expensesByCategory: Object.values(expensesByCategory).sort((a, b) => b.totalAmount - a.totalAmount),
        pendingIncome,
        overdueIncome,
        unpaidExpenses,
      },
    }
  } catch (error: any) {
    console.error("[v0] Error getting financial summary:", error)
    return { success: false, error: error.message }
  }
}

// Get detailed income records
export async function getIncomeRecords(filter: DateFilter = { range: "month" }): Promise<{
  success: boolean
  data?: IncomeRecord[]
  error?: string
}> {
  try {
    const supabase = createClient()
    const companyId = await getCompanyId()

    if (!companyId) {
      return { success: false, error: "No se encontró la empresa" }
    }

    const { startDate, endDate } = getDateRange(filter)

    const { data, error } = await supabase
      .from("service_executions")
      .select(
        `
        id,
        payment_status,
        payment_date,
        payment_method,
        invoice_url,
        completed_at,
        scheduled_services!inner (
          id,
          service_price,
          additional_costs,
          scheduled_date,
          company_id,
          client_id,
          location_id
        )
      `,
      )
      .eq("scheduled_services.company_id", companyId)
      .eq("execution_status", "validated")
      .gte("completed_at", startDate)
      .lte("completed_at", endDate)
      .order("completed_at", { ascending: false })

    if (error) throw error

    // Get unique client and location IDs
    const clientIds = [...new Set(data?.map((exec) => exec.scheduled_services?.client_id).filter(Boolean))]
    const locationIds = [...new Set(data?.map((exec) => exec.scheduled_services?.location_id).filter(Boolean))]

    // Fetch clients and locations separately
    const { data: clientsData } = await supabase.from("clients").select("id, business_name").in("id", clientIds)

    const { data: locationsData } = await supabase
      .from("client_locations")
      .select("id, location_name")
      .in("id", locationIds)

    const clientsMap = new Map(clientsData?.map((c) => [c.id, c]) || [])
    const locationsMap = new Map(locationsData?.map((l) => [l.id, l]) || [])

    const now = new Date()
    const records: IncomeRecord[] =
      data?.map((exec) => {
        const completedDate = new Date(exec.completed_at)
        const daysDiff = Math.floor((now.getTime() - completedDate.getTime()) / (1000 * 60 * 60 * 24))
        const isOverdue = exec.payment_status !== "paid" && daysDiff > 30

        const clientId = exec.scheduled_services?.client_id
        const locationId = exec.scheduled_services?.location_id
        const client = clientId ? clientsMap.get(clientId) : null
        const location = locationId ? locationsMap.get(locationId) : null

        return {
          id: exec.id,
          serviceId: exec.scheduled_services?.id || "",
          clientId: clientId || "",
          clientName: client?.business_name || "Cliente Desconocido",
          locationName: location?.location_name || "Sede Desconocida",
          serviceDate: exec.scheduled_services?.scheduled_date || "",
          completedDate: exec.completed_at,
          amount:
            Number(exec.scheduled_services?.service_price || 0) +
            Number(exec.scheduled_services?.additional_costs || 0),
          paymentStatus: isOverdue ? "overdue" : (exec.payment_status as any) || "pending",
          paymentDate: exec.payment_date,
          paymentMethod: exec.payment_method,
          invoiceNumber: null,
          invoiceUrl: exec.invoice_url,
          daysOverdue: isOverdue ? daysDiff - 30 : 0,
        }
      }) || []

    return { success: true, data: records }
  } catch (error: any) {
    console.error("[v0] Error getting income records:", error)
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
    const paidIncome = data.totalIncome - data.pendingIncome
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
      "Fecha Servicio",
      "Fecha Completado",
      "Monto",
      "Estado",
      "Fecha Pago",
      "Método Pago",
    ]

    const rows = result.data.map((record) => [
      record.clientName,
      record.locationName,
      record.serviceDate,
      record.completedDate,
      record.amount.toString(),
      record.paymentStatus === "paid" ? "Pagado" : record.paymentStatus === "overdue" ? "Vencido" : "Pendiente",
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
