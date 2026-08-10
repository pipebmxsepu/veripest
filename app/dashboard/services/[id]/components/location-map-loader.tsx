"use client"

import dynamic from "next/dynamic"
import { Loader2 } from "lucide-react"

// Leaflet toca `window` al importarse -- no puede pasar por SSR.
export const LocationMapLoader = dynamic(
  () => import("./location-map").then((mod) => mod.LocationMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center h-64 rounded-lg border bg-muted/20">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    ),
  },
)
