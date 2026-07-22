import { Suspense } from "react"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { CreateServiceDialog } from "./components/create-service-dialog"
import { ServicesContent } from "./components/services-content"
import { ReminderAlerts } from "./components/reminder-alerts"
import { getServicesNeedingReminders } from "@/actions/services"

export default async function ServicesPage(props: { searchParams?: Promise<{ date?: string; routeId?: string }> }) {
  const sp = await props.searchParams
  const remindersResult = await getServicesNeedingReminders()
  const remindersCount = remindersResult.success && remindersResult.data ? remindersResult.data.length : 0

  return (
    <div className="flex flex-col gap-3 p-3 md:p-4 max-w-[2000px] mx-auto">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-4">
          <h1 className="text-2xl font-bold">Servicios</h1>
          {remindersCount > 0 && <ReminderAlerts count={remindersCount} />}
        </div>
        <CreateServiceDialog>
          <Button size="sm">
            <Plus className="h-4 w-4 mr-2" />
            Nuevo
          </Button>
        </CreateServiceDialog>
      </div>

      <Suspense
        fallback={
          <div className="flex h-[calc(100vh-12rem)] items-center justify-center rounded-xl border bg-background">
            <div className="text-center">
              <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">Cargando...</p>
            </div>
          </div>
        }
      >
        <ServicesContent highlightDate={sp?.date} routeId={sp?.routeId} />
      </Suspense>
    </div>
  )
}
