"use client"

import { useState, type FormEvent } from "react"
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

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    // <form action={fn}> resetea los campos no controlados apenas la accion
    // termina, incluso si createPlan devuelve un error de validacion -- el
    // usuario perdia todo lo escrito. Se usa onSubmit + preventDefault para
    // evitar el reset automatico de React 19.
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    setIsCreating(true)
    try {
      formData.append("is_active", isActive.toString())
      const result = await createPlan(formData)
      if (result.success) {
        toast({ title: "Plan creado", description: result.message })
        onOpenChange(false)
        onSuccess()
        setIsActive(true)
      } else {
        toast({ title: "Error", description: result.message, variant: "destructive" })
      }
    } catch {
      toast({ title: "Error", description: "Error inesperado al crear el plan", variant: "destructive" })
    } finally {
      setIsCreating(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader className="space-y-3">
          <DialogTitle className="text-2xl font-bold">Crear Nuevo Plan</DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Crea un plan de suscripción con nombre, precio y límites
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5 mt-4">
          {/* Básico */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-sm font-medium">Nombre del Plan *</Label>
              <Input name="name" placeholder="Ej: Inicio, Operación..." required className="h-10" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium">Ciclo de Facturación *</Label>
              <Select name="billing_cycle" required>
                <SelectTrigger className="h-10"><SelectValue placeholder="Seleccionar..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Mensual</SelectItem>
                  <SelectItem value="yearly">Anual</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label className="text-sm font-medium">Descripción</Label>
              <Input name="description" placeholder="Breve descripción del plan..." className="h-10" />
            </div>
          </div>

          {/* Precio y Estado */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-sm font-medium">Precio Sugerido (CLP)</Label>
              <Input name="suggested_price" type="number" step="1000" placeholder="79990" className="h-10" />
              <p className="text-xs text-muted-foreground">Referencia para precios de suscripción</p>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium">Estado</Label>
              <div className="flex items-center justify-between p-3 rounded-lg border bg-card h-10">
                <span className="text-sm">{isActive ? "Activo" : "Inactivo"}</span>
                <Switch checked={isActive} onCheckedChange={setIsActive} />
              </div>
            </div>
          </div>

          {/* Límites */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-foreground border-b border-border pb-2">Límites del Plan</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm font-medium">Máximo Administradores</Label>
                <Input name="max_admins" type="number" min="0" placeholder="2" className="h-10" />
                <p className="text-xs text-muted-foreground">Dejar vacío para ilimitado</p>
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium">Máximo Técnicos</Label>
                <Input name="max_technicians" type="number" min="0" placeholder="3" className="h-10" />
                <p className="text-xs text-muted-foreground">Dejar vacío para ilimitado</p>
              </div>
            </div>
          </div>

          {/* Características */}
          <div className="space-y-2">
            <Label className="text-sm font-medium">Características (una por línea)</Label>
            <Textarea
              name="features"
              placeholder="✓ Hasta 3 técnicos&#10;✓ Clientes ilimitados&#10;✓ Soporte 24/7"
              className="min-h-[100px] resize-none"
              rows={4}
            />
          </div>

          {/* Botones */}
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="flex-1" disabled={isCreating}>
              Cancelar
            </Button>
            <Button type="submit" className="flex-1 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white" disabled={isCreating}>
              {isCreating ? <><Loader2Icon className="mr-2 h-4 w-4 animate-spin" /> Creando...</> : <><PlusIcon className="mr-2 h-4 w-4" /> Crear Plan</>}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
