"use client"

import { CalendarViewProfessional } from "./calendar-view-professional"

export function ServicesContent({ highlightDate }: { highlightDate?: string; routeId?: string }) {
  return (
    <div className="h-[calc(100vh-10rem)] overflow-hidden">
      <CalendarViewProfessional fullHeight highlightDate={highlightDate} />
    </div>
  )
}
