"use client"

import type React from "react"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/components/ui/use-toast"
import { activateCompanySubscription } from "@/actions/billing"
import { Loader2Icon, PlayIcon, CheckCircleIcon, AlertTriangleIcon } from "lucide-react"

interface Company {
  id: string
  name: string
  status: string
  plan_id?: string
  contact_email: string
}

interface Plan {
  id: string
  name: string
  suggested_price: number | null
}

interface ActivateSubscriptionDialogProps {
  companies: Company[]
  plans: Plan[]
  children: React.ReactNode
}

export function ActivateSubscriptionDialog({ companies, plans, children }: ActivateSubscriptionDialogProps) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [selectedCompany, setSelectedCompany] = useState<string>("")
  const [selectedPlan, setSelectedPlan] = useState<string>("")
  const { toast } = useToast()

  // Filtrar empresas que pueden tener suscripción activada (trial o sin suscripción activa)
  const eligibleCompanies = companies.filter((company) => company.status === "trial" || company.status === "inactive")

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    // <form action={fn}> resetea los campos no controlados apenas la accion
    // termina, incluso si activateCompanySubscription devuelve un error --
    // el usuario perdia precios/notas ya escritos. Se usa onSubmit +
    // preventDefault para evitar el reset automatico de React 19.
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    setLoading(true)
    try {
      const result = await activateCompanySubscription(formData)

      if (result.success) {
        toast({
          title: "🎉 Suscripción Activada",
          description: result.message,
        })
        setOpen(false)
        setSelectedCompany("")
        setSelectedPlan("")
      } else {
        toast({
          title: "❌ Error",
          description: result.message,
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error activating subscription:", error)
      toast({
        title: "❌ Error",
        description: "Error inesperado al activar la suscripción",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const selectedCompanyData = eligibleCompanies.find((c) => c.id === selectedCompany)
  const selectedPlanData = plans.find((p) => p.id === selectedPlan)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="w-[95vw] max-w-4xl max-h-[90vh] bg-background border shadow-2xl rounded-2xl overflow-hidden">
        <div className="max-h-[85vh] overflow-y-auto">
          <DialogHeader className="pb-6 px-6 pt-6 border-b border-border">
            <DialogTitle className="text-2xl font-bold text-foreground flex items-center">
              <PlayIcon className="mr-3 h-6 w-6 text-emerald-600" />
              Activar Suscripción de Empresa
            </DialogTitle>
            <DialogDescription className="text-base text-muted-foreground">
              Activa una suscripción para una empresa. Esto cambiará automáticamente su estado de "Prueba" a "Activo" y
              le permitirá ser facturada.
            </DialogDescription>
          </DialogHeader>

          <div className="px-6 pb-6">
            <form onSubmit={handleSubmit} className="space-y-6 mt-6">
              {/* Selección de Empresa */}
              <div className="space-y-2">
                <Label htmlFor="company_id">Empresa *</Label>
                <Select name="company_id" value={selectedCompany} onValueChange={setSelectedCompany} required>
                  <SelectTrigger className="rounded-xl border-input bg-background h-11">
                    <SelectValue placeholder="Selecciona una empresa" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl bg-background border shadow-lg z-[60]">
                    {eligibleCompanies.length === 0 ? (
                      <div className="p-4 text-center text-muted-foreground">
                        <AlertTriangleIcon className="h-8 w-8 mx-auto mb-2 text-orange-500" />
                        <p className="font-medium">No hay empresas elegibles</p>
                        <p className="text-sm">
                          Solo empresas en estado "Prueba" o "Inactivo" pueden activar suscripciones.
                        </p>
                      </div>
                    ) : (
                      eligibleCompanies.map((company) => (
                        <SelectItem key={company.id} value={company.id}>
                          <div className="flex items-center justify-between w-full">
                            <span className="font-medium">{company.name}</span>
                            <span
                              className={`ml-2 px-2 py-1 rounded-full text-xs ${
                                company.status === "trial"
                                  ? "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300"
                                  : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
                              }`}
                            >
                              {company.status === "trial" ? "Prueba" : "Inactivo"}
                            </span>
                          </div>
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
                {selectedCompanyData && (
                  <div className="mt-2 p-3 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-xl">
                    <div className="flex items-center gap-2 text-sm text-blue-700 dark:text-blue-300">
                      <CheckCircleIcon className="h-4 w-4" />
                      <span className="font-medium">Empresa seleccionada:</span>
                    </div>
                    <p className="text-sm text-blue-600 dark:text-blue-400 mt-1">
                      {selectedCompanyData.name} - {selectedCompanyData.contact_email}
                    </p>
                    <p className="text-xs text-blue-500 dark:text-blue-400 mt-1">
                      Estado actual:{" "}
                      <span className="font-medium">
                        {selectedCompanyData.status === "trial" ? "Prueba" : "Inactivo"}
                      </span>
                      {" → "}Estado después de activar: <span className="font-medium text-emerald-600">Activo</span>
                    </p>
                  </div>
                )}
              </div>

              {/* Selección de Plan */}
              <div className="space-y-2">
                <Label htmlFor="plan_id">Plan *</Label>
                <Select name="plan_id" value={selectedPlan} onValueChange={setSelectedPlan} required>
                  <SelectTrigger className="rounded-xl border-input bg-background h-11">
                    <SelectValue placeholder="Selecciona un plan" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl bg-background border shadow-lg z-[60]">
                    {plans.map((plan) => (
                      <SelectItem key={plan.id} value={plan.id}>
                        <div className="flex items-center justify-between w-full">
                          <span className="font-medium">{plan.name}</span>
                          <span className="ml-2 text-sm text-muted-foreground">
                            ${plan.suggested_price?.toLocaleString() || "N/A"}
                          </span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {selectedPlanData && (
                  <div className="mt-2 p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl">
                    <div className="flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-300">
                      <CheckCircleIcon className="h-4 w-4" />
                      <span className="font-medium">Plan seleccionado:</span>
                    </div>
                    <p className="text-sm text-emerald-600 dark:text-emerald-400 mt-1">
                      {selectedPlanData.name} - Precio sugerido: $
                      {selectedPlanData.suggested_price?.toLocaleString() || "N/A"}
                    </p>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Precio Mensual */}
                <div className="space-y-2">
                  <Label htmlFor="monthly_price">Precio Mensual (CLP) *</Label>
                  <Input
                    name="monthly_price"
                    type="number"
                    step="1000"
                    placeholder={selectedPlanData?.suggested_price?.toString() || "50000"}
                    defaultValue={selectedPlanData?.suggested_price || ""}
                    className="rounded-xl border-input bg-background h-11"
                    required
                  />
                </div>

                {/* Precio Anual (Opcional) */}
                <div className="space-y-2">
                  <Label htmlFor="yearly_price">Precio Anual (CLP)</Label>
                  <Input
                    name="yearly_price"
                    type="number"
                    step="1000"
                    placeholder="500000"
                    className="rounded-xl border-input bg-background h-11"
                  />
                </div>

                {/* Descuento */}
                <div className="space-y-2">
                  <Label htmlFor="discount_percentage">Descuento (%)</Label>
                  <Input
                    name="discount_percentage"
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    placeholder="0"
                    className="rounded-xl border-input bg-background h-11"
                  />
                </div>

                {/* Duración de Suscripción */}
                <div className="space-y-2">
                  <Label htmlFor="subscription_months">Duración (meses) *</Label>
                  <Select name="subscription_months" defaultValue="12">
                    <SelectTrigger className="rounded-xl border-input bg-background h-11">
                      <SelectValue placeholder="Selecciona duración" />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl bg-background border shadow-lg z-[60]">
                      <SelectItem value="1">1 mes</SelectItem>
                      <SelectItem value="3">3 meses</SelectItem>
                      <SelectItem value="6">6 meses</SelectItem>
                      <SelectItem value="12">12 meses (recomendado)</SelectItem>
                      <SelectItem value="24">24 meses</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Razón del Descuento */}
              <div className="space-y-2">
                <Label htmlFor="discount_reason">Razón del Descuento</Label>
                <Input
                  name="discount_reason"
                  placeholder="Ej: Cliente fundador, Pago anual, Promoción especial"
                  className="rounded-xl border-input bg-background h-11"
                />
              </div>

              {/* Notas */}
              <div className="space-y-2">
                <Label htmlFor="notes">Notas Internas</Label>
                <Textarea
                  name="notes"
                  placeholder="Notas adicionales sobre esta suscripción..."
                  className="rounded-xl border-input bg-background min-h-[100px] resize-none"
                  rows={3}
                />
              </div>

              {/* Información Importante */}
              <div className="p-4 bg-gradient-to-r from-emerald-50 to-green-50 dark:from-emerald-950/30 dark:to-green-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl">
                <div className="flex items-start gap-3">
                  <CheckCircleIcon className="h-5 w-5 text-emerald-600 mt-0.5 flex-shrink-0" />
                  <div className="space-y-2">
                    <h4 className="font-semibold text-emerald-800 dark:text-emerald-200">
                      ¿Qué sucederá al activar esta suscripción?
                    </h4>
                    <ul className="text-sm text-emerald-700 dark:text-emerald-300 space-y-1">
                      <li>• La empresa cambiará automáticamente de estado "Prueba" a "Activo"</li>
                      <li>• Se creará una suscripción activa con las fechas de inicio y vencimiento</li>
                      <li>• La empresa podrá ser facturada inmediatamente</li>
                      <li>• Se asignará el plan seleccionado a la empresa</li>
                      <li>• Se calculará automáticamente la próxima fecha de facturación</li>
                    </ul>
                  </div>
                </div>
              </div>

              <Button
                type="submit"
                className="w-full bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 rounded-xl py-3 text-lg font-medium"
                disabled={loading || !selectedCompany || !selectedPlan}
              >
                {loading ? (
                  <>
                    <Loader2Icon className="mr-2 h-5 w-5 animate-spin" />
                    Activando suscripción...
                  </>
                ) : (
                  <>
                    <PlayIcon className="mr-2 h-5 w-5" />
                    Activar Suscripción
                  </>
                )}
              </Button>
            </form>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
