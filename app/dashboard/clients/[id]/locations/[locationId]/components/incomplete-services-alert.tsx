"use client"

import { useEffect, useState } from "react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { AlertCircle } from "lucide-react"
import Link from "next/link"

interface IncompleteServicesAlertProps {
  locationId: string
  clientId: string
}

const SERVICE_LABELS: Record<string, string> = {
  desratizacion: "Desratización",
  desinsectacion: "Desinsectación",
  higienizado: "Higienizado",
  sanitizado: "Sanitizado",
}

export function IncompleteServicesAlert({ locationId, clientId }: IncompleteServicesAlertProps) {
  const [incompleteServices, setIncompleteServices] = useState<string[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    checkIncompleteServices()
  }, [locationId])

  const checkIncompleteServices = async () => {
    try {
      const response = await fetch(`/api/locations/${locationId}/incomplete-services`)
      if (response.ok) {
        const data = await response.json()
        setIncompleteServices(data.incompleteServices || [])
      }
    } catch (error) {
      console.error("Error checking incomplete services:", error)
    } finally {
      setLoading(false)
    }
  }

  if (loading || incompleteServices.length === 0) return null

  return (
    <Alert variant="default" className="border-orange-200 bg-orange-50">
      <AlertCircle className="h-4 w-4 text-orange-600" />
      <AlertTitle className="text-orange-900">Servicios pendientes de configuración</AlertTitle>
      <AlertDescription className="text-orange-800">
        <p className="mb-3">
          Esta sede tiene servicios que requieren información adicional para poder programarse en el calendario:
        </p>
        <div className="space-y-2">
          {incompleteServices.map((category) => (
            <div key={category} className="flex items-center justify-between bg-white/50 p-2 rounded">
              <span className="font-medium">{SERVICE_LABELS[category] || category}</span>
              <Link href={`/dashboard/clients/${clientId}/locations/${locationId}`}>
                <Button size="sm" variant="outline">
                  Completar información
                </Button>
              </Link>
            </div>
          ))}
        </div>
        <p className="text-xs mt-3">
          {incompleteServices.some((s) => s === "desratizacion" || s === "desinsectacion")
            ? "Para desratización/desinsectación, agrega los dispositivos (tubos cebaderos, trampas). "
            : ""}
          {incompleteServices.some((s) => s === "higienizado" || s === "sanitizado")
            ? "Para higienizado/sanitizado, registra las zonas donde se realizará el servicio."
            : ""}
        </p>
      </AlertDescription>
    </Alert>
  )
}
