"use client"

import { useState, useEffect, useRef } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { MapPin, AlertCircle, CheckCircle2, Clock, Navigation, PlayCircle, ArrowLeft } from "lucide-react"
import { getCurrentPosition, validateLocationProximity, type GPSCoordinates } from "@/lib/gps-validation"
import { useRouter } from "next/navigation"
import { DeviceInspectionStep } from "./device-inspection-step"
import { AreaServiceForm } from "@/components/area-service-form"
import { ServiceSummaryStep } from "./service-summary-step"
import type { AccumulatedMaterials } from "@/types/service-execution"

interface ServiceExecutionFlowProps {
  service: any
  devices: any[]
  availableProducts: any[]
  technicianId: string
  allCategoryTypes?: { id: string; name: string; category: string }[]
}

type ExecutionStep = "start" | "inspecting" | "area_form" | "summary" | "completed"

export function ServiceExecutionFlow({ service, devices, availableProducts, technicianId, allCategoryTypes }: ServiceExecutionFlowProps) {
  const router = useRouter()
  const [currentStep, setCurrentStep] = useState<ExecutionStep>("start")
  const [currentLocation, setCurrentLocation] = useState<GPSCoordinates | null>(null)
  const [locationValidation, setLocationValidation] = useState<any>(null)
  const [isLoadingGPS, setIsLoadingGPS] = useState(false)
  const [gpsMessage, setGpsMessage] = useState("")
  const [gpsSkipped, setGpsSkipped] = useState(false)
  const [executionId, setExecutionId] = useState<string | null>(service.execution?.[0]?.id || null)
  const gpsWatchIdRef = useRef<number | null>(null)
  const [inspectedDevices, setInspectedDevices] = useState<Set<string>>(new Set())
  const [accumulatedMaterials, setAccumulatedMaterials] = useState<AccumulatedMaterials>({
    units_by_type: {},
    total_bait_grams: 0,
    adhesive_plates: 0,
    uv_tubes: 0,
  })
  const [inspectionSavedData, setInspectionSavedData] = useState<Record<string, Record<string, unknown>>>({})
  const [areaFormIndex, setAreaFormIndex] = useState(0)

  // When GPS was skipped, watch silently in the background.
  // As soon as real coords arrive, patch the execution row and stop watching.
  useEffect(() => {
    if (!gpsSkipped || !executionId || !navigator.geolocation) return

    gpsWatchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        // Got real GPS — patch the server and clear the watch
        const { latitude, longitude, accuracy } = pos.coords
        fetch("/api/services/update-location", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ execution_id: executionId, latitude, longitude, gps_accuracy: accuracy }),
        })
        // Update local state so downstream steps see real coords
        setCurrentLocation({ latitude, longitude, accuracy, timestamp: pos.timestamp })
        setGpsSkipped(false)
        if (gpsWatchIdRef.current !== null) {
          navigator.geolocation.clearWatch(gpsWatchIdRef.current)
          gpsWatchIdRef.current = null
        }
      },
      () => { /* silent — keep watching */ },
      { enableHighAccuracy: false, maximumAge: 30000, timeout: 20000 },
    )

    return () => {
      if (gpsWatchIdRef.current !== null) {
        navigator.geolocation.clearWatch(gpsWatchIdRef.current)
        gpsWatchIdRef.current = null
      }
    }
  }, [gpsSkipped, executionId])

  const locationCoords =
    service.location.latitude && service.location.longitude
      ? {
          latitude: Number.parseFloat(service.location.latitude),
          longitude: Number.parseFloat(service.location.longitude),
        }
      : null

  useEffect(() => {
    if (service.execution?.[0]) {
      const execution = service.execution[0]
      if (execution.execution_status === "completed") {
        setCurrentStep("completed")
      } else if (execution.execution_status === "in_progress") {
        setCurrentStep("inspecting")
      }
    }
  }, [service])

  async function handleRequestLocation() {
    setIsLoadingGPS(true)
    setGpsMessage("Buscando señal...")
    setGpsSkipped(false)
    try {
      const coords = await getCurrentPosition((msg) => setGpsMessage(msg))
      setCurrentLocation(coords)
      setGpsMessage("")

      if (locationCoords) {
        const validation = validateLocationProximity(coords, locationCoords)
        setLocationValidation(validation)
      } else {
        setLocationValidation({ isValid: true, warning: "La sede no tiene coordenadas configuradas" })
      }
    } catch (error) {
      setGpsMessage("")
      setLocationValidation({
        isValid: false,
        error: (error as Error).message,
      })
    } finally {
      setIsLoadingGPS(false)
    }
  }

  function handleSkipGPS() {
    // Mark as skipped — treat as valid so technician can proceed
    setGpsSkipped(true)
    setCurrentLocation({ latitude: 0, longitude: 0, accuracy: 9999 })
    setLocationValidation({
      isValid: true,
      warning: "Verificación GPS omitida. Se registrará el inicio sin coordenadas.",
    })
  }

  async function handleStartService() {
    if (!currentLocation) {
      return
    }

    try {
      const response = await fetch("/api/services/start-execution", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scheduled_service_id: service.id,
          technician_id: technicianId,
          start_latitude: gpsSkipped ? null : currentLocation.latitude,
          start_longitude: gpsSkipped ? null : currentLocation.longitude,
          gps_accuracy: gpsSkipped ? null : currentLocation.accuracy,
        }),
      })

      const data = await response.json()

      if (data.success) {
        setExecutionId(data.execution_id)
        setCurrentStep("inspecting")

        await fetch("/api/services/update-status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            service_id: service.id,
            status: "in_progress",
          }),
        })
      }
    } catch (error) {
      console.error("Error starting service:", error)
    }
  }

  async function handleDeviceInspected(deviceId: string, materials: Partial<AccumulatedMaterials>) {
    setInspectedDevices((prev) => new Set(prev).add(deviceId))
  }

  if (currentStep === "completed") {
    return (
      <div className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-2xl mx-auto">
          <Card className="border-0 shadow-lg">
            <CardContent className="p-8 text-center">
              <CheckCircle2 className="h-16 w-16 text-green-600 mx-auto mb-4" />
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Servicio Completado</h2>
              <p className="text-gray-600 mb-6">Este servicio ya ha sido finalizado</p>
              <Button onClick={() => router.push("/")} className="w-full">
                Volver al Dashboard
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  if (currentStep === "summary") {
    return (
      <ServiceSummaryStep
        serviceId={service.id}
        executionId={executionId!}
        service={service}
        devices={devices}
        inspectedDevices={inspectedDevices}
        inspectionSavedData={inspectionSavedData}
        accumulatedMaterials={accumulatedMaterials}
        availableProducts={availableProducts}
        location={currentLocation}
        onComplete={() => {
          setCurrentStep("completed")
          router.push("/")
        }}
        onBackToInspection={() => {
          if (areaFormCategories.length > 0) {
            setCurrentStep("area_form")
          } else {
            setCurrentStep("inspecting")
          }
        }}
      />
    )
  }

  // ── helpers ──────────────────────────────────────────────────
  const isAreaCategory = (cat: string) => {
    const c = (cat || "").toLowerCase()
    return c.includes("higieniz") || c.includes("sanitiz")
  }

  // Physical devices (non-virtual, non-area)
  const physicalDevices = devices.filter((d) => {
    if (d.is_virtual) return false
    const cat = d.device_type?.service_category || ""
    return !isAreaCategory(cat)
  })

  // Area categories that need a form (from resolved allCategoryTypes or fallback to primary)
  const areaFormCategories: { name: string; category: string }[] = []
  if (allCategoryTypes && allCategoryTypes.length > 0) {
    for (const st of allCategoryTypes) {
      const cat = (st.category || st.name || "").toLowerCase()
      if (cat.includes("higieniz") || cat.includes("sanitiz")) {
        areaFormCategories.push({ name: st.name, category: st.category })
      }
    }
  }
  // Fallback: if no area categories resolved but primary type is area, use it
  if (areaFormCategories.length === 0 && isAreaCategory(service.service_type?.category)) {
    areaFormCategories.push({
      name: service.service_type?.name || "",
      category: service.service_type?.category || "",
    })
  }

  // ── inspecting step ──────────────────────────────────────────
  if (currentStep === "inspecting") {
    // If there are no physical devices, skip to area form (or summary)
    if (physicalDevices.length === 0) {
      if (areaFormCategories.length > 0) {
        setCurrentStep("area_form")
        return null
      }
      setCurrentStep("summary")
      return null
    }

    return (
      <DeviceInspectionStep
        executionId={executionId!}
        devices={physicalDevices}
        availableProducts={availableProducts}
        onDeviceInspected={handleDeviceInspected}
        onComplete={(materials, savedData, inspectedIds) => {
          setAccumulatedMaterials(materials)
          setInspectionSavedData(savedData)
          setInspectedDevices(inspectedIds)
          if (areaFormCategories.length > 0) {
            setCurrentStep("area_form")
          } else {
            setCurrentStep("summary")
          }
        }}
        locationCoords={locationCoords}
        initialSavedData={inspectionSavedData}
        initialInspectedIds={inspectedDevices}
        initialAccumulated={accumulatedMaterials}
      />
    )
  }

  // ── area form step ───────────────────────────────────────────
  if (currentStep === "area_form") {
    const currentAreaCat = areaFormCategories[areaFormIndex]

    return (
      <div className="min-h-screen bg-gray-50 pb-6">
        <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-6 mb-6">
          <div className="max-w-4xl mx-auto">
            <h1 className="text-xl font-bold mb-1">{service.client?.client_name}</h1>
            <p className="text-blue-100">{service.location?.location_name}</p>
            <div className="flex items-center gap-2 mt-2">
              <span className="bg-white/20 text-white text-xs px-2 py-0.5 rounded-full">
                {currentAreaCat?.name || service.service_type?.name}
              </span>
              {areaFormCategories.length > 1 && (
                <span className="bg-white/20 text-white text-xs px-2 py-0.5 rounded-full">
                  {areaFormIndex + 1} / {areaFormCategories.length}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="max-w-4xl mx-auto px-4">
          <AreaServiceForm
            key={areaFormIndex}
            executionId={executionId!}
            serviceTypeCategory={currentAreaCat?.category || ""}
            serviceTypeName={currentAreaCat?.name || ""}
            onComplete={() => {
              if (areaFormIndex < areaFormCategories.length - 1) {
                setAreaFormIndex(areaFormIndex + 1)
              } else {
                setCurrentStep("summary")
              }
            }}
          />
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-6">
      {/* Service Header */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-6 mb-6">
        <div className="max-w-4xl mx-auto">
          <button
            type="button"
            onClick={() => router.back()}
            className="flex items-center gap-1.5 text-white/80 hover:text-white text-sm mb-4 -ml-0.5 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver
          </button>
          <h1 className="text-2xl font-bold mb-2">{service.client.client_name}</h1>
          <p className="text-blue-100">{service.location.location_name}</p>
          <div className="flex items-center gap-2 mt-3">
            <Badge className="bg-white/20 text-white border-white/30">{service.service_type.name}</Badge>
            <Badge className="bg-white/20 text-white border-white/30">
              <Clock className="h-3 w-3 mr-1" />
              {service.scheduled_time || "No especificada"}
            </Badge>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 space-y-4">
        {/* Location Info */}
        <Card className="border-0 shadow-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="h-5 w-5" />
              Ubicación del Servicio
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <p className="text-sm text-gray-600 mb-1">Dirección</p>
              <p className="font-medium">{service.location.address}</p>
            </div>

            {service.location.access_instructions && (
              <div>
                <p className="text-sm text-gray-600 mb-1">Instrucciones de Acceso</p>
                <p className="text-sm">{service.location.access_instructions}</p>
              </div>
            )}

            {service.location.special_instructions && (
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription className="text-sm">{service.location.special_instructions}</AlertDescription>
              </Alert>
            )}

            {locationCoords && (
              <Button
                variant="outline"
                className="w-full bg-transparent"
                onClick={() => {
                  const url = `https://www.google.com/maps/dir/?api=1&destination=${locationCoords.latitude},${locationCoords.longitude}`
                  window.open(url, "_blank")
                }}
              >
                <Navigation className="h-4 w-4 mr-2" />
                Abrir en Google Maps
              </Button>
            )}
          </CardContent>
        </Card>

        {/* GPS Verification */}
        <Card className="border-0 shadow-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="h-5 w-5" />
              Verificación de Ubicación GPS
            </CardTitle>
            <CardDescription>Debes estar en el lugar del servicio para continuar</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!currentLocation && (
              <div className="space-y-3">
                <Button onClick={handleRequestLocation} disabled={isLoadingGPS} className="w-full" size="lg">
                  {isLoadingGPS ? (
                    <>
                      <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" />
                      {gpsMessage || "Obteniendo ubicación..."}
                    </>
                  ) : (
                    <>
                      <MapPin className="h-5 w-5 mr-2" />
                      Activar GPS y Verificar Ubicación
                    </>
                  )}
                </Button>

                {/* Skip option — shown immediately so technician is never stuck */}
                <button
                  type="button"
                  onClick={handleSkipGPS}
                  disabled={isLoadingGPS}
                  className="w-full text-xs text-muted-foreground underline underline-offset-2 py-1 disabled:opacity-40"
                >
                  Omitir verificación GPS y continuar
                </button>
              </div>
            )}

            {currentLocation && locationValidation && (
              <>
                {locationValidation.isValid ? (
                  <Alert className="border-green-200 bg-green-50">
                    <CheckCircle2 className="h-4 w-4 text-green-600" />
                    <AlertDescription className="text-green-800">
                      <span className="font-medium">Ubicación verificada</span>
                      {locationValidation.distanceMeters !== undefined && (
                        <span className="block text-sm mt-1">
                          Estás a {Math.round(locationValidation.distanceMeters)} metros de la sede
                        </span>
                      )}
                      {locationValidation.warning && (
                        <span className="block text-sm text-orange-700 mt-1">{locationValidation.warning}</span>
                      )}
                    </AlertDescription>
                  </Alert>
                ) : (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>
                      <span className="font-medium">No puedes iniciar el servicio</span>
                      <span className="block text-sm mt-1">{locationValidation.error}</span>
                    </AlertDescription>
                  </Alert>
                )}

                <div className="flex gap-3">
                  <Button variant="outline" onClick={handleRequestLocation} className="flex-1 bg-transparent">
                    Actualizar Ubicación
                  </Button>
                  <Button
                    onClick={handleStartService}
                    disabled={!locationValidation.isValid}
                    className="flex-1 bg-green-600 hover:bg-green-700"
                  >
                    <PlayCircle className="h-5 w-5 mr-2" />
                    Iniciar Servicio
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Devices Preview */}
        <Card className="border-0 shadow-md">
          <CardHeader>
            <CardTitle>Dispositivos a Inspeccionar</CardTitle>
            <CardDescription>{devices.length} dispositivos en esta sede</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {devices.slice(0, 5).map((device) => (
                <div key={device.id} className="flex items-center justify-between py-2 border-b last:border-0">
                  <div>
                    <p className="font-medium text-sm">
                      {device.device_type.name} #{device.device_number}
                    </p>
                    <p className="text-xs text-gray-600">{device.location_detail}</p>
                  </div>
                  <Badge variant="secondary" className="text-xs">
                    {device.device_type.service_category}
                  </Badge>
                </div>
              ))}
              {devices.length > 5 && (
                <p className="text-sm text-gray-500 text-center pt-2">y {devices.length - 5} dispositivos más...</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
