"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { CheckCircle2, AlertCircle, FileText, Package } from "lucide-react"
import type { GPSCoordinates } from "@/lib/gps-validation"
import type { AccumulatedMaterials } from "@/types/service-execution"

interface ServiceSummaryStepProps {
  serviceId: string
  executionId: string
  devices: any[]
  inspectedDevices: Set<string>
  accumulatedMaterials: AccumulatedMaterials
  availableProducts: any[]
  location: GPSCoordinates | null
  onComplete: () => void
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
  devices,
  inspectedDevices,
  accumulatedMaterials,
  availableProducts,
  location,
  onComplete,
}: ServiceSummaryStepProps) {
  const [recommendations, setRecommendations] = useState("")
  const [observations, setObservations] = useState("")
  const [isCompleting, setIsCompleting] = useState(false)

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

  const allAssigned = assignments.every((a) => {
    if (a.split) {
      return a.product_id && a.product_id_2 && a.quantity_2 > 0
    }
    return a.product_id
  })

  function updateAssignment(index: number, updates: Partial<ProductAssignment>) {
    setAssignments((prev) =>
      prev.map((a, i) => (i === index ? { ...a, ...updates } : a))
    )
  }

  async function handleCompleteService() {
    if (!allInspected || !allAssigned) return

    setIsCompleting(true)
    try {
      // 1. Save product usage records
      for (const a of assignments) {
        if (a.split && a.product_id_2 && a.quantity_2) {
          // Split into 2 products
          const qty1 = a.total_quantity - a.quantity_2
          if (qty1 > 0 && a.product_id) {
            await fetch("/api/services/add-product-usage", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                execution_id: executionId,
                product_id: a.product_id,
                quantity: qty1,
                unit: a.unit,
                material_type: a.material_type,
                device_type_name: a.device_type_name,
              }),
            })
          }
          if (a.quantity_2 > 0) {
            await fetch("/api/services/add-product-usage", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                execution_id: executionId,
                product_id: a.product_id_2,
                quantity: a.quantity_2,
                unit: a.unit,
                material_type: a.material_type,
                device_type_name: a.device_type_name,
              }),
            })
          }
        } else if (a.product_id) {
          // Single product
          await fetch("/api/services/add-product-usage", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              execution_id: executionId,
              product_id: a.product_id,
              quantity: a.total_quantity,
              unit: a.unit,
              material_type: a.material_type,
              device_type_name: a.device_type_name,
            }),
          })
        }
      }

      // 2. Save execution summary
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
          <h1 className="text-xl font-bold mb-1">Resumen del Servicio</h1>
          <p className="text-sm text-white/80">Confirma los materiales y finaliza</p>
        </div>
      </div>

      <div className="max-w-xl mx-auto px-4 mt-5 space-y-5">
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
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription className="text-sm">
                  <span className="font-medium">Faltan unidades por inspeccionar</span>
                  <span className="block text-xs mt-0.5">
                    {inspectedCount} de {totalDevices} unidades inspeccionadas
                  </span>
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
                Productos Usados
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {assignments.map((assignment, idx) => (
                <div key={idx} className="border rounded-lg p-3 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold">{assignment.device_type_name}</p>
                      <p className="text-xs text-muted-foreground">
                        {assignment.total_quantity} {assignment.unit}
                      </p>
                    </div>
                    <Badge variant="secondary" className="text-xs">
                      {assignment.material_type}
                    </Badge>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-medium">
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
                        {availableProducts.map((p) => (
                          <SelectItem key={p.id} value={p.id} className="text-sm">
                            {p.name} — {p.technician_stock} {p.application_unit}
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
                        <p className="text-xs font-medium">Producto 2</p>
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
                                {p.name} — {p.technician_stock} {p.application_unit}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1">
                        <p className="text-xs font-medium">
                          Cantidad producto 2 ({assignment.unit})
                        </p>
                        <input
                          type="number"
                          min="0"
                          max={assignment.total_quantity}
                          value={assignment.quantity_2}
                          onChange={(e) =>
                            updateAssignment(idx, {
                              quantity_2: Math.min(
                                assignment.total_quantity,
                                Number(e.target.value)
                              ),
                            })
                          }
                          className="w-full px-3 py-2 border rounded-md text-sm"
                        />
                        <p className="text-xs text-muted-foreground">
                          Producto 1:{" "}
                          {assignment.total_quantity - assignment.quantity_2} {assignment.unit}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          updateAssignment(idx, {
                            split: false,
                            product_id_2: null,
                            quantity_2: 0,
                          })
                        }
                        className="text-xs text-red-600 font-medium underline underline-offset-2"
                      >
                        Cancelar división
                      </button>
                    </>
                  )}
                </div>
              ))}

              {!allAssigned && (
                <Alert variant="destructive" className="text-sm">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    Debes asignar un producto a cada material usado antes de finalizar.
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>
        )}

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
              <Textarea
                value={recommendations}
                onChange={(e) => setRecommendations(e.target.value)}
                placeholder="Sugerencias de mejoras, acciones preventivas, etc."
                rows={3}
                className="text-sm"
              />
            </div>
          </CardContent>
        </Card>

        {!allInspected && (
          <Alert variant="destructive" className="text-sm">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Debes inspeccionar todas las unidades antes de completar el servicio.
            </AlertDescription>
          </Alert>
        )}

        <Button
          onClick={handleCompleteService}
          disabled={!allInspected || !allAssigned || isCompleting}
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
