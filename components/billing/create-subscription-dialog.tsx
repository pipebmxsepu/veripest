"use client"

import { useState } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Loader2Icon, PlusIcon } from "lucide-react"
import { createCompanySubscription } from "@/actions/billing"
import { useToast } from "@/components/ui/use-toast"

interface CreateSubscriptionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  companies: Array<{ id: string; name: string }>
  plans: Array<{ id: string; name: string; suggested_price: number | null }>
  onSuccess: () => void
}

export function CreateSubscriptionDialog({
  open,
  onOpenChange,
  companies,
  plans,
  onSuccess,
}: CreateSubscriptionDialogProps) {
  const [isCreating, setIsCreating] = useState(false)
  const { toast } = useToast()

  const handleSubmit = async (formData: FormData) => {
    setIsCreating(true)
    try {
      const result = await createCompanySubscription(formData)

      if (result.success) {
        toast({
          title: "Suscripción creada",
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
        description: "Error inesperado al crear la suscripción",
        variant: "destructive",
      })
    } finally {
      setIsCreating(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl bg-white/95 backdrop-blur-xl border-0 shadow-2xl rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-[#212121]">Nueva Suscripción</DialogTitle>
          <DialogDescription>Crea una nueva suscripción para una empresa</DialogDescription>
        </DialogHeader>

        <form action={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="company_id">Empresa *</Label>
              <select
                name="company_id"
                required
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500"
              >
                <option value="">Seleccionar empresa...</option>
                {companies.map((company) => (
                  <option key={company.id} value={company.id}>
                    {company.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="plan_id">Plan *</Label>
              <select
                name="plan_id"
                required
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500"
              >
                <option value="">Seleccionar plan...</option>
                {plans.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.name} - ${plan.suggested_price?.toLocaleString() || "N/A"}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="monthly_price">Precio Mensual (CLP) *</Label>
              <Input
                name="monthly_price"
                type="number"
                step="1000"
                placeholder="50000"
                className="rounded-xl"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="yearly_price">Precio Anual (CLP)</Label>
              <Input name="yearly_price" type="number" step="1000" placeholder="500000" className="rounded-xl" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="discount_percentage">Descuento (%)</Label>
              <Input
                name="discount_percentage"
                type="number"
                min="0"
                max="100"
                step="1"
                placeholder="0"
                className="rounded-xl"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="start_date">Fecha de Inicio *</Label>
              <Input name="start_date" type="date" className="rounded-xl" required />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="discount_reason">Razón del Descuento</Label>
            <Input
              name="discount_reason"
              placeholder="Ej: Cliente premium, promoción especial..."
              className="rounded-xl"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notas</Label>
            <Textarea
              name="notes"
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
              disabled={isCreating}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              className="flex-1 bg-gradient-to-r from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700 text-white rounded-xl"
              disabled={isCreating}
            >
              {isCreating ? (
                <>
                  <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
                  Creando...
                </>
              ) : (
                <>
                  <PlusIcon className="mr-2 h-4 w-4" />
                  Crear Suscripción
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
