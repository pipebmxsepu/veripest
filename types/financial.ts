export interface FinancialSummary {
  totalIncome: number
  totalExpenses: number
  netProfit: number
  profitMargin: number
  incomeByMonth: MonthlyData[]
  expensesByMonth: MonthlyData[]
  incomeByClient: ClientIncome[]
  expensesByCategory: CategoryExpense[]
  pendingIncome: number
  overdueIncome: number
  unpaidExpenses: number
}

export interface MonthlyData {
  month: string
  year: number
  monthName: string
  amount: number
}

export interface ClientIncome {
  clientId: string
  clientName: string
  totalIncome: number
  paidIncome: number
  pendingIncome: number
  servicesCount: number
}

export interface CategoryExpense {
  category: string
  categoryName: string
  totalAmount: number
  count: number
  percentage: number
}

export interface IncomeRecord {
  id: string
  serviceId: string
  clientId: string
  clientName: string
  locationName: string
  serviceDate: string
  completedDate: string
  amount: number
  paymentStatus: "pending" | "paid" | "overdue" | "partial"
  paymentDate: string | null
  paymentMethod: string | null
  invoiceNumber: string | null
  invoiceUrl: string | null
  daysOverdue: number
}

export interface ExpenseRecord {
  id: string
  category: string
  categoryName: string
  description: string
  amount: number
  expenseDate: string
  supplier: string | null
  invoiceNumber: string | null
  paymentStatus: "pending" | "paid"
  dueDate: string | null
}

export interface FinancialReport {
  period: {
    startDate: string
    endDate: string
    label: string
  }
  summary: {
    totalIncome: number
    totalExpenses: number
    netProfit: number
    profitMargin: number
  }
  incomeDetails: {
    paid: number
    pending: number
    overdue: number
    byClient: ClientIncome[]
  }
  expenseDetails: {
    paid: number
    pending: number
    byCategory: CategoryExpense[]
  }
  cashFlow: {
    inflows: number
    outflows: number
    netCashFlow: number
  }
}

export type DateRange = "week" | "month" | "quarter" | "year" | "custom"

export interface DateFilter {
  range: DateRange
  startDate?: string
  endDate?: string
}
