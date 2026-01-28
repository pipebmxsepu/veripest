"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { X } from "lucide-react"
import { saveExecutionSummary } from "@/actions/service-execution"
import { toast } from "sonner"

interface SummaryStepProps {
  executionId: string
  onComplete: () => void
}

const COMMON_AREAS = [
  "Cocina",
  "Comedor",
  "Bodega",
  "Baños",
  "Oficinas",
  "Exterior",
  "Perímetro",
  "Producción",
  "Almacén",
  "Recepción",
]

const COMMON_TECHNIQUES = ["Aspersión", "Nebulización", "Gel", "Cebos", "Trampeo", "Sellado", "Limpieza", "Fumigación"]

export function SummaryStep({ executionId, onComplete }: SummaryStepProps) {
  const [workDescription, setWorkDescription] = useState("")
  const [areasTreated, setAreasTreated] = useState<string[]>([])
  const [techniquesUsed, setTechniquesUsed] = useState<string[]>([])
  const [observations, setObservations] = useState("")
  const [recommendations, setRecommendations] = useState("")
  const [newArea, setNewArea] = useState("")
  const [saving, setSaving] = useState(false)

  const toggleArea = (area: string) => {
    setAreasTreated((prev) => (prev.includes(area) ? prev.filter((a) => a !== area) : [...prev, area]))
  }

  const toggleTechnique = (technique: string) => {
    setTechniquesUsed((prev) => (prev.includes(technique) ? prev.filter((t) => t !== technique) : [...prev, technique]))
  }

  const addCustomArea = () => {
    if (newArea.trim() && !areasTreated.includes(newArea.trim())) {
      setAreasTreated((prev) => [...prev, newArea.trim()])
      setNewArea("")
    }
  }

  const handleSave = async () => {
    if (!workDescription.trim()) {
      toast.error("Ingrese una descripción del trabajo")
      return
    }

    setSaving(true)
    const result = await saveExecutionSummary(executionId, {
      work_description: workDescription,
      areas_treated: areasTreated,
      techniques_used: techniquesUsed,
      observations,
      recommendations,
    })

    if (result.success) {
      toast.success("Resumen guardado")
      onComplete()
    } else {
      toast.error(result.error || "Error al guardar")
    }
    setSaving(false)
  }

  return (
    <div className="space-y-6">
      {/* Work Description */}
      <div className="space-y-2">
        <Label htmlFor="description">Descripción del Trabajo Realizado *</Label>
        <Textarea
          id="description"
          placeholder="Describa detalladamente el trabajo realizado durante el servicio..."
          value={workDescription}
          onChange={(e) => setWorkDescription(e.target.value)}
          rows={4}
        />
      </div>

      {/* Areas Treated */}
      <div className="space-y-3">
        <Label>Áreas Tratadas</Label>
        <div className="flex flex-wrap gap-2">
          {COMMON_AREAS.map((area) => (
            <Badge
              key={area}
              variant={areasTreated.includes(area) ? "default" : "outline"}
              className="cursor-pointer"
              onClick={() => toggleArea(area)}
            >
              {area}
            </Badge>
          ))}
        </div>
        {areasTreated.filter((a) => !COMMON_AREAS.includes(a)).length > 0 && (
          <div className="flex flex-wrap gap-2 pt-2">
            {areasTreated
              .filter((a) => !COMMON_AREAS.includes(a))
              .map((area) => (
                <Badge key={area} variant="default" className="pr-1">
                  {area}
                  <button
                    onClick={() => toggleArea(area)}
                    className="ml-1 hover:bg-primary-foreground/20 rounded-full p-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
          </div>
        )}
        <div className="flex gap-2">
          <Input
            placeholder="Agregar otra área..."
            value={newArea}
            onChange={(e) => setNewArea(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addCustomArea())}
            className="flex-1"
          />
          <Button type="button" variant="outline" onClick={addCustomArea}>
            Agregar
          </Button>
        </div>
      </div>

      {/* Techniques Used */}
      <div className="space-y-3">
        <Label>Técnicas Utilizadas</Label>
        <div className="flex flex-wrap gap-2">
          {COMMON_TECHNIQUES.map((technique) => (
            <Badge
              key={technique}
              variant={techniquesUsed.includes(technique) ? "default" : "outline"}
              className="cursor-pointer"
              onClick={() => toggleTechnique(technique)}
            >
              {technique}
            </Badge>
          ))}
        </div>
      </div>

      {/* Observations */}
      <div className="space-y-2">
        <Label htmlFor="observations">Observaciones</Label>
        <Textarea
          id="observations"
          placeholder="Hallazgos importantes, condiciones encontradas, etc..."
          value={observations}
          onChange={(e) => setObservations(e.target.value)}
          rows={3}
        />
      </div>

      {/* Recommendations */}
      <div className="space-y-2">
        <Label htmlFor="recommendations">Recomendaciones</Label>
        <Textarea
          id="recommendations"
          placeholder="Sugerencias para el cliente, acciones correctivas, etc..."
          value={recommendations}
          onChange={(e) => setRecommendations(e.target.value)}
          rows={3}
        />
      </div>

      {/* Save Button */}
      <div className="flex justify-end pt-4 border-t">
        <Button onClick={handleSave} disabled={saving || !workDescription.trim()}>
          {saving ? "Guardando..." : "Guardar y Continuar"}
        </Button>
      </div>
    </div>
  )
}
