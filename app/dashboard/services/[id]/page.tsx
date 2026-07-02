"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  ArrowLeft,
  Calendar,
  Clock,
  MapPin,
  User,
  FileText,
  DollarSign,
  CheckCircle2,
  Repeat,
  Download,
  CreditCard,
  Building2,
  Hash,
  Award,
  Loader2,
  AlertCircle,
  ClipboardList,
} from "lucide-react"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import { getServiceById, updateServicePaymentStatus } from "@/actions/services"
import { getCertificateData, getDetailedCertificateData } from "@/actions/certificates"
import { generateServiceCertificate } from "@/lib/generate-certificate"
import { getExecutionInspectionsForAdmin } from "@/actions/service-execution"
import { DeviceInspectionDetail } from "./components/device-inspection-detail"
import { toast } from "sonner"

const statusConfig: Record<string, { label: string; className: string }> = {
  scheduled:           { label: "Planificado",      className: "bg-blue-100 text-blue-800 border-blue-200" },
  in_progress:         { label: "En Proceso",        className: "bg-yellow-100 text-yellow-800 border-yellow-200" },
  pending_validation:  { label: "Por Validar",       className: "bg-orange-100 text-orange-800 border-orange-200" },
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
  const [loading, setLoading] = useState(true)
  const [updatingPayment, setUpdatingPayment] = useState(false)
  const [generatingCert, setGeneratingCert] = useState(false)

  async function loadData() {
    const res = await getServiceById(id)
    if (res.success && res.data) {
      setService(res.data)
      if (res.data.execution_id) {
        const inspRes = await getExecutionInspectionsForAdmin(res.data.execution_id)
        if (inspRes.success) setInspections(inspRes.data)
      }
    }
    setLoading(false)
  }

  useEffect(() => {
    loadData()
  }, [id])

  async function handlePaymentStatusChange(value: string) {
    if (!service?.execution_id) {
      toast.error("El servicio aún no tiene ejecución registrada")
      return
    }
    setUpdatingPayment(true)
    const res = await updateServicePaymentStatus(
      service.execution_id,
      value as "pending" | "invoiced" | "paid" | "overdue",
    )
    if (res.success) {
      setService((s: any) => ({ ...s, payment_status: value }))
      toast.success("Estado de pago actualizado")
    } else {
      toast.error("Error al actualizar estado de pago")
    }
    setUpdatingPayment(false)
  }

  async function handleDownloadCertificate(detailed = false) {
    if (!service?.execution_id) {
      toast.error("El servicio no tiene ejecución completada")
      return
    }
    setGeneratingCert(true)
    try {
      if (detailed) {
        const { success, data, error } = await getDetailedCertificateData(service.execution_id)
        if (!success || !data) { toast.error(error || "Error al generar certificado"); return }
        // Use existing CertificateGenerator if available, else fallback
        const { CertificateGenerator, downloadPDF } = await import("@/lib/pdf/certificate-generator")
        const gen = new CertificateGenerator()
        const blob = gen.generateDetailedCertificate(data)
        downloadPDF(blob, `Certificado-Detallado-${data.folioNumber}.pdf`)
      } else {
        const { success, data, error } = await getCertificateData(service.execution_id)
        if (!success || !data) { toast.error(error || "Error al generar certificado"); return }
        const { CertificateGenerator, downloadPDF } = await import("@/lib/pdf/certificate-generator")
        const gen = new CertificateGenerator()
        const blob = gen.generateSimplifiedCertificate(data)
        downloadPDF(blob, `Certificado-${data.folioNumber}.pdf`)
      }
      toast.success("Certificado descargado")
    } catch (e) {
      console.error("[v0] Error generating admin certificate:", e)
      toast.error("Error al generar certificado")
    } finally {
      setGeneratingCert(false)
    }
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

  const status  = statusConfig[service.status]  || statusConfig.scheduled
  const payment = paymentConfig[service.payment_status] || paymentConfig.pending
  const isCompleted = service.status === "completed" || service.execution_status === "completed"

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
                  <p className="font-medium">{service.service_type_name || "—"}</p>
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

              {/* Representative who signed */}
              {(service.client_name_signed || service.client_rut) && (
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
                  </div>
                </>
              )}

              {service.observations && (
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
            </Card>
          )}

          {/* Device inspections — shown when execution is complete */}
          {isCompleted && (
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

          {/* Certificate panel */}
          <Card className="p-5">
            <div className="flex items-center gap-2 mb-4">
              <Award className="h-4 w-4 text-[#2d6a4f]" />
              <h2 className="text-sm font-semibold">Certificado</h2>
            </div>

            {service.certificate_generated ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-green-600" />
                  <span className="text-sm text-green-700 font-medium">Certificado generado</span>
                </div>
                {service.certificate_number && (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Hash className="h-3.5 w-3.5" />
                    <span>{service.certificate_number}</span>
                  </div>
                )}
                <Separator />
                <div className="space-y-2">
                  <Button
                    size="sm"
                    className="w-full bg-[#2d6a4f] hover:bg-[#245a42] text-white"
                    onClick={() => handleDownloadCertificate(false)}
                    disabled={generatingCert}
                  >
                    {generatingCert ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />}
                    Certificado Simplificado
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full bg-transparent"
                    onClick={() => handleDownloadCertificate(true)}
                    disabled={generatingCert}
                  >
                    {generatingCert ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />}
                    Certificado Detallado
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-muted-foreground">
                  {isCompleted
                    ? "El técnico no generó certificado al completar el servicio."
                    : "El certificado estará disponible cuando se complete el servicio."}
                </p>
                {isCompleted && (
                  <div className="space-y-2">
                    <Button
                      size="sm"
                      className="w-full bg-[#2d6a4f] hover:bg-[#245a42] text-white"
                      onClick={() => handleDownloadCertificate(false)}
                      disabled={generatingCert}
                    >
                      {generatingCert ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />}
                      Generar Certificado
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full bg-transparent"
                      onClick={() => handleDownloadCertificate(true)}
                      disabled={generatingCert}
                    >
                      {generatingCert ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />}
                      Generar Detallado
                    </Button>
                  </div>
                )}
              </div>
            )}
          </Card>

          {/* Payment / Invoice panel */}
          <Card className="p-5">
            <div className="flex items-center gap-2 mb-4">
              <CreditCard className="h-4 w-4 text-[#2d6a4f]" />
              <h2 className="text-sm font-semibold">Facturación y Pago</h2>
            </div>

            {/* Amounts summary */}
            {!!(service.service_price || service.total_product_cost) && (
              <div className="mb-4 pb-4 border-b space-y-2">
                {!!service.service_price && (
                  <div className="flex justify-between items-center">
                    <p className="text-xs text-muted-foreground">Precio del servicio</p>
                    <p className="font-semibold text-[#2d6a4f]">${Number(service.service_price).toLocaleString("es-CL")}</p>
                  </div>
                )}
                {!!service.total_product_cost && (
                  <div className="flex justify-between items-center">
                    <p className="text-xs text-muted-foreground">Costo productos</p>
                    <p className="font-medium text-sm">${Number(service.total_product_cost).toLocaleString("es-CL")}</p>
                  </div>
                )}
                {!!service.additional_costs && (
                  <div className="flex justify-between items-center">
                    <p className="text-xs text-muted-foreground">Costos adicionales</p>
                    <p className="font-medium text-sm">${Number(service.additional_costs).toLocaleString("es-CL")}</p>
                  </div>
                )}
                {!!(service.service_price && (service.total_product_cost || service.additional_costs)) && (
                  <div className="flex justify-between items-center pt-1 border-t">
                    <p className="text-xs font-semibold">Total</p>
                    <p className="font-bold text-[#2d6a4f]">
                      ${(
                        Number(service.service_price) +
                        Number(service.total_product_cost || 0) +
                        Number(service.additional_costs || 0)
                      ).toLocaleString("es-CL")}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Payment status selector */}
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground font-medium">Estado de pago</p>
              <Select
                value={service.payment_status || "pending"}
                onValueChange={handlePaymentStatusChange}
                disabled={updatingPayment || !isCompleted}
              >
                <SelectTrigger className="text-sm h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">Sin facturar</SelectItem>
                  <SelectItem value="invoiced">Facturado</SelectItem>
                  <SelectItem value="paid">Pagado</SelectItem>
                  <SelectItem value="overdue">Vencido</SelectItem>
                </SelectContent>
              </Select>
              {!isCompleted && (
                <p className="text-xs text-muted-foreground">Disponible al completar el servicio</p>
              )}
            </div>

            {/* Payment details if paid/invoiced */}
            {(service.payment_date || service.payment_reference || service.invoice_pdf_url) && (
              <div className="mt-4 pt-4 border-t space-y-2.5">
                {service.payment_date && (
                  <div>
                    <p className="text-xs text-muted-foreground">Fecha de pago</p>
                    <p className="text-sm font-medium">
                      {format(new Date(service.payment_date), "PPP", { locale: es })}
                    </p>
                  </div>
                )}
                {service.payment_reference && (
                  <div>
                    <p className="text-xs text-muted-foreground">N° Factura / Referencia</p>
                    <p className="text-sm font-medium font-mono">{service.payment_reference}</p>
                  </div>
                )}
                {service.invoice_pdf_url && (
                  <a
                    href={service.invoice_pdf_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 text-sm text-[#2d6a4f] hover:underline font-medium mt-1"
                  >
                    <FileText className="h-4 w-4" />
                    Ver factura PDF
                  </a>
                )}
              </div>
            )}
          </Card>

          {/* Quick Stats */}
          <Card className="p-5">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Resumen</h2>
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Dispositivos</span>
                <span className="font-medium">{service.device_count || 0}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Productos aplicados</span>
                <span className="font-medium">{service.product_count || 0}</span>
              </div>
            </div>
          </Card>

          {/* Actions */}
          <Card className="p-5">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Acciones</h2>
            <div className="flex flex-col gap-2">
              {service.status === "pending_validation" && (
                <Button size="sm" className="w-full bg-green-600 hover:bg-green-700 text-white">
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  Validar Servicio
                </Button>
              )}
              <Button size="sm" variant="outline" className="w-full bg-transparent">Editar Servicio</Button>
              <Button size="sm" variant="outline" className="w-full bg-transparent">Reasignar Técnico</Button>
              <Button size="sm" variant="destructive" className="w-full">Cancelar Servicio</Button>
            </div>
          </Card>

        </div>
      </div>
    </div>
  )
}
