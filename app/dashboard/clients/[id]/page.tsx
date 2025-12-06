export const dynamic = "force-dynamic"

import { createClient } from "@/lib/supabase/server"
import { notFound } from "next/navigation"
import { ArrowLeft, MapPin, Phone, Mail, Building2 } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { getClientLocations } from "@/actions/client-locations"
import { CreateLocationDialog } from "../components/create-location-dialog"
import { LocationCard } from "../components/location-card"
import { translateServiceFrequency, translateClientType } from "@/lib/utils/translations"
import { EditClientDialog } from "../components/edit-client-dialog"

export default async function ClientDetailPage({
  params,
}: {
  params: { id: string }
}) {
  const supabase = createClient()

  // Obtener datos del cliente
  const { data: client, error } = await supabase.from("clients").select("*").eq("id", params.id).single()

  if (error || !client) {
    notFound()
  }

  // Obtener sedes del cliente
  const locationsResult = await getClientLocations(params.id)
  const locations = locationsResult.success ? locationsResult.data : []

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/dashboard/clients">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold">{client.fantasy_name || client.client_name}</h1>
            <p className="text-muted-foreground">{client.client_rut}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={client.is_active ? "default" : "secondary"}>{client.is_active ? "Activo" : "Inactivo"}</Badge>
          <EditClientDialog client={client} />
        </div>
      </div>

      <Tabs defaultValue="info" className="w-full">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="info">Información</TabsTrigger>
          <TabsTrigger value="locations">Sedes</TabsTrigger>
        </TabsList>

        <TabsContent value="info" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            <Card className="p-6">
              <h2 className="text-lg font-semibold mb-4">Información General</h2>
              <div className="space-y-3">
                <div>
                  <p className="text-sm text-muted-foreground">Razón Social</p>
                  <p className="font-medium">{client.client_name}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Tipo de Cliente</p>
                  <p className="font-medium">{translateClientType(client.client_type)}</p>
                </div>
                {client.service_frequency && (
                  <div>
                    <p className="text-sm text-muted-foreground">Frecuencia de Servicio</p>
                    <p className="font-medium">{translateServiceFrequency(client.service_frequency)}</p>
                  </div>
                )}
              </div>
            </Card>

            <Card className="p-6">
              <h2 className="text-lg font-semibold mb-4">Contacto</h2>
              <div className="space-y-3">
                {client.requester_name && (
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm text-muted-foreground">Solicitante</p>
                      <p className="font-medium">{client.requester_name}</p>
                    </div>
                  </div>
                )}
                {client.requester_email && (
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    <p className="font-medium">{client.requester_email}</p>
                  </div>
                )}
                {client.contact_phone && (
                  <div className="flex items-center gap-2">
                    <Phone className="h-4 w-4 text-muted-foreground" />
                    <p className="font-medium">{client.contact_phone}</p>
                  </div>
                )}
              </div>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="locations" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold">Sedes del Cliente</h2>
            <CreateLocationDialog
              clientId={params.id}
              clientEmail={client.requester_email}
              clientContactName={client.requester_name}
              clientContactPhone={client.contact_phone}
            />
          </div>

          {locations && locations.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {locations.map((location) => (
                <LocationCard key={location.id} location={location} />
              ))}
            </div>
          ) : (
            <Card className="p-12 text-center">
              <MapPin className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No hay sedes registradas</h3>
              <p className="text-muted-foreground mb-4">Agrega la primera sede para este cliente</p>
              <CreateLocationDialog
                clientId={params.id}
                clientEmail={client.requester_email}
                clientContactName={client.requester_name}
                clientContactPhone={client.contact_phone}
              />
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}
