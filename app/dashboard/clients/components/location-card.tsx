"use client"

import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { MapPin, Phone, Mail, Building2, Pencil } from "lucide-react"
import type { ClientLocation } from "@/actions/client-locations"
import Link from "next/link"
import { EditLocationDialog } from "./edit-location-dialog"

interface LocationCardProps {
  location: ClientLocation
}

export function LocationCard({ location }: LocationCardProps) {
  return (
    <Card className="p-6 hover:shadow-lg transition-shadow">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-100 rounded-lg">
            <Building2 className="h-5 w-5 text-blue-600" />
          </div>
          <div>
            <h3 className="font-semibold text-lg">{location.location_name}</h3>
            {location.location_code && <p className="text-sm text-muted-foreground">{location.location_code}</p>}
          </div>
        </div>
        <EditLocationDialog location={location}>
          <Button variant="ghost" size="icon">
            <Pencil className="h-4 w-4" />
          </Button>
        </EditLocationDialog>
      </div>

      <div className="space-y-2 mb-4">
        <div className="flex items-start gap-2">
          <MapPin className="h-4 w-4 text-muted-foreground mt-0.5" />
          <div className="text-sm">
            <p>{location.address}</p>
            <p className="text-muted-foreground">
              {location.city}
              {location.region && `, ${location.region}`}
            </p>
            {location.latitude && location.longitude && (
              <p className="text-[10px] text-muted-foreground mt-0.5 font-mono">
                {location.latitude.toFixed(6)}, {location.longitude.toFixed(6)}
              </p>
            )}
          </div>
        </div>

        {location.contact_person && (
          <div className="flex items-center gap-2">
            <Phone className="h-4 w-4 text-muted-foreground" />
            <p className="text-sm">
              {location.contact_person}
              {location.contact_phone && ` - ${location.contact_phone}`}
            </p>
          </div>
        )}

        {location.contact_email && (
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-muted-foreground" />
            <p className="text-sm">{location.contact_email}</p>
          </div>
        )}

        {location.billing_amount && (
          <div className="mb-4 p-3 bg-muted/50 rounded-lg">
            <p className="text-sm text-muted-foreground mb-1">Monto de Cobro</p>
            <p className="font-semibold">
              {location.billing_currency === "UF"
                ? `UF ${location.billing_amount.toFixed(2)}`
                : `$${location.billing_amount.toLocaleString("es-CL")}`}
            </p>
            {location.billing_currency === "UF" && location.billing_amount_clp && (
              <p className="text-sm text-muted-foreground">
                ${location.billing_amount_clp.toLocaleString("es-CL")} CLP
              </p>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between pt-4 border-t">
        <div className="flex gap-2">
          {location.location_type && <Badge variant="secondary">{location.location_type}</Badge>}
          {location.requires_appointment && <Badge variant="outline">Requiere cita</Badge>}
        </div>
        <Link href={`/dashboard/clients/${location.client_id}/locations/${location.id}`}>
          <Button variant="ghost" size="sm">
            Ver detalles
          </Button>
        </Link>
      </div>
    </Card>
  )
}
