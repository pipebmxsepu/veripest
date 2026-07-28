"use client"

import { useCallback, useRef } from "react"
import { CalendarViewProfessional } from "./calendar-view-professional"

export function ServicesContent({ highlightDate, onCalendarLoadData }: { highlightDate?: string; routeId?: string; onCalendarLoadData?: (fn: () => void) => void }) {
  const loadDataRef = useCallback((fn: () => void) => {
    onCalendarLoadData?.(fn)
  }, [onCalendarLoadData])

  return (
    <div className="h-[calc(100vh-10rem)] overflow-hidden">
      <CalendarViewProfessional fullHeight highlightDate={highlightDate} onReady={loadDataRef} />
    </div>
  )
}
