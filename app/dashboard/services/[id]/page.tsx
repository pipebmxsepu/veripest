"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
  ArrowLeft,
  Award,
  Calendar,
  Clock,
  MapPin,
  User,
  FileText,
  CheckCircle2,
  Repeat,
  CreditCard,
  Building2,
  Hash,
  Loader2,
  AlertCircle,
  Plus,
  PencilLine,
  ClipboardList,
  Trash2,
} from "lucide-react"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import { getServiceById, cancelService, deleteService } from "@/actions/services"
import { getExecutionInspectionsForAdmin } from "@/actions/service-execution"
import { getServiceIncome } from "@/actions/financial-incomes"
import { sendServiceEmail, finalizeService } from "@/actions/certificates"
import { DeviceInspectionDetail } from "./components/device-inspection-detail"
import { CertificatePanel } from "./components/certificate-panel"
import { RegisterPaymentModal } from "./components/register-payment-modal"
import { EditServiceModal } from "./components/edit-service-modal"
import { ServiceCompletionWizard } from "./components/service-completion-wizard"
import { toast } from "sonner"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"


const statusConfig: Record<string, { label: string; className: string }> = {
  scheduled:           { label: "Planificado",      className: "bg-blue-100 text-blue-800 border-blue-200" },
  in_progress:         { label: "En Proceso",        className: "bg-yellow-100 text-yellow-800 border-yellow-200" },
  pending_validation:  { label: "Por Validar",       className: "bg-violet-100 text-violet-800 border-violet-200" },
  completed:           { label: "Finalizado",        className: "bg-green-100 text-green-800 border-green-200" },
  cancelled:           { label: "Cancelado",         className: "bg-red-100 text-red-800 border-red-200" },
}

const paymentConfig: Record<string, { label: string; className: string }> = {
  pending:  { label: "Sin facturar",  className: "bg-gray-100 text-gray-700 border-gray-200" },
  invoiced: { label: "Facturado",     className: "bg-blue-100 text-blue-800 border-blue-200" },
  paid:     { label: "Pagado",        className: "bg-green-100 text-green-800 border-green-200" },
  overdue:  { label: "Vencido",       className: "bg-red-100 text-red-800 border-red-200" },
}

