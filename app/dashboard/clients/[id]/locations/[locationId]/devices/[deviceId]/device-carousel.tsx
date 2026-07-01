"use client"

import { useRef } from "react"
import Link from "next/link"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"

interface DeviceCarouselProps {
  devices: any[]
  currentDeviceId: string
  clientId: string
  locationId: string
}

// Supabase may return device_types as an array (one-to-many) or object (one-to-one)
function resolveDeviceType(deviceTypes: any): { id: string; name: string; service_category: string } | null {
  if (!deviceTypes) return null
  if (Array.isArray(deviceTypes)) return deviceTypes[0] ?? null
  return deviceTypes
}

const categoryColors: Record<string, { bg: string; text: string; activeBg: string; activeText: string }> = {
  desratizacion: {
    bg: "bg-primary/10 hover:bg-primary/20",
    text: "text-primary",
    activeBg: "bg-primary",
    activeText: "text-primary-foreground",
  },
  desinsectacion: {
    bg: "bg-accent/20 hover:bg-accent/30",
    text: "text-accent-foreground",
    activeBg: "bg-accent",
    activeText: "text-accent-foreground",
  },
  sanitizacion: {
    bg: "bg-primary/10 hover:bg-primary/20",
    text: "text-primary",
    activeBg: "bg-primary",
    activeText: "text-primary-foreground",
  },
  higienizado: {
    bg: "bg-primary/10 hover:bg-primary/20",
    text: "text-primary",
    activeBg: "bg-primary",
    activeText: "text-primary-foreground",
  },
  control_aves: {
    bg: "bg-primary/10 hover:bg-primary/20",
    text: "text-primary",
    activeBg: "bg-primary",
    activeText: "text-primary-foreground",
  },
  exclusion_plagas: {
    bg: "bg-primary/10 hover:bg-primary/20",
    text: "text-primary",
    activeBg: "bg-primary",
    activeText: "text-primary-foreground",
  },
}

function formatDeviceNumber(number: string | number): string {
  const str = String(number)
  if (str.includes("-") || str.length > 3) return str
  return str.padStart(3, "0")
}

export function DeviceCarousel({ devices, currentDeviceId, clientId, locationId }: DeviceCarouselProps) {
  const scrollRef = useRef<HTMLDivElement>(null)

  if (devices.length <= 1) return null

  const scroll = (direction: "left" | "right") => {
    const container = scrollRef.current
    if (!container) return
    const amount = 200
    container.scrollBy({ left: direction === "left" ? -amount : amount, behavior: "smooth" })
  }

  return (
    <div className="flex items-center gap-1 bg-muted/50 border-b border-border px-4 py-2">
      {/* Scroll left */}
      <button
        onClick={() => scroll("left")}
        aria-label="Desplazar izquierda"
        className="flex-shrink-0 h-8 w-8 flex items-center justify-center rounded-md text-muted-foreground hover:bg-background hover:text-foreground transition-colors"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>

      {/* Scrollable list */}
      <div
        ref={scrollRef}
        className="flex gap-2 overflow-x-auto scroll-smooth flex-1"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        {devices.map((device) => {
          const isActive = device.id === currentDeviceId
          const deviceType = resolveDeviceType(device.device_types)
          const category = deviceType?.service_category ?? "desratizacion"
          const colors = categoryColors[category] ?? categoryColors.desratizacion

          return (
            <Link
              key={device.id}
              href={`/dashboard/clients/${clientId}/locations/${locationId}/devices/${device.id}`}
              className={cn(
                "flex-shrink-0 flex flex-col items-center justify-center rounded-md px-3 py-1.5 min-w-[64px] transition-colors border",
                isActive
                  ? cn(colors.activeBg, colors.activeText, "border-transparent shadow-sm")
                  : cn(colors.bg, colors.text, "border-border"),
              )}
              aria-current={isActive ? "page" : undefined}
            >
              <span className={cn("text-xs font-medium leading-none", isActive ? colors.activeText : colors.text)}>
                {formatDeviceNumber(device.device_number)}
              </span>
              {deviceType?.name && (
                <span
                  className={cn(
                    "text-[10px] leading-none mt-0.5 max-w-[72px] truncate",
                    isActive ? "opacity-90" : "opacity-60",
                  )}
                >
                  {deviceType.name}
                </span>
              )}
            </Link>
          )
        })}
      </div>

      {/* Scroll right */}
      <button
        onClick={() => scroll("right")}
        aria-label="Desplazar derecha"
        className="flex-shrink-0 h-8 w-8 flex items-center justify-center rounded-md text-muted-foreground hover:bg-background hover:text-foreground transition-colors"
      >
        <ChevronRight className="h-4 w-4" />
      </button>

      {/* Device count */}
      <span className="flex-shrink-0 text-xs text-muted-foreground ml-1 hidden sm:inline">
        {devices.findIndex((d) => d.id === currentDeviceId) + 1} / {devices.length}
      </span>
    </div>
  )
}
