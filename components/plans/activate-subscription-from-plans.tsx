"use client"
import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/components/ui/use-toast"
import { activateCompanySubscription } from "@/actions/billing"
import { Loader2Icon, PlayIcon, CheckCircleIcon, AlertTriangleIcon, InfoIcon } from "lucide-react"
import { Card } from "@/components/ui/card"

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
  billing_cycle: string
}

interface ActivateSubscriptionFromPlansProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  companies: Company[]
  plans: Plan[]
  onSuccess: () => void
}

export function ActivateSubscriptionFromPlans({
  open,
  onOpenChange,
  companies,
  plans,
  onSuccess,
}: ActivateSubscriptionFromPlansProps) {
  const [loading, setLoading] = useState(false)
  const [selectedCompany, setSelectedCompany] = useState<string>("")
  const [selectedPlanId, setSelectedPlanId] = useState<string>("")
  const [monthlyPrice, setMonthlyPrice] = useState<string>("")
  const [yearlyPrice, setYearlyPrice] = useState<string>("")
  const { toast } = useToast()

  const selectedPlan = plans.find((p) => p.id === selectedPlanId)
  const suggestedMonthly = selectedPlan?.suggested_price || 0
  const suggestedYearly = suggestedMonthly * 12 * 0.85 // 15% descuento anual sugerido

  // Auto-llenar precios cuando se selecciona un plan
  useEffect(() => {
    if (selectedPlan) {
      setMonthlyPrice(suggestedMonthly.toString())
      setYearlyPrice(Math.round(suggestedYearly).toString())
    }
  }, [selectedPlanId, selectedPlan, suggestedMonthly, suggestedYearly])

  // Calcular diferencia porcentual
  const monthlyDifference =
    monthlyPrice && suggestedMonthly > 0
      ? ((Number.parseFloat(monthlyPrice) - suggestedMonthly) / suggestedMonthly) * 100
      : 0

  const showPriceWarning = Math.abs(monthlyDifference) > 30 // Advertir si hay más de 30% diferencia

  // ✅ CORRECCIÓN: Filtrar empresas ACTIVAS (no trial o inactive)
  // Solo empresas activas pueden tener suscripciones
  const eligibleCompanies = companies.filter((company) => company.status === "active")

  const handleSubmit = async (formData: FormData) => {
    setLoading(true)
    try {
      const result = await activateCompanySubscription(formData)

      if (result.success) {
        toast({
          title: "🎉 Suscripción Activada",
          description: result.message,
        })
        onOpenChange(false)
        setSelectedCompany("")
        setSelectedPlanId("")
        setMonthlyPrice("")
        setYearlyPrice("")
        onSuccess()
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

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("es-CL", {
      style: "currency",
      currency: "CLP",
      minimumFractionDigits: 0,
    }).format(amount)
  }

  const selectedCompanyData = eligibleCompanies.find((c) => c.id === selectedCompany)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-4xl max-h-[90vh] bg-background border shadow-2xl rounded-2xl overflow-hidden">
        <div className="max-h-[85vh] overflow-y-auto">
          <DialogHeader className="pb-6 px-6 pt-6 border-b border-border">
            <DialogTitle className="text-2xl font-bold bg-gradient-to-r from-blue-600 via-purple-600 to-purple-700 bg-clip-text text-transparent flex items-center">
              <PlayIcon className="mr-3 h-6 w-6 text-purple-600" />
              Activar Suscripción de Empresa
            </DialogTitle>
            <DialogDescription className="text-base text-muted-foreground">
              Activa una suscripción para una empresa. Los precios son personalizables según cada cliente.
            </DialogDescription>
          </DialogHeader>

          <div className="px-6 pb-6">
            <form action={handleSubmit} className="space-y-6 mt-6">
              {/* Información sobre precios personalizables */}
              <Card className="p-4 bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800">
                <div className="flex items-start gap-3">
                  <InfoIcon className="h-5 w-5 text-blue-600 dark:text-blue-400 mt-0.5 flex-shrink-0" />
                  <div className="space-y-2">
                    <h4 className="font-semibold text-blue-800 dark:text-blue-200">💡 Precios Personalizables</h4>
                    <p className="text-sm text-blue-700 dark:text-blue-300">
                      Los planes tienen un <strong>precio sugerido</strong> que se usa como referencia, pero puedes
                      personalizar el precio final para cada empresa según:
                    </p>
                    <ul className="text-sm text-blue-700 dark:text-blue-300 space-y-1 ml-4">
                      <li>• Negociaciones comerciales</li>
                      <li>• Descuentos por volumen o cliente fundador</li>
                      <li>• Servicios adicionales personalizados</li>
                      <li>• Condiciones especiales del contrato</li>
                    </ul>
                  </div>
                </div>
              </Card>

              {/* Selección de Empresa */}
              <div className="space-y-2">
                <Label htmlFor="company_id" className="text-sm font-medium text-foreground">
                  Empresa *
                </Label>
                <Select name="company_id" value={selectedCompany} onValueChange={setSelectedCompany} required>
                  <SelectTrigger className="rounded-xl border-input bg-background h-11">
                    <SelectValue placeholder="Selecciona una empresa" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl bg-background border shadow-lg z-[60]">
                    {eligibleCompanies.length === 0 ? (
                      <div className="p-4 text-center text-muted-foreground">
                        <AlertTriangleIcon className="h-8 w-8 mx-auto mb-2 text-orange-500" />
                        <p className="font-medium">No hay empresas elegibles</p>
                        <p className="text-sm">Solo empresas en estado "Activo" pueden activar suscripciones.</p>
                        <p className="text-xs mt-2">
                          Las empresas deben estar activas antes de poder asignarles una suscripción.
                        </p>
                      </div>
                    ) : (
                      eligibleCompanies.map((company) => (
                        <SelectItem key={company.id} value={company.id}>
                          <div className="flex items-center justify-between w-full">
                            <span className="font-medium">{company.name}</span>
                            <span className="ml-2 px-2 py-1 rounded-full text-xs bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
                              Activo
                            </span>
                          </div>
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
                {selectedCompanyData && (
                  <Card className="mt-2 p-3 bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800">
                    <div className="flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-300">
                      <CheckCircleIcon className="h-4 w-4" />
                      <span className="font-medium">Empresa seleccionada:</span>
                    </div>
                    <p className="text-sm text-emerald-600 dark:text-emerald-400 mt-1">
                      {selectedCompanyData.name} - {selectedCompanyData.contact_email}
                    </p>
                    <p className="text-xs text-emerald-500 dark:text-emerald-400 mt-1">
                      Estado: <span className="font-medium text-emerald-600">Activo ✓</span>
                    </p>
                  </Card>
                )}
              </div>

              {/* Selección de Plan */}
              <div className="space-y-2">
                <Label htmlFor="plan_id" className="text-sm font-medium text-foreground">
                  Plan *
                </Label>
                <Select name="plan_id" value={selectedPlanId} onValueChange={setSelectedPlanId} required>
                  <SelectTrigger className="rounded-xl border-input bg-background h-11">
                    <SelectValue placeholder="Selecciona un plan" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl bg-background border shadow-lg z-[60]">
                    {plans.map((plan) => (
                      <SelectItem key={plan.id} value={plan.id}>
                        <div className="flex items-center justify-between w-full">
                          <span className="font-medium">{plan.name}</span>
                          <span className="ml-2 text-sm text-muted-foreground">
                            {formatCurrency(plan.suggested_price || 0)}/
                            {plan.billing_cycle === "monthly" ? "mes" : "año"}
                          </span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {selectedPlan && (
                  <Card className="mt-2 p-3 bg-purple-50 dark:bg-purple-950/30 border-purple-200 dark:border-purple-800">
                    <div className="flex items-center gap-2 text-sm text-purple-700 dark:text-purple-300">
                      <CheckCircleIcon className="h-4 w-4" />
                      <span className="font-medium">Plan seleccionado:</span>
                    </div>
                    <p className="text-sm text-purple-600 dark:text-purple-400 mt-1">
                      {selectedPlan.name} - Precio sugerido: {formatCurrency(suggestedMonthly)}/mes
                    </p>
                    <p className="text-xs text-purple-500 dark:text-purple-400 mt-1">
                      💡 Los campos de precio se han prellenado con los valores sugeridos. Puedes modificarlos según la
                      negociación con el cliente.
                    </p>
                  </Card>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Precio Mensual */}
                <div className="space-y-2">
                  <Label htmlFor="monthly_price" className="text-sm font-medium text-foreground">
                    Precio Mensual Real (CLP) *
                  </Label>
                  <Input
                    name="monthly_price"
                    type="number"
                    step="1000"
                    value={monthlyPrice}
                    onChange={(e) => setMonthlyPrice(e.target.value)}
                    placeholder={suggestedMonthly.toString()}
                    className="rounded-xl border-input bg-background h-11"
                    required
                  />
                  {selectedPlan && monthlyPrice && (
                    <div className="text-xs text-muted-foreground">
                      Precio sugerido: {formatCurrency(suggestedMonthly)}
                      {monthlyDifference !== 0 && (
                        <span
                          className={`ml-2 font-medium ${
                            monthlyDifference > 0
                              ? "text-green-600 dark:text-green-400"
                              : "text-red-600 dark:text-red-400"
                          }`}
                        >
                          ({monthlyDifference > 0 ? "+" : ""}
                          {monthlyDifference.toFixed(1)}%)
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Precio Anual */}
                <div className="space-y-2">
                  <Label htmlFor="yearly_price" className="text-sm font-medium text-foreground">
                    Precio Anual Real (CLP)
                  </Label>
                  <Input
                    name="yearly_price"
                    type="number"
                    step="1000"
                    value={yearlyPrice}
                    onChange={(e) => setYearlyPrice(e.target.value)}
                    placeholder={Math.round(suggestedYearly).toString()}
                    className="rounded-xl border-input bg-background h-11"
                  />
                  {selectedPlan && yearlyPrice && (
                    <div className="text-xs text-muted-foreground">
                      Sugerido: {formatCurrency(Math.round(suggestedYearly))} (15% desc. anual)
                    </div>
                  )}
                </div>

                {/* Descuento */}
                <div className="space-y-2">
                  <Label htmlFor="discount_percentage" className="text-sm font-medium text-foreground">
                    Descuento Adicional (%)
                  </Label>
                  <Input
                    name="discount_percentage"
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    placeholder="0"
                    className="rounded-xl border-input bg-background h-11"
                  />
                  <p className="text-xs text-muted-foreground">Descuento sobre el precio ya ajustado</p>
                </div>

                {/* Duración de Suscripción */}
                <div className="space-y-2">
                  <Label htmlFor="subscription_months" className="text-sm font-medium text-foreground">
                    Duración (meses) *
                  </Label>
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

              {/* Advertencia de precio */}
              {showPriceWarning && (
                <Card className="p-4 bg-orange-50 dark:bg-orange-950/30 border-orange-200 dark:border-orange-800">
                  <div className="flex items-start gap-3">
                    <AlertTriangleIcon className="h-5 w-5 text-orange-600 dark:text-orange-400 mt-0.5 flex-shrink-0" />
                    <div className="space-y-1">
                      <h4 className="font-semibold text-orange-800 dark:text-orange-200">
                        ⚠️ Gran diferencia de precio detectada
                      </h4>
                      <p className="text-sm text-orange-700 dark:text-orange-300">
                        El precio mensual tiene una diferencia de {Math.abs(monthlyDifference).toFixed(1)}% respecto al
                        precio sugerido del plan.
                      </p>
                      <p className="text-sm text-orange-700 dark:text-orange-300">
                        Por favor, verifica que este precio personalizado sea correcto antes de continuar.
                      </p>
                    </div>
                  </div>
                </Card>
              )}

              {/* Razón del Descuento */}
              <div className="space-y-2">
                <Label htmlFor="discount_reason" className="text-sm font-medium text-foreground">
                  Razón del Precio Personalizado
                </Label>
                <Input
                  name="discount_reason"
                  placeholder="Ej: Cliente fundador, Negociación comercial, Servicios adicionales, etc."
                  className="rounded-xl border-input bg-background h-11"
                />
                <p className="text-xs text-muted-foreground">Documenta por qué este precio difiere del sugerido</p>
              </div>

              {/* Notas */}
              <div className="space-y-2">
                <Label htmlFor="notes" className="text-sm font-medium text-foreground">
                  Notas Internas
                </Label>
                <Textarea
                  name="notes"
                  placeholder="Notas adicionales sobre esta suscripción..."
                  className="rounded-xl border-input bg-background min-h-[100px] resize-none"
                  rows={3}
                />
              </div>

              {/* Información Importante */}
              <Card className="p-4 bg-gradient-to-r from-emerald-50 to-green-50 dark:from-emerald-950/30 dark:to-green-950/30 border-emerald-200 dark:border-emerald-800">
                <div className="flex items-start gap-3">
                  <CheckCircleIcon className="h-5 w-5 text-emerald-600 mt-0.5 flex-shrink-0" />
                  <div className="space-y-2">
                    <h4 className="font-semibold text-emerald-800 dark:text-emerald-200">
                      ¿Qué sucederá al activar esta suscripción?
                    </h4>
                    <ul className="text-sm text-emerald-700 dark:text-emerald-300 space-y-1">
                      <li>• Se creará una suscripción activa con las fechas calculadas</li>
                      <li>• La empresa podrá ser facturada inmediatamente</li>
                      <li>• Se asignará el plan seleccionado con el precio personalizado</li>
                      <li>• Se calculará la próxima fecha de facturación (1 mes después)</li>
                      <li>• La empresa mantendrá su estado "Activo"</li>
                    </ul>
                  </div>
                </div>
              </Card>

              <div className="flex gap-3 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  className="flex-1 rounded-xl bg-transparent"
                  disabled={loading}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  className="flex-1 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 rounded-xl"
                  disabled={loading || !selectedCompany || !selectedPlanId || !monthlyPrice}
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
              </div>
            </form>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
