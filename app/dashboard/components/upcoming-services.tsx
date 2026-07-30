import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Calendar } from "lucide-react"
import { format } from "date-fns"
import { es } from "date-fns/locale"

interface UpcomingServicesProps {
  companyId: string
}

export async function UpcomingServices({ companyId }: UpcomingServicesProps) {
  const supabase = await createClient()

  let services: any[] | null = null

  try {
    const result = await supabase
      .from("client_services")
      .select(
        `
        id,
        next_service_date,
        clients (
          client_name
        ),
        client_locations (
          location_name
        )
      `,
      )
      .eq("company_id", companyId)
      .eq("status", "active")
      .not("next_service_date", "is", null)
      .order("next_service_date", { ascending: true })
      .limit(5)

    services = result.data
  } catch {
    return null
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Calendar className="h-5 w-5" />
          Próximos Servicios
        </CardTitle>
      </CardHeader>
      <CardContent>
        {!services || services.length === 0 ? (
          <p className="text-sm text-muted-foreground">No hay servicios programados</p>
        ) : (
          <div className="space-y-4">
            {services.map((service: any) => (
              <div key={service.id} className="flex items-start justify-between rounded-lg border p-3">
                <div className="space-y-1">
                  <p className="text-sm font-medium">{service.clients?.client_name}</p>
                  <p className="text-xs text-muted-foreground">{service.client_locations?.location_name}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-medium">
                    {format(new Date(service.next_service_date), "dd MMM", {
                      locale: es,
                    })}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {format(new Date(service.next_service_date), "yyyy", {
                      locale: es,
                    })}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
