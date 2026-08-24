"use client"

import { useState, useEffect, useRef, useMemo, lazy, Suspense } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { MapPin, AlertCircle, CheckCircle2, Clock, PlayCircle, ArrowLeft, ArrowRight } from "lucide-react"
import { getCurrentPosition, validateLocationProximity } from "@/lib/gps-validation"
import { queueOperation, cacheServiceData } from "@/lib/offline-db"
import { useRouter } from "next/navigation"
import { DeviceInspectionStep } from "./device-inspection-step"
import { ServiceSummaryStep } from "./service-summary-step"
import type { AccumulatedMaterials } from "@/types/service-execution"
import { SERVICE_CATEGORY_LABELS } from "@/lib/service-categories"
import { markTechnicianDeparture } from "@/actions/service-execution"

const AreaServiceForm = lazy(() => import("@/components/area-service-form").then(m => ({ default: m.AreaServiceForm })))

interface ServiceExecutionFlowProps {
  service: any
  devices: any[]
  availableProducts: any[]
  technicianId: string
  allCategoryTypes?: { id: string; name: string; category: string }[]
  areaServiceZones?: Record<string, string>
}

type ExecutionStep = "start" | "service_picker" | "inspecting" | "area_form" | "summary" | "completed"

interface CategoryStep {
  id: string
  name: string
  category: string
  type: "device" | "area"
  deviceCount: number
  completed: boolean
}

function getInitialStep(execution: any, serviceStatus?: string): ExecutionStep {
  if (execution) {
    if (execution.execution_status === "completed") return "completed"
    return "service_picker"
  }
  // No execution row, but scheduled_services says in_progress → service was started offline or execution failed to create
  if (serviceStatus === "in_progress") return "service_picker"
  return "start"
}

