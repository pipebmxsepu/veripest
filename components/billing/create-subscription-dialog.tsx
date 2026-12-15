"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Loader2Icon, PlusIcon, CreditCardIcon } from "lucide-react"

interface CreateSubscriptionDialogProps {
  companies: Array<{ id: string; name: string; canBeInvoiced?: boolean }>
  plans: Array<{ id: string; name: string; suggested_price: number | null }>
  onCreateSubscription: (formData: FormData) => Promise<void>
  isCreating: boolean
}

export function CreateSubscriptionDialog({
  companies,
  plans,
  onCreateSubscription,
  isCreating,
}: CreateSubscriptionDialogProps) {
  const [open, setOpen] = useState(false)
  const [selectedCompany, setSelectedCompany] = useState("")
  const [selectedPlan, setSelectedPlan] = useState("")

  useEffect(() => {
    if (!open) {
      setSelectedCompany("")
      setSelectedPlan("")
    }
  }, [open])

  const selectedPlanData = plans.find((p) => p.id === selectedPlan)

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!selectedCompany || !selectedPlan) return
    const formData = new FormData(e.currentTarget)
    await onCreateSubscription(formData)
    setOpen(false)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-primary text-primary-foreground hover:bg-primary/90 shadow-lg hover:shadow-xl transition-all duration-300 rounded-xl">
          <CreditCardIcon className="mr-2 h-4 w-4" />
          <span className="hidden sm:inline">Nueva Suscripción</span>
          <span className="sm:hidden">Nueva</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl bg-background border rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-foreground">Nueva Suscripción</DialogTitle>
          <DialogDescription>Crea una nueva suscripción para una empresa</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-sm font-medium text-foreground">Empresa *</Label>
              <Select name="company_id" value={selectedCompany} onValueChange={setSelectedCompany} required>
                <SelectTrigger className="rounded-xl border-input bg-background">
                  <SelectValue placeholder="Seleccionar empresa..." />
                </SelectTrigger>
                <SelectContent className="rounded-xl bg-background border shadow-lg max-h-60">
                  {companies.length === 0 ? (
                    <div className="px-2 py-1.5 text-xs text-muted-foreground">No hay empresas disponibles</div>
                  ) : (
                    companies.map((company) => (
                      <SelectItem key={company.id} value={company.id}>
                        {company.name}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-medium text-foreground">Plan *</Label>
              <Select name="plan_id" value={selectedPlan} onValueChange={setSelectedPlan} required>
                <SelectTrigger className="rounded-xl border-input bg-background">
                  <SelectValue placeholder="Seleccionar plan..." />
                </SelectTrigger>
                <SelectContent className="rounded-xl bg-background border shadow-lg">
                  {plans.length === 0 ? (
                    <div className="px-2 py-1.5 text-xs text-muted-foreground">No hay planes disponibles</div>
                  ) : (
                    plans.map((plan) => (
                      <SelectItem key={plan.id} value={plan.id}>
                        {plan.name} - {plan.suggested_price == null ? "A cotizar" : `$${plan.suggested_price.toLocaleString("es-CL")}/mes`}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-medium text-foreground">Precio Mensual (CLP) *</Label>
              <Input
                key={selectedPlan}
                name="monthly_price"
                type="number"
                min="0.01" step="0.01"
                placeholder="50000"
                defaultValue={selectedPlanData?.suggested_price || ""}
                className="rounded-xl border-input bg-background"
                required
              />
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-medium text-foreground">Precio Anual (CLP)</Label>
              <Input name="yearly_price" type="number" min="0.01" step="0.01" placeholder="500000" className="rounded-xl border-input bg-background" />
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-medium text-foreground">Descuento (%)</Label>
              <Input name="discount_percentage" type="number" min="0" max="100" step="1" placeholder="0" className="rounded-xl border-input bg-background" />
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-medium text-foreground">Fecha de Inicio *</Label>
              <Input name="start_date" type="date" defaultValue={new Date().toISOString().split("T")[0]} className="rounded-xl border-input bg-background" required />
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-sm font-medium text-foreground">Razón del Descuento</Label>
            <Input name="discount_reason" placeholder="Ej: Cliente premium, promoción especial..." className="rounded-xl border-input bg-background" />
          </div>

          <div className="space-y-2">
            <Label className="text-sm font-medium text-foreground">Notas</Label>
            <Textarea name="notes" placeholder="Notas adicionales sobre la suscripción..." className="rounded-xl border-input bg-background resize-none" rows={3} />
          </div>

          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} className="flex-1 rounded-xl border-input hover:bg-muted bg-transparent" disabled={isCreating}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isCreating || !selectedCompany || !selectedPlan} className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90 rounded-xl">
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
