import { RemindersDashboard } from "../components/reminders-dashboard"

export default function RemindersPage() {
  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">Recordatorios de Servicios</h1>
        <p className="text-muted-foreground mt-2">
          Servicios que requieren coordinación con clientes antes de su ejecución
        </p>
      </div>

      <RemindersDashboard />
    </div>
  )
}
