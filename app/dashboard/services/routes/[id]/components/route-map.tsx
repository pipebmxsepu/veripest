"use client"

import { useEffect, useRef } from "react"
import L from "leaflet"
import "leaflet/dist/leaflet.css"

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

export function RouteMap({ locations }: RouteMapProps) {
  const mapRef = useRef<HTMLDivElement>(null)
  const leafletMap = useRef<L.Map | null>(null)

  useEffect(() => {
    if (!mapRef.current || leafletMap.current) return

    const map = L.map(mapRef.current, {
      zoomControl: true,
      scrollWheelZoom: true,
    }).setView([-33.456, -70.648], 12)

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map)

    leafletMap.current = map

    return () => {
      map.remove()
      leafletMap.current = null
    }
  }, [])

  useEffect(() => {
    const map = leafletMap.current
    if (!map || locations.length === 0) return

    const bounds = L.latLngBounds([])
    const markers: L.Marker[] = []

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

    if (markers.length > 0) {
      map.fitBounds(bounds, { padding: [50, 50] })
    }

    return () => {
      markers.forEach((m) => m.remove())
    }
  }, [locations])

  return <div ref={mapRef} className="w-full h-[400px] rounded-lg border shadow-sm" />
}
