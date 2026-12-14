"use client"

import { Suspense, useState, useCallback, useEffect } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { Plus, Loader2Icon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { CreateServiceDialog } from "./components/create-service-dialog"
import { ServicesContent } from "./components/services-content"
import { ReminderAlerts } from "./components/reminder-alerts"
import { getServicesNeedingReminders } from "@/actions/services"

export default function ServicesPage() {
  const searchParams = useSearchParams()
  const highlightDate = searchParams.get("date") ?? undefined
  const routeId = searchParams.get("routeId") ?? undefined
  const [calendarLoadData, setCalendarLoadData] = useState<(() => void) | null>(null)
  const [remindersCount, setRemindersCount] = useState(0)

  const handleCalendarReady = useCallback((fn: () => void) => {
    setCalendarLoadData(() => fn)
  }, [])

  useEffect(() => {
    getServicesNeedingReminders().then((res) => {
      if (res.success && res.data) setRemindersCount(res.data.length)
    })
  }, [])

  return (
    <div className="w-full min-h-screen">
      <div className="w-full max-w-none p-2 sm:p-2 lg:p-2 space-y-2 lg:space-y-2">
        {/* Header compacto */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="text-lg sm:text-xl lg:text-xl font-bold text-foreground truncate">
              Servicios
            </h1>
            {remindersCount > 0 && <ReminderAlerts count={remindersCount} />}
          </div>
          <div className="flex-shrink-0 sm:ml-auto">
            <CreateServiceDialog onCreated={() => calendarLoadData?.()}>
              <Button
                data-tour="services-new-button"
                className="bg-[#2c3e50] dark:bg-[#e2e8f0] dark:text-[#2c3e50] text-white shadow-sm hover:shadow-md transition-all duration-300 rounded-lg h-8 text-xs sm:text-sm w-full sm:w-auto"
              >
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                Nuevo Servicio
              </Button>
            </CreateServiceDialog>
          </div>
        </div>

        <nav aria-label="Herramientas de servicios" className="flex flex-wrap gap-2 py-2">
          <Button asChild size="sm" variant="outline"><Link href="/dashboard/services/routes">Rutas</Link></Button>
          <Button asChild size="sm" variant="outline"><Link href="/dashboard/services/reminders">Recordatorios</Link></Button>
          <Button asChild size="sm" variant="outline"><Link href="/dashboard/services/anomalies">Anomalías</Link></Button>
        </nav>

        <Suspense
          fallback={
            <div className="h-[calc(100vh-12rem)] rounded-2xl border bg-card overflow-hidden animate-pulse">
              <div className="flex items-center justify-between p-4 border-b">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-lg bg-muted" />
                  <div className="h-5 w-48 rounded bg-muted" />
                  <div className="h-8 w-8 rounded-lg bg-muted" />
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-8 w-20 rounded-lg bg-muted" />
                  <div className="h-8 w-20 rounded-lg bg-muted" />
                  <div className="h-8 w-20 rounded-lg bg-muted" />
                </div>
              </div>
              <div className="grid grid-cols-7 gap-px bg-border">
                {Array.from({ length: 7 }).map((_, i) => (
                  <div key={`h-${i}`} className="bg-card p-2 flex justify-center">
                    <div className="h-3 w-8 rounded bg-muted" />
                  </div>
                ))}
                {Array.from({ length: 35 }).map((_, i) => (
                  <div key={`c-${i}`} className="bg-card p-1.5 min-h-[80px]">
                    <div className="h-3 w-6 rounded bg-muted mb-2" />
                    {i % 3 === 0 && <div className="h-4 w-full rounded bg-primary/10 mb-1" />}
                    {i % 5 === 0 && <div className="h-4 w-3/4 rounded bg-primary/10" />}
                  </div>
                ))}
              </div>
            </div>
          }
        >
          <div data-tour="services-calendar">
            <ServicesContent highlightDate={highlightDate} routeId={routeId} onCalendarLoadData={handleCalendarReady} />
          </div>
        </Suspense>
      </div>
    </div>
  )
}
