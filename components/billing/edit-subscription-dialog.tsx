"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/components/ui/use-toast"
import { Loader2Icon, EditIcon } from "lucide-react"
import type { CompanySubscription } from "@/types/billing"

interface EditSubscriptionDialogProps {
  subscription: CompanySubscription | null
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  onUpdateSubscription: (formData: FormData) => Promise<void>
  isUpdating: boolean
}

export function EditSubscriptionDialog({
  subscription,
  isOpen,
  onOpenChange,
  onUpdateSubscription,
  isUpdating,
}: EditSubscriptionDialogProps) {
  const [status, setStatus] = useState(subscription?.status || "active")
  const { toast } = useToast()

  useEffect(() => {
    if (subscription) {
      setStatus(subscription.status)
    }
  }, [subscription])

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!subscription) return

    const formData = new FormData(e.currentTarget)
    formData.append("subscription_id", subscription.id)
    await onUpdateSubscription(formData)
  }

  if (!subscription) return null

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl bg-background border rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-foreground">Editar Suscripción</DialogTitle>
          <DialogDescription>Modifica los detalles de la suscripción de {subscription.company?.name}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-sm font-medium text-foreground">Precio Mensual (CLP) *</Label>
              <Input name="monthly_price" type="number" min="0.01" step="0.01" defaultValue={subscription.monthly_price} className="rounded-xl border-input bg-background" required />
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-medium text-foreground">Precio Anual (CLP)</Label>
              <Input name="yearly_price" type="number" min="0.01" step="0.01" defaultValue={subscription.yearly_price || ""} className="rounded-xl border-input bg-background" />
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-medium text-foreground">Descuento (%)</Label>
              <Input name="discount_percentage" type="number" min="0" max="100" step="1" defaultValue={subscription.discount_percentage} className="rounded-xl border-input bg-background" />
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-medium text-foreground">Estado *</Label>
              <Select name="status" value={status} onValueChange={value => {
                if (value === "active" || value === "paused" || value === "cancelled") setStatus(value)
              }} required>
                <SelectTrigger className="rounded-xl border-input bg-background">
                  <SelectValue placeholder="Seleccionar estado" />
                </SelectTrigger>
                <SelectContent className="rounded-xl bg-background border shadow-lg">
                  <SelectItem value="active">Activa</SelectItem>
                  <SelectItem value="paused">Pausada</SelectItem>
                  <SelectItem value="cancelled">Cancelada</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-sm font-medium text-foreground">Razón del Descuento</Label>
            <Input name="discount_reason" defaultValue={subscription.discount_reason || ""} placeholder="Ej: Cliente premium, promoción especial..." className="rounded-xl border-input bg-background" />
          </div>

          <div className="space-y-2">
            <Label className="text-sm font-medium text-foreground">Notas</Label>
            <Textarea name="notes" defaultValue={subscription.notes || ""} placeholder="Notas adicionales sobre la suscripción..." className="rounded-xl border-input bg-background resize-none" rows={3} />
          </div>

          {status === "cancelled" && (
            <div className="p-3 bg-orange-50 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-800 rounded-xl text-sm text-orange-800 dark:text-orange-200">
              Al cancelar, la empresa perderá acceso al plan asignado y no podrá ser facturada hasta que se active una nueva suscripción.
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="flex-1 rounded-xl border-input hover:bg-muted bg-transparent" disabled={isUpdating}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isUpdating} className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90 rounded-xl">
              {isUpdating ? (
                <>
                  <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
                  Actualizando...
                </>
              ) : (
                <>
                  <EditIcon className="mr-2 h-4 w-4" />
                  Actualizar Suscripción
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
