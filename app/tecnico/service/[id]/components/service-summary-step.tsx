"use client"

import { useState, useRef, useMemo } from "react"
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
import { CheckCircle2, AlertCircle, FileText, Package, ArrowLeft, Pen, Trash2, User, WifiOff, Camera, X, MapPin } from "lucide-react"
import type { AccumulatedMaterials } from "@/types/service-execution"
import { generateServiceCertificate } from "@/lib/generate-certificate"
import { queueOperation, saveDraftCompletion, saveDraftProductUsage } from "@/lib/offline-db"
import { SERVICE_CATEGORY_LABELS } from "@/lib/service-categories"

interface ServiceSummaryStepProps {
  serviceId: string
  executionId: string
  service: any
  devices: any[]
  inspectedDevices: Set<string>
  inspectionSavedData: Record<string, Record<string, unknown>>
  accumulatedMaterials: AccumulatedMaterials
  availableProducts: any[]
  onComplete: () => void
  onBackToInspection: () => void
  // New: data from area form steps
  completedAreaData?: Record<string, Record<string, unknown>>
  completedCategoryIds?: Set<string>
}

interface ProductAssignment {
  material_type: "bait" | "unit" | "plate" | "tube" | "chemical"
  device_type_name: string
  service_category: string
  total_quantity: number
  unit: string
  product_id: string | null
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
  onComplete,
  onBackToInspection,
  completedAreaData = {},
  completedCategoryIds = new Set(),
}: ServiceSummaryStepProps) {
  // ── Auto-generate work description ──
  const autoWorkDescription = useMemo(() => {
    const parts: string[] = []
    const locationName = service?.location?.location_name || ""

    // Group devices by service category
    const byCategory: Record<string, { devices: any[]; behaviors: string[] }> = {}
    for (const deviceId of Array.from(inspectedDevices)) {
      const device = devices.find((d) => d.id === deviceId)
      if (!device) continue
      const cat = device.device_type?.service_category || "general"
      if (!byCategory[cat]) byCategory[cat] = { devices: [], behaviors: [] }
      byCategory[cat].devices.push(device)

      const saved = inspectionSavedData[deviceId] || {}
      // Extract behavior from saved data
      if (saved["presenta_actividad"] === true) {
        const consumption = saved["porcentaje_consumo"] || saved["consumo_cebo"]
        if (consumption) byCategory[cat].behaviors.push(`consumo de cebo ${consumption}`)
      }
      if (saved["repone_cebo"] === true) byCategory[cat].behaviors.push("reposición de cebo")
      if (saved["captura_roedores"] === true || saved["animal_capturado"] === true) {
        byCategory[cat].behaviors.push("captura exitosa")
      }
      if (saved["unidad_presente"] === false) byCategory[cat].behaviors.push("unidad ausente")
    }

    // Build description per category
    const catLabels: Record<string, string> = {
      desratizacion: "desratización",
      desratización: "desratización",
      desinsectacion: "desinsectación",
      desinsectación: "desinsectación",
      desinsectacion_quimica: "desinsectación química",
      higienizacion: "higienización",
      higienizado: "higienización",
      sanitizacion: "sanitización",
      sanitización: "sanitización",
    }

    for (const [cat, data] of Object.entries(byCategory)) {
      const label = catLabels[cat] || cat
      const count = data.devices.length
      const behaviorText = data.behaviors.length > 0 ? ` por ${data.behaviors.join(", ")}` : ""
      const locText = locationName ? ` en ${locationName}` : ""
      parts.push(`Se realiza ${label}${locText} (${count} ${count === 1 ? "unidad" : "unidades"})${behaviorText}.`)
    }

    // Add area services from completedCategoryIds (virtual devices)
    // These are detected from the service picker flow
    const areaCategories = ["desinsectacion_quimica", "higienizacion", "sanitizacion"]
    for (const catId of Array.from(completedCategoryIds)) {
      if (catId.startsWith("virtual_")) {
        const svcTypeId = catId.replace("virtual_", "")
        const resolvedType = (service as any)?.service_categories?.find?.((_: any) => _ === svcTypeId)
        // Area services that weren't in device inspections
        if (!Object.keys(byCategory).some((c) => c.includes(catId.split("_")[1]))) {
          const areaLabel = catLabels[catId] || catId
          const locText = locationName ? ` en ${locationName}` : ""
          parts.push(`Se realiza ${areaLabel}${locText} de inmueble.`)
        }
      }
    }

    if (parts.length === 0) {
      const contractType = service?.service_type?.name ?? ""
      if (contractType) parts.push(`Se realiza ${contractType.toLowerCase()}.`)
    }

    return parts.join(" ")
  }, [inspectedDevices, devices, inspectionSavedData, service, completedCategoryIds])

  // ── State ──
  const [workDescription, setWorkDescription] = useState(autoWorkDescription)
  const [selectedRecs, setSelectedRecs] = useState<Set<string>>(new Set())
  const [observations, setObservations] = useState("")
  const [freeRec, setFreeRec] = useState("")
  const [isCompleting, setIsCompleting] = useState(false)

  const chipText = Array.from(selectedRecs).join(". ") + (selectedRecs.size > 0 ? ". " : "")
  const combinedRecs = chipText + freeRec

  // Client data — auto-filled
  const [clientName, setClientName] = useState(
    service?.client?.contact_person || service?.client?.client_name || ""
  )
  const [clientRut, setClientRut] = useState(service?.client?.client_rut || "")
  const [clientEmail, setClientEmail] = useState(service?.client?.contact_email || "")

  // Signature
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [isDrawing, setIsDrawing] = useState(false)
  const [hasSignature, setHasSignature] = useState(false)
  const lastPos = useRef<{ x: number; y: number } | null>(null)

  // Photos
  const [photos, setPhotos] = useState<{ url: string; name: string }[]>([])
  const fileInputRef = useRef<HTMLInputElement>(null)

  const RECOMMENDATION_PRESETS = [
    "No bloquear estaciones",
    "Sellar puntos de ingreso",
    "Revisar estaciones periódicamente",
    "Mantener áreas sin residuos",
    "Almacenar alimentos en recipientes herméticos",
    "Programar visita de seguimiento",
  ]

  // ── Products ──
  const [assignments, setAssignments] = useState<ProductAssignment[]>(() => {
    const initial: ProductAssignment[] = []

    // Use pre-selected products from accumulatedMaterials.product_usages
    const productUsages = accumulatedMaterials.product_usages ?? []
    if (productUsages.length > 0) {
      // Group by product_id + material_type to aggregate quantities
      const grouped: Record<string, ProductAssignment> = {}
      for (const usage of productUsages) {
        const key = `${usage.product_id}_${usage.material_type}`
        if (grouped[key]) {
          grouped[key].total_quantity += usage.quantity
        } else {
          grouped[key] = {
            material_type: usage.material_type,
            device_type_name: usage.material_type === "bait" ? "Cebo" :
                             usage.material_type === "unit" ? "Unidad" :
                             usage.material_type === "plate" ? "Lámina adhesiva" : "Tubo UV",
            service_category: usage.material_type === "bait" || usage.material_type === "unit" ? "desratizacion" : "desinsectacion",
            total_quantity: usage.quantity,
            unit: usage.unit,
            product_id: usage.product_id,
            split: false,
            product_id_2: null,
            quantity_2: 0,
          }
        }
      }
      initial.push(...Object.values(grouped))
    } else {
      // Fallback: create assignments from aggregate counts (no product selected yet)
      if (accumulatedMaterials.total_bait_grams > 0) {
        initial.push({
          material_type: "bait",
          device_type_name: "Cebo",
          service_category: "desratizacion",
          total_quantity: accumulatedMaterials.total_bait_grams,
          unit: "gr",
          product_id: null,
          split: false,
          product_id_2: null,
          quantity_2: 0,
        })
      }

      Object.entries(accumulatedMaterials.units_by_type).forEach(([deviceTypeName, count]) => {
        if (count > 0) {
          initial.push({
            material_type: "unit",
            device_type_name: deviceTypeName,
            service_category: "desratizacion",
            total_quantity: count,
            unit: "u",
            product_id: null,
            split: false,
            product_id_2: null,
            quantity_2: 0,
          })
        }
      })

      if (accumulatedMaterials.adhesive_plates > 0) {
        initial.push({
          material_type: "plate",
          device_type_name: "Lámina adhesiva",
          service_category: "desinsectacion",
          total_quantity: accumulatedMaterials.adhesive_plates,
          unit: "u",
          product_id: null,
          split: false,
          product_id_2: null,
          quantity_2: 0,
        })
      }

      if (accumulatedMaterials.uv_tubes > 0) {
        initial.push({
          material_type: "tube",
          device_type_name: "Tubo UV",
          service_category: "desinsectacion",
          total_quantity: accumulatedMaterials.uv_tubes,
          unit: "u",
          product_id: null,
          split: false,
          product_id_2: null,
          quantity_2: 0,
        })
      }
    }

    return initial
  })

  function updateAssignment(index: number, updates: Partial<ProductAssignment>) {
    setAssignments((prev) =>
      prev.map((a, i) => (i === index ? { ...a, ...updates } : a))
    )
  }

  // Filter products by service category
  function getProductsForCategory(category: string) {
    const cat = category.toLowerCase()
    return availableProducts.filter((p) => {
      const productCategory = (p.product?.service_category || "").toLowerCase()
      // NULL service_category means product applies to all categories
      if (!productCategory) return true
      // Normalize aliases
      const normalizeCat = (c: string) => {
        if (c.includes("desrat")) return "desratizacion"
        if (c.includes("desinsect")) return "desinsectacion"
        if (c.includes("higieniz") || c.includes("higienizado")) return "higienizacion"
        if (c.includes("sanitiz") || c.includes("sanitizado")) return "sanitizacion"
        return c
      }
      const normalizedProduct = normalizeCat(productCategory)
      const normalizedRequest = normalizeCat(cat)
      return normalizedProduct === normalizedRequest
    })
  }

  // ── Signature handlers ──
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

  // ── Photo handlers ──
  const handlePhotoCapture = () => {
    fileInputRef.current?.click()
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files) return
    for (const file of Array.from(files)) {
      const reader = new FileReader()
      reader.onload = (ev) => {
        setPhotos((prev) => [...prev, {
          url: ev.target?.result as string,
          name: file.name,
        }])
      }
      reader.readAsDataURL(file)
    }
    e.target.value = ""
  }

  const removePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index))
  }

  // ── Complete service ──
  async function handleCompleteService() {
    setIsCompleting(true)
    const isOffline = !navigator.onLine

    try {
      // 1. Save product usage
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

      // 2. Generate certificate number
      const now = new Date()
      const dateStr = now.toLocaleDateString("es-CL")
      const timeStr = now.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })
      const dateCompact = now.toISOString().slice(0, 10).replace(/-/g, "")
      const certNumber = `VP-${dateCompact}-${serviceId.slice(0, 4).toUpperCase()}`

      // 3. Save completion
      const signatureDataUrl = getSignatureDataUrl()
      const completionPayload = {
        execution_id: executionId,
        service_id: serviceId,
        work_description: workDescription || null,
        recommendations: combinedRecs || null,
        observations: observations || null,
        client_name_signed: clientName || null,
        client_rut: clientRut || null,
        certificate_number: certNumber,
        certificate_sent_to: clientEmail || null,
        client_signature_url: signatureDataUrl,
        photo_urls: photos.map((p) => p.url),
      }

      if (isOffline) {
        await saveDraftCompletion({
          executionId,
          serviceId,
          workDescription: workDescription || null,
          recommendations: combinedRecs || null,
          observations: observations || null,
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

      // 4. Generate certificate locally
      const deviceRows = devices.map((d, i) => {
        const saved = inspectionSavedData[d.id] ?? {}
        return {
          number: d.device_number ?? i + 1,
          typeName: d.device_type?.name ?? "Dispositivo",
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
        observations: workDescription + (observations ? `\n\n${observations}` : ""),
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

  const totalBaitGrams = accumulatedMaterials.total_bait_grams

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
            Volver
          </button>
          <h1 className="text-xl font-bold mb-1">Resumen del Servicio</h1>
          <p className="text-sm text-white/80">Revisa, agrega productos y finaliza</p>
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

        {/* ── Trabajo Realizado ── */}
        <Card className="border shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <FileText className="h-4 w-4" />
              Trabajo Realizado
            </CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">Generado automáticamente — edita si es necesario</p>
          </CardHeader>
          <CardContent>
            <Textarea
              value={workDescription}
              onChange={(e) => setWorkDescription(e.target.value)}
              rows={4}
              className="text-sm"
            />
          </CardContent>
        </Card>

        {/* ── Materiales Usados ── */}
        {assignments.length > 0 && (
          <Card className="border shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Package className="h-4 w-4" />
                Productos Utilizados
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                {accumulatedMaterials.product_usages?.length > 0
                  ? "Productos seleccionados durante la inspección"
                  : `${totalBaitGrams > 0 ? `${totalBaitGrams} gr de cebo calculados. ` : ""}Selecciona el producto de tu bodega`}
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              {assignments.map((assignment, idx) => {
                const filteredProducts = getProductsForCategory(assignment.service_category)
                const hasPreselectedProduct = !!assignment.product_id
                const preselectedProduct = hasPreselectedProduct
                  ? availableProducts.find((p) => p.product?.id === assignment.product_id || p.id === assignment.product_id)
                  : null

                return (
                  <div key={idx} className="border rounded-lg p-3 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold">{assignment.device_type_name}</p>
                        <p className="text-sm font-bold text-[#2d6a4f]">
                          {assignment.total_quantity} {assignment.unit}
                        </p>
                      </div>
                      <Badge variant="secondary" className="text-xs">
                        {SERVICE_CATEGORY_LABELS[assignment.service_category] || assignment.service_category}
                      </Badge>
                    </div>

                    {hasPreselectedProduct ? (
                      <>
                        {/* Show pre-selected product as read-only chip */}
                        <div className="flex items-center justify-between bg-[#f0fdf4] border border-[#52b788]/30 rounded-lg px-3 py-2">
                          <div className="flex items-center gap-2">
                            <CheckCircle2 className="h-4 w-4 text-[#2d6a4f]" />
                            <span className="text-sm font-medium text-[#1b4332]">
                              {preselectedProduct?.product?.name ?? preselectedProduct?.name ?? assignment.product_id}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => updateAssignment(idx, { product_id: null })}
                            className="text-xs text-muted-foreground hover:text-foreground underline"
                          >
                            Cambiar
                          </button>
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
                              <p className="text-xs font-medium text-muted-foreground">Producto 2</p>
                              <Select
                                value={assignment.product_id_2 ?? ""}
                                onValueChange={(val) => updateAssignment(idx, { product_id_2: val })}
                              >
                                <SelectTrigger className="text-sm">
                                  <SelectValue placeholder="Seleccionar segundo producto" />
                                </SelectTrigger>
                                <SelectContent>
                                  {filteredProducts.map((p) => (
                                    <SelectItem key={p.id} value={p.id} className="text-sm">
                                      {p.product?.name ?? p.name} — {p.current_stock ?? p.technician_stock} {p.product?.application_unit ?? p.application_unit}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="space-y-2">
                              <p className="text-xs font-medium text-muted-foreground">
                                Cantidad Producto 2 (de {assignment.total_quantity} {assignment.unit})
                              </p>
                              <Input
                                type="number"
                                min={0}
                                max={assignment.total_quantity}
                                value={assignment.quantity_2}
                                onChange={(e) => updateAssignment(idx, { quantity_2: Number(e.target.value) })}
                                className="text-sm"
                              />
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
                      <>
                        {filteredProducts.length > 0 ? (
                          <>
                            <div className="space-y-2">
                              <p className="text-xs font-medium text-muted-foreground">
                                {assignment.split ? "Producto 1" : "Producto"}
                              </p>
                              <Select
                                value={assignment.product_id ?? ""}
                                onValueChange={(val) => updateAssignment(idx, { product_id: val })}
                              >
                                <SelectTrigger className="text-sm">
                                  <SelectValue placeholder="Seleccionar producto" />
                                </SelectTrigger>
                                <SelectContent>
                                  {filteredProducts.map((p) => (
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
                                  <p className="text-xs font-medium text-muted-foreground">Producto 2</p>
                                  <Select
                                    value={assignment.product_id_2 ?? ""}
                                    onValueChange={(val) => updateAssignment(idx, { product_id_2: val })}
                                  >
                                    <SelectTrigger className="text-sm">
                                      <SelectValue placeholder="Seleccionar segundo producto" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {filteredProducts.map((p) => (
                                        <SelectItem key={p.id} value={p.id} className="text-sm">
                                          {p.product?.name ?? p.name} — {p.current_stock ?? p.technician_stock} {p.product?.application_unit ?? p.application_unit}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                </div>
                                <div className="space-y-2">
                                  <p className="text-xs font-medium text-muted-foreground">
                                    Cantidad Producto 2 (de {assignment.total_quantity} {assignment.unit})
                                  </p>
                                  <Input
                                    type="number"
                                    min={0}
                                    max={assignment.total_quantity}
                                    value={assignment.quantity_2}
                                    onChange={(e) => updateAssignment(idx, { quantity_2: Number(e.target.value) })}
                                    className="text-sm"
                                  />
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
                            Sin productos disponibles para esta categoría en tu bodega.
                          </p>
                        )}
                      </>
                    )}
                  </div>
                )
              })}
            </CardContent>
          </Card>
        )}

        {/* ── Datos del Representante ── */}
        <Card className="border shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <User className="h-4 w-4" />
              Datos del Representante
            </CardTitle>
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

            {/* Signature */}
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

        {/* ── Fotos ── */}
        <Card className="border shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Camera className="h-4 w-4" />
              Fotos del Servicio
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              multiple
              className="hidden"
              onChange={handleFileChange}
            />
            {photos.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {photos.map((photo, idx) => (
                  <div key={idx} className="relative group">
                    <img
                      src={photo.url}
                      alt={photo.name}
                      className="w-full h-24 object-cover rounded-lg border"
                    />
                    <button
                      type="button"
                      onClick={() => removePhoto(idx)}
                      className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={handlePhotoCapture}
              className="w-full"
            >
              <Camera className="h-4 w-4 mr-2" />
              {photos.length > 0 ? "Agregar más fotos" : "Tomar o seleccionar foto"}
            </Button>
          </CardContent>
        </Card>

        {/* ── Observaciones y Recomendaciones ── */}
        <Card className="border shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Observaciones y Recomendaciones</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-medium">Observaciones</label>
              <Textarea
                value={observations}
                onChange={(e) => setObservations(e.target.value)}
                placeholder="Observaciones adicionales..."
                rows={2}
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
                    onClick={() => {
                      setSelectedRecs((prev) => {
                        const next = new Set(prev)
                        if (next.has(rec)) next.delete(rec); else next.add(rec)
                        return next
                      })
                    }}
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
                placeholder="Recomendaciones adicionales..."
                rows={2}
                className="text-sm mt-2"
              />
            </div>
          </CardContent>
        </Card>

        <Button
          onClick={handleCompleteService}
          disabled={isCompleting}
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
