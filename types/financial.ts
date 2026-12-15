export interface FinancialSummary {
  totalIncome: number
  totalExpenses: number
  netProfit: number
  profitMargin: number
  incomeByMonth: MonthlyData[]
  expensesByMonth: MonthlyData[]
  incomeByClient: ClientIncome[]
  incomeByTechnician: TechnicianIncome[]
  expensesByCategory: CategoryExpense[]
  pendingIncome: number
  overdueIncome: number
  unpaidExpenses: number
  // Servicios completados que todavia no tienen boleta/factura registrada
  // (sin fila en financial_incomes) -- antes esto no se distinguia de
  // "pendiente de pago", pero son cosas distintas: uno todavia no se
  // facturo, el otro ya se facturo y el cliente no ha pagado.
  unbilledAmount: number
  unbilledCount: number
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

export interface TechnicianIncome {
  technicianId: string
  technicianName: string
  totalIncome: number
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
  // id del registro real en financial_incomes -- null cuando el servicio
  // todavia no tiene boleta/factura asociada ("unbilled"). serviceId
  // siempre existe (es scheduled_services.id), es lo unico estable para
  // navegar al detalle operativo del servicio.
  id: string | null
  serviceId: string
  clientId: string
  clientName: string
  locationName: string
  technicianId: string | null
  technicianName: string
  serviceDate: string
  completedDate: string
  amount: number
  amountPaid: number
  amountDue: number
  paymentStatus: "unbilled" | "pending" | "paid" | "overdue" | "partial"
  paymentDate: string | null
  paymentMethod: string | null
  documentType: string | null
  invoiceNumber: string | null
  invoiceUrl: string | null
  receiptUrl: string | null
  dueDate: string | null
  collectionCreatedAt?: string | null
  daysOverdue: number
  reminderCount: number
  lastReminderAt: string | null
}

export type IncomeRegisterFilters = {
  search?: string
  status?: IncomeRecord["paymentStatus"] | "all"
}

export type IncomeRegisterPage = { rows: IncomeRecord[]; hasMore: boolean }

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
