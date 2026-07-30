"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent } from "@/components/ui/card"
import { Loader2Icon, EditIcon, InfoIcon } from "lucide-react"
import { updatePlan } from "@/actions/plans"
import { useToast } from "@/components/ui/use-toast"

interface Plan {
  id: string
  name: string
  description: string | null
  suggested_price: number | null
  billing_cycle: string
  features: string[]
  is_active: boolean
}

interface EditPlanDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  plan: Plan | null
  onSuccess: () => void
}

export function EditPlanDialog({ open, onOpenChange, plan, onSuccess }: EditPlanDialogProps) {
  const [isUpdating, setIsUpdating] = useState(false)
  const [isActive, setIsActive] = useState(plan?.is_active ?? true)
  const { toast } = useToast()

  // Actualizar el estado cuando cambie el plan
  useEffect(() => {
    if (plan) {
      setIsActive(plan.is_active)
    }
  }, [plan])

  const handleSubmit = async (formData: FormData) => {
    if (!plan) return

    setIsUpdating(true)
    try {
      // Agregar el ID del plan y el estado activo al FormData
      formData.append("plan_id", plan.id)
      formData.append("is_active", isActive.toString())

      const result = await updatePlan(formData)

      if (result.success) {
        toast({
          title: "Plan actualizado",
          description: result.message,
        })
        onOpenChange(false)
        onSuccess()
      } else {
        toast({
          title: "Error",
          description: result.message,
          variant: "destructive",
        })
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Error inesperado al actualizar el plan",
        variant: "destructive",
      })
    } finally {
      setIsUpdating(false)
    }
  }

  if (!plan) return null

  // Convertir array de características a string
  const featuresString = plan.features?.join("\n") || ""

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto bg-background border-input">
        <DialogHeader className="space-y-3 pb-6 border-b border-border">
          <DialogTitle className="text-2xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
            Editar Plan
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Modifica los detalles del plan "{plan.name}". Los cambios se aplicarán inmediatamente.
          </DialogDescription>
        </DialogHeader>

        <form action={handleSubmit} className="space-y-6 pt-2">
          {/* Información Básica */}
          <div className="space-y-4">
            <div className="flex items-center space-x-2 pb-2 border-b border-border">
              <h3 className="text-lg font-semibold text-foreground">Información Básica</h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name" className="text-sm font-medium text-foreground">
                  Nombre del Plan *
                </Label>
                <Input
                  name="name"
                  defaultValue={plan.name}
                  placeholder="Ej: Plan Básico, Plan Premium..."
                  className="h-10 bg-background border-input focus:border-primary focus:ring-1 focus:ring-primary"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="billing_cycle" className="text-sm font-medium text-foreground">
                  Ciclo de Facturación *
                </Label>
                <Select name="billing_cycle" defaultValue={plan.billing_cycle} required>
                  <SelectTrigger className="h-10 bg-background border-input focus:border-primary focus:ring-1 focus:ring-primary">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-background border-input">
                    <SelectItem value="monthly">Mensual</SelectItem>
                    <SelectItem value="yearly">Anual</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="description" className="text-sm font-medium text-foreground">
                  Descripción
                </Label>
                <Input
                  name="description"
                  defaultValue={plan.description || ""}
                  placeholder="Descripción breve del plan..."
                  className="h-10 bg-background border-input focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </div>
            </div>
          </div>

          {/* Precio y Estado */}
          <div className="space-y-4">
            <div className="flex items-center space-x-2 pb-2 border-b border-border">
              <h3 className="text-lg font-semibold text-foreground">Precio y Estado</h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="suggested_price" className="text-sm font-medium text-foreground">
                  Precio Sugerido (CLP)
                </Label>
                <Input
                  name="suggested_price"
                  type="number"
                  step="1000"
                  defaultValue={plan.suggested_price || ""}
                  placeholder="50000"
                  className="h-10 bg-background border-input focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </div>

              <Card className="bg-background border-input">
                <CardContent className="p-3">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <Label htmlFor="is_active" className="text-sm font-medium text-foreground">
                        Plan Activo
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        Los planes activos pueden ser asignados a empresas
                      </p>
                    </div>
                    <Switch
                      checked={isActive}
                      onCheckedChange={setIsActive}
                      className="data-[state=checked]:bg-primary"
                    />
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Características */}
          <div className="space-y-4">
            <div className="flex items-center space-x-2 pb-2 border-b border-border">
              <h3 className="text-lg font-semibold text-foreground">Características del Plan</h3>
            </div>

            <div className="space-y-3">
              <Card className="bg-muted/50 border-muted">
                <CardContent className="p-3">
                  <div className="flex items-start space-x-2">
                    <InfoIcon className="h-4 w-4 text-blue-400 mt-0.5 flex-shrink-0" />
                    <div className="text-xs text-muted-foreground">
                      <p className="font-medium mb-1">Consejos para las características:</p>
                      <ul className="space-y-0.5 list-disc list-inside ml-2">
                        <li>Escribe una característica por línea</li>
                        <li>Usa símbolos como ✓, ★, → para destacar</li>
                        <li>Sé específico: "Hasta 100 servicios" vs "Servicios ilimitados"</li>
                      </ul>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <div className="space-y-2">
                <Label htmlFor="features" className="text-sm font-medium text-foreground">
                  Lista de Características
                </Label>
                <Textarea
                  name="features"
                  defaultValue={featuresString}
                  placeholder="Una característica por línea:&#10;✓ Hasta 100 servicios por mes&#10;✓ Soporte técnico 24/7&#10;✓ Reportes avanzados&#10;✓ Integración con WhatsApp"
                  className="min-h-[120px] bg-background border-input focus:border-primary focus:ring-1 focus:ring-primary resize-none"
                  rows={6}
                />
              </div>
            </div>
          </div>

          {/* Botones */}
          <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="flex-1 h-11 bg-background border-input hover:bg-muted hover:border-muted-foreground/20 transition-colors"
              disabled={isUpdating}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              className="flex-1 h-11 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white font-medium transition-all duration-200 shadow-lg hover:shadow-xl"
              disabled={isUpdating}
            >
              {isUpdating ? (
                <>
                  <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
                  Actualizando Plan...
                </>
              ) : (
                <>
                  <EditIcon className="mr-2 h-4 w-4" />
                  Actualizar Plan
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
