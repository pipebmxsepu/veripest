"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Textarea } from "@/components/ui/textarea"
import { CheckCircle2, AlertCircle, FileText } from "lucide-react"
import type { GPSCoordinates } from "@/lib/gps-validation"

interface ServiceSummaryStepProps {
  serviceId: string
  executionId: string
  devices: any[]
  inspectedDevices: Set<string>
  location: GPSCoordinates | null
  onComplete: () => void
}

export function ServiceSummaryStep({
  serviceId,
  executionId,
  devices,
  inspectedDevices,
  location,
  onComplete,
}: ServiceSummaryStepProps) {
  const [recommendations, setRecommendations] = useState("")
  const [observations, setObservations] = useState("")
  const [isCompleting, setIsCompleting] = useState(false)

  const inspectedCount = inspectedDevices.size
  const totalDevices = devices.length
  const allInspected = inspectedCount === totalDevices

  async function handleCompleteService() {
    setIsCompleting(true)
    try {
      const response = await fetch("/api/services/complete-execution", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          execution_id: executionId,
          service_id: serviceId,
          recommendations,
          observations,
          end_latitude: location?.latitude,
          end_longitude: location?.longitude,
        }),
      })

      if (response.ok) {
        onComplete()
      }
    } catch (error) {
      console.error("Error completing service:", error)
    } finally {
      setIsCompleting(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-6">
      <div className="bg-gradient-to-r from-green-600 to-green-700 text-white p-6 mb-6">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-2xl font-bold mb-2">Resumen del Servicio</h1>
          <p className="text-green-100">Revisa y finaliza el servicio</p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 space-y-4">
        <Card className="border-0 shadow-md">
          <CardHeader>
            <CardTitle>Dispositivos Inspeccionados</CardTitle>
          </CardHeader>
          <CardContent>
            {allInspected ? (
              <Alert className="border-green-200 bg-green-50">
                <CheckCircle2 className="h-4 w-4 text-green-600" />
                <AlertDescription className="text-green-800">
                  <span className="font-medium">Todos los dispositivos fueron inspeccionados</span>
                  <span className="block text-sm mt-1">
                    {inspectedCount} de {totalDevices} dispositivos
                  </span>
                </AlertDescription>
              </Alert>
            ) : (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  <span className="font-medium">Faltan dispositivos por inspeccionar</span>
                  <span className="block text-sm mt-1">
                    {inspectedCount} de {totalDevices} dispositivos inspeccionados
                  </span>
                </AlertDescription>
              </Alert>
            )}

            <div className="mt-4 space-y-2">
              {devices.map((device) => {
                const isInspected = inspectedDevices.has(device.id)
                return (
                  <div key={device.id} className="flex items-center justify-between py-2 border-b last:border-0">
                    <div>
                      <p className="font-medium text-sm">
                        {device.device_type.name} #{device.device_number}
                      </p>
                      <p className="text-xs text-gray-600">{device.location_detail}</p>
                    </div>
                    {isInspected ? (
                      <CheckCircle2 className="h-5 w-5 text-green-600" />
                    ) : (
                      <AlertCircle className="h-5 w-5 text-red-500" />
                    )}
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-md">
          <CardHeader>
            <CardTitle>Observaciones Generales</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Observaciones del Servicio</label>
              <Textarea
                value={observations}
                onChange={(e) => setObservations(e.target.value)}
                placeholder="Describe el trabajo realizado, condiciones encontradas, etc..."
                rows={4}
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Recomendaciones para el Cliente</label>
              <Textarea
                value={recommendations}
                onChange={(e) => setRecommendations(e.target.value)}
                placeholder="Sugerencias de mejoras, acciones preventivas, etc..."
                rows={4}
              />
            </div>
          </CardContent>
        </Card>

        {!allInspected && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Debes inspeccionar todos los dispositivos antes de completar el servicio. Si un dispositivo no se puede
              inspeccionar, márcalo como "Removido" o "No Accesible".
            </AlertDescription>
          </Alert>
        )}

        <Button
          onClick={handleCompleteService}
          disabled={!allInspected || isCompleting}
          className="w-full bg-green-600 hover:bg-green-700"
          size="lg"
        >
          {isCompleting ? (
            <>
              <div className="h-5 w-5 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" />
              Finalizando servicio...
            </>
          ) : (
            <>
              <FileText className="h-5 w-5 mr-2" />
              Completar Servicio y Generar Certificado
            </>
          )}
        </Button>
      </div>
    </div>
  )
}
