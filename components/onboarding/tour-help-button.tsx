"use client"

import { HelpCircle } from "lucide-react"
import { useTour } from "./tour-provider"
import type { TourStep } from "./tour-types"
import type { TourId } from "@/actions/onboarding"

interface TourHelpButtonProps {
  tourId: TourId
  steps: TourStep[]
  className?: string
}

// Boton flotante persistente: permite volver a ver el tour de bienvenida
// en cualquier momento, sin depender de que sea la primera visita.
export function TourHelpButton({ tourId, steps, className = "" }: TourHelpButtonProps) {
  const { startTour } = useTour()

  return (
    <button
      type="button"
      data-tour="tour-help-button"
      onClick={() => startTour(tourId, steps)}
      title="Ver guía de bienvenida"
      aria-label="Ver guía de bienvenida"
      className={`flex h-11 w-11 items-center justify-center rounded-full bg-[#2c3e50] text-white shadow-lg transition-transform hover:scale-105 hover:bg-[#243342] ${className}`}
    >
      <HelpCircle className="h-5 w-5" />
    </button>
  )
}
