"use client"

import { Suspense, useState, useCallback, useEffect } from "react"
import { Plus, WrenchIcon, Loader2Icon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { CreateServiceDialog } from "./components/create-service-dialog"
import { ServicesContent } from "./components/services-content"
import { ReminderAlerts } from "./components/reminder-alerts"
import { getServicesNeedingReminders } from "@/actions/services"

export default function ServicesPage() {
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
      <div className="w-full max-w-none p-3 sm:p-4 lg:p-6 space-y-4 lg:space-y-6">
        {/* Header */}
        <div className="w-full">
          <div className="flex flex-col space-y-3 lg:space-y-0 lg:flex-row lg:items-start lg:justify-between lg:gap-4">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div className="p-2.5 lg:p-3 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 shadow-lg relative flex-shrink-0">
                <WrenchIcon className="h-5 w-5 lg:h-6 lg:w-6 text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-foreground">
                  <span className="truncate">Servicios</span>
                </h1>
                <p className="text-muted-foreground text-sm sm:text-base lg:text-lg mt-1">
                  Calendario y gestión de servicios programados
                </p>
              </div>
              {remindersCount > 0 && <ReminderAlerts count={remindersCount} />}
            </div>
            <div className="flex-shrink-0 w-full sm:w-auto">
              <CreateServiceDialog onCreated={() => calendarLoadData?.()}>
                <Button className="bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 rounded-xl w-full sm:w-auto">
                  <Plus className="h-4 w-4 mr-2" />
                  Nuevo Servicio
                </Button>
              </CreateServiceDialog>
            </div>
          </div>
        </div>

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
          <ServicesContent onCalendarLoadData={handleCalendarReady} />
        </Suspense>
      </div>
    </div>
  )
}
