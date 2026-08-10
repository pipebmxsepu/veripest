"use client"

import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet"
import L from "leaflet"
import { MapPin } from "lucide-react"

// Los iconos por defecto de Leaflet apuntan a rutas relativas que webpack no
// resuelve en Next.js -- sin esto el pin del mapa no se ve (icono roto).
const markerIcon = L.divIcon({
  className: "veripest-map-marker",
  html: `<div style="
    width: 32px; height: 32px; display: flex; align-items: center; justify-content: center;
    background: #1B4D3E; border-radius: 50% 50% 50% 0; transform: rotate(-45deg);
    box-shadow: 0 2px 6px rgba(0,0,0,0.35);
  "><div style="transform: rotate(45deg); color: white; font-size: 14px;">●</div></div>`,
  iconSize: [32, 32],
  iconAnchor: [16, 32],
  popupAnchor: [0, -32],
})

interface LocationMapProps {
  latitude: number
  longitude: number
  locationName: string
  address?: string
}

export function LocationMap({ latitude, longitude, locationName, address }: LocationMapProps) {
  if (!latitude || !longitude) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 h-64 rounded-lg border border-dashed bg-muted/20 text-muted-foreground">
        <MapPin className="h-6 w-6" />
        <p className="text-sm">Esta sede no tiene coordenadas GPS registradas.</p>
      </div>
    )
  }

  return (
    <div className="h-64 rounded-lg overflow-hidden border">
      <MapContainer
        center={[latitude, longitude]}
        zoom={16}
        scrollWheelZoom={false}
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Marker position={[latitude, longitude]} icon={markerIcon}>
          <Popup>
            <strong>{locationName}</strong>
            {address && <><br />{address}</>}
          </Popup>
        </Marker>
      </MapContainer>
    </div>
  )
}
