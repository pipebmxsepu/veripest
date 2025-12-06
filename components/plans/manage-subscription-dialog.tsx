"use client"

import type React from "react"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/use-toast"
import { Loader2Icon, PauseIcon, XCircleIcon, AlertTriangleIcon, InfoIcon } from "lucide-react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

interface Company {
  id: string
  name: string
  contact_email: string
  status: string
}

interface Subscription {
  id: string
  company_id: string
  plan_id: string
  plan_name: string
  monthly_price: number
  yearly_price?: number | null
  discount_percentage?: number
  discount_reason?: string | null
  next_billing_date: string
  status: string
}

interface ManageSubscriptionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  company: Company | null
  subscription: Subscription | null
  action: "pause" | "cancel" | null
  onSuccess: () => void
}

export function ManageSubscriptionDialog({
  open,
  onOpenChange,
  company,
  subscription,
  action,
  onSuccess,
}: ManageSubscriptionDialogProps) {
  const [loading, setLoading] = useState(false)
  const [notes, setNotes] = useState("")
  const { toast } = useToast()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!subscription || !action) return

    setLoading(true)
    try {
      const formData = new FormData()
      formData.append("subscription_id", subscription.id)
      formData.append("status", action === "pause" ? "paused" : "cancelled")
      formData.append("notes", notes)

      // IMPORTANTE: Incluir TODOS los campos obligatorios que requiere updateCompanySubscription
      formData.append("monthly_price", subscription.monthly_price.toString())

      // Incluir yearly_price si existe
      if (subscription.yearly_price !== null && subscription.yearly_price !== undefined) {
        formData.append("yearly_price", subscription.yearly_price.toString())
      }

      // Incluir discount_percentage (usar 0 si no existe)
      formData.append("discount_percentage", (subscription.discount_percentage || 0).toString())

      // Incluir discount_reason si existe
      if (subscription.discount_reason) {
        formData.append("discount_reason", subscription.discount_reason)
      }

      // Importar la acción dinámicamente
      const { updateCompanySubscription } = await import("@/actions/billing")
      const result = await updateCompanySubscription(formData)

      if (result.success) {
        toast({
          title: action === "pause" ? "⏸️ Suscripción Pausada" : "❌ Suscripción Cancelada",
          description: result.message,
        })
        onOpenChange(false)
        setNotes("")
        onSuccess()
      } else {
        toast({
          title: "❌ Error",
          description: result.message,
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error managing subscription:", error)
      toast({
        title: "❌ Error",
        description: "Error inesperado al gestionar la suscripción",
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

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("es-CL", {
      year: "numeric",
      month: "long",
      day: "numeric",
    })
  }

  if (!company || !subscription || !action) return null

  const isPause = action === "pause"

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-2xl max-h-[90vh] bg-background border shadow-2xl rounded-2xl overflow-hidden">
        <div className="max-h-[85vh] overflow-y-auto">
          <DialogHeader className="pb-6 px-6 pt-6 border-b border-border">
            <DialogTitle
              className={`text-2xl font-bold flex items-center ${
                isPause
                  ? "bg-gradient-to-r from-orange-600 via-orange-600 to-orange-700 bg-clip-text text-transparent"
                  : "bg-gradient-to-r from-red-600 via-red-600 to-red-700 bg-clip-text text-transparent"
              }`}
            >
              {isPause ? (
                <>
                  <PauseIcon className="mr-3 h-6 w-6 text-orange-600" />
                  Pausar Suscripción
                </>
              ) : (
                <>
                  <XCircleIcon className="mr-3 h-6 w-6 text-red-600" />
                  Cancelar Suscripción
                </>
              )}
            </DialogTitle>
            <DialogDescription className="text-base text-muted-foreground">
              {isPause
                ? "La suscripción se pausará temporalmente. Podrás reactivarla más tarde."
                : "La suscripción se cancelará permanentemente. Esta acción afectará el estado de la empresa."}
            </DialogDescription>
          </DialogHeader>

          <div className="px-6 pb-6">
            <form onSubmit={handleSubmit} className="space-y-6 mt-6">
              {/* Información de la empresa */}
              <Card className="p-4 bg-muted/50 border">
                <div className="space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-semibold text-foreground text-lg">{company.name}</h3>
                      <p className="text-sm text-muted-foreground">{company.contact_email}</p>
                    </div>
                    <Badge variant="default">{company.status === "active" ? "Activa" : company.status}</Badge>
                  </div>

                  <div className="pt-3 border-t border-border space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Plan:</span>
                      <span className="font-medium text-foreground">{subscription.plan_name}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Precio mensual:</span>
                      <span className="font-medium text-foreground">{formatCurrency(subscription.monthly_price)}</span>
                    </div>
                    {subscription.yearly_price && (
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Precio anual:</span>
                        <span className="font-medium text-foreground">{formatCurrency(subscription.yearly_price)}</span>
                      </div>
                    )}
                    {subscription.discount_percentage && subscription.discount_percentage > 0 && (
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Descuento:</span>
                        <span className="font-medium text-green-600">{subscription.discount_percentage}%</span>
                      </div>
                    )}
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Próxima facturación:</span>
                      <span className="font-medium text-foreground">{formatDate(subscription.next_billing_date)}</span>
                    </div>
                  </div>
                </div>
              </Card>

              {/* Advertencia */}
              <Card
                className={`p-4 ${
                  isPause
                    ? "bg-orange-50 dark:bg-orange-950/30 border-orange-200 dark:border-orange-800"
                    : "bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800"
                }`}
              >
                <div className="flex items-start gap-3">
                  <AlertTriangleIcon
                    className={`h-5 w-5 mt-0.5 flex-shrink-0 ${
                      isPause ? "text-orange-600 dark:text-orange-400" : "text-red-600 dark:text-red-400"
                    }`}
                  />
                  <div className="space-y-2">
                    <h4
                      className={`font-semibold ${
                        isPause ? "text-orange-800 dark:text-orange-200" : "text-red-800 dark:text-red-200"
                      }`}
                    >
                      {isPause ? "⚠️ Consecuencias de Pausar" : "⚠️ Consecuencias de Cancelar"}
                    </h4>
                    <ul
                      className={`text-sm space-y-1 ${
                        isPause ? "text-orange-700 dark:text-orange-300" : "text-red-700 dark:text-red-300"
                      }`}
                    >
                      {isPause ? (
                        <>
                          <li>• La suscripción se pausará temporalmente</li>
                          <li>• No se generarán nuevas facturas durante la pausa</li>
                          <li>• La empresa mantendrá su estado actual</li>
                          <li>• Podrás reactivar la suscripción cuando lo desees</li>
                          <li>• El acceso a servicios puede verse limitado</li>
                        </>
                      ) : (
                        <>
                          <li>• La suscripción se cancelará permanentemente</li>
                          <li>• No se generarán más facturas automáticamente</li>
                          <li>• La empresa pasará a estado "Trial" (30 días de prueba)</li>
                          <li>• Deberás crear una nueva suscripción para reactivar</li>
                          <li>• El historial de facturación se mantendrá</li>
                        </>
                      )}
                    </ul>
                  </div>
                </div>
              </Card>

              {/* Información adicional */}
              <Card className="p-4 bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800">
                <div className="flex items-start gap-3">
                  <InfoIcon className="h-5 w-5 text-blue-600 dark:text-blue-400 mt-0.5 flex-shrink-0" />
                  <div className="space-y-1">
                    <h4 className="font-semibold text-blue-800 dark:text-blue-200">
                      {isPause ? "💡 Sobre Pausar Suscripciones" : "💡 Sobre Cancelar Suscripciones"}
                    </h4>
                    <p className="text-sm text-blue-700 dark:text-blue-300">
                      {isPause
                        ? "Pausar es útil para situaciones temporales como vacaciones, reorganización interna o problemas de pago temporales. La suscripción puede reactivarse fácilmente."
                        : "Cancelar es permanente y se usa cuando el cliente ya no desea el servicio. La empresa volverá a periodo de prueba y podrás crear una nueva suscripción si lo solicita más tarde."}
                    </p>
                  </div>
                </div>
              </Card>

              {/* Motivo/Notas */}
              <div className="space-y-2">
                <Label htmlFor="notes" className="text-sm font-medium text-foreground">
                  Motivo {isPause ? "de la Pausa" : "de la Cancelación"} *
                </Label>
                <Textarea
                  id="notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={
                    isPause
                      ? "Ej: Cliente solicitó pausa temporal por reorganización interna..."
                      : "Ej: Cliente decidió no continuar con el servicio..."
                  }
                  className="rounded-xl border-input bg-background min-h-[120px] resize-none"
                  rows={4}
                  required
                />
                <p className="text-xs text-muted-foreground">
                  Es importante documentar el motivo para referencia futura
                </p>
              </div>

              <div className="flex gap-3 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    onOpenChange(false)
                    setNotes("")
                  }}
                  className="flex-1 rounded-xl bg-transparent"
                  disabled={loading}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  className={`flex-1 text-white shadow-lg hover:shadow-xl transition-all duration-300 rounded-xl ${
                    isPause
                      ? "bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700"
                      : "bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700"
                  }`}
                  disabled={loading || !notes.trim()}
                >
                  {loading ? (
                    <>
                      <Loader2Icon className="mr-2 h-5 w-5 animate-spin" />
                      Procesando...
                    </>
                  ) : (
                    <>
                      {isPause ? (
                        <>
                          <PauseIcon className="mr-2 h-5 w-5" />
                          Confirmar Pausa
                        </>
                      ) : (
                        <>
                          <XCircleIcon className="mr-2 h-5 w-5" />
                          Confirmar Cancelación
                        </>
                      )}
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
