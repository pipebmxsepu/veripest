"use client"

import type React from "react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { useToast } from "@/components/ui/use-toast"
import { Loader2Icon, PauseIcon, XCircleIcon, AlertTriangleIcon, DollarSignIcon } from "lucide-react"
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
  const [confirmName, setConfirmName] = useState("")
  const { toast } = useToast()

  const isPause = action === "pause"
  const canSubmit = notes.trim().length >= 10 && confirmName.trim().toLowerCase() === company?.name.toLowerCase()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!subscription || !action || !canSubmit) return

    setLoading(true)
    try {
      const formData = new FormData()
      formData.append("subscription_id", subscription.id)
      formData.append("status", isPause ? "paused" : "cancelled")
      formData.append("notes", notes)
      formData.append("monthly_price", subscription.monthly_price.toString())
      if (subscription.yearly_price != null) formData.append("yearly_price", subscription.yearly_price.toString())
      formData.append("discount_percentage", (subscription.discount_percentage || 0).toString())
      if (subscription.discount_reason) formData.append("discount_reason", subscription.discount_reason)

      const { updateCompanySubscription } = await import("@/actions/billing")
      const result = await updateCompanySubscription(formData)

      if (result.success) {
        toast({ title: isPause ? "Suscripción Pausada" : "Suscripción Cancelada", description: result.message })
        onOpenChange(false)
        setNotes("")
        setConfirmName("")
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

  if (!company || !subscription || !action) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className={`text-xl font-bold flex items-center gap-2 ${isPause ? "text-orange-600" : "text-red-600"}`}>
            {isPause ? <PauseIcon className="h-5 w-5" /> : <XCircleIcon className="h-5 w-5" />}
            {isPause ? "Pausar Suscripción" : "Cancelar Suscripción"}
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            {isPause
              ? "La suscripción se pausará temporalmente. Podrás reactivarla después."
              : "Esta acción cancela la suscripción permanentemente."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-2">
          {/* Info empresa + plan */}
          <Card className="p-3 bg-muted/50 border">
            <div className="flex items-center justify-between mb-2">
              <p className="font-semibold text-sm">{company.name}</p>
              <Badge variant={isPause ? "secondary" : "destructive"} className="text-xs">
                {isPause ? "Pausar" : "Cancelar"}
              </Badge>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
              <div><span className="font-medium text-foreground">Plan:</span> {subscription.plan_name}</div>
              <div><span className="font-medium text-foreground">Precio:</span> {formatCurrency(subscription.monthly_price)}/mes</div>
              <div><span className="font-medium text-foreground">Próximo cobro:</span> {new Date(subscription.next_billing_date).toLocaleDateString("es-CL")}</div>
            </div>
          </Card>

          {/* Impacto financiero */}
          <Card className={`p-3 border ${isPause ? "bg-orange-50 dark:bg-orange-950/30 border-orange-200 dark:border-orange-800" : "bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800"}`}>
            <div className="flex items-center gap-2 mb-1">
              <DollarSignIcon className={`h-4 w-4 ${isPause ? "text-orange-600" : "text-red-600"}`} />
              <p className={`text-xs font-semibold ${isPause ? "text-orange-700 dark:text-orange-300" : "text-red-700 dark:text-red-300"}`}>
                Impacto
              </p>
            </div>
            <ul className={`text-xs space-y-0.5 ${isPause ? "text-orange-600 dark:text-orange-400" : "text-red-600 dark:text-red-400"}`}>
              <li>• Ingreso mensual: <strong>{formatCurrency(subscription.monthly_price)}</strong></li>
              <li>• {isPause ? "Se pausarán facturaciones" : "No se generarán más facturas"}</li>
              <li>• {isPause ? "La empresa mantiene su estado" : "La empresa quedará activa sin suscripción"}</li>
            </ul>
          </Card>

          {/* Motivo */}
          <div className="space-y-1">
            <Label className="text-sm font-medium">Motivo (mínimo 10 caracteres) *</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={isPause ? "Ej: Pausa temporal por reorganización interna..." : "Ej: Cliente decidió no continuar con el servicio..."}
              className="min-h-[80px] resize-none text-sm"
              rows={3}
            />
            {notes.length > 0 && notes.length < 10 && (
              <p className="text-xs text-destructive">Faltan {10 - notes.length} caracteres</p>
            )}
          </div>

          {/* Doble confirmación */}
          <div className="space-y-1">
            <Label className="text-sm font-medium">Escribe el nombre de la empresa para confirmar *</Label>
            <Input
              value={confirmName}
              onChange={(e) => setConfirmName(e.target.value)}
              placeholder={company.name}
              className="h-9 text-sm"
            />
            {confirmName.length > 0 && confirmName.toLowerCase() !== company.name.toLowerCase() && (
              <p className="text-xs text-destructive">No coincide con el nombre de la empresa</p>
            )}
          </div>

          {/* Acciones */}
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => { onOpenChange(false); setNotes(""); setConfirmName("") }} className="flex-1" disabled={loading}>
              Cancelar
            </Button>
            <Button type="submit" className={`flex-1 text-white ${isPause ? "bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700" : "bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700"}`} disabled={loading || !canSubmit}>
              {loading ? <><Loader2Icon className="mr-2 h-4 w-4 animate-spin" /> Procesando...</> :
                isPause ? <><PauseIcon className="mr-2 h-4 w-4" /> Pausar Suscripción</> :
                <><XCircleIcon className="mr-2 h-4 w-4" /> Cancelar Suscripción</>}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
