"use client"

import { useCallback } from "react"
import { CalendarViewProfessional } from "./calendar-view-professional"

export function ServicesContent({ highlightDate, onCalendarLoadData }: { highlightDate?: string; routeId?: string; onCalendarLoadData?: (fn: () => void) => void }) {
  const loadDataRef = useCallback((fn: () => void) => {
    onCalendarLoadData?.(fn)
  }, [onCalendarLoadData])

  return (
    <div className="h-[calc(100vh-3.5rem)] flex flex-col overflow-hidden">
      <CalendarViewProfessional highlightDate={highlightDate} onReady={loadDataRef} />
    </div>
  )
}
