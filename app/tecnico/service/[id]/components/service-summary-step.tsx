"use client"

import { useState, useRef } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { CheckCircle2, AlertCircle, FileText, Package, ArrowLeft, Pen, Trash2, User, WifiOff } from "lucide-react"
import type { GPSCoordinates } from "@/lib/gps-validation"
import type { AccumulatedMaterials } from "@/types/service-execution"
import { generateServiceCertificate } from "@/lib/generate-certificate"
import { queueOperation, saveDraftCompletion, saveDraftProductUsage } from "@/lib/offline-db"

interface ServiceSummaryStepProps {
  serviceId: string
  executionId: string
  service: any
  devices: any[]
  inspectedDevices: Set<string>
  inspectionSavedData: Record<string, Record<string, unknown>>
  accumulatedMaterials: AccumulatedMaterials
  availableProducts: any[]
  location: GPSCoordinates | null
  onComplete: () => void
  onBackToInspection: () => void
}

interface ProductAssignment {
  material_type: "bait" | "unit" | "plate" | "tube"
  device_type_name: string
  total_quantity: number
  unit: string
  product_id: string | null
  // For split bait
  split: boolean
  product_id_2: string | null
  quantity_2: number
}

export function ServiceSummaryStep({
  serviceId,
  executionId,
  service,
  devices,
  inspectedDevices,
  inspectionSavedData,
  accumulatedMaterials,
  availableProducts,
  location,
  onComplete,
  onBackToInspection,
}: ServiceSummaryStepProps) {
  // Auto-generate initial observations from inspected service types
  const autoObservations = (() => {
    // Collect unique service categories/types that were inspected
    const inspectedTypeNames = new Set<string>()
    for (const deviceId of Array.from(inspectedDevices)) {
      const device = devices.find((d) => d.id === deviceId)
      const typeName = device?.device_type?.service_category
        || device?.device_types?.service_category
        || device?.device_type?.name
        || device?.device_types?.name
        || null
      if (typeName) inspectedTypeNames.add(typeName.toLowerCase())
    }

    const parts: string[] = []
    // Map service category to a human-readable label
    const catLabel: Record<string, string> = {
      desratizacion: "desratización",
      desratización: "desratización",
      higienizado: "higienizado",
      fumigacion: "fumigación",
      fumigación: "fumigación",
      desinsectacion: "desinsectación",
      desinsectación: "desinsectación",
      sanitizacion: "sanitización",
      sanitización: "sanitización",
    }

    const labels = Array.from(inspectedTypeNames).map(
      (t) => catLabel[t] ?? t
    )

    const locationName = service?.location?.location_name || ""
    if (labels.length > 0) {
      const locText = locationName ? ` en ${locationName}` : ""
      parts.push(`Se realiza${locText} ${labels.join(" y ")}.`)
    }

    // If zero inspections, fall back to service type from contract
    if (parts.length === 0) {
      const contractType = service?.service_type?.name ?? service?.service_types?.name ?? ""
      if (contractType) parts.push(`Se realiza ${contractType.toLowerCase()}.`)
    }

    return parts.join(" ")
  })()

  const [selectedRecs, setSelectedRecs] = useState<Set<string>>(new Set())
  const [observations, setObservations] = useState(autoObservations)

  const RECOMMENDATION_PRESETS = [
    "No bloquear estaciones",
    "Sellar puntos de ingreso",
    "Revisar estaciones periódicamente",
    "Mantener áreas sin residuos",
    "Almacenar alimentos en recipientes herméticos",
    "Programar visita de seguimiento",
  ]

  function toggleRec(rec: string) {
    setSelectedRecs((prev) => {
      const next = new Set(prev)
      if (next.has(rec)) next.delete(rec)
      else next.add(rec)
      return next
    })
  }

  // Keep recommendations textarea in sync with chips + free text
  const chipText = Array.from(selectedRecs).join(". ") + (selectedRecs.size > 0 ? ". " : "")
  const [freeRec, setFreeRec] = useState("")
  const combinedRecs = chipText + freeRec
  const [isCompleting, setIsCompleting] = useState(false)

  // Client representative data — pre-filled from service client record
  const [clientName, setClientName] = useState(
    service?.client?.contact_person || service?.client?.client_name || ""
  )
  const [clientRut, setClientRut] = useState(service?.client?.client_rut || "")
  const [clientEmail, setClientEmail] = useState(service?.client?.contact_email || "")

  // Signature canvas
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [isDrawing, setIsDrawing] = useState(false)
  const [hasSignature, setHasSignature] = useState(false)
  const lastPos = useRef<{ x: number; y: number } | null>(null)

  const getCanvasPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return { x: 0, y: 0 }
    const rect = canvas.getBoundingClientRect()
    return {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    }
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.setPointerCapture(e.pointerId)
    setIsDrawing(true)
    lastPos.current = getCanvasPos(e)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !canvasRef.current || !lastPos.current) return
    const ctx = canvasRef.current.getContext("2d")
    if (!ctx) return
    const pos = getCanvasPos(e)
    ctx.beginPath()
    ctx.moveTo(lastPos.current.x, lastPos.current.y)
    ctx.lineTo(pos.x, pos.y)
    ctx.strokeStyle = "#1a1a1a"
    ctx.lineWidth = 2
    ctx.lineCap = "round"
    ctx.stroke()
    lastPos.current = pos
    setHasSignature(true)
  }

  const handlePointerUp = () => {
    setIsDrawing(false)
    lastPos.current = null
  }

  const clearSignature = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    setHasSignature(false)
  }

  const getSignatureDataUrl = (): string | null => {
    if (!hasSignature || !canvasRef.current) return null
    return canvasRef.current.toDataURL("image/png")
  }

  // Product assignments: one per material type + device type
  const [assignments, setAssignments] = useState<ProductAssignment[]>(() => {
    const initial: ProductAssignment[] = []

    // Units by type
    Object.entries(accumulatedMaterials.units_by_type).forEach(([deviceTypeName, count]) => {
      if (count > 0) {
        initial.push({
          material_type: "unit",
          device_type_name: deviceTypeName,
          total_quantity: count,
          unit: "u",
          product_id: null,
          split: false,
          product_id_2: null,
          quantity_2: 0,
        })
      }
    })

    // Bait
    if (accumulatedMaterials.total_bait_grams > 0) {
      initial.push({
        material_type: "bait",
        device_type_name: "Cebo",
        total_quantity: accumulatedMaterials.total_bait_grams,
        unit: "gr",
        product_id: null,
        split: false,
        product_id_2: null,
        quantity_2: 0,
      })
    }

    // Plates
    if (accumulatedMaterials.adhesive_plates > 0) {
      initial.push({
        material_type: "plate",
        device_type_name: "Lámina adhesiva",
        total_quantity: accumulatedMaterials.adhesive_plates,
        unit: "u",
        product_id: null,
        split: false,
        product_id_2: null,
        quantity_2: 0,
      })
    }

    // Tubes
    if (accumulatedMaterials.uv_tubes > 0) {
      initial.push({
        material_type: "tube",
        device_type_name: "Tubo UV",
        total_quantity: accumulatedMaterials.uv_tubes,
        unit: "u",
        product_id: null,
        split: false,
        product_id_2: null,
        quantity_2: 0,
      })
    }

    return initial
  })

  const inspectedCount = inspectedDevices.size
  const totalDevices = devices.length
  const allInspected = inspectedCount === totalDevices

  // Product assignment is optional — the technician may have no stock yet.
  // We still show the selectors but don't block completion.
  const allAssigned = true

  function updateAssignment(index: number, updates: Partial<ProductAssignment>) {
    setAssignments((prev) =>
      prev.map((a, i) => (i === index ? { ...a, ...updates } : a))
    )
  }

  async function handleCompleteService() {
    if (!allAssigned) return

    setIsCompleting(true)
    const isOffline = !navigator.onLine

    try {
      // 1. Save product usage records
      let productIndex = 0
      for (const a of assignments) {
        const saveProduct = async (productId: string, quantity: number) => {
          const payload = {
            execution_id: executionId,
            product_id: productId,
            quantity,
            unit: a.unit,
            material_type: a.material_type,
            device_type_name: a.device_type_name,
          }
          if (isOffline) {
            await saveDraftProductUsage(executionId, productIndex, {
              executionId,
              productId,
              quantity,
              unit: a.unit,
              materialType: a.material_type,
              deviceTypeName: a.device_type_name,
            })
            await queueOperation("product-usage", "/api/services/add-product-usage", payload)
          } else {
            await fetch("/api/services/add-product-usage", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
            })
          }
          productIndex++
        }

        if (a.split && a.product_id_2 && a.quantity_2) {
          const qty1 = a.total_quantity - a.quantity_2
          if (qty1 > 0 && a.product_id) await saveProduct(a.product_id, qty1)
          if (a.quantity_2 > 0) await saveProduct(a.product_id_2, a.quantity_2)
        } else if (a.product_id) {
          await saveProduct(a.product_id, a.total_quantity)
        }
      }

      // 2. Generate a certificate number: VP-YYYYMMDD-XXXX
      const now = new Date()
      const dateStr = now.toLocaleDateString("es-CL")
      const timeStr = now.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })
      const dateCompact = now.toISOString().slice(0, 10).replace(/-/g, "")
      const certNumber = `VP-${dateCompact}-${serviceId.slice(0, 4).toUpperCase()}`

      // 3. Save execution summary
      const signatureDataUrl = getSignatureDataUrl()
      const completionPayload = {
        execution_id: executionId,
        service_id: serviceId,
        recommendations: combinedRecs || null,
        observations: observations || null,
        end_latitude: location?.latitude,
        end_longitude: location?.longitude,
        client_name_signed: clientName || null,
        client_rut: clientRut || null,
        certificate_number: certNumber,
        certificate_sent_to: clientEmail || null,
        client_signature_url: signatureDataUrl,
      }

      if (isOffline) {
        await saveDraftCompletion({
          executionId,
          serviceId,
          recommendations: combinedRecs || null,
          observations: observations || null,
          endLatitude: location?.latitude ?? null,
          endLongitude: location?.longitude ?? null,
          clientNameSigned: clientName || null,
          clientRut: clientRut || null,
          certificateNumber: certNumber,
          certificateSentTo: clientEmail || null,
          clientSignatureUrl: signatureDataUrl,
        })
        await queueOperation("complete-execution", "/api/services/complete-execution", completionPayload)
        await queueOperation("update-status", "/api/services/update-status", {
          service_id: serviceId,
          status: "pending_validation",
        })
      } else {
        const response = await fetch("/api/services/complete-execution", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(completionPayload),
        })
        if (!response.ok) {
          console.error("Error completing execution:", response.statusText)
        }
      }

      // Generate certificate locally (works offline)
      const deviceRows = devices.map((d, i) => {
        const saved = inspectionSavedData[d.id] ?? {}
        const typeName = d.device_type?.name ?? `Dispositivo`
        return {
          number: d.device_number ?? i + 1,
          typeName,
          inspected: inspectedDevices.has(d.id),
          conservationState: saved["estado_conservacion"] as string | undefined,
          hasActivity: saved["presenta_actividad"] != null ? Boolean(saved["presenta_actividad"]) : undefined,
          baitConsumed: saved["consumo_cebo"] != null ? `${saved["consumo_cebo"]}` : undefined,
          baitReplenished: saved["repone_cebo"] != null ? Boolean(saved["repone_cebo"]) : undefined,
          captured: saved["animal_capturado"] != null ? Boolean(saved["animal_capturado"]) : undefined,
          capturedSpecies: saved["especie_capturada"] as string | undefined,
          capturedCount: saved["cantidad_capturada"] != null ? Number(saved["cantidad_capturada"]) : undefined,
          observations: saved["observaciones"] as string | undefined,
        }
      })

      const materials = assignments
        .filter((a) => a.total_quantity > 0)
        .map((a) => ({
          name: a.device_type_name,
          quantity: a.total_quantity,
          unit: a.unit,
        }))

      generateServiceCertificate({
        serviceNumber: certNumber,
        serviceDate: dateStr,
        serviceType: service?.service_type?.name ?? "Servicio de Control de Plagas",
        clientName: service?.client?.client_name ?? "",
        locationName: service?.location?.location_name ?? "",
        locationAddress: service?.location?.address ?? "",
        technicianName: service?.technician?.full_name ?? service?.technician_name ?? "",
        devices: deviceRows,
        materials,
        observations,
        recommendations: combinedRecs,
        clientRepName: clientName,
        clientRepRut: clientRut,
        clientRepEmail: clientEmail,
        signatureDataUrl,
        completedAt: `${dateStr} ${timeStr}`,
      })

      onComplete()
    } catch (error) {
      console.error("[v0] Error completing service:", error)
    } finally {
      setIsCompleting(false)
    }
  }

  return (
    <div className="min-h-screen bg-background pb-8">
      {/* Header */}
      <div className="bg-[#2d6a4f] text-white px-4 pt-5 pb-4">
        <div className="max-w-xl mx-auto">
          <button
            type="button"
            onClick={onBackToInspection}
            className="flex items-center gap-1.5 text-white/80 hover:text-white text-sm mb-3 -ml-0.5 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver a unidades
          </button>
          <h1 className="text-xl font-bold mb-1">Resumen del Servicio</h1>
          <p className="text-sm text-white/80">Confirma los materiales y finaliza</p>
        </div>
      </div>

      <div className="max-w-xl mx-auto px-4 mt-5 space-y-5">
        {!navigator.onLine && (
          <Alert className="border-amber-200 bg-amber-50">
            <WifiOff className="h-4 w-4 text-amber-600" />
            <AlertDescription className="text-amber-800 text-sm">
              Sin conexión — los datos se guardaron localmente y se sincronizarán cuando vuelva la señal.
            </AlertDescription>
          </Alert>
        )}

        {/* Devices Summary */}
        <Card className="border shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Unidades Inspeccionadas</CardTitle>
          </CardHeader>
          <CardContent>
            {allInspected ? (
              <Alert className="border-green-200 bg-green-50">
                <CheckCircle2 className="h-4 w-4 text-green-600" />
                <AlertDescription className="text-green-800 text-sm">
                  <span className="font-medium">Todas las unidades fueron inspeccionadas</span>
                  <span className="block text-xs mt-0.5">
                    {inspectedCount} de {totalDevices} unidades
                  </span>
                </AlertDescription>
              </Alert>
            ) : (
              <Alert className="border-amber-200 bg-amber-50">
                <AlertCircle className="h-4 w-4 text-amber-600" />
                <AlertDescription className="text-amber-800 text-sm">
                  <span className="font-medium">Hay unidades sin inspeccionar</span>
                  <span className="block text-xs mt-0.5">
                    {inspectedCount} de {totalDevices} unidades inspeccionadas — puedes continuar igual
                  </span>
                  <button
                    type="button"
                    onClick={onBackToInspection}
                    className="mt-1.5 text-xs font-semibold underline underline-offset-2 text-amber-800 hover:text-amber-900"
                  >
                    Volver a completar unidades
                  </button>
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>

        {/* Materials Used */}
        {assignments.length > 0 && (
          <Card className="border shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Package className="h-4 w-4" />
                Materiales Usados
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                Cantidades calculadas automáticamente desde las inspecciones
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              {assignments.map((assignment, idx) => (
                <div key={idx} className="border rounded-lg p-3 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold">{assignment.device_type_name}</p>
                      <p className="text-sm font-bold text-[#2d6a4f]">
                        {assignment.total_quantity} {assignment.unit}
                        {assignment.material_type === "bait" && (
                          <span className="ml-1 font-normal text-xs text-muted-foreground">
                            (acumulado desde unidades inspeccionadas)
                          </span>
                        )}
                      </p>
                    </div>
                    <Badge variant="secondary" className="text-xs capitalize">
                      {assignment.material_type === "bait" ? "cebo" : assignment.material_type === "unit" ? "unidad" : assignment.material_type}
                    </Badge>
                  </div>

                  {availableProducts.length > 0 ? (
                    <>
                      <div className="space-y-2">
                        <p className="text-xs font-medium text-muted-foreground">
                          {assignment.split ? "Producto 1 (opcional)" : "Producto (opcional)"}
                        </p>
                        <Select
                          value={assignment.product_id ?? ""}
                          onValueChange={(val) => updateAssignment(idx, { product_id: val })}
                        >
                          <SelectTrigger className="text-sm">
                            <SelectValue placeholder="Seleccionar producto" />
                          </SelectTrigger>
                          <SelectContent>
                            {availableProducts.map((p) => (
                              <SelectItem key={p.id} value={p.id} className="text-sm">
                                {p.product?.name ?? p.name} — {p.current_stock ?? p.technician_stock} {p.product?.application_unit ?? p.application_unit}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {assignment.material_type === "bait" && !assignment.split && (
                        <button
                          type="button"
                          onClick={() => updateAssignment(idx, { split: true })}
                          className="text-xs text-[#2d6a4f] font-medium underline underline-offset-2"
                        >
                          + Dividir en 2 productos
                        </button>
                      )}

                      {assignment.split && (
                        <>
                          <div className="space-y-2">
                            <p className="text-xs font-medium text-muted-foreground">Producto 2 (opcional)</p>
                            <Select
                              value={assignment.product_id_2 ?? ""}
                              onValueChange={(val) => updateAssignment(idx, { product_id_2: val })}
                            >
                              <SelectTrigger className="text-sm">
                                <SelectValue placeholder="Seleccionar segundo producto" />
                              </SelectTrigger>
                              <SelectContent>
                                {availableProducts.map((p) => (
                                  <SelectItem key={p.id} value={p.id} className="text-sm">
                                    {p.product?.name ?? p.name} — {p.current_stock ?? p.technician_stock} {p.product?.application_unit ?? p.application_unit}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <button
                            type="button"
                            onClick={() => updateAssignment(idx, { split: false, product_id_2: null, quantity_2: 0 })}
                            className="text-xs text-red-600 font-medium underline underline-offset-2"
                          >
                            Cancelar división
                          </button>
                        </>
                      )}
                    </>
                  ) : (
                    <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1.5">
                      Sin stock en bodega — solicita productos al administrador desde la sección Stock.
                    </p>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Client Representative + Signature */}
        <Card className="border shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <User className="h-4 w-4" />
              Datos del Representante
            </CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">Persona que recibe el servicio (opcional)</p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label className="text-xs font-medium">Nombre</Label>
              <Input
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Nombre completo"
                className="text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label className="text-xs font-medium">RUT</Label>
                <Input
                  value={clientRut}
                  onChange={(e) => setClientRut(e.target.value)}
                  placeholder="12.345.678-9"
                  className="text-sm"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-medium">Correo</Label>
                <Input
                  type="email"
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  placeholder="correo@ejemplo.cl"
                  className="text-sm"
                />
              </div>
            </div>

            {/* Signature Pad */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-medium flex items-center gap-1.5">
                  <Pen className="h-3.5 w-3.5" />
                  Firma del Representante
                </Label>
                {hasSignature && (
                  <button
                    type="button"
                    onClick={clearSignature}
                    className="flex items-center gap-1 text-xs text-red-500 hover:text-red-700"
                  >
                    <Trash2 className="h-3 w-3" />
                    Borrar
                  </button>
                )}
              </div>
              <div className="border-2 border-dashed border-muted rounded-lg overflow-hidden bg-white touch-none">
                <canvas
                  ref={canvasRef}
                  width={800}
                  height={300}
                  className="w-full h-[200px] cursor-crosshair"
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerLeave={handlePointerUp}
                />
              </div>
              {!hasSignature && (
                <p className="text-xs text-muted-foreground text-center">
                  Dibuja la firma con el dedo o cursor
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Observations */}
        <Card className="border shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Observaciones y Recomendaciones</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-medium">Observaciones del Servicio</label>
              <Textarea
                value={observations}
                onChange={(e) => setObservations(e.target.value)}
                placeholder="Describe el trabajo realizado, condiciones encontradas, etc."
                rows={3}
                className="text-sm"
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium">Recomendaciones para el Cliente</label>
              <div className="flex flex-wrap gap-2">
                {RECOMMENDATION_PRESETS.map((rec) => (
                  <button
                    key={rec}
                    type="button"
                    onClick={() => toggleRec(rec)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                      selectedRecs.has(rec)
                        ? "bg-[#2d6a4f] text-white border-[#2d6a4f]"
                        : "bg-transparent text-foreground border-border hover:border-[#2d6a4f]/60"
                    }`}
                  >
                    {rec}
                  </button>
                ))}
              </div>
              <Textarea
                value={freeRec}
                onChange={(e) => setFreeRec(e.target.value)}
                placeholder="Escribe recomendaciones adicionales..."
                rows={2}
                className="text-sm mt-2"
              />
              {combinedRecs && (
                <p className="text-xs text-muted-foreground bg-muted/50 rounded px-2 py-1.5">
                  <span className="font-medium">Vista previa: </span>{combinedRecs}
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        <Button
          onClick={handleCompleteService}
          disabled={!allAssigned || isCompleting}
          className="w-full bg-[#2d6a4f] hover:bg-[#1b4332] text-white font-semibold"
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
