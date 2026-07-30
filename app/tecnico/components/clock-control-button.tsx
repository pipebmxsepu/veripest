"use client"

import { useState, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { toast } from "sonner"
import {
  Clock,
  Play,
  Coffee,
  StopCircle,
  LogOut,
} from "lucide-react"
import { clockAction, getTodayClockRecords } from "@/actions/attendance"
import { getCurrentClockState, getEnabledActions } from "@/lib/attendance-calculations"
import type { ClockRecordType, ClockState } from "@/types/attendance"
import { getCurrentPosition } from "@/lib/gps-validation"

export function ClockControlButton() {
  const [open, setOpen] = useState(false)
  const [clockState, setClockState] = useState<ClockState>("idle")
  const [isLoading, setIsLoading] = useState(false)
  const [lastAction, setLastAction] = useState<string | null>(null)

  const fetchTodayState = useCallback(async () => {
    const result = await getTodayClockRecords()
    if (result.success && result.data) {
      setClockState(getCurrentClockState(result.data))
    }
  }, [])

  useEffect(() => {
    fetchTodayState()
  }, [fetchTodayState])

  const enabledActions = getEnabledActions(clockState)

  const handleClockAction = async (type: ClockRecordType) => {
    setIsLoading(true)
    setLastAction(type)

    try {
      let lat: number | null = null
      let lng: number | null = null
      let accuracy: number | null = null

      try {
        const pos = await getCurrentPosition()
        lat = pos.latitude
        lng = pos.longitude
        accuracy = pos.accuracy
      } catch {
        toast.warning("Sin GPS — se registrará sin ubicación")
      }

      const result = await clockAction(type, lat, lng, accuracy)

      if (result.success) {
        const labels: Record<ClockRecordType, string> = {
          work_start: "Jornada iniciada",
          lunch_start: "Colación iniciada",
          lunch_end: "Colación finalizada",
          work_end: "Jornada finalizada",
        }
        toast.success(labels[type])
        fetchTodayState()
        setOpen(false)
      } else {
        toast.error(result.error || "Error al registrar")
      }
    } catch {
      toast.error("Error al registrar marcación")
    } finally {
      setIsLoading(false)
      setLastAction(null)
    }
  }

  const actions = [
    {
      type: "work_start" as ClockRecordType,
      icon: Play,
      label: "Iniciar Jornada",
      enabled: enabledActions.work_start,
      color: "bg-emerald-500 hover:bg-emerald-600 active:bg-emerald-700",
      iconColor: "text-emerald-600",
      bgColor: "bg-emerald-50 dark:bg-emerald-950/30",
    },
    {
      type: "lunch_start" as ClockRecordType,
      icon: Coffee,
      label: "Iniciar Colación",
      enabled: enabledActions.lunch_start,
      color: "bg-amber-500 hover:bg-amber-600 active:bg-amber-700",
      iconColor: "text-amber-600",
      bgColor: "bg-amber-50 dark:bg-amber-950/30",
    },
    {
      type: "lunch_end" as ClockRecordType,
      icon: StopCircle,
      label: "Finalizar Colación",
      enabled: enabledActions.lunch_end,
      color: "bg-orange-500 hover:bg-orange-600 active:bg-orange-700",
      iconColor: "text-orange-600",
      bgColor: "bg-orange-50 dark:bg-orange-950/30",
    },
    {
      type: "work_end" as ClockRecordType,
      icon: LogOut,
      label: "Finalizar Jornada",
      enabled: enabledActions.work_end,
      color: "bg-red-500 hover:bg-red-600 active:bg-red-700",
      iconColor: "text-red-600",
      bgColor: "bg-red-50 dark:bg-red-950/30",
    },
  ]

  const stateLabels: Record<ClockState, string> = {
    idle: "Sin jornada",
    work_started: "Jornada activa",
    lunch_started: "En colación",
    lunch_ended: "Jornada activa",
    work_ended: "Jornada finalizada",
  }

  const stateColors: Record<ClockState, string> = {
    idle: "text-gray-400",
    work_started: "text-emerald-500",
    lunch_started: "text-amber-500",
    lunch_ended: "text-emerald-500",
    work_ended: "text-gray-400",
  }

  return (
    <>
      {/* FAB Button */}
      <Button
        onClick={() => setOpen(true)}
        className="rounded-full h-14 w-14 shadow-xl bg-[#1a1a2e] hover:bg-[#2a2a3e] hover:scale-105 active:scale-95 text-white transition-all duration-200"
        size="icon"
      >
        <Clock className="h-6 w-6" />
      </Button>

      {/* State indicator */}
      <span className="text-[10px] text-muted-foreground whitespace-nowrap mt-1 text-center block">
        {stateLabels[clockState]}
      </span>

      {/* Bottom Sheet */}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          className="rounded-t-3xl border-0 px-6 pb-10 pt-3 max-h-[85vh]"
        >
          {/* Handle */}
          <div className="w-10 h-1 bg-gray-300 dark:bg-gray-600 rounded-full mx-auto mb-5" />

          <SheetTitle className="text-base font-bold mb-1">
            Control de Jornada
          </SheetTitle>

          {/* Current state badge */}
          <div className="flex items-center gap-2 mb-6">
            <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${stateColors[clockState]}`}>
              <span className="w-2 h-2 rounded-full bg-current" />
              {stateLabels[clockState]}
            </span>
          </div>

          {/* Action buttons — 2x2 grid */}
          <div className="grid grid-cols-2 gap-3">
            {actions.map((action) => {
              const Icon = action.icon
              const isDisabled = !action.enabled || isLoading
              const isActive = isLoading && lastAction === action.type

              return (
                <button
                  key={action.type}
                  disabled={isDisabled}
                  onClick={() => handleClockAction(action.type)}
                  className={`relative flex flex-col items-center gap-2.5 p-5 rounded-2xl transition-all duration-200 ${
                    isDisabled
                      ? "bg-gray-50 dark:bg-gray-800/50 cursor-not-allowed opacity-40"
                      : `${action.bgColor} active:scale-95`
                  } ${isActive ? "animate-pulse" : ""}`}
                >
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
                    isDisabled
                      ? "bg-gray-100 dark:bg-gray-800 text-gray-400"
                      : `bg-white dark:bg-gray-900 shadow-md ${action.iconColor}`
                  }`}>
                    <Icon className="h-6 w-6" />
                  </div>
                  <span className={`text-xs font-semibold text-center leading-tight ${
                    isDisabled ? "text-gray-400" : "text-foreground"
                  }`}>
                    {action.label}
                  </span>
                </button>
              )
            })}
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
