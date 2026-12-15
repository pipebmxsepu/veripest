import Link from "next/link"
import { RemindersDashboard } from "../components/reminders-dashboard"

export default function RemindersPage() {
  return (
    <div className="space-y-6 p-2 sm:p-6">
      <div>
        <div className="min-w-0 space-y-1">
          <Link href="/dashboard/services" className="inline-flex min-h-9 items-center text-sm font-medium underline underline-offset-4">Volver a Servicios</Link>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Recordatorios de Servicios</h1>
          <p className="text-sm text-muted-foreground">Consulta las visitas que necesitan confirmación.</p>
        </div>
      </div>

      <RemindersDashboard />
    </div>
  )
}