export function ServiceExecutionFlow({ service, devices, availableProducts, technicianId, allCategoryTypes, areaServiceZones = {} }: ServiceExecutionFlowProps) {
  const router = useRouter()
  const [currentStep, setCurrentStep] = useState<ExecutionStep>(() => getInitialStep(service.execution, service.status))
  const [isLoadingGPS, setIsLoadingGPS] = useState(false)
  const [gpsMessage, setGpsMessage] = useState("")
  const [gpsWarning, setGpsWarning] = useState<string | null>(null)
  const [gpsCoords, setGpsCoords] = useState<{ latitude: number; longitude: number } | null>(null)
  const [startError, setStartError] = useState<string | null>(null)
  const [executionId, setExecutionId] = useState<string | null>(service.execution?.id || null)
  const [inspectedDevices, setInspectedDevices] = useState<Set<string>>(new Set())
  const [accumulatedMaterials, setAccumulatedMaterials] = useState<AccumulatedMaterials>({
    units_by_type: {},
    total_bait_grams: 0,
    adhesive_plates: 0,
    cv_plates: 0,
    uv_tubes: 0,
  })
  const [inspectionSavedData, setInspectionSavedData] = useState<Record<string, Record<string, unknown>>>({})
  // Respuestas de los 3 formularios de tratamiento de area (Desinsectacion
  // quimica / Higienizado / Sanitizado), llenadas via AreaServiceForm.
  // Separado de inspectionSavedData porque esos formularios no representan
  // un dispositivo fisico: no tienen device_id real, zona, ni encajan en las
  // tarjetas del resumen que esperan un "device" con device_type/location.
  // Clave: service_type_id (misma clave que areaServiceZones y
  // completedCategories, para que las tres queden consultables entre si sin
  // convertir formatos).
  const [completedAreaData, setCompletedAreaData] = useState<Record<string, Record<string, unknown>>>({})
  const [completedCategories, setCompletedCategories] = useState<Set<string>>(new Set())
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null)
  const hasAutoRedirectedRef = useRef(false)
  // Paso separado de "Completar Servicio" -- se marca cuando el tecnico ya
  // fisicamente se fue de la sede, no cuando termina de llenar el reporte.
  const [hasDeparted, setHasDeparted] = useState(!!service.execution?.departed_at)
  const [markingDeparture, setMarkingDeparture] = useState(false)
  const [departureError, setDepartureError] = useState<string | null>(null)

  async function handleMarkDeparture() {
    if (!executionId) return
    setMarkingDeparture(true)
    setDepartureError(null)
    const result = await markTechnicianDeparture(executionId)
    setMarkingDeparture(false)
    if (result.success) {
      setHasDeparted(true)
    } else {
      setDepartureError(result.error || "No se pudo registrar la salida. Intenta de nuevo.")
    }
  }

  // ── Restore inspection state from IndexedDB drafts on mount ───────────────
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const { getDraftInspections, getTempExecutionId } = await import("@/lib/offline-db")

        // Use real execution ID if available, otherwise check for offline temp UUID
        let execId = service.execution?.id
        if (!execId) {
          const tempId = await getTempExecutionId(service.id)
          if (tempId) {
            execId = tempId
            setExecutionId(tempId)
          }
        }
        if (!execId) return

        const drafts = await getDraftInspections(execId)
        if (cancelled || !drafts || drafts.length === 0) return

        const newSaved: Record<string, Record<string, unknown>> = {}
        const newIds = new Set<string>()
        const newAccum: AccumulatedMaterials = {
          units_by_type: {},
          total_bait_grams: 0,
          adhesive_plates: 0,
          cv_plates: 0,
          uv_tubes: 0,
        }
        const areaDeviceIds = new Set<string>()

        for (const draft of drafts) {
          if (draft.deviceId.startsWith("area_") || draft.deviceId.startsWith("virtual_")) {
            // Area form draft — include in saved data for summary, track for completed categories
            areaDeviceIds.add(draft.deviceId)
            newSaved[draft.deviceId] = draft.formData
            continue
          }

          newSaved[draft.deviceId] = draft.formData
          newIds.add(draft.deviceId)

          const fd = draft.formData
          const unitReplaced = fd["repone_unidad"] === true
          const typeName = draft.deviceTypeName || "Unidad"
          const grams1 = Number(fd["cantidad_cebo"] ?? fd["cantidad_cebo_gr"] ?? fd["cantidad_cebo_gr_1"] ?? fd["gramos_cebo_1"] ?? 0)
          const grams2 = Number(fd["cantidad_cebo_ausente"] ?? fd["cantidad_cebo_gr_2"] ?? fd["gramos_cebo_2"] ?? 0)

          const isTuvPlate = fd["cambio_placa"] === true || fd["cambio_placa_adhesiva"] === true || fd["cambio_lamina"] === true || fd["uso_laminas"] === true || fd["cambio_tablero"] === true
          const isCvPlate = fd["reemplazo_lamina"] === true
          const tuvPlates = isTuvPlate ? Number(fd["cantidad_placas"] ?? fd["cantidad_laminas_usadas"] ?? fd["cantidad_producto"]) || 1 : 0
          const cvPlates = isCvPlate ? Number(fd["cantidad_laminas_usadas"] ?? fd["cantidad_placas"]) || 1 : 0
          const tubes = fd["cambio_tubo"] === true ? 1 : 0

          newAccum.units_by_type[typeName] = (newAccum.units_by_type[typeName] ?? 0) + (unitReplaced ? 1 : 0)
          newAccum.total_bait_grams += grams1 + grams2
          newAccum.adhesive_plates += tuvPlates
          newAccum.cv_plates += cvPlates
          newAccum.uv_tubes += tubes
        }

        setInspectionSavedData((prev) => ({ ...prev, ...newSaved }))
        setInspectedDevices((prev) => new Set([...prev, ...newIds]))
        setAccumulatedMaterials((prev) => ({
          units_by_type: {
            ...prev.units_by_type,
            ...Object.fromEntries(
              Object.entries(newAccum.units_by_type).map(([k, v]) => [k, (prev.units_by_type[k] ?? 0) + v])
            ),
          },
          total_bait_grams: prev.total_bait_grams + newAccum.total_bait_grams,
          adhesive_plates: prev.adhesive_plates + newAccum.adhesive_plates,
          cv_plates: prev.cv_plates + newAccum.cv_plates,
          uv_tubes: prev.uv_tubes + newAccum.uv_tubes,
        }))

        // Determine completed categories from drafts
        const completed = new Set<string>()
        const newAreaData: Record<string, Record<string, unknown>> = {}

        // Area categories: if an area draft exists, the category is completed.
        // areaId = "area_<service_type_id>", asi que el service_type_id se
        // extrae directo -- ya es la misma clave que usan
        // areaServiceZones/completedCategories/completedAreaData.
        for (const areaId of areaDeviceIds) {
          const serviceTypeId = areaId.replace("area_", "")
          if (serviceTypeId && serviceTypeId !== areaId) {
            completed.add(serviceTypeId)
            if (newSaved[areaId]) newAreaData[serviceTypeId] = newSaved[areaId]
          }
        }

        if (Object.keys(newAreaData).length > 0) {
          setCompletedAreaData((prev) => ({ ...prev, ...newAreaData }))
        }

        // Device categories: if ALL devices of a category have been inspected, mark complete
        if (allCategoryTypes && allCategoryTypes.length > 0 && devices.length > 0) {
          for (const st of allCategoryTypes) {
            const catKey = (st.category || "").toLowerCase()
            const catDevices = devices.filter((d) => {
              if (d.is_virtual) return false
              const dc = (d.device_type?.service_category || "").toLowerCase()
              return dc === catKey || (catKey.includes("desrat") && dc.includes("desrat")) || (catKey.includes("desinsect") && dc.includes("desinsect"))
            })
            if (catDevices.length > 0 && catDevices.every((d) => newIds.has(d.id))) {
              completed.add(st.id)
            }
          }
        }

        if (completed.size > 0) {
          setCompletedCategories(completed)
        }
      } catch { /* ignore */ }
    })()
    return () => { cancelled = true }
  }, [service.execution?.id, devices, allCategoryTypes])

  useEffect(() => {
    const execution = service.execution
    if (execution) {
      if (execution.execution_status === "completed") {
        setCurrentStep("completed")
      } else {
        setCurrentStep("service_picker")
      }
    } else if (service.status === "in_progress") {
      setCurrentStep("service_picker")
    }
  }, [service])

  async function handleStartService() {
    setIsLoadingGPS(true)
    setGpsMessage("Capturando ubicación...")
    setGpsWarning(null)
    setStartError(null)

    let lat: number | null = null
    let lng: number | null = null
    let acc: number | null = null

    try {
      const pos = await getCurrentPosition()
      lat = pos.latitude
      lng = pos.longitude
      acc = pos.accuracy ?? null
      setGpsCoords({ latitude: pos.latitude, longitude: pos.longitude })

      // Validate proximity to location
      const locationCoords = service.location
      if (locationCoords?.latitude && locationCoords?.longitude) {
        const validation = validateLocationProximity(
          { latitude: pos.latitude, longitude: pos.longitude },
          { latitude: locationCoords.latitude, longitude: locationCoords.longitude },
        )
        if (validation.warning) {
          setGpsWarning(validation.warning)
        }
        if (!validation.isValid) {
          setGpsWarning(validation.error || "Estás demasiado lejos de la sede")
        }
      }
    } catch (gpsError) {
      setGpsWarning("No se pudo obtener ubicación GPS — el servicio iniciará sin coordenadas")
    }

    setIsLoadingGPS(false)

    // Offline mode: generate temp UUID and queue for sync
    if (!navigator.onLine) {
      const tempExecId = crypto.randomUUID()
      setExecutionId(tempExecId)
      setCurrentStep("service_picker")

      const { saveTempExecutionId } = await import("@/lib/offline-db")
      await saveTempExecutionId(service.id, tempExecId)

      await queueOperation("start-execution", "/api/services/start-execution", {
        scheduled_service_id: service.id,
        technician_id: technicianId,
        start_latitude: lat,
        start_longitude: lng,
        gps_accuracy: acc,
        // Hora real de inicio: esta operacion queda en cola hasta que vuelva la señal.
        started_at_device: new Date().toISOString(),
      })
      await queueOperation("update-status", "/api/services/update-status", {
        service_id: service.id,
        status: "in_progress",
      })
      // Cache service data for offline use
      await cacheServiceData(`service:${service.id}`, {
        id: service.id,
        location: service.location,
        client: service.client,
        service_type: service.service_type,
      })
      return
    }

    try {
      const response = await fetch("/api/services/start-execution", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scheduled_service_id: service.id,
          technician_id: technicianId,
          start_latitude: lat,
          start_longitude: lng,
          gps_accuracy: acc,
          started_at_device: new Date().toISOString(),
        }),
      })

      const data = await response.json()

      if (data.success) {
        setExecutionId(data.execution_id)
        setCurrentStep("service_picker")

        // Clean up temp UUID mapping if it existed from offline start
        const { removeTempExecutionId } = await import("@/lib/offline-db")
        await removeTempExecutionId(service.id)

        await fetch("/api/services/update-status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            service_id: service.id,
            status: "in_progress",
          }),
        })
      } else {
        setStartError(data.error || "Error al iniciar el servicio. Intenta de nuevo.")
      }
    } catch (error) {
      console.error("Error starting service:", error)
      setStartError("Error de conexión al iniciar el servicio. Verifica tu red e intenta de nuevo.")
    }
  }

  async function handleDeviceInspected(deviceId: string, materials: Partial<AccumulatedMaterials>, formData: Record<string, unknown>) {
    setInspectedDevices((prev) => new Set(prev).add(deviceId))
    setInspectionSavedData((prev) => ({ ...prev, [deviceId]: formData }))

    // Propagate materials to parent accumulated state
    setAccumulatedMaterials((prev) => ({
      adhesive_plates: prev.adhesive_plates + (materials.adhesive_plates || 0),
      cv_plates: prev.cv_plates + (materials.cv_plates || 0),
      uv_tubes: prev.uv_tubes + (materials.uv_tubes || 0),
      total_bait_grams: prev.total_bait_grams + (materials.total_bait_grams || 0),
      units_by_type: {
        ...prev.units_by_type,
        ...Object.fromEntries(
          Object.entries(materials.units_by_type || {}).map(([k, v]) => [
            k,
            (prev.units_by_type[k] ?? 0) + v,
          ])
        ),
      },
    }))
  }

  // ── helpers ──────────────────────────────────────────────────
  const isAreaCategory = (cat: string, serviceName?: string) => {
    const c = (cat || "").toLowerCase()
    if (c.includes("higieniz") || c.includes("sanitiz")) return true
    if (c.includes("desinsectacion_quimica") || c.includes("desinsectación_química")) return true
    if (c.includes("desinsect")) {
      const n = (serviceName || "").toLowerCase()
      if (n.includes("quimica") || n.includes("química") || n.includes("control de")
        || n.includes("fumigación") || n.includes("fumigacion")
        || n.includes("área") || n.includes("area")) return true
    }
    return false
  }

  const categorySteps: CategoryStep[] = useMemo(() => {
    const steps: CategoryStep[] = []
    const seenCategories = new Set<string>()
    const catTypes = allCategoryTypes && allCategoryTypes.length > 0
      ? allCategoryTypes
      : service.service_type?.category
        ? [{ id: "primary", name: service.service_type.name, category: service.service_type.category }]
        : []

    for (const st of catTypes) {
      const catKey = (st.category || "").toLowerCase()
      if (!catKey || seenCategories.has(catKey)) continue
      seenCategories.add(catKey)

      const isArea = isAreaCategory(catKey, st.name)
      const deviceCount = isArea
        ? 0
        : devices.filter((d) => {
            if (d.is_virtual) return false
            const dc = (d.device_type?.service_category || "").toLowerCase()
            return dc === catKey || (catKey.includes("desrat") && dc.includes("desrat")) || (catKey.includes("desinsect") && dc.includes("desinsect"))
          }).length

      steps.push({
        id: st.id,
        name: st.name,
        category: st.category,
        type: isArea ? "area" : "device",
        deviceCount,
        completed: completedCategories.has(st.id),
      })
    }
    return steps
  }, [allCategoryTypes, service.service_type, devices, completedCategories])

  function getDevicesForCategory(catKey: string) {
    return devices.filter((d) => {
      if (d.is_virtual) return false
      const dc = (d.device_type?.service_category || "").toLowerCase()
      if (catKey.includes("quimica") || catKey.includes("química") || catKey.includes("higieniz") || catKey.includes("sanitiz")) {
        return dc === catKey
      }
      if (catKey.includes("desinsect")) {
        return dc.includes("desinsect") && !d.is_virtual
      }
      return dc === catKey || (catKey.includes("desrat") && dc.includes("desrat"))
    })
  }

  // ── Auto-redirect to summary when all categories are done (once only) ──
  useEffect(() => {
    if (currentStep !== "service_picker") return
    if (hasAutoRedirectedRef.current) return
    const allDone = categorySteps.every((s) => s.completed)
    if (allDone && categorySteps.length > 0) {
      hasAutoRedirectedRef.current = true
      const timer = setTimeout(() => setCurrentStep("summary"), 300)
      return () => clearTimeout(timer)
    }
  }, [currentStep, categorySteps])

  // ── Auto-complete empty categories and return to picker ──────────────────
  useEffect(() => {
    if (currentStep !== "inspecting") return
    const stepCat = categorySteps.find((s) => s.id === selectedCategoryId)
    const catKey = (stepCat?.category || "").toLowerCase()
    const catDevices = getDevicesForCategory(catKey)
    if (catDevices.length === 0 || !stepCat) {
      if (selectedCategoryId) {
        setCompletedCategories((prev) => new Set([...prev, selectedCategoryId]))
      }
      setCurrentStep("service_picker")
    }
  }, [currentStep, selectedCategoryId, categorySteps])

  // ── Early returns (all hooks above — safe to return now) ─────
  if (currentStep === "completed") {
    return (
      <div className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-2xl mx-auto">
          <Card className="border-0 shadow-lg">
            <CardContent className="p-8 text-center">
              <CheckCircle2 className="h-16 w-16 text-green-600 mx-auto mb-4" />
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Servicio Completado</h2>
              <p className="text-gray-600 mb-6">
                {hasDeparted
                  ? "Reporte enviado y salida registrada. El cliente ya fue notificado."
                  : "Reporte enviado a administración. Falta un último paso."}
              </p>

              {!hasDeparted && (
                <>
                  <Button
                    onClick={handleMarkDeparture}
                    disabled={markingDeparture}
                    className="w-full mb-3 bg-[#1b263b] hover:bg-[#141b2b]"
                  >
                    {markingDeparture ? "Registrando salida..." : "Marcar que ya salí del cliente"}
                  </Button>
                  {departureError && (
                    <p className="text-sm text-red-600 mb-3">{departureError}</p>
                  )}
                  <p className="text-xs text-gray-500 mb-4">
                    Presiona esto recién cuando te hayas retirado de la sede — con esto se calcula la
                    duración real de la visita y se le avisa al cliente que el servicio terminó.
                  </p>
                </>
              )}

              <Button
                onClick={() => router.push("/tecnico")}
                variant={hasDeparted ? "default" : "outline"}
                className="w-full"
              >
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
        completedCategoryIds={completedCategories}
        completedAreaData={completedAreaData}
        areaServiceZones={areaServiceZones}
        categorySteps={categorySteps}
        onComplete={() => {
          // Antes redirigia de inmediato al dashboard, asi que esta pantalla
          // de confirmacion (con el boton de marcar salida) nunca se
          // alcanzaba a ver.
          setCurrentStep("completed")
        }}
        onBackToInspection={() => setCurrentStep("service_picker")}
      />
    )
  }

  // ── service_picker step ──────────────────────────────────────
  if (currentStep === "service_picker") {
    const allDone = categorySteps.every((s) => s.completed)

    return (
      <div className="min-h-screen bg-gray-50 pb-6">
        <div className="bg-[#1b263b] text-white p-6 mb-6">
          <div className="max-w-4xl mx-auto">
            <h1 className="text-xl font-bold mb-1">{service.client?.client_name}</h1>
            <p className="text-white/70">{service.location?.location_name}</p>
          </div>
        </div>
        <div className="max-w-4xl mx-auto px-4 space-y-4">
          <Card className="border-0 shadow-md">
            <CardHeader>
              <CardTitle>Selecciona el servicio a realizar</CardTitle>
              <CardDescription>
                {completedCategories.size} de {categorySteps.length} completados
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {categorySteps.map((step) => (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => {
                    setSelectedCategoryId(step.id)
                    if (step.type === "area") {
                      setCurrentStep("area_form")
                    } else {
                      setCurrentStep("inspecting")
                    }
                  }}
                  className={`w-full flex items-center gap-4 p-4 rounded-xl border-2 text-left transition-all ${
                    step.completed
                      ? "border-green-300 bg-green-50/50"
                      : "border-gray-200 hover:border-blue-300 hover:bg-blue-50/50"
                  }`}
                >
                  <div className={`flex-shrink-0 h-10 w-10 rounded-full flex items-center justify-center text-sm font-bold ${
                    step.completed ? "bg-green-500 text-white" : "bg-blue-600 text-white"
                  }`}>
                    {step.completed ? <CheckCircle2 className="h-5 w-5" /> : (step.deviceCount || "A")}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm">
                      {SERVICE_CATEGORY_LABELS[step.category?.toLowerCase()] || step.name}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {step.type === "device" ? `${step.deviceCount} dispositivos` : "Formulario de área"}
                    </p>
                  </div>
                  {step.completed && (
                    <Badge className="bg-green-100 text-green-700 border-green-200">Completado</Badge>
                  )}
                </button>
              ))}
            </CardContent>
            <div className="px-6 pb-6 space-y-3">
              {!allDone && completedCategories.size > 0 && (
                <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-center">
                  Hay {categorySteps.length - completedCategories.size} categoría{categorySteps.length - completedCategories.size !== 1 ? "s" : ""} pendiente{categorySteps.length - completedCategories.size !== 1 ? "s" : ""}. Se registrará como "No realizado".
                </p>
              )}
              <Button
                size="lg"
                className="w-full bg-[#2c3e50] hover:bg-[#1e293b] text-white font-semibold"
                onClick={() => setCurrentStep("summary")}
                disabled={completedCategories.size === 0}
              >
                <ArrowRight className="h-5 w-5 mr-2" />
                {allDone ? "Continuar al resumen" : "Ir al resumen"}
              </Button>
            </div>
          </Card>
        </div>
      </div>
    )
  }

  // ── inspecting step (for a single selected category) ────────
  if (currentStep === "inspecting") {
    const stepCat = categorySteps.find((s) => s.id === selectedCategoryId)
    const catKey = (stepCat?.category || "").toLowerCase()
    const catDevices = getDevicesForCategory(catKey)

    if (catDevices.length === 0 || !stepCat) {
      return null
    }

    return (
      <DeviceInspectionStep
        executionId={executionId!}
        devices={catDevices}
        availableProducts={availableProducts}
        onDeviceInspected={handleDeviceInspected}
        onComplete={(materials, savedData, inspectedIds) => {
          setAccumulatedMaterials(materials)
          setInspectionSavedData(savedData)
          setInspectedDevices(inspectedIds)
          setCompletedCategories((prev) => {
            const next = new Set(prev)
            if (selectedCategoryId) next.add(selectedCategoryId)
            return next
          })
          setCurrentStep("service_picker")
        }}
        onBack={() => setCurrentStep("service_picker")}
        locationCoords={gpsCoords}
        initialSavedData={inspectionSavedData}
        initialInspectedIds={inspectedDevices}
        initialAccumulated={accumulatedMaterials}
      />
    )
  }

  // ── area form step (for a single selected category) ─────────
  if (currentStep === "area_form") {
    const stepCat = categorySteps.find((s) => s.id === selectedCategoryId)

    return (
      <div className="min-h-screen bg-gray-50 pb-6">
        <div className="bg-[#1b263b] text-white p-6 mb-6">
          <div className="max-w-4xl mx-auto">
            <button
              type="button"
              onClick={() => setCurrentStep("service_picker")}
              className="flex items-center gap-1.5 text-white/70 hover:text-white text-sm mb-4 -ml-0.5 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              Volver
            </button>
            <h1 className="text-xl font-bold mb-1">{service.client?.client_name}</h1>
            <p className="text-white/70">{service.location?.location_name}</p>
            <div className="flex items-center gap-2 mt-2">
              <span className="bg-white/15 text-white text-xs px-2 py-0.5 rounded-full">
                {SERVICE_CATEGORY_LABELS[(stepCat?.category || "").toLowerCase()] || stepCat?.name || service.service_type?.name}
              </span>
            </div>
          </div>
        </div>
        <div className="max-w-4xl mx-auto px-4">
          <Suspense fallback={<div className="animate-pulse bg-gray-200 h-64 rounded-lg" />}>
            <AreaServiceForm
              key={stepCat?.id || "area"}
              executionId={executionId!}
              serviceTypeId={stepCat?.id || ""}
              serviceTypeCategory={stepCat?.category || ""}
              serviceTypeName={stepCat?.name || ""}
              onBack={() => setCurrentStep("service_picker")}
              onComplete={(formData) => {
                if (selectedCategoryId) {
                  setCompletedAreaData((prev) => ({ ...prev, [selectedCategoryId]: formData }))
                }
                setCompletedCategories((prev) => {
                  const next = new Set(prev)
                  if (selectedCategoryId) next.add(selectedCategoryId)
                  return next
                })
                setCurrentStep("service_picker")
              }}
            />
          </Suspense>
        </div>
      </div>
    )
  }

  // ── START screen ─────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gray-50 pb-6">
      <div className="bg-[#1b263b] text-white p-6 mb-6">
        <div className="max-w-4xl mx-auto">
          <button
            type="button"
            onClick={() => router.back()}
            className="flex items-center gap-1.5 text-white/70 hover:text-white text-sm mb-4 -ml-0.5 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver
          </button>
          <h1 className="text-2xl font-bold mb-2">{service.client.client_name}</h1>
          <p className="text-blue-100">{service.location.location_name}</p>
          <div className="flex items-center gap-2 mt-3 flex-wrap">
            {categorySteps.map((st) => (
              <Badge key={st.id} className="bg-white/15 text-white border-white/20">
                {SERVICE_CATEGORY_LABELS[st.category?.toLowerCase()] || st.name}
              </Badge>
            ))}
            <Badge className="bg-white/15 text-white border-white/20">
              <Clock className="h-3 w-3 mr-1" />
              {service.scheduled_time || "No especificada"}
            </Badge>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 space-y-4">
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
            {service.location.latitude && service.location.longitude && (
              <Button
                variant="outline"
                className="w-full bg-transparent"
                onClick={() => {
                  const url = `https://www.google.com/maps/dir/?api=1&destination=${service.location.latitude},${service.location.longitude}`
                  window.open(url, "_blank")
                }}
              >
                <MapPin className="h-4 w-4 mr-2" />
                Abrir en Google Maps
              </Button>
            )}
          </CardContent>
        </Card>

        <Card className="border-0 shadow-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PlayCircle className="h-5 w-5" />
              Iniciar Servicio
            </CardTitle>
            <CardDescription>Al iniciar se registrará tu ubicación y hora automáticamente</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {gpsWarning && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription className="text-sm">{gpsWarning}</AlertDescription>
              </Alert>
            )}
            {startError && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription className="text-sm">{startError}</AlertDescription>
              </Alert>
            )}
            <Button onClick={handleStartService} disabled={isLoadingGPS} className="w-full bg-[#1b263b] hover:bg-[#1e293b] text-white" size="lg">
              {isLoadingGPS ? (
                <>
                  <div className="h-5 w-5 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" />
                  {gpsMessage || "Iniciando..."}
                </>
              ) : (
                <>
                  <PlayCircle className="h-5 w-5 mr-2" />
                  Iniciar Servicio
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
