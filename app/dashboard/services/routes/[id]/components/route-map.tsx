"use client"

import { useEffect, useRef, useState } from "react"

interface RouteMapProps {
  locations: {
    location_id: string
    location_name: string
    client_name?: string
    address: string
    latitude: number
    longitude: number
    visit_order: number
  }[]
}

declare global {
  interface Window {
    L: any
  }
}

function loadLeaflet(): Promise<void> {
  return new Promise((resolve) => {
    if (window.L) { resolve(); return }

    const link = document.createElement("link")
    link.rel = "stylesheet"
    link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
    link.integrity = "sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY="
    link.crossOrigin = ""
    document.head.appendChild(link)

    const script = document.createElement("script")
    script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"
    script.integrity = "sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo="
    script.crossOrigin = ""
    script.onload = () => resolve()
    document.body.appendChild(script)
  })
}

export function RouteMap({ locations }: RouteMapProps) {
  const mapRef = useRef<HTMLDivElement>(null)
  const leafletMap = useRef<any>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    loadLeaflet().then(() => setReady(true))
  }, [])

  useEffect(() => {
    if (!ready || !mapRef.current || leafletMap.current) return

    const L = window.L
    const map = L.map(mapRef.current, {
      zoomControl: true,
      scrollWheelZoom: true,
    }).setView([-33.456, -70.648], 12)

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map)

    leafletMap.current = map
    setTimeout(() => map.invalidateSize(), 100)

    return () => {
      try { map.remove() } catch {}
      leafletMap.current = null
    }
  }, [ready])

  useEffect(() => {
    const map = leafletMap.current
    const L = window.L
    if (!map || !L || locations.length === 0) return

    const bounds = L.latLngBounds([])
    const markers: any[] = []

    const sorted = [...locations].sort((a, b) => a.visit_order - b.visit_order)

    sorted.forEach((loc, i) => {
      if (!loc.latitude || !loc.longitude) return

      const pos = L.latLng(loc.latitude, loc.longitude)
      bounds.extend(pos)

      const isFirst = i === 0
      const isLast = i === sorted.length - 1
      const color = isFirst ? "#22c55e" : isLast ? "#ef4444" : "#3b82f6"

      const icon = L.divIcon({
        className: "",
        html: `<div style="
          width: 28px; height: 28px;
          border-radius: 50%;
          background: ${color};
          color: white;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 12px;
          font-weight: 700;
          border: 3px solid white;
          box-shadow: 0 2px 6px rgba(0,0,0,0.3);
        ">${i + 1}</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      })

      const marker = L.marker(pos, { icon }).addTo(map)

      marker.bindPopup(`
        <div style="font-family: sans-serif; font-size: 13px;">
          <strong>${i + 1}. ${loc.location_name}</strong><br/>
          <span style="color: #666;">${loc.client_name}</span><br/>
          <span style="color: #999; font-size: 12px;">${loc.address}</span>
        </div>
      `)

      markers.push(marker)
    })

    // markers.length > 0 no garantiza bounds validos: el mapa puede quedar
    // referenciando una instancia de Leaflet ya removida (route.locations
    // pasa por un ciclo null -> datos durante el reload post-optimizar,
    // que desmonta y remonta este componente) y fitBounds lanza
    // "Bounds are not valid" en ese momento. bounds.isValid() ademas cubre
    // el caso borde de que todas las coordenadas hayan sido descartadas.
    if (markers.length > 0 && bounds.isValid()) {
      try {
        map.fitBounds(bounds, { padding: [50, 50] })
      } catch {
        // mapa ya desmontado durante un reload concurrente -- ignorar
      }
    }

    return () => {
      markers.forEach((m: any) => m.remove())
    }
  }, [locations, ready])

  return <div ref={mapRef} className="w-full h-[400px] rounded-lg border shadow-sm" />
}
