"use client"

import { useCallback, Suspense, lazy } from "react"
import { Loader2Icon, CalendarDays, Users, Clock } from "lucide-react"

const CalendarViewProfessional = lazy(() => import("./calendar-view-professional").then(m => ({ default: m.CalendarViewProfessional })))

function CalendarSkeleton() {
  return (
    <div className="h-[calc(100vh-8rem)] flex flex-col rounded-2xl border bg-card overflow-hidden">
      {/* Toolbar skeleton */}
      <div className="flex items-center justify-between p-4 border-b">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg bg-muted animate-pulse" />
          <div className="h-5 w-48 rounded bg-muted animate-pulse" />
          <div className="h-8 w-8 rounded-lg bg-muted animate-pulse" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-8 w-20 rounded-lg bg-muted animate-pulse" />
          <div className="h-8 w-20 rounded-lg bg-muted animate-pulse" />
          <div className="h-8 w-20 rounded-lg bg-muted animate-pulse" />
        </div>
      </div>

      {/* Calendar grid skeleton */}
      <div className="grid grid-cols-7 gap-px bg-border">
        {/* Day headers */}
        {Array.from({ length: 7 }).map((_, i) => (
          <div key={`h-${i}`} className="bg-card p-2">
            <div className="h-3 w-8 rounded bg-muted animate-pulse mx-auto" />
          </div>
        ))}
        {/* Day cells */}
        {Array.from({ length: 35 }).map((_, i) => (
          <div key={`c-${i}`} className="bg-card p-1.5 min-h-[80px]">
            <div className="h-3 w-6 rounded bg-muted animate-pulse mb-2" />
            {/* Random service blocks */}
            {i % 3 === 0 && <div className="h-4 w-full rounded bg-primary/10 animate-pulse mb-1" />}
            {i % 5 === 0 && <div className="h-4 w-3/4 rounded bg-primary/10 animate-pulse" />}
          </div>
        ))}
      </div>
    </div>
  )
}

export function ServicesContent({ highlightDate, onCalendarLoadData }: { highlightDate?: string; routeId?: string; onCalendarLoadData?: (fn: () => void) => void }) {
  const loadDataRef = useCallback((fn: () => void) => {
    onCalendarLoadData?.(fn)
  }, [onCalendarLoadData])

  return (
    <div className="h-[calc(100vh-8rem)] flex flex-col overflow-hidden">
      <Suspense fallback={<CalendarSkeleton />}>
        <CalendarViewProfessional highlightDate={highlightDate} onReady={loadDataRef} />
      </Suspense>
    </div>
  )
}
