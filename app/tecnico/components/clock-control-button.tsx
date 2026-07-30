"use client"

import { useState, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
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
  const [isExpanded, setIsExpanded] = useState(false)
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
        setIsExpanded(false)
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
    },
    {
      type: "lunch_start" as ClockRecordType,
      icon: Coffee,
      label: "Iniciar Colación",
      enabled: enabledActions.lunch_start,
      color: "bg-amber-500 hover:bg-amber-600 active:bg-amber-700",
    },
    {
      type: "lunch_end" as ClockRecordType,
      icon: StopCircle,
      label: "Finalizar Colación",
      enabled: enabledActions.lunch_end,
      color: "bg-orange-500 hover:bg-orange-600 active:bg-orange-700",
    },
    {
      type: "work_end" as ClockRecordType,
      icon: LogOut,
      label: "Finalizar Jornada",
      enabled: enabledActions.work_end,
      color: "bg-red-500 hover:bg-red-600 active:bg-red-700",
    },
  ]

  const stateLabels: Record<ClockState, string> = {
    idle: "Sin jornada",
    work_started: "Jornada activa",
    lunch_started: "En colación",
    lunch_ended: "Jornada activa",
    work_ended: "Jornada finalizada",
  }

  return (
    <div className="relative">
      {/* Backdrop */}
      <div
        className={`fixed inset-0 bg-black/20 transition-opacity duration-300 z-40 ${
          isExpanded ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
        onClick={() => setIsExpanded(false)}
      />

      {/* Floating action buttons — 2x2 grid on mobile, row on sm+ */}
      <div
        className={`fixed bottom-24 left-4 right-4 sm:left-auto sm:right-4 sm:w-auto z-50 transition-all duration-300 ease-out ${
          isExpanded
            ? "opacity-100 translate-y-0 scale-100"
            : "opacity-0 translate-y-4 scale-90 pointer-events-none"
        }`}
      >
        <div className="grid grid-cols-2 sm:flex sm:flex-row gap-2 sm:gap-3 justify-items-center sm:justify-end">
          {actions.map((action, index) => (
            <div
              key={action.type}
              className="flex flex-col items-center gap-1.5"
              style={{
                transition: `all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1) ${isExpanded ? index * 60 : (actions.length - 1 - index) * 40}ms`,
                opacity: isExpanded ? 1 : 0,
                transform: isExpanded ? "translateY(0) scale(1)" : "translateY(12px) scale(0.8)",
              }}
            >
              {/* Label */}
              <span
                className={`text-[10px] font-medium whitespace-nowrap px-2 py-0.5 rounded-full ${
                  action.enabled
                    ? "bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 shadow-md"
                    : "bg-gray-100 dark:bg-gray-800 text-gray-400"
                }`}
                style={{
                  transition: `opacity 0.25s ease ${isExpanded ? index * 60 + 100 : 0}ms`,
                  opacity: isExpanded ? 1 : 0,
                }}
              >
                {action.label}
              </span>

              {/* Button */}
              <Button
                size="icon"
                className={`h-11 w-11 sm:h-12 sm:w-12 rounded-full shadow-lg transition-all duration-200 ${
                  action.enabled
                    ? `${action.color} text-white shadow-xl`
                    : "bg-gray-200 dark:bg-gray-700 text-gray-400 cursor-not-allowed"
                } ${isLoading && lastAction === action.type ? "animate-pulse scale-95" : ""}`}
                disabled={!action.enabled || isLoading}
                onClick={() => handleClockAction(action.type)}
              >
                <action.icon className="h-5 w-5" />
              </Button>
            </div>
          ))}
        </div>
      </div>

      {/* Main button */}
      <Button
        onClick={() => setIsExpanded(!isExpanded)}
        className={`rounded-full h-14 w-14 shadow-xl transition-all duration-300 z-50 ${
          isExpanded
            ? "bg-[#2a2a3e] rotate-45 scale-110 shadow-2xl"
            : "bg-[#1a1a2e] hover:bg-[#2a2a3e] hover:scale-105"
        } text-white`}
        size="icon"
      >
        <Clock className={`h-6 w-6 transition-transform duration-300 ${isExpanded ? "rotate-90" : ""}`} />
      </Button>

      {/* State indicator */}
      <span className="text-[10px] text-muted-foreground whitespace-nowrap mt-1 text-center block">
        {stateLabels[clockState]}
      </span>
    </div>
  )
}
