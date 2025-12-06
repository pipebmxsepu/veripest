"use client"

import { useState } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Loader2Icon, EditIcon } from "lucide-react"
import { updateCompanySubscription } from "@/actions/billing"
import { useToast } from "@/components/ui/use-toast"
import type { CompanySubscription } from "@/types/billing"

interface EditSubscriptionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  subscription: CompanySubscription | null
  onSuccess: () => void
}

export function EditSubscriptionDialog({ open, onOpenChange, subscription, onSuccess }: EditSubscriptionDialogProps) {
  const [isUpdating, setIsUpdating] = useState(false)
  const { toast } = useToast()

  const handleSubmit = async (formData: FormData) => {
    if (!subscription) return

    setIsUpdating(true)
    try {
      // Agregar el ID de la suscripción al FormData
      formData.append("subscription_id", subscription.id)

      const result = await updateCompanySubscription(formData)

      if (result.success) {
        toast({
          title: "Suscripción actualizada",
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
        description: "Error inesperado al actualizar la suscripción",
        variant: "destructive",
      })
    } finally {
      setIsUpdating(false)
    }
  }

  if (!subscription) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl bg-white/95 backdrop-blur-xl border-0 shadow-2xl rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-[#212121]">Editar Suscripción</DialogTitle>
          <DialogDescription>Modifica los detalles de la suscripción de {subscription.company?.name}</DialogDescription>
        </DialogHeader>

        <form action={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="monthly_price">Precio Mensual (CLP) *</Label>
              <Input
                name="monthly_price"
                type="number"
                step="1000"
                defaultValue={subscription.monthly_price}
                className="rounded-xl"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="yearly_price">Precio Anual (CLP)</Label>
              <Input
                name="yearly_price"
                type="number"
                step="1000"
                defaultValue={subscription.yearly_price || ""}
                className="rounded-xl"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="discount_percentage">Descuento (%)</Label>
              <Input
                name="discount_percentage"
                type="number"
                min="0"
                max="100"
                step="1"
                defaultValue={subscription.discount_percentage}
                className="rounded-xl"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="status">Estado *</Label>
              <select
                name="status"
                defaultValue={subscription.status}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500"
                required
              >
                <option value="active">Activa</option>
                <option value="paused">Pausada</option>
                <option value="cancelled">Cancelada</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="discount_reason">Razón del Descuento</Label>
            <Input
              name="discount_reason"
              defaultValue={subscription.discount_reason || ""}
              placeholder="Ej: Cliente premium, promoción especial..."
              className="rounded-xl"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notas</Label>
            <Textarea
              name="notes"
              defaultValue={subscription.notes || ""}
              placeholder="Notas adicionales sobre la suscripción..."
              className="rounded-xl"
              rows={3}
            />
          </div>

          <div className="flex gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="flex-1 rounded-xl bg-transparent"
              disabled={isUpdating}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              className="flex-1 bg-gradient-to-r from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700 text-white rounded-xl"
              disabled={isUpdating}
            >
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
