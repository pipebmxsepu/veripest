import { Suspense } from "react"
import { Calendar, Plus, LayoutGrid } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { CreateServiceDialog } from "./components/create-service-dialog"
import { ServicesTable } from "./components/services-table"
import { ServicesFilters } from "./components/services-filters"
import { CalendarViewProfessional } from "./components/calendar-view-professional"
import { ReminderAlerts } from "./components/reminder-alerts"
import { CalendarLegend } from "./components/calendar-legend"
import { getServicesNeedingReminders } from "@/actions/services"

export default async function ServicesPage() {
  const remindersResult = await getServicesNeedingReminders()
  const remindersCount = remindersResult.success && remindersResult.data ? remindersResult.data.length : 0

  return (
    <div className="flex flex-col gap-3 p-3 md:p-4 max-w-[2000px] mx-auto">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Servicios</h1>
        </div>
        <div className="flex items-center gap-2">
          {remindersCount > 0 && <ReminderAlerts count={remindersCount} />}
          <CreateServiceDialog>
            <Button size="sm">
              <Plus className="h-4 w-4 mr-2" />
              Nuevo
            </Button>
          </CreateServiceDialog>
        </div>
      </div>

      <Tabs defaultValue="calendar" className="space-y-3">
        <TabsList className="w-full md:w-auto grid grid-cols-2 md:inline-flex">
          <TabsTrigger value="calendar" className="text-sm">
            <Calendar className="mr-2 h-4 w-4" />
            Calendario
          </TabsTrigger>
          <TabsTrigger value="table" className="text-sm">
            <LayoutGrid className="mr-2 h-4 w-4" />
            Lista
          </TabsTrigger>
        </TabsList>

        <TabsContent value="calendar" className="space-y-3 m-0">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr,250px] gap-3">
            <Suspense
              fallback={
                <Card className="p-12 text-center">
                  <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">Cargando calendario...</p>
                </Card>
              }
            >
              <CalendarViewProfessional />
            </Suspense>
            <div className="hidden lg:block">
              <CalendarLegend />
            </div>
          </div>
        </TabsContent>

        <TabsContent value="table" className="space-y-3">
          <ServicesFilters />
          <Suspense fallback={<div className="text-sm text-muted-foreground">Cargando servicios...</div>}>
            <ServicesTable />
          </Suspense>
        </TabsContent>
      </Tabs>
    </div>
  )
}
