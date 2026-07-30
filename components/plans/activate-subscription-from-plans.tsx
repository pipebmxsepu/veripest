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
  preSelectedCompanyId?: string
}

export function ActivateSubscriptionFromPlans({
  open,
  onOpenChange,
  companies,
  plans,
  onSuccess,
  preSelectedCompanyId,
}: ActivateSubscriptionFromPlansProps) {
  const [loading, setLoading] = useState(false)
  const [selectedCompany, setSelectedCompany] = useState<string>("")
  const [selectedPlanId, setSelectedPlanId] = useState<string>("")
  const [monthlyPrice, setMonthlyPrice] = useState<string>("")
  const [yearlyPrice, setYearlyPrice] = useState<string>("")
  const [subscriptionMonths, setSubscriptionMonths] = useState<string>("12")
  const { toast } = useToast()

  const selectedPlan = plans.find((p) => p.id === selectedPlanId)
  const suggestedMonthly = selectedPlan?.suggested_price || 0
  const suggestedYearly = suggestedMonthly * 12 * 0.85

  // Pre-select company when dialog opens
  useEffect(() => {
    if (open && preSelectedCompanyId) {
      setSelectedCompany(preSelectedCompanyId)
    }
  }, [open, preSelectedCompanyId])

  // Reset state when dialog closes
  useEffect(() => {
    if (!open) {
      setSelectedCompany("")
      setSelectedPlanId("")
      setMonthlyPrice("")
      setYearlyPrice("")
      setSubscriptionMonths("12")
    }
  }, [open])

  // Auto-fill prices when plan is selected
  useEffect(() => {
    if (selectedPlan) {
      setMonthlyPrice(suggestedMonthly.toString())
      setYearlyPrice(Math.round(suggestedYearly).toString())
    }
  }, [selectedPlanId, selectedPlan, suggestedMonthly, suggestedYearly])

  const monthlyDifference =
    monthlyPrice && suggestedMonthly > 0
      ? ((Number.parseFloat(monthlyPrice) - suggestedMonthly) / suggestedMonthly) * 100
      : 0

  const showPriceWarning = Math.abs(monthlyDifference) > 30

  // Show all companies that don't have an active subscription
  const eligibleCompanies = companies.filter((company) => company.status === "active" || company.status === "trial" || company.status === "inactive")

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!selectedCompany) {
      toast({ title: "Error", description: "Selecciona una empresa", variant: "destructive" })
      return
    }
    if (!selectedPlanId) {
      toast({ title: "Error", description: "Selecciona un plan", variant: "destructive" })
      return
    }
    if (!monthlyPrice || Number.parseFloat(monthlyPrice) <= 0) {
      toast({ title: "Error", description: "Ingresa un precio mensual válido", variant: "destructive" })
      return
    }

    setLoading(true)
    try {
      const formData = new FormData()
      formData.append("company_id", selectedCompany)
      formData.append("plan_id", selectedPlanId)
      formData.append("monthly_price", monthlyPrice)
      formData.append("yearly_price", yearlyPrice || monthlyPrice)
      formData.append("subscription_months", subscriptionMonths)
      formData.append("discount_percentage", "0")
      formData.append("discount_reason", "")
      formData.append("notes", "")

      const result = await activateCompanySubscription(formData)

      if (result.success) {
        toast({ title: "Suscripción Activada", description: result.message })
        onOpenChange(false)
      } else {
        toast({ title: "Error", description: result.message, variant: "destructive" })
      }
    } catch (error) {
      toast({ title: "Error", description: "Error inesperado al activar la suscripción", variant: "destructive" })
    } finally {
      setLoading(false)
    }
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", minimumFractionDigits: 0 }).format(amount)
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
            <form onSubmit={handleSubmit} className="space-y-6 mt-6">
              {/* Info card */}
              <Card className="p-4 bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800">
                <div className="flex items-start gap-3">
                  <InfoIcon className="h-5 w-5 text-blue-600 dark:text-blue-400 mt-0.5 flex-shrink-0" />
                  <div className="space-y-2">
                    <h4 className="font-semibold text-blue-800 dark:text-blue-200">Precios Personalizables</h4>
                    <p className="text-sm text-blue-700 dark:text-blue-300">
                      Los planes tienen un <strong>precio sugerido</strong> que se usa como referencia, pero puedes
                      personalizar el precio final para cada empresa.
                    </p>
                  </div>
                </div>
              </Card>

              {/* Company Select */}
              <div className="space-y-2">
                <Label className="text-sm font-medium text-foreground">Empresa *</Label>
                <Select value={selectedCompany} onValueChange={setSelectedCompany}>
                  <SelectTrigger className="rounded-xl border-input bg-background h-11">
                    <SelectValue placeholder="Selecciona una empresa" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl bg-background border shadow-lg">
                    {eligibleCompanies.length === 0 ? (
                      <div className="p-4 text-center text-muted-foreground">
                        <AlertTriangleIcon className="h-8 w-8 mx-auto mb-2 text-orange-500" />
                        <p className="font-medium">No hay empresas elegibles</p>
                      </div>
                    ) : (
                      eligibleCompanies.map((company) => (
                        <SelectItem key={company.id} value={company.id}>
                          <div className="flex items-center justify-between w-full">
                            <span className="font-medium">{company.name}</span>
                            <span className={`ml-2 px-2 py-1 rounded-full text-xs ${
                              company.status === "active" ? "bg-emerald-100 text-emerald-700" :
                              company.status === "trial" ? "bg-blue-100 text-blue-700" :
                              "bg-gray-100 text-gray-700"
                            }`}>
                              {company.status === "active" ? "Activo" : company.status === "trial" ? "Prueba" : "Inactivo"}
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
                      <span className="font-medium">{selectedCompanyData.name}</span>
                      <span className="text-emerald-500">- {selectedCompanyData.contact_email}</span>
                    </div>
                  </Card>
                )}
              </div>

              {/* Plan Select */}
              <div className="space-y-2">
                <Label className="text-sm font-medium text-foreground">Plan *</Label>
                <Select value={selectedPlanId} onValueChange={setSelectedPlanId}>
                  <SelectTrigger className="rounded-xl border-input bg-background h-11">
                    <SelectValue placeholder="Selecciona un plan" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl bg-background border shadow-lg">
                    {plans.map((plan) => (
                      <SelectItem key={plan.id} value={plan.id}>
                        <div className="flex items-center justify-between w-full">
                          <span className="font-medium">{plan.name}</span>
                          <span className="ml-2 text-sm text-muted-foreground">
                            {formatCurrency(plan.suggested_price || 0)}/{plan.billing_cycle === "monthly" ? "mes" : "año"}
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
                      <span className="font-medium">{selectedPlan.name}</span>
                      <span className="text-purple-500">- Precio sugerido: {formatCurrency(suggestedMonthly)}/mes</span>
                    </div>
                  </Card>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Monthly Price */}
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-foreground">Precio Mensual (CLP) *</Label>
                  <Input
                    type="number"
                    step="1000"
                    value={monthlyPrice}
                    onChange={(e) => setMonthlyPrice(e.target.value)}
                    placeholder={suggestedMonthly.toString()}
                    className="rounded-xl border-input bg-background h-11"
                  />
                  {selectedPlan && monthlyPrice && (
                    <div className="text-xs text-muted-foreground">
                      Sugerido: {formatCurrency(suggestedMonthly)}
                      {monthlyDifference !== 0 && (
                        <span className={`ml-2 font-medium ${monthlyDifference > 0 ? "text-green-600" : "text-red-600"}`}>
                          ({monthlyDifference > 0 ? "+" : ""}{monthlyDifference.toFixed(1)}%)
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Yearly Price */}
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-foreground">Precio Anual (CLP)</Label>
                  <Input
                    type="number"
                    step="1000"
                    value={yearlyPrice}
                    onChange={(e) => setYearlyPrice(e.target.value)}
                    placeholder={Math.round(suggestedYearly).toString()}
                    className="rounded-xl border-input bg-background h-11"
                  />
                </div>

                {/* Duration */}
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-foreground">Duración (meses) *</Label>
                  <Select value={subscriptionMonths} onValueChange={setSubscriptionMonths}>
                    <SelectTrigger className="rounded-xl border-input bg-background h-11">
                      <SelectValue placeholder="Selecciona duración" />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl bg-background border shadow-lg">
                      <SelectItem value="1">1 mes</SelectItem>
                      <SelectItem value="3">3 meses</SelectItem>
                      <SelectItem value="6">6 meses</SelectItem>
                      <SelectItem value="12">12 meses (recomendado)</SelectItem>
                      <SelectItem value="24">24 meses</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Discount */}
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-foreground">Descuento Adicional (%)</Label>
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
              </div>

              {/* Price warning */}
              {showPriceWarning && (
                <Card className="p-4 bg-orange-50 dark:bg-orange-950/30 border-orange-200 dark:border-orange-800">
                  <div className="flex items-start gap-3">
                    <AlertTriangleIcon className="h-5 w-5 text-orange-600 dark:text-orange-400 mt-0.5 flex-shrink-0" />
                    <div className="space-y-1">
                      <h4 className="font-semibold text-orange-800 dark:text-orange-200">
                        Gran diferencia de precio detectada
                      </h4>
                      <p className="text-sm text-orange-700 dark:text-orange-300">
                        El precio mensual tiene una diferencia de {Math.abs(monthlyDifference).toFixed(1)}% respecto al
                        precio sugerido del plan.
                      </p>
                    </div>
                  </div>
                </Card>
              )}

              {/* Reason */}
              <div className="space-y-2">
                <Label className="text-sm font-medium text-foreground">Razón del Precio Personalizado</Label>
                <Input
                  name="discount_reason"
                  placeholder="Ej: Cliente fundador, Negociación comercial..."
                  className="rounded-xl border-input bg-background h-11"
                />
              </div>

              {/* Notes */}
              <div className="space-y-2">
                <Label className="text-sm font-medium text-foreground">Notas Internas</Label>
                <Textarea
                  name="notes"
                  placeholder="Notas adicionales sobre esta suscripción..."
                  className="rounded-xl border-input bg-background min-h-[80px] resize-none"
                  rows={2}
                />
              </div>

              {/* Actions */}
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
                      Activando...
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
