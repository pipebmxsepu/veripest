"use client"

import type React from "react"

import { useState, useRef, useEffect } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PenTool, RotateCcw, CheckCircle2, Star } from "lucide-react"
import { completeServiceExecution } from "@/actions/service-execution"
import { toast } from "sonner"
import { useRouter } from "next/navigation"

interface SignatureStepProps {
  executionId: string
  serviceId: string
  onComplete: () => void
}

export function SignatureStep({ executionId, serviceId, onComplete }: SignatureStepProps) {
  const router = useRouter()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [isDrawing, setIsDrawing] = useState(false)
  const [hasSignature, setHasSignature] = useState(false)
  const [clientName, setClientName] = useState("")
  const [clientPosition, setClientPosition] = useState("")
  const [satisfaction, setSatisfaction] = useState(5)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext("2d")
    if (!ctx) return

    // Set canvas size
    const rect = canvas.getBoundingClientRect()
    canvas.width = rect.width * window.devicePixelRatio
    canvas.height = rect.height * window.devicePixelRatio
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio)

    // Set drawing style
    ctx.strokeStyle = "#000"
    ctx.lineWidth = 2
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
  }, [])

  const getCoordinates = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current
    if (!canvas) return { x: 0, y: 0 }

    const rect = canvas.getBoundingClientRect()

    if ("touches" in e) {
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top,
      }
    }

    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    }
  }

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault()
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!ctx) return

    setIsDrawing(true)
    const { x, y } = getCoordinates(e)
    ctx.beginPath()
    ctx.moveTo(x, y)
  }

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault()
    if (!isDrawing) return

    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!ctx) return

    const { x, y } = getCoordinates(e)
    ctx.lineTo(x, y)
    ctx.stroke()
    setHasSignature(true)
  }

  const stopDrawing = () => {
    setIsDrawing(false)
  }

  const clearSignature = () => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!ctx || !canvas) return

    ctx.clearRect(0, 0, canvas.width, canvas.height)
    setHasSignature(false)
  }

  const handleComplete = async () => {
    if (!hasSignature) {
      toast.error("Se requiere la firma del cliente")
      return
    }

    if (!clientName.trim()) {
      toast.error("Ingrese el nombre del cliente")
      return
    }

    setSaving(true)

    // Get signature as data URL
    const canvas = canvasRef.current
    const signatureUrl = canvas?.toDataURL("image/png") || ""

    const result = await completeServiceExecution(executionId, serviceId, {
      signature_url: signatureUrl,
      client_name: clientName,
      client_position: clientPosition,
      satisfaction_rating: satisfaction,
    })

    if (result.success) {
      toast.success("Servicio completado exitosamente")
      router.push(`/dashboard/services/execute/${serviceId}/complete`)
    } else {
      toast.error(result.error || "Error al completar el servicio")
    }
    setSaving(false)
  }

  return (
    <div className="space-y-6">
      {/* Client Info */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="clientName">Nombre del Cliente *</Label>
          <Input
            id="clientName"
            placeholder="Nombre completo"
            value={clientName}
            onChange={(e) => setClientName(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="clientPosition">Cargo</Label>
          <Input
            id="clientPosition"
            placeholder="Ej: Jefe de Operaciones"
            value={clientPosition}
            onChange={(e) => setClientPosition(e.target.value)}
          />
        </div>
      </div>

      {/* Satisfaction Rating */}
      <div className="space-y-3">
        <Label>Nivel de Satisfacción</Label>
        <div className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((rating) => (
            <button
              key={rating}
              onClick={() => setSatisfaction(rating)}
              className="p-1 transition-transform hover:scale-110"
            >
              <Star
                className={`h-8 w-8 transition-colors ${
                  rating <= satisfaction ? "fill-amber-400 text-amber-400" : "text-muted-foreground"
                }`}
              />
            </button>
          ))}
          <span className="ml-3 text-sm text-muted-foreground">{satisfaction}/5</span>
        </div>
      </div>

      {/* Signature Canvas */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label>Firma del Cliente *</Label>
          <Button variant="ghost" size="sm" onClick={clearSignature} disabled={!hasSignature}>
            <RotateCcw className="h-4 w-4 mr-2" />
            Limpiar
          </Button>
        </div>
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <div className="relative bg-white">
              <canvas
                ref={canvasRef}
                className="w-full h-48 cursor-crosshair touch-none"
                onMouseDown={startDrawing}
                onMouseMove={draw}
                onMouseUp={stopDrawing}
                onMouseLeave={stopDrawing}
                onTouchStart={startDrawing}
                onTouchMove={draw}
                onTouchEnd={stopDrawing}
              />
              {!hasSignature && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="text-center text-muted-foreground">
                    <PenTool className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">Firme aquí</p>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
        <p className="text-xs text-muted-foreground text-center">Use el dedo o el mouse para firmar</p>
      </div>

      {/* Complete Button */}
      <div className="flex flex-col gap-4 pt-4 border-t">
        <Card className="border-emerald-500/30 bg-emerald-500/5">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-medium text-emerald-600">Finalizar Servicio</p>
                <p className="text-muted-foreground">
                  Al completar, el servicio quedará registrado como terminado y se podrá generar el certificado.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Button
          size="lg"
          className="w-full"
          onClick={handleComplete}
          disabled={saving || !hasSignature || !clientName.trim()}
        >
          {saving ? "Completando..." : "Completar Servicio"}
        </Button>
      </div>
    </div>
  )
}
