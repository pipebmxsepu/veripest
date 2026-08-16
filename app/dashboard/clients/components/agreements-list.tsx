"use client"

import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { FileText, Calendar, DollarSign, Trash2 } from "lucide-react"
import type { ServiceAgreement } from "@/actions/service-agreements"
import { deleteServiceAgreement } from "@/actions/service-agreements"
import { toast } from "sonner"
import { useRouter } from "next/navigation"

interface AgreementsListProps {
  agreements: ServiceAgreement[]
}

const SERVICE_LABELS: Record<string, string> = {
  desratizacion: "Desratización",
  desinsectacion: "Desinsectación",
  higienizado: "Higienizado",
  sanitizacion: "Sanitización",
}

// new Date("YYYY-MM-DD") parsea como medianoche UTC; en un timezone detras
// de UTC (Chile) toLocaleDateString mostraba el dia anterior. Se construye
// la fecha con los componentes locales para evitar el corrimiento.
function formatLocalDate(dateStr: string) {
  const [y, m, d] = dateStr.split("-").map(Number)
  return new Date(y, m - 1, d).toLocaleDateString("es-CL")
}

export function AgreementsList({ agreements }: AgreementsListProps) {
  const router = useRouter()

  const handleDelete = async (id: string) => {
    const result = await deleteServiceAgreement(id)
    if (result.success) {
      toast({ title: "Acuerdo desactivado" })
      router.refresh()
    } else {
      toast({ title: "Error", description: result.error, variant: "destructive" })
    }
  }

  if (agreements.length === 0) {
    return (
      <Card className="p-8 text-center">
        <FileText className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
        <p className="text-muted-foreground">No hay acuerdos de servicio registrados</p>
      </Card>
    )
  }

  return (
    <div className="space-y-3">
      {agreements.map((agreement) => (
        <Card key={agreement.id} className="p-4">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h4 className="font-medium">{agreement.agreement_name}</h4>
                <Badge variant={agreement.is_active ? "default" : "secondary"}>
                  {agreement.is_active ? "Activo" : "Inactivo"}
                </Badge>
              </div>
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />
                  {formatLocalDate(agreement.start_date)}
                  {agreement.end_date && ` - ${formatLocalDate(agreement.end_date)}`}
                </span>
                {agreement.monthly_value > 0 && (
                  <span className="flex items-center gap-1">
                    <DollarSign className="h-3.5 w-3.5" />
                    ${agreement.monthly_value.toLocaleString("es-CL")}/mes
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-1 mt-1">
                {agreement.services_included.map((svc) => (
                  <Badge key={svc} variant="outline" className="text-xs">
                    {SERVICE_LABELS[svc] || svc}
                  </Badge>
                ))}
                {agreement.frequency_description && (
                  <Badge variant="outline" className="text-xs">{agreement.frequency_description}</Badge>
                )}
              </div>
            </div>
            {agreement.is_active && (
              <Button variant="ghost" size="icon" onClick={() => handleDelete(agreement.id)}>
                <Trash2 className="h-4 w-4 text-muted-foreground" />
              </Button>
            )}
          </div>
        </Card>
      ))}
    </div>
  )
}
