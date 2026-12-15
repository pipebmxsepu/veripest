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
import { Loader2Icon, PlayIcon, ArrowRightIcon, ChevronDownIcon, ChevronUpIcon } from "lucide-react"
import { Card } from "@/components/ui/card"

interface Company {
  id: string
  name: string
  status: string
  plan_id?: string | null
  contact_email: string
}

interface Plan {
  id: string
  name: string
  suggested_price: number | null
  billing_cycle: string
  is_active?: boolean
  limits?: { max_admins: number | null; max_technicians: number | null } | null
}

interface ActivateSubscriptionFromPlansProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  companies: Company[]
  plans: Plan[]
  onSuccess: () => void
  preSelectedCompanyId?: string
  mode?: "activate" | "change"
  currentPlanName?: string
}

export function ActivateSubscriptionFromPlans({
  open,
  onOpenChange,
  companies,
  plans,
  onSuccess,
  preSelectedCompanyId,
  mode = "activate",
  currentPlanName,
}: ActivateSubscriptionFromPlansProps) {
  const [loading, setLoading] = useState(false)
  const [selectedCompany, setSelectedCompany] = useState<string>("")
  const [selectedPlanId, setSelectedPlanId] = useState<string>("")
  const [monthlyPrice, setMonthlyPrice] = useState<string>("")
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [yearlyPrice, setYearlyPrice] = useState<string>("")
  const [subscriptionMonths, setSubscriptionMonths] = useState<string>("12")
  const { toast } = useToast()

  const selectedPlan = plans.find((p) => p.id === selectedPlanId)
  const suggestedMonthly = selectedPlan?.billing_cycle === "yearly" ? null : selectedPlan?.suggested_price ?? null
  const isChange = mode === "change"

  useEffect(() => {
    if (open && preSelectedCompanyId) setSelectedCompany(preSelectedCompanyId)
  }, [open, preSelectedCompanyId])

  useEffect(() => {
    if (!open) {
      setSelectedCompany("")
      setSelectedPlanId("")
      setMonthlyPrice("")
      setYearlyPrice("")
      setSubscriptionMonths("12")
      setShowAdvanced(false)
    }
  }, [open])

  useEffect(() => {
    if (selectedPlan) {
      setMonthlyPrice(suggestedMonthly?.toString() ?? "")
      setYearlyPrice(selectedPlan.billing_cycle === "yearly" ? selectedPlan.suggested_price?.toString() ?? "" : "")
    }
  }, [selectedPlanId, selectedPlan, suggestedMonthly])

  const monthlyDifference = monthlyPrice && suggestedMonthly !== null && suggestedMonthly > 0
    ? ((Number.parseFloat(monthlyPrice) - suggestedMonthly) / suggestedMonthly) * 100
    : 0

  const eligibleCompanies = companies.filter((c) => c.status === "active" || c.status === "trial" || c.status === "inactive")
  const selectedCompanyData = eligibleCompanies.find((c) => c.id === selectedCompany)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedCompany) { toast({ title: "Error", description: "Selecciona una empresa", variant: "destructive" }); return }
    if (!selectedPlanId) { toast({ title: "Error", description: "Selecciona un plan", variant: "destructive" }); return }
    if (!Number.isFinite(Number(monthlyPrice)) || Number(monthlyPrice) <= 0) { toast({ title: "Error", description: "Precio mensual inválido", variant: "destructive" }); return }

    setLoading(true)
    try {
      const formData = new FormData()
      formData.append("company_id", selectedCompany)
      formData.append("plan_id", selectedPlanId)
      formData.append("monthly_price", monthlyPrice)
      formData.append("yearly_price", yearlyPrice)
      formData.append("subscription_months", subscriptionMonths)
      formData.append("replace_existing", isChange ? "true" : "false")
      formData.append("discount_percentage", "0")
      formData.append("discount_reason", "")
      formData.append("notes", "")

      const result = await activateCompanySubscription(formData)
      if (result.success) {
        toast({ title: isChange ? "Plan cambiado" : "Suscripción activada", description: result.message })
        onOpenChange(false)
        onSuccess()
      } else {
        toast({ title: "Error", description: result.message, variant: "destructive" })
      }
    } catch {
      toast({ title: "Error", description: "Error inesperado", variant: "destructive" })
    } finally {
      setLoading(false)
    }
  }

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", minimumFractionDigits: 0 }).format(amount)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold">
            {isChange ? `Cambiar Plan${selectedCompanyData ? `: ${selectedCompanyData.name}` : ""}` : "Activar Suscripción"}
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            {isChange
              ? "Selecciona el nuevo plan para esta empresa. Se reemplazará la suscripción actual."
              : "Asigna un plan a una empresa para activar su suscripción."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-2">
          {/* Empresa */}
          <div className="space-y-2">
            <Label className="text-sm font-medium">Empresa *</Label>
            <Select value={selectedCompany} onValueChange={setSelectedCompany}>
              <SelectTrigger className="h-10"><SelectValue placeholder="Selecciona una empresa" /></SelectTrigger>
              <SelectContent>
                {eligibleCompanies.length === 0 ? (
                  <div className="p-3 text-center text-muted-foreground text-sm">No hay empresas elegibles</div>
                ) : eligibleCompanies.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    <span className="font-medium">{c.name}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Plan actual (solo en modo change) */}
          {isChange && currentPlanName && (
            <Card className="p-3 bg-muted/50 border">
              <p className="text-xs text-muted-foreground">Plan actual</p>
              <p className="text-sm font-medium">{currentPlanName}</p>
            </Card>
          )}

          {/* Plan */}
          <div className="space-y-2">
            <Label className="text-sm font-medium">{isChange ? "Nuevo Plan *" : "Plan *"}</Label>
            <Select value={selectedPlanId} onValueChange={setSelectedPlanId}>
              <SelectTrigger className="h-10"><SelectValue placeholder="Selecciona un plan" /></SelectTrigger>
              <SelectContent>
                {plans.filter(p => p.is_active !== false).map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    <div className="flex items-center justify-between w-full">
                      <span className="font-medium">{p.name}</span>
                      <span className="ml-3 text-xs text-muted-foreground">
                        {p.suggested_price == null ? "A cotizar" : `${formatCurrency(p.suggested_price)}/${p.billing_cycle === "yearly" ? "año" : "mes"}`}
                      </span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Precio */}
          <div className="space-y-2">
            <Label className="text-sm font-medium">Precio Mensual (CLP) *</Label>
            <Input type="number" min="0.01" step="0.01" value={monthlyPrice} onChange={(e) => setMonthlyPrice(e.target.value)} placeholder={suggestedMonthly?.toString() ?? "Monto mensual acordado"} className="h-10" />
            {selectedPlan?.suggested_price === null && (
              <p className="text-xs text-muted-foreground">Ingresa el monto mensual acordado en la cotización.</p>
            )}
            {selectedPlan && monthlyPrice && monthlyDifference !== 0 && (
              <p className={`text-xs ${monthlyDifference > 0 ? "text-green-600" : "text-red-600"}`}>
                {monthlyDifference > 0 ? "+" : ""}{monthlyDifference.toFixed(1)}% vs precio sugerido
              </p>
            )}
          </div>

          {/* Opciones avanzadas (colapsadas) */}
          <div className="border-t border-border pt-3">
            <button type="button" onClick={() => setShowAdvanced(!showAdvanced)} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors">
              {showAdvanced ? <ChevronUpIcon className="h-3 w-3" /> : <ChevronDownIcon className="h-3 w-3" />}
              Más opciones
            </button>
            {showAdvanced && (
              <div className="grid grid-cols-2 gap-3 mt-3">
                <div className="space-y-1">
                  <Label className="text-xs font-medium">Duración (meses)</Label>
                  <Select value={subscriptionMonths} onValueChange={setSubscriptionMonths}>
                    <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">1 mes</SelectItem>
                      <SelectItem value="3">3 meses</SelectItem>
                      <SelectItem value="6">6 meses</SelectItem>
                      <SelectItem value="12">12 meses</SelectItem>
                      <SelectItem value="24">24 meses</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-medium">Precio anual acordado (opcional)</Label>
                  <Input type="number" min="0.01" step="0.01" value={yearlyPrice} onChange={(e) => setYearlyPrice(e.target.value)} className="h-9 text-xs" />
                </div>
                <div className="space-y-1 col-span-2">
                  <Label className="text-xs font-medium">Razón del precio</Label>
                  <Input name="discount_reason" placeholder="Ej: Cliente fundador..." className="h-9 text-xs" />
                </div>
                <div className="space-y-1 col-span-2">
                  <Label className="text-xs font-medium">Notas</Label>
                  <Textarea name="notes" placeholder="Notas internas..." className="min-h-[60px] resize-none text-xs" rows={2} />
                </div>
              </div>
            )}
          </div>

          {/* Resumen */}
          {selectedPlan && monthlyPrice && (
            <Card className="p-3 bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800">
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300 mb-1">Resumen</p>
              <div className="text-sm text-emerald-600 dark:text-emerald-400 space-y-0.5">
                <p>Plan: <strong>{selectedPlan.name}</strong></p>
                <p>Precio: <strong>{formatCurrency(Number.parseFloat(monthlyPrice))}/mes</strong></p>
                {selectedPlan.limits && (
                  <p className="text-xs text-emerald-500">
                    Límites: {selectedPlan.limits.max_admins ?? "∞"} admins · {selectedPlan.limits.max_technicians ?? "∞"} técnicos
                  </p>
                )}
              </div>
            </Card>
          )}

          {/* Acciones */}
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="flex-1" disabled={loading}>
              Cancelar
            </Button>
            <Button type="submit" className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90" disabled={loading || !selectedCompany || !selectedPlanId || !monthlyPrice}>
              {loading ? <><Loader2Icon className="mr-2 h-4 w-4 animate-spin" /> Procesando...</> :
                isChange ? <><ArrowRightIcon className="mr-2 h-4 w-4" /> Confirmar Cambio</> :
                <><PlayIcon className="mr-2 h-4 w-4" /> Activar</>}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