export default function ServiceDetailPage() {
  const params = useParams()
  const router = useRouter()
  const id = params.id as string

  const [service, setService] = useState<any>(null)
  const [inspections, setInspections] = useState<any[]>([])
  const [income, setIncome] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [showPaymentModal, setShowPaymentModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [showCancelDialog, setShowCancelDialog] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [sendingEmail, setSendingEmail] = useState(false)
  const [validating, setValidating] = useState(false)
  const [showWizard, setShowWizard] = useState(false)

  async function handleValidate() {
    if (!service?.execution_id) { toast.error("Sin ejecución registrada"); return }
    setValidating(true)
    const res = await finalizeService(service.execution_id, id)
    setValidating(false)
    if (res.success) {
      toast.success("Servicio validado — completa la certificación")
      await loadData()
      setShowWizard(true)
    } else {
      toast.error(res.error || "Error al validar el servicio")
    }
  }

  async function handleCancel() {
    setCancelling(true)
    const res = await cancelService(id)
    setCancelling(false)
    if (res.success) {
      toast.success("Servicio cancelado correctamente")
      setShowCancelDialog(false)
      loadData()
    } else {
      toast.error(res.error || "Error al cancelar el servicio")
    }
  }

  async function handleDelete() {
    setDeleting(true)
    const res = await deleteService(id)
    setDeleting(false)
    if (res.success) {
      toast.success("Orden eliminada correctamente")
      router.push("/dashboard/orders")
    } else {
      toast.error(res.error || "Error al eliminar la orden")
    }
  }

  async function loadData() {
    const res = await getServiceById(id)
    if (res.success && res.data) {
      setService(res.data)
      const [inspRes, incomeRes] = await Promise.all([
        res.data.execution_id ? getExecutionInspectionsForAdmin(res.data.execution_id) : Promise.resolve({ success: false, data: [] }),
        getServiceIncome(id),
      ])
      if (inspRes.success) setInspections(inspRes.data)
      if (incomeRes.success) setIncome(incomeRes.data)
    }
    setLoading(false)
  }

  useEffect(() => {
    loadData()
  }, [id])

  async function handleSendToClient(recipientEmail: string) {
    if (!service?.execution_id) return
    setSendingEmail(true)
    const res = await sendServiceEmail({
      executionId: service.execution_id,
      serviceId: id,
      recipientEmail,
      includeInvoice: !!(income?.invoice_url),
      invoiceUrl: income?.invoice_url,
    })
    if (res.success) {
      toast.success("Servicio finalizado y correo enviado")
      await loadData()
    } else {
      toast.error("Error al finalizar el servicio")
    }
    setSendingEmail(false)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!service) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <AlertCircle className="h-10 w-10 text-muted-foreground" />
        <p className="text-muted-foreground">Servicio no encontrado</p>
        <Button variant="ghost" onClick={() => router.back()}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Volver
        </Button>
      </div>
    )
  }

  if (validating) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <Loader2 className="h-10 w-10 animate-spin text-[#2d6a4f]" />
        <p className="text-base font-medium">Validando servicio...</p>
        <p className="text-sm text-muted-foreground">Preparando el flujo de certificación</p>
      </div>
    )
  }

  const status  = statusConfig[service.status]  || statusConfig.scheduled
  const payment = paymentConfig[service.payment_status] || paymentConfig.pending
  // pending_validation = técnico completó y envió para revisión del admin
  // completed = admin validó y finalizó
  const isPendingValidation = service.status === "pending_validation"
  const isCompleted = service.status === "completed" || service.status === "pending_validation" || service.execution_status === "completed"

  // Calculate real duration between start and end
  const realDurationMinutes = (() => {
    if (!service.actual_start_time || !service.actual_end_time) return null
    const diff = new Date(service.actual_end_time).getTime() - new Date(service.actual_start_time).getTime()
    const mins = Math.round(diff / 60000)
    if (mins < 60) return `${mins} min`
    const h = Math.floor(mins / 60)
    const m = mins % 60
    return m > 0 ? `${h}h ${m}min` : `${h}h`
  })()

  // Show full-screen wizard for completed services
  if (showWizard || service.status === "completed") {
    return (
      <div className="min-h-screen bg-background">
        <div className="max-w-5xl mx-auto px-4 py-6 md:px-8 md:py-10">
          <ServiceCompletionWizard
            service={service}
            inspections={inspections}
            income={income}
            onBack={() => setShowWizard(false)}
            onServiceUpdated={loadData}
          />
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6 max-w-5xl mx-auto">

      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <Button variant="ghost" size="icon" onClick={() => router.back()} className="mt-0.5 shrink-0">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold leading-tight">{service.client_name}</h1>
            <p className="text-sm text-muted-foreground mt-0.5">{service.location_name} · #{service.id.slice(0, 8).toUpperCase()}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Badge variant="outline" className={status.className}>{status.label}</Badge>
          {isCompleted && (
            <Badge variant="outline" className={payment.className}>{payment.label}</Badge>
          )}
        </div>
      </div>

      {/* Mobile sticky action bar */}
      <div className="lg:hidden flex gap-2 pb-1">
        <Button size="sm" variant="outline" className="flex-1 h-9" onClick={() => setShowEditModal(true)}>
          <PencilLine className="h-3.5 w-3.5 mr-1.5" />
          Editar
        </Button>
        {service.status === "pending_validation" && (
          <Button size="sm" className="flex-1 h-9 bg-green-600 hover:bg-green-700 text-white" onClick={handleValidate} disabled={validating}>
            {validating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5 mr-1" />}
            Validar
          </Button>
        )}
        {service.status !== "cancelled" && service.status !== "completed" && service.status !== "pending_validation" && (
          <Button size="sm" variant="destructive" className="flex-1 h-9" onClick={() => setShowCancelDialog(true)}>
            Cancelar
          </Button>
        )}
        <Button
          size="sm"
          variant="outline"
          className="h-9 w-9 shrink-0 text-destructive border-destructive/30 hover:bg-destructive/10"
          onClick={() => setShowDeleteDialog(true)}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* LEFT — main info */}
        <div className="lg:col-span-2 space-y-6">

          {/* Client + Location */}
          <Card className="p-5">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">Información del Servicio</h2>
            <div className="grid grid-cols-2 gap-5">
              <div className="flex items-start gap-3">
                <Building2 className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-muted-foreground">Cliente</p>
                  <p className="font-medium">{service.client_name}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-muted-foreground">Sede</p>
                  <p className="font-medium">{service.location_name}</p>
                  {service.location_address && (
                    <p className="text-xs text-muted-foreground">{service.location_address}</p>
                  )}
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Calendar className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-muted-foreground">Fecha</p>
                  <p className="font-medium">
                    {format(new Date(service.scheduled_date), "PPP", { locale: es })}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Clock className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-muted-foreground">Hora agendada · Duración estimada</p>
                  <p className="font-medium">
                    {service.scheduled_time || "—"} · {service.estimated_duration_minutes ? `${service.estimated_duration_minutes} min` : "—"}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <User className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-muted-foreground">Técnico</p>
                  <p className="font-medium">{service.technician_name || "Sin asignar"}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <FileText className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-muted-foreground">Tipo de Servicio</p>
                  {service.service_category_names?.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {service.service_category_names.map((name: string, i: number) => (
                        <Badge key={i} variant="secondary" className="text-xs font-normal">
                          {name}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="font-medium">{service.service_type_name || "—"}</p>
                  )}
                </div>
              </div>
            </div>

            {service.is_recurring && (
              <>
                <Separator className="my-4" />
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Repeat className="h-4 w-4" />
                  <span>Servicio recurrente · {service.recurrence_type || "Recurrente"}</span>
                </div>
              </>
            )}
          </Card>

          {/* Pricing */}
          {!!(service.service_price || service.additional_costs) && (
            <Card className="p-5">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">Precios</h2>
              <div className="space-y-3">
                {!!service.service_price && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Precio del servicio</span>
                    <span className="font-semibold text-lg">${Number(service.service_price).toLocaleString("es-CL")}</span>
                  </div>
                )}
                {!!service.additional_costs && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Costos adicionales</span>
                    <span className="font-medium">${Number(service.additional_costs).toLocaleString("es-CL")}</span>
                  </div>
                )}
                {!!(service.service_price && service.additional_costs) && (
                  <>
                    <Separator />
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold">Total</span>
                      <span className="font-bold text-xl text-[#2d6a4f]">
                        ${(Number(service.service_price) + Number(service.additional_costs)).toLocaleString("es-CL")}
                      </span>
                    </div>
                  </>
                )}
              </div>
            </Card>
          )}

          {/* Execution Details */}
          {isCompleted && (
            <Card className="p-5">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4 flex items-center gap-2">
                <ClipboardList className="h-4 w-4" />
                Detalles de Ejecución
              </h2>
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <p className="text-xs text-muted-foreground">Inicio real</p>
                  <p className="font-medium text-sm">
                    {service.actual_start_time
                      ? format(new Date(service.actual_start_time), "d MMM yyyy, HH:mm", { locale: es })
                      : "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Fin real</p>
                  <p className="font-medium text-sm">
                    {service.actual_end_time
                      ? format(new Date(service.actual_end_time), "d MMM yyyy, HH:mm", { locale: es })
                      : "—"}
                  </p>
                </div>
                {realDurationMinutes && (
                  <div className="col-span-2">
                    <p className="text-xs text-muted-foreground">Duración real</p>
                    <p className="font-semibold text-sm text-[#2d6a4f]">{realDurationMinutes}</p>
                  </div>
                )}
              </div>

              {/* Work description - highlighted */}
              {(service as any).work_description && (
                <>
                  <Separator className="my-3" />
                  <div className="bg-[#f0fdf4] border border-[#bbf7d0] rounded-lg p-4">
                    <p className="text-xs font-semibold text-[#166534] mb-2 uppercase tracking-wide">Trabajo Realizado</p>
                    <p className="text-sm text-[#14532d] leading-relaxed">{(service as any).work_description}</p>
                  </div>
                </>
              )}

              {/* Representative who signed */}
              {(service.client_name_signed || service.client_rut) && (() => {
                const obsRaw: string = service.observations || ""
                const emailMatch = obsRaw.match(/Correo representante:\s*([^\n]+)/i)
                const repEmail = (service as any).representative_email || emailMatch?.[1]?.trim() || null
                const cleanObs = obsRaw.replace(/\n?Correo representante:\s*[^\n]*/gi, "").trim()

                return (
                  <>
                    <Separator className="my-3" />
                    <p className="text-xs text-muted-foreground mb-2 font-medium uppercase tracking-wide">Representante que recibió el servicio</p>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <p className="text-xs text-muted-foreground">Nombre</p>
                        <p className="font-medium text-sm">{service.client_name_signed || "—"}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">RUT</p>
                        <p className="font-medium text-sm">{service.client_rut || "—"}</p>
                      </div>
                      {service.client_position && (
                        <div className="col-span-2">
                          <p className="text-xs text-muted-foreground">Cargo</p>
                          <p className="font-medium text-sm">{service.client_position}</p>
                        </div>
                      )}
                      {repEmail && (
                        <div className="col-span-2">
                          <p className="text-xs text-muted-foreground">Correo representante</p>
                          <p className="font-medium text-sm">{repEmail}</p>
                        </div>
                      )}
                      {(service as any).certificate_sent_to && (
                        <div className="col-span-2">
                          <p className="text-xs text-muted-foreground">Correo certificado enviado</p>
                          <p className="font-medium text-sm">{(service as any).certificate_sent_to}</p>
                        </div>
                      )}
                      {(service as any).client_signature_url && (
                        <div className="col-span-2">
                          <p className="text-xs text-muted-foreground mb-2">Firma del representante</p>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={(service as any).client_signature_url}
                            alt="Firma del representante"
                            className="border rounded-xl max-h-32 bg-white p-2 shadow-sm"
                          />
                        </div>
                      )}
                    </div>

                    {cleanObs && (
                      <>
                        <Separator className="my-3" />
                        <div>
                          <p className="text-xs text-muted-foreground mb-1">Observaciones del técnico</p>
                          <p className="text-sm bg-muted/50 rounded-lg p-3 leading-relaxed">{cleanObs}</p>
                        </div>
                      </>
                    )}
                  </>
                )
              })()}

              {!(service.client_name_signed || service.client_rut) && service.observations && (
                <>
                  <Separator className="my-3" />
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Observaciones del técnico</p>
                    <p className="text-sm bg-muted/50 rounded-lg p-3 leading-relaxed">{service.observations}</p>
                  </div>
                </>
              )}

              {service.recommendations && (
                <div className="mt-3">
                  <p className="text-xs text-muted-foreground mb-1">Recomendaciones</p>
                  <p className="text-sm bg-muted/50 rounded-lg p-3 leading-relaxed">{service.recommendations}</p>
                </div>
              )}

              {/* Quick edit button */}
              <div className="mt-4 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setShowEditModal(true)}
                  className="text-sm text-[#2d6a4f] hover:text-[#1b4332] font-medium flex items-center gap-1.5 transition-colors"
                >
                  <PencilLine className="h-3.5 w-3.5" />
                  Editar datos del servicio
                </button>
              </div>
            </Card>
          )}

          {/* Device inspections — shown when execution is started or complete/pending review */}
          {(isCompleted || service.execution_status === "in_progress" || service.status === "in_progress" || isPendingValidation) && inspections.length > 0 && (
            <DeviceInspectionDetail
              inspections={inspections}
              onUpdated={() => loadData()}
            />
          )}

          {service.special_instructions && (
            <Card className="p-5">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Instrucciones Especiales</h2>
              <p className="text-sm bg-amber-50 border border-amber-200 rounded-lg p-3 text-amber-800">{service.special_instructions}</p>
            </Card>
          )}
        </div>

        {/* RIGHT — sidebar */}
        <div className="space-y-5">

          {/* Pending validation banner */}
          {isPendingValidation && (
            <Card className="p-5 border-violet-200 bg-violet-50 dark:bg-violet-950/20 dark:border-violet-800">
              <div className="flex items-start gap-3 mb-4">
                <CheckCircle2 className="h-5 w-5 text-violet-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-violet-900 dark:text-violet-200 text-sm">El tecnico completo el servicio</p>
                  <p className="text-xs text-violet-700 dark:text-violet-300 mt-0.5 leading-relaxed">
                    Revisa la informacion de ejecucion, las observaciones y las unidades inspeccionadas. Cuando todo este correcto, valida para continuar con la certificacion.
                  </p>
                </div>
              </div>
              <Button
                className="w-full bg-green-600 hover:bg-green-700 text-white font-semibold"
                onClick={handleValidate}
                disabled={validating}
              >
                {validating
                  ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  : <CheckCircle2 className="mr-2 h-4 w-4" />
                }
                {validating ? "Validando..." : "Validar y Certificar"}
              </Button>
            </Card>
          )}

          {/* Certificate step-by-step panel */}
          <CertificatePanel
            service={service}
            isCompleted={isCompleted}
            income={income}
            onSendToClient={handleSendToClient}
            sendingEmail={sendingEmail}
            onCertificateGenerated={() => loadData()}
          />

          {/* Payment / Invoice panel */}
          <Card className="p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-[#2d6a4f]" />
                <h2 className="text-sm font-semibold">Asociar Boleta/Factura</h2>
              </div>
              {isCompleted && !income && (
                <Button size="sm" variant="outline" onClick={() => setShowPaymentModal(true)} className="h-7 text-xs gap-1">
                  <Plus className="h-3.5 w-3.5" />
                  Registrar
                </Button>
              )}
            </div>

            {income ? (
              <div className="space-y-3">
                {/* Document info */}
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Documento</span>
                  <span className="text-sm font-medium capitalize">{income.document_type || "Factura"}</span>
                </div>
                {income.invoice_number && (
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">N° Folio</span>
                    <span className="text-sm font-mono font-medium">{income.invoice_number}</span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Monto</span>
                  <span className="text-sm font-semibold text-[#2d6a4f]">${Number(income.amount).toLocaleString("es-CL")}</span>
                </div>
                {income.due_date && (
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">Vencimiento</span>
                    <span className="text-sm">{format(new Date(income.due_date), "d MMM yyyy", { locale: es })}</span>
                  </div>
                )}
                <Separator />
                {/* Payment status */}
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Estado de pago</span>
                  <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                    income.payment_status === "paid"
                      ? "bg-green-100 text-green-800"
                      : "bg-amber-100 text-amber-800"
                  }`}>
                    {income.payment_status === "paid" ? "Pagado" : "Pendiente"}
                  </span>
                </div>
                {income.payment_method && (
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">Método</span>
                    <span className="text-sm capitalize">{income.payment_method}</span>
                  </div>
                )}
                {income.payment_date && (
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">Fecha de pago</span>
                    <span className="text-sm">{format(new Date(income.payment_date), "d MMM yyyy", { locale: es })}</span>
                  </div>
                )}
                {/* PDF links */}
                {income.invoice_url ? (
                  <a href={income.invoice_url} target="_blank" rel="noopener noreferrer"
                     className="flex items-center gap-1.5 text-xs text-[#2d6a4f] hover:underline font-medium">
                    <FileText className="h-3.5 w-3.5" />
                    Ver documento PDF
                  </a>
                ) : (
                  <p className="text-xs text-muted-foreground italic">Sin documento PDF adjunto</p>
                )}
                <Button
                  size="sm" variant="ghost"
                  className="w-full h-7 text-xs gap-1 mt-1"
                  onClick={() => setShowPaymentModal(true)}
                >
                  <PencilLine className="h-3.5 w-3.5" />
                  Editar registro
                </Button>
              </div>
            ) : (
              <div className="text-center py-4">
                <p className="text-xs text-muted-foreground mb-3">
                  {isCompleted
                    ? "Aún no se ha registrado pago para este servicio."
                    : "Disponible al completar el servicio."}
                </p>
                {isCompleted && (
                  <Button size="sm" onClick={() => setShowPaymentModal(true)} className="bg-[#2d6a4f] hover:bg-[#1b4332] text-white text-xs gap-1">
                    <Plus className="h-3.5 w-3.5" />
                    Registrar Pago
                  </Button>
                )}
              </div>
            )}
          </Card>

          {/* Summary stats */}
          {inspections.length > 0 && (
            <Card className="p-5">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Resumen</h2>
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Unidades inspeccionadas</span>
                  <span className="font-medium">{inspections.length}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Con cebo registrado</span>
                  <span className="font-medium">{inspections.filter((i: any) => i.bait_grams_used > 0).length}</span>
                </div>
              </div>
            </Card>
          )}

          {/* Actions */}
          <Card className="p-5">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Acciones</h2>
            <div className="flex flex-col gap-2">
              {service.status === "pending_validation" && (
                <Button
                  size="sm"
                  className="w-full bg-green-600 hover:bg-green-700 text-white"
                  onClick={handleValidate}
                  disabled={validating}
                >
                  {validating
                    ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    : <CheckCircle2 className="mr-2 h-4 w-4" />
                  }
                  {validating ? "Validando..." : "Validar Servicio"}
                </Button>
              )}
              {service.status === "completed" && (
                <Button
                  size="sm"
                  className="w-full bg-[#2d6a4f] hover:bg-[#1b4332] text-white gap-1.5"
                  onClick={() => setShowWizard(true)}
                >
                  <Award className="h-4 w-4" />
                  Certificado y envío
                </Button>
              )}
              <Button size="sm" variant="outline" className="w-full bg-transparent" onClick={() => setShowEditModal(true)}>Editar Servicio</Button>
              {service.status !== "cancelled" && service.status !== "completed" && (
                <Button size="sm" variant="destructive" className="w-full" onClick={() => setShowCancelDialog(true)}>
                  Cancelar Servicio
                </Button>
              )}
              <Separator />
              <Button
                size="sm"
                variant="outline"
                className="w-full text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive gap-1.5"
                onClick={() => setShowDeleteDialog(true)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Eliminar Orden
              </Button>
            </div>
          </Card>

        </div>

        {/* Register Payment Modal */}
        {showPaymentModal && (
          <RegisterPaymentModal
            open={showPaymentModal}
            onClose={() => setShowPaymentModal(false)}
            onSuccess={() => loadData()}
            service={{
              id,
              client_id: service.client_id ?? service.client?.id ?? "",
              service_price: service.service_price,
              client: service.client,
              certificate_number: service.certificate_number,
            }}
          />
        )}

        {/* Edit Service Modal */}
        {showEditModal && (
          <EditServiceModal
            open={showEditModal}
            onClose={() => setShowEditModal(false)}
            onSuccess={() => loadData()}
            service={{
              id,
              execution_id: service.execution_id,
              technician_id: service.technician_id,
              technician_name: service.technician_name,
              observations: service.observations,
              recommendations: service.recommendations,
              work_description: (service as any).work_description,
              special_instructions: service.special_instructions,
              status: service.status,
              scheduled_date: service.scheduled_date,
              scheduled_time: service.scheduled_time,
              estimated_duration_minutes: service.estimated_duration_minutes,
              service_price: service.service_price,
              client_contact_email: (service as any).client_contact_email,
              client_name_signed: (service as any).client_name_signed,
              client_rut: (service as any).client_rut,
              client_position: (service as any).client_position,
              representative_email: (service as any).representative_email,
              client_signature_url: (service as any).client_signature_url,
              inspections: inspections,
            }}
          />
        )}

        <AlertDialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Cancelar servicio</AlertDialogTitle>
              <AlertDialogDescription>
                Esta accion cambiara el estado del servicio a <strong>Cancelado</strong>. El tecnico asignado ya no podra acceder a el desde su portal. Esta accion no se puede deshacer automaticamente.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={cancelling}>Volver</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleCancel}
                disabled={cancelling}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {cancelling ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Confirmar cancelacion
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Eliminar orden de trabajo</AlertDialogTitle>
              <AlertDialogDescription>
                Esta accion es <strong>permanente e irreversible</strong>. Se eliminara la orden junto con toda la informacion de ejecucion, inspecciones y datos registrados. No podras recuperar esta orden.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDelete}
                disabled={deleting}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {deleting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Eliminar definitivamente
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  )
}
