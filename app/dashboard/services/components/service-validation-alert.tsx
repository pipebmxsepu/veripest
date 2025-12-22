"use client"

import { useState, useEffect } from "react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { AlertTriangle, AlertCircle, CheckCircle2, Loader2, ChevronDown, ChevronUp } from "lucide-react"
import { validateServiceExecution } from "@/actions/service-validation"
import { cn } from "@/lib/utils"

interface ServiceValidationAlertProps {
  serviceId: string
  onValidationComplete?: (isValid: boolean) => void
}

export function ServiceValidationAlert({ serviceId, onValidationComplete }: ServiceValidationAlertProps) {
  const [loading, setLoading] = useState(true)
  const [validation, setValidation] = useState<any>(null)
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    validateService()
  }, [serviceId])

  async function validateService() {
    setLoading(true)
    try {
      const result = await validateServiceExecution(serviceId)
      if (result.success && result.data) {
        setValidation(result.data)
        onValidationComplete?.(result.data.is_valid)

        // Auto-expand if there are blockers
        if (result.data.blockers.length > 0) {
          setExpanded(true)
        }
      }
    } catch (error) {
      console.error("Error validating service:", error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <Alert className="border-blue-200 bg-blue-50">
        <Loader2 className="h-4 w-4 animate-spin" />
        <AlertTitle>Validando servicio...</AlertTitle>
        <AlertDescription>Verificando requisitos antes de ejecutar</AlertDescription>
      </Alert>
    )
  }

  if (!validation) {
    return null
  }

  const { is_valid, warnings, blockers } = validation

  // If everything is valid
  if (is_valid && warnings.length === 0) {
    return (
      <Alert className="border-green-200 bg-green-50">
        <CheckCircle2 className="h-4 w-4 text-green-600" />
        <AlertTitle className="text-green-900">Servicio listo para ejecutar</AlertTitle>
        <AlertDescription className="text-green-700">
          Todos los requisitos están cumplidos. Puedes proceder con la ejecución.
        </AlertDescription>
      </Alert>
    )
  }

  // If there are blockers
  if (blockers.length > 0) {
    return (
      <Alert className="border-red-200 bg-red-50">
        <AlertTriangle className="h-4 w-4 text-red-600" />
        <div className="flex-1">
          <AlertTitle className="text-red-900 flex items-center gap-2">
            No se puede ejecutar el servicio
            <Badge variant="destructive" className="text-xs">
              {blockers.length} {blockers.length === 1 ? "bloqueador" : "bloqueadores"}
            </Badge>
          </AlertTitle>
          <AlertDescription className="text-red-700 space-y-2 mt-2">
            <p>Debes resolver los siguientes problemas antes de continuar:</p>
            <ul className="list-disc list-inside space-y-1">
              {blockers.map((blocker, idx) => (
                <li key={idx} className="text-sm">
                  <strong>{blocker.message}</strong>
                  {blocker.action_required && (
                    <span className="block ml-5 text-red-600 text-xs">{blocker.action_required}</span>
                  )}
                </li>
              ))}
            </ul>
          </AlertDescription>
        </div>
      </Alert>
    )
  }

  // If there are only warnings
  return (
    <Alert className="border-amber-200 bg-amber-50">
      <AlertCircle className="h-4 w-4 text-amber-600" />
      <div className="flex-1">
        <div className="flex items-center justify-between">
          <AlertTitle className="text-amber-900 flex items-center gap-2">
            Advertencias detectadas
            <Badge variant="outline" className="text-xs border-amber-300 text-amber-700">
              {warnings.length} {warnings.length === 1 ? "advertencia" : "advertencias"}
            </Badge>
          </AlertTitle>
          <Button variant="ghost" size="sm" onClick={() => setExpanded(!expanded)} className="h-auto p-1">
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </Button>
        </div>
        <AlertDescription className="text-amber-700 mt-2">
          <p className="text-sm">
            Puedes ejecutar el servicio, pero hay algunos puntos de atención que deberías revisar:
          </p>

          {expanded && (
            <div className="mt-3 space-y-2">
              {warnings.map((warning, idx) => (
                <div
                  key={idx}
                  className={cn(
                    "rounded-md p-3 text-sm border",
                    warning.severity === "high" && "bg-red-50 border-red-200",
                    warning.severity === "medium" && "bg-amber-50 border-amber-200",
                    warning.severity === "low" && "bg-yellow-50 border-yellow-200",
                  )}
                >
                  <div className="flex items-start gap-2">
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-xs mt-0.5",
                        warning.severity === "high" && "border-red-300 text-red-700",
                        warning.severity === "medium" && "border-amber-300 text-amber-700",
                        warning.severity === "low" && "border-yellow-300 text-yellow-700",
                      )}
                    >
                      {warning.severity === "high" ? "Alta" : warning.severity === "medium" ? "Media" : "Baja"}
                    </Badge>
                    <div className="flex-1">
                      <p className="font-medium">{warning.message}</p>
                      {warning.action_required && <p className="text-xs mt-1 opacity-80">{warning.action_required}</p>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </AlertDescription>
      </div>
    </Alert>
  )
}
