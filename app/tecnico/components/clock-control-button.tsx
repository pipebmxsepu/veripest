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
  MapPin,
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
      color: "bg-emerald-500 hover:bg-emerald-600",
    },
    {
      type: "lunch_start" as ClockRecordType,
      icon: Coffee,
      label: "Iniciar Colación",
      enabled: enabledActions.lunch_start,
      color: "bg-amber-500 hover:bg-amber-600",
    },
    {
      type: "lunch_end" as ClockRecordType,
      icon: StopCircle,
      label: "Finalizar Colación",
      enabled: enabledActions.lunch_end,
      color: "bg-orange-500 hover:bg-orange-600",
    },
    {
      type: "work_end" as ClockRecordType,
      icon: LogOut,
      label: "Finalizar Jornada",
      enabled: enabledActions.work_end,
      color: "bg-red-500 hover:bg-red-600",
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
    <div className="relative flex flex-col items-center gap-2">
      {/* Floating action buttons */}
      {isExpanded && (
        <div className="flex gap-2 mb-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
          {actions.map((action) => (
            <Button
              key={action.type}
              size="icon"
              className={`h-12 w-12 rounded-full shadow-lg transition-all ${
                action.enabled
                  ? `${action.color} text-white`
                  : "bg-gray-200 dark:bg-gray-700 text-gray-400 cursor-not-allowed"
              } ${isLoading && lastAction === action.type ? "animate-pulse" : ""}`}
              disabled={!action.enabled || isLoading}
              onClick={() => handleClockAction(action.type)}
              title={action.label}
            >
              <action.icon className="h-5 w-5" />
            </Button>
          ))}
        </div>
      )}

      {/* Main button */}
      <Button
        onClick={() => setIsExpanded(!isExpanded)}
        className="rounded-full h-14 w-14 shadow-lg bg-[#1a1a2e] hover:bg-[#2a2a3e] text-white"
        size="icon"
      >
        <Clock className="h-6 w-6" />
      </Button>

      {/* State indicator */}
      <span className="text-[10px] text-muted-foreground whitespace-nowrap">
        {stateLabels[clockState]}
      </span>
    </div>
  )
}
