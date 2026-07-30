"use client"

import { useState } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Plus, FileText, ExternalLink, AlertTriangle, CheckCircle, Clock } from "lucide-react"
import { AddCertificationDialog } from "./add-certification-dialog"

interface CertificationsSectionProps {
  technicianId: string
  certifications: any[]
}

export function CertificationsSection({ technicianId, certifications }: CertificationsSectionProps) {
  const [dialogOpen, setDialogOpen] = useState(false)

  const activeCerts = certifications.filter((c) => c.status === "active").length
  const expiringCerts = certifications.filter((c) => c.status === "pending_renewal").length
  const expiredCerts = certifications.filter((c) => c.status === "expired").length

  const getStatusConfig = (status: string) => {
    switch (status) {
      case "active":
        return { label: "Activa", icon: CheckCircle, color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300", iconColor: "text-emerald-500" }
      case "expired":
        return { label: "Vencida", icon: AlertTriangle, color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300", iconColor: "text-red-500" }
      case "pending_renewal":
        return { label: "Por Renovar", icon: Clock, color: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300", iconColor: "text-orange-500" }
      default:
        return { label: status, icon: FileText, color: "bg-muted text-muted-foreground", iconColor: "text-muted-foreground" }
    }
  }

  const getDaysUntilExpiry = (expiryDate: string) => {
    const now = new Date()
    const expiry = new Date(expiryDate)
    const diffDays = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
    return diffDays
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="text-lg font-semibold">Certificaciones</h3>
          {certifications.length > 0 && (
            <Badge variant="outline" className="rounded-full text-xs">
              {certifications.length}
            </Badge>
          )}
        </div>
        <AddCertificationDialog technicianId={technicianId} open={dialogOpen} onOpenChange={setDialogOpen}>
          <Button size="sm" className="rounded-xl">
            <Plus className="h-4 w-4 mr-1" />
            Agregar
          </Button>
        </AddCertificationDialog>
      </div>

      {/* Summary Badges */}
      {certifications.length > 0 && (
        <div className="flex gap-2">
          {activeCerts > 0 && (
            <Badge className="rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
              <CheckCircle className="h-3 w-3 mr-1" />
              {activeCerts} activas
            </Badge>
          )}
          {expiringCerts > 0 && (
            <Badge className="rounded-full bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300">
              <Clock className="h-3 w-3 mr-1" />
              {expiringCerts} por vencer
            </Badge>
          )}
          {expiredCerts > 0 && (
            <Badge className="rounded-full bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300">
              <AlertTriangle className="h-3 w-3 mr-1" />
              {expiredCerts} vencidas
            </Badge>
          )}
        </div>
      )}

      {certifications.length === 0 ? (
        <div className="rounded-2xl border border-border p-12 text-center">
          <FileText className="mx-auto h-12 w-12 text-muted-foreground/30 mb-3" />
          <p className="text-sm font-medium text-muted-foreground">No hay certificaciones registradas</p>
          <p className="text-xs text-muted-foreground/70 mt-1">Agrega la primera certificación para comenzar</p>
          <Button variant="outline" className="mt-4 rounded-xl" onClick={() => setDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Agregar Certificación
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {certifications.map((cert) => {
            const statusConfig = getStatusConfig(cert.status)
            const StatusIcon = statusConfig.icon
            const daysUntilExpiry = cert.expiry_date ? getDaysUntilExpiry(cert.expiry_date) : null

            return (
              <Card key={cert.id} className="p-4 hover:shadow-sm transition-shadow">
                <div className="flex items-start gap-3">
                  <div className={`p-2 rounded-lg ${statusConfig.color}`}>
                    <StatusIcon className={`h-4 w-4 ${statusConfig.iconColor}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-semibold">{cert.name}</h4>
                      <Badge className={`rounded-full text-[10px] ${statusConfig.color}`}>
                        {statusConfig.label}
                      </Badge>
                      {daysUntilExpiry !== null && daysUntilExpiry <= 30 && daysUntilExpiry > 0 && cert.status !== "expired" && (
                        <Badge className="rounded-full text-[10px] bg-orange-100 text-orange-700">
                          {daysUntilExpiry} días restantes
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">{cert.issuer}</p>

                    <div className="flex flex-wrap items-center gap-4 mt-2 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <span className="font-medium">Emisión:</span>
                        {new Date(cert.issue_date).toLocaleDateString("es-CL")}
                      </span>
                      {cert.expiry_date && (
                        <span className="flex items-center gap-1">
                          <span className="font-medium">Vencimiento:</span>
                          {new Date(cert.expiry_date).toLocaleDateString("es-CL")}
                        </span>
                      )}
                      {cert.certificate_number && (
                        <span className="flex items-center gap-1">
                          <span className="font-medium">N°:</span>
                          {cert.certificate_number}
                        </span>
                      )}
                    </div>

                    {cert.notes && (
                      <p className="text-xs text-muted-foreground mt-2 line-clamp-1">{cert.notes}</p>
                    )}
                  </div>

                  {cert.file_url && (
                    <Button variant="outline" size="sm" className="shrink-0 rounded-xl" asChild>
                      <a href={cert.file_url} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-3.5 w-3.5 mr-1" />
                        Ver
                      </a>
                    </Button>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
