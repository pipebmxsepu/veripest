"use client"

import { useState } from "react"
import { ChevronLeft, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { CalendarViewProfessional } from "./calendar-view-professional"
import { RouteList } from "../routes/components/route-list"

export function ServicesContent({ highlightDate, routeId }: { highlightDate?: string; routeId?: string }) {
  const [showRoutes, setShowRoutes] = useState(!routeId) // open panel if coming from route detail

  return (
    <div className="flex h-[calc(100vh-10rem)] gap-0 overflow-hidden">
      {/* Calendar */}
      <div className="flex-1 min-w-0 overflow-hidden">
        <CalendarViewProfessional fullHeight highlightDate={highlightDate} />
      </div>

      {/* Routes panel toggle */}
      {!showRoutes && (
        <button
          onClick={() => setShowRoutes(true)}
          className="flex-shrink-0 flex flex-col items-center justify-center w-10 border-l bg-muted/20 hover:bg-muted/40 cursor-pointer transition-colors text-[10px] font-medium text-muted-foreground gap-0.5 select-none"
          title="Mostrar panel de rutas"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span style={{ writingMode: "vertical-lr", textOrientation: "mixed" }} className="leading-none">
            Rutas
          </span>
        </button>
      )}

      {/* Routes panel */}
      {showRoutes && (
        <div className="flex-shrink-0 w-full md:w-[420px] md:max-w-[45vw] border-l bg-background flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2 border-b shrink-0">
            <h2 className="text-sm font-semibold">Rutas</h2>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowRoutes(false)}
              className="h-7 w-7 p-0"
              title="Ocultar rutas"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          <div className="flex-1 overflow-y-auto p-3">
            <RouteList />
          </div>
        </div>
      )}
    </div>
  )
}
