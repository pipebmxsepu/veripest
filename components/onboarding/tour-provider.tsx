"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import { usePathname, useRouter } from "next/navigation"
import type { TourStep } from "./tour-types"
import { markTourSeen, type TourId } from "@/actions/onboarding"
import { TourOverlay } from "./tour-overlay"

interface ActiveTour {
  tourId: TourId
  steps: TourStep[]
  stepIndex: number
}

interface TourContextValue {
  activeTourId: TourId | null
  startTour: (tourId: TourId, steps: TourStep[]) => void
  next: () => void
  back: () => void
  skip: () => void
}

const TourContext = createContext<TourContextValue | null>(null)

export function useTour() {
  const ctx = useContext(TourContext)
  if (!ctx) throw new Error("useTour debe usarse dentro de un TourProvider")
  return ctx
}

export function TourProvider({ children }: { children: ReactNode }) {
  const [activeTour, setActiveTour] = useState<ActiveTour | null>(null)
  const router = useRouter()
  const pathname = usePathname()

  const startTour = useCallback(
    (tourId: TourId, steps: TourStep[]) => {
      if (steps.length === 0) return
      setActiveTour({ tourId, steps, stepIndex: 0 })
      // Precarga todas las rutas del recorrido apenas arranca -- sin esto,
      // cada "Siguiente" que navega a un modulo nuevo espera la carga real
      // de esa pagina (datos + JS), lo que se siente como que el tour se
      // corta o tarda. Con router.prefetch la mayoria de esa carga ya
      // termino de antemano mientras el usuario lee los primeros pasos.
      const uniqueRoutes = Array.from(new Set(steps.map((s) => s.route).filter((r): r is string => !!r)))
      uniqueRoutes.forEach((route) => router.prefetch(route))
    },
    [router],
  )

  // Navega de verdad al modulo que corresponde al paso actual -- el tour ya
  // no solo resalta el sidebar, entra a cada pantalla real. Corre en cada
  // cambio de paso o de ruta: si el paso pide una ruta distinta a la actual
  // la navega, y una vez que Next termina la transicion (pathname coincide)
  // no hace nada mas.
  useEffect(() => {
    if (!activeTour) return
    const step = activeTour.steps[activeTour.stepIndex]
    if (step.route && step.route !== pathname) {
      router.push(step.route)
    }
  }, [activeTour, pathname, router])

  const next = useCallback(() => {
    if (!activeTour) return
    if (activeTour.stepIndex >= activeTour.steps.length - 1) {
      setActiveTour(null)
      markTourSeen(activeTour.tourId)
      return
    }
    setActiveTour({ ...activeTour, stepIndex: activeTour.stepIndex + 1 })
  }, [activeTour])

  const back = useCallback(() => {
    if (!activeTour || activeTour.stepIndex === 0) return
    setActiveTour({ ...activeTour, stepIndex: activeTour.stepIndex - 1 })
  }, [activeTour])

  const skip = useCallback(() => {
    if (!activeTour) return
    setActiveTour(null)
    markTourSeen(activeTour.tourId)
  }, [activeTour])

  const value = useMemo(
    () => ({ activeTourId: activeTour?.tourId ?? null, startTour, next, back, skip }),
    [activeTour, startTour, next, back, skip],
  )

  const step = activeTour?.steps[activeTour.stepIndex]

  return (
    <TourContext.Provider value={value}>
      {children}
      {activeTour && step && (
        <TourOverlay
          step={step}
          navigating={Boolean(step.route && step.route !== pathname)}
          stepIndex={activeTour.stepIndex}
          totalSteps={activeTour.steps.length}
          onNext={next}
          onBack={back}
          onSkip={skip}
        />
      )}
    </TourContext.Provider>
  )
}
