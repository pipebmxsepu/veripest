"use client"

import { useState } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Plus, FileText, ExternalLink } from "lucide-react"
import { AddCertificationDialog } from "./add-certification-dialog"

interface CertificationsSectionProps {
  technicianId: string
  certifications: any[]
}

export function CertificationsSection({ technicianId, certifications }: CertificationsSectionProps) {
  const [dialogOpen, setDialogOpen] = useState(false)

  const getStatusBadge = (cert: any) => {
    if (cert.status === "expired") {
      return <Badge variant="destructive">Vencida</Badge>
    }
    if (cert.status === "pending_renewal") {
      return <Badge className="bg-yellow-500">Por Renovar</Badge>
    }
    return <Badge className="bg-green-500">Activa</Badge>
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold">Certificaciones</h3>
        <AddCertificationDialog technicianId={technicianId} open={dialogOpen} onOpenChange={setDialogOpen}>
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            Agregar Certificación
          </Button>
        </AddCertificationDialog>
      </div>

      {certifications.length === 0 ? (
        <Card className="p-12 text-center">
          <FileText className="mx-auto h-12 w-12 text-muted-foreground opacity-30 mb-4" />
          <p className="text-muted-foreground">No hay certificaciones registradas</p>
          <Button variant="outline" className="mt-4 bg-transparent" onClick={() => setDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Agregar Primera Certificación
          </Button>
        </Card>
      ) : (
        <div className="space-y-4">
          {certifications.map((cert) => (
            <Card key={cert.id} className="p-6">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <h4 className="font-semibold">{cert.name}</h4>
                    {getStatusBadge(cert)}
                  </div>
                  <p className="text-sm text-muted-foreground">Emisor: {cert.issuer}</p>
                </div>
                {cert.file_url && (
                  <Button variant="outline" size="sm" asChild>
                    <a href={cert.file_url} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="h-4 w-4 mr-2" />
                      Ver
                    </a>
                  </Button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-muted-foreground">Fecha de Emisión</p>
                  <p className="font-medium">{new Date(cert.issue_date).toLocaleDateString("es-CL")}</p>
                </div>
                {cert.expiry_date && (
                  <div>
                    <p className="text-muted-foreground">Fecha de Vencimiento</p>
                    <p className="font-medium">{new Date(cert.expiry_date).toLocaleDateString("es-CL")}</p>
                  </div>
                )}
                {cert.certificate_number && (
                  <div>
                    <p className="text-muted-foreground">Número de Certificado</p>
                    <p className="font-medium">{cert.certificate_number}</p>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
