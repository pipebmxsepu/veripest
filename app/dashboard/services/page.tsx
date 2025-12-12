import { Suspense } from "react"
import { Calendar, Plus, LayoutGrid } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { CreateServiceDialog } from "./components/create-service-dialog"
import { ServicesTable } from "./components/services-table"
import { ServicesFilters } from "./components/services-filters"
import { CalendarViewProfessional } from "./components/calendar-view-professional"

export default function ServicesPage() {
  return (
    <div className="flex flex-col gap-4 md:gap-6 p-3 md:p-6">
      <div className="flex items-center justify-between gap-2 sm:gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl md:text-3xl font-bold">Servicios</h1>
          <p className="text-xs sm:text-sm md:text-base text-muted-foreground hidden sm:block">
            Gestiona y programa servicios de control de plagas
          </p>
        </div>
        <CreateServiceDialog>
          <Button size="sm" className="sm:size-default">
            <Plus className="h-4 w-4 sm:mr-2" />
            <span className="hidden sm:inline">Nuevo</span>
          </Button>
        </CreateServiceDialog>
      </div>

      <div className="grid gap-2 sm:gap-3 md:gap-4 grid-cols-2 md:grid-cols-4">
        <Card className="p-3 sm:p-4 md:p-6">
          <div className="flex items-center gap-2 sm:gap-3 md:gap-4">
            <div className="flex h-8 w-8 sm:h-10 sm:w-10 md:h-12 md:w-12 items-center justify-center rounded-lg bg-blue-500/10">
              <Calendar className="h-4 w-4 sm:h-5 sm:w-5 md:h-6 md:w-6 text-blue-500" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs sm:text-sm text-muted-foreground truncate">Hoy</p>
              <p className="text-lg sm:text-xl md:text-2xl font-bold">0</p>
            </div>
          </div>
        </Card>

        <Card className="p-3 sm:p-4 md:p-6">
          <div className="flex items-center gap-2 sm:gap-3 md:gap-4">
            <div className="flex h-8 w-8 sm:h-10 sm:w-10 md:h-12 md:w-12 items-center justify-center rounded-lg bg-green-500/10">
              <Calendar className="h-4 w-4 sm:h-5 sm:w-5 md:h-6 md:w-6 text-green-500" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs sm:text-sm text-muted-foreground truncate">Semana</p>
              <p className="text-lg sm:text-xl md:text-2xl font-bold">0</p>
            </div>
          </div>
        </Card>

        <Card className="p-3 sm:p-4 md:p-6">
          <div className="flex items-center gap-2 sm:gap-3 md:gap-4">
            <div className="flex h-8 w-8 sm:h-10 sm:w-10 md:h-12 md:w-12 items-center justify-center rounded-lg bg-orange-500/10">
              <Calendar className="h-4 w-4 sm:h-5 sm:w-5 md:h-6 md:w-6 text-orange-500" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs sm:text-sm text-muted-foreground truncate">Pendientes</p>
              <p className="text-lg sm:text-xl md:text-2xl font-bold">0</p>
            </div>
          </div>
        </Card>

        <Card className="p-3 sm:p-4 md:p-6">
          <div className="flex items-center gap-2 sm:gap-3 md:gap-4">
            <div className="flex h-8 w-8 sm:h-10 sm:w-10 md:h-12 md:w-12 items-center justify-center rounded-lg bg-purple-500/10">
              <Calendar className="h-4 w-4 sm:h-5 sm:w-5 md:h-6 md:w-6 text-purple-500" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs sm:text-sm text-muted-foreground truncate">Mes</p>
              <p className="text-lg sm:text-xl md:text-2xl font-bold">0</p>
            </div>
          </div>
        </Card>
      </div>

      <Tabs defaultValue="calendar" className="space-y-3 sm:space-y-4">
        <TabsList className="w-full md:w-auto grid grid-cols-2 md:inline-flex">
          <TabsTrigger value="calendar" className="text-xs sm:text-sm">
            <Calendar className="mr-1 sm:mr-2 h-3 w-3 sm:h-4 sm:w-4" />
            Calendario
          </TabsTrigger>
          <TabsTrigger value="table" className="text-xs sm:text-sm">
            <LayoutGrid className="mr-1 sm:mr-2 h-3 w-3 sm:h-4 sm:w-4" />
            Lista
          </TabsTrigger>
        </TabsList>

        <TabsContent value="calendar" className="space-y-3 sm:space-y-4">
          <Suspense
            fallback={
              <Card className="p-8 sm:p-12 text-center">
                <div className="animate-spin h-6 w-6 sm:h-8 sm:w-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-2" />
                <p className="text-sm sm:text-base text-muted-foreground">Cargando calendario...</p>
              </Card>
            }
          >
            <CalendarViewProfessional />
          </Suspense>
        </TabsContent>

        <TabsContent value="table" className="space-y-3 sm:space-y-4">
          <ServicesFilters />
          <Suspense fallback={<div className="text-sm text-muted-foreground">Cargando servicios...</div>}>
            <ServicesTable />
          </Suspense>
        </TabsContent>
      </Tabs>
    </div>
  )
}
