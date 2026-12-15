"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  ArrowLeft, Award, Loader2, AlertCircle, Plus, PencilLine, ClipboardList, Trash2,
  Info, ListChecks, FileCheck2, Receipt,
} from "lucide-react"
import { getServiceById, cancelService, deleteService, getAllServiceTypes } from "@/actions/services"
import { getExecutionInspectionsForAdmin } from "@/actions/service-execution"
import { getLocationDevices } from "@/actions/devices"
import { getServiceIncome } from "@/actions/financial-incomes"
import { sendServiceEmail, finalizeService } from "@/actions/certificates"
import { DeviceInspectionDetail } from "./components/device-inspection-detail"
import { CertificatePanel } from "./components/certificate-panel"
import { RegisterPaymentModal } from "./components/register-payment-modal"
import { EditServiceInfoSection } from "./components/edit-service-info-section"
import { EditExecutionSection } from "./components/edit-execution-section"
import { ServiceInfoCard } from "./components/service-info-card"
import { ExecutionDetails } from "./components/execution-details"
import { PricingCard } from "./components/pricing-card"
import { LocationMapLoader } from "./components/location-map-loader"
import { STATUS_CONFIG, PAYMENT_CONFIG } from "@/lib/service-status"
import { toast } from "sonner"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"

export default function ServiceDetailPage() {
  const params = useParams()
  const router = useRouter()
  const id = params.id as string

  const [service, setService] = useState<any>(null)
  const [inspections, setInspections] = useState<any[]>([])
  const [devices, setDevices] = useState<any[]>([])
  const [income, setIncome] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [showPaymentModal, setShowPaymentModal] = useState(false)
  const [activeDetailTab, setActiveDetailTab] = useState("info")
  const [editingSection, setEditingSection] = useState<null | "info" | "ejecucion">(null)
  const [showCancelDialog, setShowCancelDialog] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [sendingEmail, setSendingEmail] = useState(false)
  const [validating, setValidating] = useState(false)
  const [allServiceTypes, setAllServiceTypes] = useState<{ id: string; name: string; category: string }[]>([])

  function startEditing() {
    const target = activeDetailTab === "ejecucion" ? "ejecucion" : "info"
    setActiveDetailTab(target)
    setEditingSection(target)
  }

  async function handleValidate() {
    if (!service?.execution_id) { toast.error("Sin ejecución registrada"); return }
    setValidating(true)
    const res = await finalizeService(service.execution_id, id)
    setValidating(false)
    if (res.success) {
      toast.success("Servicio validado — completa la certificación")
      await loadData()
      setActiveDetailTab("certificado")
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
      toast.success("Servicio eliminado correctamente")
      router.push("/dashboard/services")
    } else {
      toast.error(res.error || "Error al eliminar el servicio")
    }
  }

  async function loadData() {
    try {
      const res = await getServiceById(id)
      if (res.success && res.data) {
        setService(res.data)
        const [inspRes, incomeRes] = await Promise.all([
          res.data.execution_id ? getExecutionInspectionsForAdmin(res.data.execution_id) : Promise.resolve({ success: false, data: [] }),
          getServiceIncome(id),
        ])
        if (inspRes.success) setInspections(inspRes.data)
        setIncome(incomeRes.success ? incomeRes.data : null)
        if (res.data.location_id) {
          try {
            setDevices(await getLocationDevices(res.data.location_id))
          } catch {
            setDevices([])
          }
        }
        const typesRes = await getAllServiceTypes()
        if (typesRes.success && typesRes.data) setAllServiceTypes(typesRes.data)
      }
    } catch {
      toast.error("No se pudo cargar el detalle del servicio.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadData() }, [id])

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
      <div role="status" className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" aria-hidden="true" />
        <p className="text-sm text-muted-foreground">Cargando detalle del servicio…</p>
      </div>
    )
  }

  if (!service) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <AlertCircle className="h-10 w-10 text-muted-foreground" />
        <p role="alert" className="text-center text-muted-foreground">No pudimos abrir este servicio.</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="outline" onClick={() => { setLoading(true); void loadData() }}>Reintentar</Button>
          <Button asChild variant="ghost"><Link href="/dashboard/services">Volver a Servicios</Link></Button>
        </div>
      </div>
    )
  }

  if (validating) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <Loader2 className="h-10 w-10 animate-spin text-[#2c3e50]" />
        <p className="text-base font-medium">Validando servicio...</p>
        <p className="text-sm text-muted-foreground">Preparando el flujo de certificación</p>
      </div>
    )
  }

  const status = STATUS_CONFIG[service.status] || STATUS_CONFIG.scheduled
  // Cobranza y el encabezado deben leer el estado del mismo documento.
  const payment = income
    ? PAYMENT_CONFIG[income.payment_status === "pending" ? "invoiced" : income.payment_status] ?? PAYMENT_CONFIG.invoiced
    : PAYMENT_CONFIG[service.payment_status] ?? PAYMENT_CONFIG.pending
  const isPendingValidation = service.status === "pending_validation"
  const isCompleted = service.status === "completed" || service.status === "pending_validation" || service.execution_status === "completed"

  return (
    <div className="mx-auto flex max-w-5xl min-w-0 flex-col gap-4 p-1 sm:gap-6 sm:p-4 md:p-6">
      {/* Header */}
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <Button variant="ghost" size="icon" onClick={() => router.back()} aria-label="Volver a la pantalla anterior" className="mt-0.5 shrink-0">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="break-words text-2xl font-bold leading-tight">{service.client_name}</h1>
            <p className="text-sm text-muted-foreground mt-0.5">{service.location_name} · #{service.id.slice(0, 8).toUpperCase()}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className={status.className}>{status.label}</Badge>
          {isCompleted && <Badge variant="outline" className={payment.className}>{payment.label}</Badge>}
        </div>
      </div>

      {/* Mobile action bar */}
      <div className="lg:hidden flex gap-2 pb-1">
        <Button size="sm" variant="outline" className="flex-1 h-9" onClick={() => startEditing()}>
          <PencilLine className="h-3.5 w-3.5 mr-1.5" /> Editar
        </Button>
        {service.status === "pending_validation" && (
          <Button size="sm" className="flex-1 h-9 bg-green-600 hover:bg-green-700 text-white" onClick={handleValidate} disabled={validating}>
            {validating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <PencilLine className="h-3.5 w-3.5 mr-1" />}
            Validar
          </Button>
        )}
        {service.status !== "cancelled" && service.status !== "completed" && service.status !== "pending_validation" && (
          <Button size="sm" variant="destructive" className="flex-1 h-9" onClick={() => setShowCancelDialog(true)}>
            Cancelar
          </Button>
        )}
        <Button size="sm" variant="outline" className="h-9 w-9 shrink-0 text-destructive border-destructive/30 hover:bg-destructive/10"
          aria-label="Eliminar servicio" onClick={() => setShowDeleteDialog(true)}>
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>

      {isPendingValidation && (
        <Card className="p-5 border-violet-200 bg-violet-50 dark:bg-violet-950/20 dark:border-violet-800">
          <div className="flex items-start gap-3 mb-4">
            <ClipboardList className="h-5 w-5 text-violet-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-violet-900 dark:text-violet-200 text-sm">El técnico completó el servicio</p>
              <p className="text-xs text-violet-700 dark:text-violet-300 mt-0.5 leading-relaxed">
                Revisa la información de ejecución, las observaciones y las unidades inspeccionadas. Cuando todo esté correcto, valida para continuar con la certificación.
              </p>
            </div>
          </div>
          <Button className="w-full bg-green-600 hover:bg-green-700 text-white font-semibold" onClick={handleValidate} disabled={validating}>
            {validating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ClipboardList className="mr-2 h-4 w-4" />}
            {validating ? "Validando..." : "Validar y Certificar"}
          </Button>
        </Card>
      )}

      {isCompleted && (
        <div className="flex flex-wrap gap-2" aria-label="Accesos de la visita">
          <Button size="sm" variant="outline" onClick={() => setActiveDetailTab("certificado")}>
            <FileCheck2 className="mr-2 size-4" aria-hidden="true" /> Ver certificado
          </Button>
          <Button size="sm" variant="outline" onClick={() => setActiveDetailTab("boleta")}>
            <Receipt className="mr-2 size-4" aria-hidden="true" /> Ver documento y pagos
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LEFT — tabbed content */}
        <div className="min-w-0 lg:col-span-2">
          <Tabs value={activeDetailTab} onValueChange={setActiveDetailTab} className="w-full">
            <TabsList aria-label="Detalle del servicio" className="grid h-auto w-full grid-cols-2 gap-1 sm:grid-cols-3 xl:grid-cols-5">
              <TabsTrigger value="info" className="min-h-10 gap-1 px-1 text-xs"><Info className="h-3.5 w-3.5" /> Servicio</TabsTrigger>
              <TabsTrigger value="ejecucion" className="min-h-10 gap-1 px-1 text-xs"><ListChecks className="h-3.5 w-3.5" /> Ejecución</TabsTrigger>
              <TabsTrigger value="unidades" className="min-h-10 gap-1 px-1 text-xs"><ClipboardList className="h-3.5 w-3.5" /> Unidades</TabsTrigger>
              <TabsTrigger value="certificado" className="min-h-10 gap-1 px-1 text-xs"><FileCheck2 className="h-3.5 w-3.5" /> Certificado</TabsTrigger>
              <TabsTrigger value="boleta" className="min-h-10 gap-1 px-1 text-xs"><Receipt className="h-3.5 w-3.5" /> Cobranza</TabsTrigger>
            </TabsList>

            <TabsContent value="info" className="space-y-6 mt-4">
              {editingSection === "info" ? (
                <EditServiceInfoSection
                  onCancel={() => setEditingSection(null)}
                  onSaved={() => { setEditingSection(null); loadData() }}
                  service={{
                    id, execution_id: service.execution_id, technician_id: service.technician_id,
                    technician_ids: (service as any).technician_ids,
                    special_instructions: service.special_instructions, scheduled_date: service.scheduled_date,
                    scheduled_time: service.scheduled_time,
                    service_categories: service.service_categories ?? [],
                    all_service_types: allServiceTypes,
                    requires_reminder: (service as any).requires_reminder, reminder_days_before: (service as any).reminder_days_before,
                    reminder_status: (service as any).reminder_status,
                  }}
                />
              ) : (
                <>
                  <ServiceInfoCard service={service} />
                  <PricingCard servicePrice={service.service_price} additionalCosts={service.additional_costs} />
                  {service.location_latitude != null && service.location_longitude != null && (
                    <Card className="p-5">
                      <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Ubicación de la Sede</h2>
                      <LocationMapLoader
                        latitude={Number(service.location_latitude)}
                        longitude={Number(service.location_longitude)}
                        locationName={service.location_name}
                        address={service.location_address}
                      />
                    </Card>
                  )}
                  {service.special_instructions && (
                    <Card className="p-5">
                      <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Instrucciones Especiales</h2>
                      <p className="text-sm bg-amber-50 border border-amber-200 rounded-lg p-3 text-amber-800">{service.special_instructions}</p>
                    </Card>
                  )}
                  <button
                    type="button"
                    onClick={() => setEditingSection("info")}
                    className="text-sm text-[#2c3e50] hover:text-[#1e293b] font-medium flex items-center gap-1.5 transition-colors"
                  >
                    ✏️ Editar información del servicio
                  </button>
                </>
              )}
            </TabsContent>

            <TabsContent value="ejecucion" className="space-y-6 mt-4">
              {!isCompleted ? (
                <Card className="p-5">
                  <p className="text-sm text-muted-foreground">Este servicio aún no tiene una ejecución registrada.</p>
                </Card>
              ) : editingSection === "ejecucion" ? (
                <EditExecutionSection
                  onCancel={() => setEditingSection(null)}
                  onSaved={() => { setEditingSection(null); loadData() }}
                  service={{
                    id, execution_id: service.execution_id, observations: service.observations,
                    recommendations: service.recommendations, work_description: (service as any).work_description,
                    actual_start_time: (service as any).actual_start_time, actual_end_time: (service as any).actual_end_time,
                    execution_start_latitude: (service as any).execution_start_latitude,
                    execution_start_longitude: (service as any).execution_start_longitude,
                    after_photos: (service as any).after_photos, photo_captions: (service as any).photo_captions,
                    client_contact_email: (service as any).client_contact_email,
                    client_name_signed: (service as any).client_name_signed, client_rut: (service as any).client_rut,
                    client_position: (service as any).client_position, representative_email: (service as any).representative_email,
                    client_signature_url: (service as any).client_signature_url,
                    original_signature_url: (service as any).original_signature_url,
                  }}
                />
              ) : (
                <ExecutionDetails service={service} onEdit={() => setEditingSection("ejecucion")} />
              )}
            </TabsContent>

            <TabsContent value="unidades" className="space-y-6 mt-4">
              <DeviceInspectionDetail
                inspections={inspections}
                allDevices={devices}
                executionId={service.execution_id}
                onUpdated={() => loadData()}
              />
            </TabsContent>

            <TabsContent value="certificado" className="space-y-6 mt-4">
              {/* CertificatePanel solo declara { service, onServiceUpdated } -- antes
                  se le pasaban props de una interfaz vieja (isCompleted, income,
                  onSendToClient, sendingEmail, onCertificateGenerated) que el
                  componente ignora silenciosamente, y nunca recibia
                  onServiceUpdated, que si usa internamente tras generar el primer
                  certificado (onServiceUpdated() explotaba en runtime: "is not a
                  function"). */}
              <CertificatePanel service={service} onServiceUpdated={() => loadData()} />
            </TabsContent>

            <TabsContent value="boleta" className="space-y-6 mt-4">
              <Card className="p-5">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-semibold">Asociar Boleta/Factura</h2>
                  {isCompleted && !income && (
                    <Button size="sm" variant="outline" onClick={() => setShowPaymentModal(true)} className="h-7 text-xs gap-1">
                      <Plus className="h-3.5 w-3.5" /> Registrar
                    </Button>
                  )}
                </div>
                {income ? (
                  <div className="space-y-3">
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
                      <span className="text-sm font-semibold text-[#2c3e50]">${Number(income.amount).toLocaleString("es-CL")}</span>
                    </div>
                    {income.document_type !== "none" && (
                      income.tax_exempt ? (
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-muted-foreground">IVA</span>
                          <span className="text-xs font-medium text-muted-foreground">Exenta</span>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-muted-foreground">Neto</span>
                            <span className="text-xs font-medium">${Math.round(Number(income.amount) / 1.19).toLocaleString("es-CL")}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-muted-foreground">IVA (19%)</span>
                            <span className="text-xs font-medium">${(Number(income.amount) - Math.round(Number(income.amount) / 1.19)).toLocaleString("es-CL")}</span>
                          </div>
                        </>
                      )
                    )}
                    {income.payment_status === "partial" && (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-muted-foreground">Abono acumulado</span>
                          <span className="text-sm font-medium">
                            ${Number(income.amount_paid || 0).toLocaleString("es-CL")}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-muted-foreground">Saldo pendiente</span>
                          <span className="text-sm font-semibold text-amber-700">
                            ${(Number(income.amount) - Number(income.amount_paid || 0)).toLocaleString("es-CL")}
                          </span>
                        </div>
                      </>
                    )}
                    {income.payment_status && (
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-muted-foreground">Estado</span>
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                          income.payment_status === "paid" ? "bg-green-100 text-green-800"
                          : income.payment_status === "partial" ? "bg-blue-100 text-blue-800"
                          : "bg-amber-100 text-amber-800"
                        }`}>
                          {income.payment_status === "paid" ? "Pagado" : income.payment_status === "partial" ? "Abono parcial" : "Pendiente"}
                        </span>
                      </div>
                    )}
                    {typeof income.invoice_url === "string" && /^https:\/\//i.test(income.invoice_url) && (
                      <Button asChild size="sm" variant="outline" className="w-full gap-1">
                        <a href={income.invoice_url} target="_blank" rel="noopener noreferrer">
                          <Receipt className="h-3.5 w-3.5" />
                          Abrir documento PDF
                        </a>
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" className="w-full h-7 text-xs gap-1 mt-1" onClick={() => setShowPaymentModal(true)}>
                      <PencilLine className="h-3.5 w-3.5" /> Editar registro
                    </Button>
                  </div>
                ) : (
                  <div className="text-center py-4">
                    <p className="text-xs text-muted-foreground mb-3">
                      {isCompleted ? "Aún no se ha registrado pago para este servicio." : "Disponible al completar el servicio."}
                    </p>
                    {isCompleted && (
                      <Button size="sm" onClick={() => setShowPaymentModal(true)} className="bg-[#2c3e50] hover:bg-[#1e293b] text-white text-xs gap-1">
                        <Plus className="h-3.5 w-3.5" /> Registrar Pago
                      </Button>
                    )}
                  </div>
                )}
              </Card>
            </TabsContent>
          </Tabs>
        </div>

        {/* RIGHT — sidebar (siempre visible, fuera de las pestañas) */}
        <div className="space-y-5">
          {/* Actions */}
          <Card className="p-5">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Acciones</h2>
            <div className="flex flex-col gap-2">
              {service.status === "pending_validation" && (
                <Button size="sm" className="w-full bg-green-600 hover:bg-green-700 text-white" onClick={handleValidate} disabled={validating}>
                  {validating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ClipboardList className="mr-2 h-4 w-4" />}
                  {validating ? "Validando..." : "Validar Servicio"}
                </Button>
              )}
              {service.status === "completed" && (
                <Button size="sm" className="w-full bg-[#2c3e50] hover:bg-[#1e293b] text-white gap-1.5"
                  onClick={() => setActiveDetailTab("certificado")}>
                  <Award className="h-4 w-4" /> Certificado y envío
                </Button>
              )}
              <Button size="sm" variant="outline" className="w-full bg-transparent" onClick={() => startEditing()}>
                Editar Servicio
              </Button>
              {service.status !== "cancelled" && service.status !== "completed" && (
                <Button size="sm" variant="destructive" className="w-full" onClick={() => setShowCancelDialog(true)}>
                  Cancelar Servicio
                </Button>
              )}
              <Button size="sm" variant="outline" className="w-full text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive gap-1.5"
                onClick={() => setShowDeleteDialog(true)}>
                <Trash2 className="h-3.5 w-3.5" /> Eliminar Orden
              </Button>
            </div>
          </Card>
        </div>

        {/* Modals */}
        {showPaymentModal && (
          <RegisterPaymentModal open={showPaymentModal} onClose={() => setShowPaymentModal(false)} onSuccess={() => loadData()}
            service={{ id, client_id: service.client_id ?? service.client?.id ?? "", service_price: service.service_price, client: service.client, certificate_number: service.certificate_number }}
            existingIncome={income} />
        )}
        <AlertDialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Cancelar servicio</AlertDialogTitle>
              <AlertDialogDescription>
                Esta acción cambiará el estado del servicio a <strong>Cancelado</strong>. El técnico asignado ya no podrá acceder a él desde su portal. Esta acción no se puede deshacer automáticamente.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={cancelling}>Volver</AlertDialogCancel>
              <AlertDialogAction onClick={handleCancel} disabled={cancelling}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                {cancelling && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                Confirmar cancelación
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Eliminar orden de trabajo</AlertDialogTitle>
              <AlertDialogDescription>
                Esta acción es <strong>permanente e irreversible</strong>. Se eliminará la orden junto con toda la información de ejecución, inspecciones y datos registrados. No podrás recuperar esta orden.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={handleDelete} disabled={deleting}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                {deleting && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                Eliminar definitivamente
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  )
}
