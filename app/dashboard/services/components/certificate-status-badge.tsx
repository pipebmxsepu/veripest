"use client"

import { Badge } from "@/components/ui/badge"
import { CheckCircle2, Clock } from "lucide-react"

interface CertificateStatusBadgeProps {
  certificateGenerated: boolean
  certificateSentAt?: string | null
}

export function CertificateStatusBadge({ certificateGenerated, certificateSentAt }: CertificateStatusBadgeProps) {
  if (!certificateGenerated) {
    return (
      <Badge variant="outline" className="gap-1 border-amber-300 text-amber-700 bg-amber-50">
        <Clock className="h-3 w-3" />
        Certificado pendiente
      </Badge>
    )
  }

  if (certificateSentAt) {
    return (
      <Badge variant="outline" className="gap-1 border-green-300 text-green-700 bg-green-50">
        <CheckCircle2 className="h-3 w-3" />
        Enviado al cliente
      </Badge>
    )
  }

  return (
    <Badge variant="outline" className="gap-1 border-blue-300 text-blue-700 bg-blue-50">
      <CheckCircle2 className="h-3 w-3" />
      Certificado generado
    </Badge>
  )
}
