"use client"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { AlertCircle } from "lucide-react"
import { format } from "date-fns"
import { es } from "date-fns/locale"

interface UpcomingPaymentsAlertProps {
  payments: any[]
}

function formatCLP(value: number): string {
  return "$" + Math.round(value).toLocaleString("es-CL")
}

export function UpcomingPaymentsAlert({ payments }: UpcomingPaymentsAlertProps) {
  const safePayments = Array.isArray(payments) ? payments : []

  const upcomingPayments = safePayments.filter((expense) => {
    if (expense.payment_status === "paid") return false
    const dueDate = new Date(expense.payment_due_date)
    const today = new Date()
    const daysUntilDue = Math.ceil((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
    return daysUntilDue <= 7 && daysUntilDue >= 0
  })

  if (upcomingPayments.length === 0) return null

  return (
    <Alert variant="destructive">
      <AlertCircle className="h-4 w-4" />
      <AlertTitle>Pagos Próximos a Vencer</AlertTitle>
      <AlertDescription>
        Tienes {upcomingPayments.length} pago{upcomingPayments.length > 1 ? "s" : ""} que vence
        {upcomingPayments.length > 1 ? "n" : ""} en los próximos 7 días:
        <ul className="mt-2 space-y-1">
          {upcomingPayments.slice(0, 3).map((expense) => (
            <li key={expense.id} className="text-sm">
              {expense.supplier_name} - {formatCLP(expense.total_amount || 0)} - Vence:{" "}
              {format(new Date(expense.payment_due_date), "dd/MM/yyyy", { locale: es })}
            </li>
          ))}
          {upcomingPayments.length > 3 && (
            <li className="text-sm font-medium">Y {upcomingPayments.length - 3} más...</li>
          )}
        </ul>
      </AlertDescription>
    </Alert>
  )
}
