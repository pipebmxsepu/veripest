"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import {
  ArrowLeft,
  ArrowRight,
  MapPin,
  Calendar,
  Clock,
  CheckCircle2,
  ClipboardList,
  Beaker,
  Camera,
  FileText,
  PenTool,
} from "lucide-react"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import type { ServiceWithDetails } from "@/types/service-execution"
import { DeviceInspectionStep } from "./device-inspection-step"
import { AreaServiceForm } from "@/components/area-service-form"
import { ProductApplicationStep } from "./product-application-step"
import { PhotoCaptureStep } from "./photo-capture-step"
import { SummaryStep } from "./summary-step"
import { SignatureStep } from "./signature-step"

interface ServiceExecutionClientProps {
  service: ServiceWithDetails
  executionId: string
}

const isAreaService = (cat: string | undefined | null) => {
  const c = (cat || "").toLowerCase()
  return c.includes("higieniz") || c.includes("sanitiz")
}

const STEPS = [
  { id: "inspection", title: "Inspección", icon: ClipboardList, description: "Revisar dispositivos" },
  { id: "products", title: "Productos", icon: Beaker, description: "Aplicar productos" },
  { id: "photos", title: "Fotos", icon: Camera, description: "Evidencia fotográfica" },
  { id: "summary", title: "Resumen", icon: FileText, description: "Detalles del trabajo" },
  { id: "signature", title: "Firma", icon: PenTool, description: "Firma del cliente" },
]

export function ServiceExecutionClient({ service, executionId }: ServiceExecutionClientProps) {
  const router = useRouter()
  const [currentStep, setCurrentStep] = useState(0)
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set())

  const progress = ((currentStep + 1) / STEPS.length) * 100

  const handleStepComplete = () => {
    setCompletedSteps((prev) => new Set([...prev, currentStep]))
    if (currentStep < STEPS.length - 1) {
      setCurrentStep(currentStep + 1)
    }
  }

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1)
    }
  }

  const handleFinish = () => {
    router.push(`/dashboard/services/execute/${service.id}/summary`)
  }

  const canProceed = completedSteps.has(currentStep) || currentStep === STEPS.length - 1

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur border-b">
        <div className="max-w-4xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between mb-3">
            <Button variant="ghost" size="sm" onClick={() => router.push("/dashboard/services")}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Volver
            </Button>
            <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-500/30">
              En Progreso
            </Badge>
          </div>

          {/* Service Info */}
          <div className="space-y-1">
            <h1 className="text-lg font-semibold">{service.client_name}</h1>
            <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {service.location_name}
              </span>
              <span className="flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                {format(new Date(service.scheduled_date), "d MMM yyyy", { locale: es })}
              </span>
              {service.scheduled_time && (
                <span className="flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {service.scheduled_time}
                </span>
              )}
            </div>
          </div>

          {/* Progress */}
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground mb-2">
              <span>
                Paso {currentStep + 1} de {STEPS.length}
              </span>
              <span>{Math.round(progress)}% completado</span>
            </div>
            <Progress value={progress} className="h-2" />
          </div>
        </div>
      </div>

      {/* Steps Navigation */}
      <div className="border-b bg-muted/30">
        <div className="max-w-4xl mx-auto px-4">
          <div className="flex overflow-x-auto py-3 gap-1 scrollbar-hide">
            {STEPS.map((step, index) => {
              const Icon = step.icon
              const isCompleted = completedSteps.has(index)
              const isCurrent = currentStep === index

              return (
                <button
                  key={step.id}
                  onClick={() => setCurrentStep(index)}
                  className={`
                    flex items-center gap-2 px-3 py-2 rounded-lg whitespace-nowrap text-sm transition-colors
                    ${
                      isCurrent
                        ? "bg-primary text-primary-foreground"
                        : isCompleted
                          ? "bg-emerald-500/10 text-emerald-600"
                          : "hover:bg-muted text-muted-foreground"
                    }
                  `}
                >
                  {isCompleted ? <CheckCircle2 className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                  <span className="hidden sm:inline">{step.title}</span>
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Step Content */}
      <div className="max-w-4xl mx-auto px-4 py-6">
        <Card>
          <CardHeader className="pb-4">
            <div className="flex items-center gap-3">
              {(() => {
                const Icon = STEPS[currentStep].icon
                return <Icon className="h-5 w-5 text-primary" />
              })()}
              <div>
                <CardTitle className="text-lg">{STEPS[currentStep].title}</CardTitle>
                <p className="text-sm text-muted-foreground">{STEPS[currentStep].description}</p>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {currentStep === 0 && (
              isAreaService(service.service_type_category) ? (
                <AreaServiceForm
                  executionId={executionId}
                  serviceTypeCategory={service.service_type_category}
                  serviceTypeName={service.service_type_name}
                  onComplete={handleStepComplete}
                />
              ) : (
                <DeviceInspectionStep
                  locationId={service.location_id}
                  executionId={executionId}
                  serviceTypeCategory={service.service_type_category}
                  serviceTypeName={service.service_type_name}
                  onComplete={handleStepComplete}
                />
              )
            )}
            {currentStep === 1 && <ProductApplicationStep executionId={executionId} onComplete={handleStepComplete} />}
            {currentStep === 2 && <PhotoCaptureStep executionId={executionId} onComplete={handleStepComplete} />}
            {currentStep === 3 && <SummaryStep executionId={executionId} onComplete={handleStepComplete} />}
            {currentStep === 4 && (
              <SignatureStep executionId={executionId} serviceId={service.id} onComplete={handleFinish} />
            )}
          </CardContent>
        </Card>

        {/* Navigation Buttons */}
        <div className="flex justify-between mt-6">
          <Button variant="outline" onClick={handleBack} disabled={currentStep === 0}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Anterior
          </Button>

          {currentStep < STEPS.length - 1 && (
            <Button onClick={() => setCurrentStep(currentStep + 1)}>
              Siguiente
              <ArrowRight className="h-4 w-4 ml-2" />
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
