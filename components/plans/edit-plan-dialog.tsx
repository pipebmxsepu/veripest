"use client"

import { useState, useEffect, type FormEvent } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card } from "@/components/ui/card"
import { Loader2Icon, EditIcon, AlertTriangleIcon, InfoIcon } from "lucide-react"
import { updatePlan } from "@/actions/plans"
import { useToast } from "@/components/ui/use-toast"
import { createClient } from "@/lib/supabase/client"

interface Plan {
  id: string
  name: string
  description: string | null
  suggested_price: number | null
  billing_cycle: string
  features: string[]
  limits: { max_admins: number | null; max_technicians: number | null } | null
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
  const [activeSubscriptions, setActiveSubscriptions] = useState(0)
  const { toast } = useToast()

  useEffect(() => {
    if (plan) {
      setIsActive(plan.is_active)
    }
  }, [plan])

  useEffect(() => {
    if (open && plan) {
      const supabase = createClient()
      supabase
        .from("company_subscriptions")
        .select("id", { count: "exact", head: true })
        .eq("plan_id", plan.id)
        .eq("status", "active")
        .then(({ count }: { count: number | null }) => setActiveSubscriptions(count ?? 0))
    }
  }, [open, plan])

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    // <form action={fn}> resetea los campos no controlados apenas la accion
    // termina, incluso si updatePlan devuelve un error -- el usuario perdia
    // los cambios sin guardar. Se usa onSubmit + preventDefault para evitar
    // el reset automatico de React 19.
    e.preventDefault()
    if (!plan) return
    const formData = new FormData(e.currentTarget)
    setIsUpdating(true)
    try {
      formData.append("plan_id", plan.id)
      formData.append("is_active", isActive.toString())
      const result = await updatePlan(formData)
      if (result.success) {
        toast({ title: "Plan actualizado", description: result.message })
        onOpenChange(false)
        onSuccess()
      } else {
        toast({ title: "Error", description: result.message, variant: "destructive" })
      }
    } catch {
      toast({ title: "Error", description: "Error inesperado al actualizar", variant: "destructive" })
    } finally {
      setIsUpdating(false)
    }
  }

  if (!plan) return null

  const featuresString = plan.features?.join("\n") || ""

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader className="space-y-3">
          <DialogTitle className="text-2xl font-bold">Editar Plan</DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Modifica los detalles de &quot;{plan.name}&quot;
          </DialogDescription>
        </DialogHeader>

        {/* Indicador de empresas activas */}
        {activeSubscriptions > 0 && (
          <Card className="p-3 bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800">
            <div className="flex items-center gap-2 text-sm text-amber-700 dark:text-amber-300">
              <AlertTriangleIcon className="h-4 w-4 flex-shrink-0" />
              <span>
                <strong>{activeSubscriptions}</strong> empresa{activeSubscriptions !== 1 ? "s" : ""} activa{activeSubscriptions !== 1 ? "s" : ""} usa{activeSubscriptions === 1 ? "" : "n"} este plan.
              </span>
            </div>
            <p className="text-xs text-amber-600 dark:text-amber-400 mt-1 ml-6">
              El precio de catálogo es una referencia para nuevas altas. Los cambios de cupos se aplican a las empresas que usan este plan.
            </p>
          </Card>
        )}

        <form onSubmit={handleSubmit} className="space-y-5 mt-2">
          {/* Básico */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-sm font-medium">Nombre *</Label>
              <Input name="name" defaultValue={plan.name} required className="h-10" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium">Ciclo de Facturación *</Label>
              <Select name="billing_cycle" defaultValue={plan.billing_cycle} required>
                <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Mensual</SelectItem>
                  <SelectItem value="yearly">Anual</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label className="text-sm font-medium">Descripción</Label>
              <Input name="description" defaultValue={plan.description || ""} className="h-10" />
            </div>
          </div>

          {/* Precio */}
          <div className="space-y-2">
            <Label className="text-sm font-medium">Precio Sugerido (CLP)</Label>
            <Input name="suggested_price" type="number" min="0.01" step="0.01" defaultValue={plan.suggested_price ?? ""} className="h-10" />
            <p className="text-xs text-muted-foreground">Deja el precio vacío si el plan se cotiza.</p>
          </div>

          {/* Límites */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-foreground border-b border-border pb-2">Límites del Plan</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm font-medium">Máximo Administradores</Label>
                <Input name="max_admins" type="number" min="0" defaultValue={plan.limits?.max_admins ?? ""} placeholder="Ilimitado" className="h-10" />
                <p className="text-xs text-muted-foreground">Vacío = ilimitado</p>
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium">Máximo Técnicos</Label>
                <Input name="max_technicians" type="number" min="0" defaultValue={plan.limits?.max_technicians ?? ""} placeholder="Ilimitado" className="h-10" />
                <p className="text-xs text-muted-foreground">Vacío = ilimitado</p>
              </div>
            </div>
          </div>

          {/* Características */}
          <div className="space-y-2">
            <Label className="text-sm font-medium">Características (una por línea)</Label>
            <Textarea defaultValue={featuresString} name="features" className="min-h-[100px] resize-none" rows={4} />
          </div>

          {/* Danger Zone */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-foreground border-b border-border pb-2">Estado</h3>
            <div className="flex items-center justify-between p-3 rounded-lg border bg-card">
              <div className="space-y-0.5">
                <p className="text-sm font-medium">Plan Activo</p>
                <p className="text-xs text-muted-foreground">
                  {isActive ? "Disponible para asignar a empresas" : "No se pueden crear nuevas suscripciones"}
                </p>
              </div>
              <Switch checked={isActive} onCheckedChange={setIsActive} />
            </div>
            {!isActive && activeSubscriptions > 0 && (
              <p className="text-xs text-destructive flex items-center gap-1">
                <AlertTriangleIcon className="h-3 w-3" />
                Este plan tiene suscripciones activas y no puede desactivarse.
              </p>
            )}
          </div>

          {/* Botones */}
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="flex-1" disabled={isUpdating}>
              Cancelar
            </Button>
            <Button type="submit" className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90" disabled={isUpdating || (!isActive && activeSubscriptions > 0)}>
              {isUpdating ? <><Loader2Icon className="mr-2 h-4 w-4 animate-spin" /> Guardando...</> : <><EditIcon className="mr-2 h-4 w-4" /> Actualizar Plan</>}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
