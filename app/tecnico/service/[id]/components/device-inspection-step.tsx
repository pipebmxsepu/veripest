"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { CheckCircle2, AlertCircle, MapPin } from "lucide-react"
import { getCurrentPosition, validateDeviceProximity, type GPSCoordinates } from "@/lib/gps-validation"

interface DeviceInspectionStepProps {
  executionId: string
  devices: any[]
  availableProducts: any[]
  onDeviceInspected: (deviceId: string) => void
  onComplete: () => void
  locationCoords: GPSCoordinates | null
}

export function DeviceInspectionStep({
  executionId,
  devices,
  availableProducts,
  onDeviceInspected,
  onComplete,
  locationCoords,
}: DeviceInspectionStepProps) {
  const [currentDeviceIndex, setCurrentDeviceIndex] = useState(0)
  const [inspectionData, setInspectionData] = useState({
    status: "ok",
    activity_detected: false,
    bait_consumed_grams: 0,
    observations: "",
    product_id: "",
    quantity_applied: 0,
  })
  const [isValidatingGPS, setIsValidatingGPS] = useState(false)
  const [gpsValidation, setGpsValidation] = useState<any>(null)
  const [currentGPS, setCurrentGPS] = useState<GPSCoordinates | null>(null)

  const currentDevice = devices[currentDeviceIndex]
  const progress = ((currentDeviceIndex + 1) / devices.length) * 100

  async function handleValidateDeviceLocation() {
    setIsValidatingGPS(true)
    try {
      const coords = await getCurrentPosition()
      setCurrentGPS(coords)

      const deviceCoords =
        currentDevice.latitude && currentDevice.longitude
          ? {
              latitude: Number.parseFloat(currentDevice.latitude),
              longitude: Number.parseFloat(currentDevice.longitude),
            }
          : null

      const validation = validateDeviceProximity(coords, deviceCoords)
      setGpsValidation(validation)
    } catch (error) {
      setGpsValidation({
        isValid: false,
        error: (error as Error).message,
      })
    } finally {
      setIsValidatingGPS(false)
    }
  }

  async function handleSaveInspection() {
    if (!currentGPS) {
      await handleValidateDeviceLocation()
      return
    }

    try {
      const response = await fetch("/api/services/record-inspection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          execution_id: executionId,
          device_id: currentDevice.id,
          ...inspectionData,
          technician_latitude: currentGPS.latitude,
          technician_longitude: currentGPS.longitude,
          gps_accuracy: currentGPS.accuracy,
        }),
      })

      if (response.ok) {
        onDeviceInspected(currentDevice.id)

        setInspectionData({
          status: "ok",
          activity_detected: false,
          bait_consumed_grams: 0,
          observations: "",
          product_id: "",
          quantity_applied: 0,
        })
        setCurrentGPS(null)
        setGpsValidation(null)

        if (currentDeviceIndex < devices.length - 1) {
          setCurrentDeviceIndex(currentDeviceIndex + 1)
        } else {
          onComplete()
        }
      }
    } catch (error) {
      console.error("Error saving inspection:", error)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-6">
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-6 mb-6">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center justify-between mb-3">
            <h1 className="text-xl font-bold">Inspección de Dispositivos</h1>
            <Badge className="bg-white/20 text-white border-white/30">
              {currentDeviceIndex + 1} / {devices.length}
            </Badge>
          </div>
          <div className="w-full bg-white/20 rounded-full h-2">
            <div className="bg-white rounded-full h-2 transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 space-y-4">
        <Card className="border-0 shadow-md">
          <CardHeader>
            <CardTitle>
              {currentDevice.device_type.name} #{currentDevice.device_number}
            </CardTitle>
            <CardDescription>{currentDevice.location_detail}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!currentGPS ? (
              <Button onClick={handleValidateDeviceLocation} disabled={isValidatingGPS} className="w-full" size="lg">
                {isValidatingGPS ? (
                  <>
                    <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" />
                    Verificando ubicación...
                  </>
                ) : (
                  <>
                    <MapPin className="h-5 w-5 mr-2" />
                    Verificar Ubicación en Dispositivo
                  </>
                )}
              </Button>
            ) : gpsValidation ? (
              gpsValidation.isValid ? (
                <Alert className="border-green-200 bg-green-50">
                  <CheckCircle2 className="h-4 w-4 text-green-600" />
                  <AlertDescription className="text-green-800">
                    <span className="font-medium">Ubicación verificada</span>
                    {gpsValidation.distanceMeters !== undefined && (
                      <span className="block text-sm mt-1">
                        Distancia: {Math.round(gpsValidation.distanceMeters)} metros
                      </span>
                    )}
                  </AlertDescription>
                </Alert>
              ) : (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    <span className="font-medium">Ubicación no válida</span>
                    <span className="block text-sm mt-1">{gpsValidation.error || gpsValidation.warning}</span>
                  </AlertDescription>
                </Alert>
              )
            ) : null}

            {currentGPS && gpsValidation?.isValid && (
              <>
                <div className="space-y-2">
                  <Label>Estado del Dispositivo</Label>
                  <Select
                    value={inspectionData.status}
                    onValueChange={(value) => setInspectionData({ ...inspectionData, status: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ok">OK - Funcionando</SelectItem>
                      <SelectItem value="needs_attention">Necesita Atención</SelectItem>
                      <SelectItem value="needs_replacement">Necesita Reemplazo</SelectItem>
                      <SelectItem value="removed">Removido</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="activity"
                    checked={inspectionData.activity_detected}
                    onChange={(e) => setInspectionData({ ...inspectionData, activity_detected: e.target.checked })}
                    className="h-4 w-4"
                  />
                  <Label htmlFor="activity">Actividad de plaga detectada</Label>
                </div>

                {currentDevice.device_type.requires_bait && (
                  <div className="space-y-2">
                    <Label>Cebo Consumido (gramos)</Label>
                    <Input
                      type="number"
                      value={inspectionData.bait_consumed_grams}
                      onChange={(e) =>
                        setInspectionData({ ...inspectionData, bait_consumed_grams: Number.parseFloat(e.target.value) })
                      }
                      min="0"
                      step="10"
                    />
                  </div>
                )}

                {currentDevice.device_type.requires_product_application && (
                  <>
                    <div className="space-y-2">
                      <Label>Producto Aplicado</Label>
                      <Select
                        value={inspectionData.product_id}
                        onValueChange={(value) => setInspectionData({ ...inspectionData, product_id: value })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Seleccionar producto" />
                        </SelectTrigger>
                        <SelectContent>
                          {availableProducts.map((p) => (
                            <SelectItem key={p.product_id} value={p.product_id}>
                              {p.product.name} - {p.current_stock} {p.product.application_unit} disponibles
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {inspectionData.product_id && (
                      <div className="space-y-2">
                        <Label>Cantidad Aplicada</Label>
                        <Input
                          type="number"
                          value={inspectionData.quantity_applied}
                          onChange={(e) =>
                            setInspectionData({
                              ...inspectionData,
                              quantity_applied: Number.parseFloat(e.target.value),
                            })
                          }
                          min="0"
                          step="0.1"
                        />
                      </div>
                    )}
                  </>
                )}

                <div className="space-y-2">
                  <Label>Observaciones</Label>
                  <Textarea
                    value={inspectionData.observations}
                    onChange={(e) => setInspectionData({ ...inspectionData, observations: e.target.value })}
                    placeholder="Notas sobre la inspección..."
                    rows={3}
                  />
                </div>

                <Button onClick={handleSaveInspection} className="w-full bg-green-600 hover:bg-green-700" size="lg">
                  <CheckCircle2 className="h-5 w-5 mr-2" />
                  {currentDeviceIndex < devices.length - 1 ? "Guardar y Continuar" : "Guardar y Finalizar"}
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
