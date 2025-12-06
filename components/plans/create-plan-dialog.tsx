"use client"

import { useState } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Loader2Icon, PlusIcon } from "lucide-react"
import { createPlan } from "@/actions/plans"
import { useToast } from "@/components/ui/use-toast"

interface CreatePlanDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

export function CreatePlanDialog({ open, onOpenChange, onSuccess }: CreatePlanDialogProps) {
  const [isCreating, setIsCreating] = useState(false)
  const [isActive, setIsActive] = useState(true)
  const { toast } = useToast()

  const handleSubmit = async (formData: FormData) => {
    setIsCreating(true)
    try {
      // Agregar el estado activo al FormData
      formData.append("is_active", isActive.toString())

      const result = await createPlan(formData)

      if (result.success) {
        toast({
          title: "Plan creado",
          description: result.message,
        })
        onOpenChange(false)
        onSuccess()
        // Reset form
        setIsActive(true)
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
        description: "Error inesperado al crear el plan",
        variant: "destructive",
      })
    } finally {
      setIsCreating(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader className="space-y-3">
          <DialogTitle className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
            Crear Nuevo Plan
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Crea un nuevo plan de suscripción para las empresas del sistema
          </DialogDescription>
        </DialogHeader>

        <form action={handleSubmit} className="space-y-6 mt-6">
          {/* Información Básica */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-foreground border-b border-border pb-2">Información Básica</h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name" className="text-sm font-medium text-foreground">
                  Nombre del Plan *
                </Label>
                <Input
                  name="name"
                  placeholder="Ej: Plan Básico, Plan Premium..."
                  className="h-10 bg-background border-input focus:border-ring focus:ring-ring"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="billing_cycle" className="text-sm font-medium text-foreground">
                  Ciclo de Facturación *
                </Label>
                <Select name="billing_cycle" required>
                  <SelectTrigger className="h-10 bg-background border-input focus:border-ring focus:ring-ring">
                    <SelectValue placeholder="Seleccionar ciclo..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monthly">Mensual</SelectItem>
                    <SelectItem value="yearly">Anual</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description" className="text-sm font-medium text-foreground">
                Descripción
              </Label>
              <Input
                name="description"
                placeholder="Descripción breve del plan..."
                className="h-10 bg-background border-input focus:border-ring focus:ring-ring"
              />
            </div>
          </div>

          {/* Configuración de Precio */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-foreground border-b border-border pb-2">
              Configuración de Precio
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="suggested_price" className="text-sm font-medium text-foreground">
                  Precio Sugerido (CLP)
                </Label>
                <Input
                  name="suggested_price"
                  type="number"
                  step="1000"
                  placeholder="50000"
                  className="h-10 bg-background border-input focus:border-ring focus:ring-ring"
                />
                <p className="text-xs text-muted-foreground">Precio de referencia para este plan</p>
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium text-foreground">Estado del Plan</Label>
                <div className="flex items-center justify-between p-3 rounded-lg border border-border bg-card">
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-foreground">Plan Activo</p>
                    <p className="text-xs text-muted-foreground">Los planes activos pueden ser asignados a empresas</p>
                  </div>
                  <Switch
                    checked={isActive}
                    onCheckedChange={setIsActive}
                    className="data-[state=checked]:bg-primary"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Características del Plan */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-foreground border-b border-border pb-2">
              Características del Plan
            </h3>

            <div className="space-y-2">
              <Label htmlFor="features" className="text-sm font-medium text-foreground">
                Lista de Características
              </Label>
              <Textarea
                name="features"
                placeholder="Una característica por línea:&#10;✓ Hasta 100 servicios por mes&#10;✓ Soporte técnico 24/7&#10;✓ Reportes avanzados&#10;✓ Integración con WhatsApp&#10;✓ Dashboard personalizado&#10;✓ Notificaciones automáticas"
                className="min-h-[120px] bg-background border-input focus:border-ring focus:ring-ring resize-none"
                rows={6}
              />
              <div className="flex items-start gap-2 p-3 rounded-lg bg-muted/50 border border-border">
                <div className="w-2 h-2 rounded-full bg-blue-500 mt-1.5 flex-shrink-0"></div>
                <div className="text-xs text-muted-foreground">
                  <p className="font-medium mb-1">Consejos para las características:</p>
                  <ul className="space-y-1">
                    <li>• Escribe una característica por línea</li>
                    <li>• Usa símbolos como ✓, •, o → para mejor presentación</li>
                    <li>• Sé específico con los límites (ej: "Hasta 100 servicios")</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>

          {/* Botones de Acción */}
          <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="flex-1 h-11 border-input hover:bg-accent hover:text-accent-foreground"
              disabled={isCreating}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              className="flex-1 h-11 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-medium shadow-lg hover:shadow-xl transition-all duration-200"
              disabled={isCreating}
            >
              {isCreating ? (
                <>
                  <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
                  Creando Plan...
                </>
              ) : (
                <>
                  <PlusIcon className="mr-2 h-4 w-4" />
                  Crear Plan
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
