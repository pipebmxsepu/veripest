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
  sanitizacion: "Sanitización",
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
      <AlertTitle className="text-orange-900">Unidades pendientes de registro</AlertTitle>
      <AlertDescription className="text-orange-800">
        <p className="mb-3">
          Para poder programar servicios en el calendario, esta sede necesita tener sus unidades físicas registradas:
        </p>
        <div className="space-y-2">
          {incompleteServices.map((category) => (
            <div key={category} className="flex items-center gap-3 bg-white/50 p-3 rounded-lg">
              <div className="flex-1">
                <span className="font-medium">{SERVICE_LABELS[category] || category}</span>
                <p className="text-xs text-orange-700 mt-0.5">
                  {category === "desratizacion"
                    ? "Agrega los tubos cebaderos, cajas cebadoras o trampas de captura."
                    : category === "desinsectacion"
                    ? "Agrega los equipos UV/TUV o registra las áreas de aplicación química."
                    : "Agrega las unidades correspondientes."}
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="shrink-0"
                onClick={() => {
                  document
                    .getElementById("unidades-servicios")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" })
                }}
              >
                Ir a unidades
              </Button>
            </div>
          ))}
        </div>
      </AlertDescription>
    </Alert>
  )
}
