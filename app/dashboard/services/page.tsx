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
      {/* Header - Responsive */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">Servicios</h1>
          <p className="text-sm md:text-base text-muted-foreground hidden sm:block">
            Gestiona y programa servicios de control de plagas
          </p>
        </div>
        <CreateServiceDialog>
          <Button size="sm" className="md:size-lg">
            <Plus className="h-4 w-4 md:mr-1" />
            <span className="hidden sm:inline">Nuevo Servicio</span>
          </Button>
        </CreateServiceDialog>
      </div>

      {/* Stats Cards - Responsive grid */}
      <div className="grid gap-3 md:gap-4 grid-cols-2 md:grid-cols-4">
        <Card className="p-6">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-blue-500/10">
              <Calendar className="h-6 w-6 text-blue-500" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Programados Hoy</p>
              <p className="text-2xl font-bold">0</p>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-green-500/10">
              <Calendar className="h-6 w-6 text-green-500" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Esta Semana</p>
              <p className="text-2xl font-bold">0</p>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-orange-500/10">
              <Calendar className="h-6 w-6 text-orange-500" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Pendientes</p>
              <p className="text-2xl font-bold">0</p>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-purple-500/10">
              <Calendar className="h-6 w-6 text-purple-500" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Completados (Mes)</p>
              <p className="text-2xl font-bold">0</p>
            </div>
          </div>
        </Card>
      </div>

      <Tabs defaultValue="calendar" className="space-y-4">
        <TabsList className="w-full md:w-auto">
          <TabsTrigger value="calendar" className="flex-1 md:flex-initial">
            <Calendar className="mr-2 h-4 w-4" />
            Calendario
          </TabsTrigger>
          <TabsTrigger value="table" className="flex-1 md:flex-initial">
            <LayoutGrid className="mr-2 h-4 w-4" />
            Lista
          </TabsTrigger>
        </TabsList>

        <TabsContent value="calendar" className="space-y-4">
          <Suspense fallback={<div>Cargando calendario...</div>}>
            <CalendarViewProfessional />
          </Suspense>
        </TabsContent>

        <TabsContent value="table" className="space-y-4">
          <ServicesFilters />
          <Suspense fallback={<div>Cargando servicios...</div>}>
            <ServicesTable />
          </Suspense>
        </TabsContent>
      </Tabs>
    </div>
  )
}
