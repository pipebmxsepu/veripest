"use client"

import { useState } from "react"
import { CalendarDays, MapPin } from "lucide-react"
import { CalendarViewProfessional } from "./calendar-view-professional"
import { RouteList } from "../routes/components/route-list"

type View = "calendar" | "routes"

export function ServicesContent() {
  const [view, setView] = useState<View>("calendar")

  return (
    <>
      <div className="flex items-center border-b border-border mb-3">
        <button
          onClick={() => setView("calendar")}
          className={`flex items-center gap-1.5 px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            view === "calendar"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <CalendarDays className="h-4 w-4" />
          Calendario
        </button>
        <button
          onClick={() => setView("routes")}
          className={`flex items-center gap-1.5 px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            view === "routes"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <MapPin className="h-4 w-4" />
          Rutas
        </button>
      </div>

      {view === "calendar" ? (
        <CalendarViewProfessional />
      ) : (
        <RouteList />
      )}
    </>
  )
}
