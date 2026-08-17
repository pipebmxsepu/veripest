"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Building2,
  Calendar,
  CheckCircle2,
  Download,
  FileText,
  Hash,
  Loader2,
  Mail,
  MapPin,
  Pencil,
  Send,
  User,
  Wrench,
} from "lucide-react"
import {
  getCertificateData,
  getDetailedCertificateData,
  saveCertificateNumber,
  sendServiceEmail,
} from "@/actions/certificates"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import { toast } from "sonner"
import { cn } from "@/lib/utils"

// new Date("YYYY-MM-DD") parsea como medianoche UTC; en un timezone detras
// de UTC format() la muestra un dia antes. Se construye con componentes
// locales para evitar el corrimiento.
function parseLocalDate(dateStr: string) {
  const [y, m, d] = dateStr.split("-").map(Number)
  return new Date(y, m - 1, d)
}

// ─── Types ────────────────────────────────────────────────────────────────────

type WizardStep = "revisar" | "certificado" | "boleta" | "enviar"

const STEPS: { id: WizardStep; label: string; description: string }[] = [
  { id: "revisar",      label: "Revisar",      description: "Información del servicio" },
  { id: "certificado",  label: "Certificado",  description: "Folio y generación de PDF" },
  { id: "boleta",       label: "Boleta/Factura", description: "Asociar documento (opcional)" },
  { id: "enviar",       label: "Enviar",        description: "Confirmar y enviar al cliente" },
]

interface ServiceCompletionWizardProps {
  service: any
  inspections: any[]
  income: any
  onBack: () => void          // Go back to normal view
  onServiceUpdated: () => void
}

// ─── Step indicator ───────────────────────────────────────────────────────────

function StepBar({ current }: { current: WizardStep }) {
  const currentIdx = STEPS.findIndex((s) => s.id === current)
  return (
    <div className="w-full">
      <div className="flex items-center gap-0">
        {STEPS.map((step, idx) => {
          const isDone    = idx < currentIdx
          const isActive  = idx === currentIdx
          const isPending = idx > currentIdx
          return (
            <div key={step.id} className="flex items-center flex-1 last:flex-none">
              {/* Circle */}
              <div className="flex flex-col items-center gap-1 min-w-[64px]">
                <div
                  className={cn(
                    "h-8 w-8 rounded-full flex items-center justify-center text-sm font-semibold transition-colors",
                    isDone    && "bg-[#2c3e50] text-white",
                    isActive  && "bg-[#2c3e50] text-white ring-4 ring-[#2c3e50]/20",
                    isPending && "bg-muted text-muted-foreground"
                  )}
                >
                  {isDone ? <CheckCircle2 className="h-4 w-4" /> : <span>{idx + 1}</span>}
                </div>
                <div className="text-center">
                  <p className={cn("text-xs font-medium leading-tight", isActive ? "text-foreground" : "text-muted-foreground")}>
                    {step.label}
                  </p>
                  <p className="text-[10px] text-muted-foreground leading-tight hidden sm:block">
                    {step.description}
                  </p>
                </div>
              </div>
              {/* Connector line */}
              {idx < STEPS.length - 1 && (
                <div className={cn("flex-1 h-0.5 mx-1 mt-[-16px]", isDone ? "bg-[#2c3e50]" : "bg-muted")} />
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ─── InfoRow helper ───────────────────────────────────────────────────────────
function InfoRow({ icon: Icon, label, value }: { icon: any; label: string; value?: string | null }) {
  if (!value) return null
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 p-1.5 rounded-md bg-muted">
        <Icon className="h-3.5 w-3.5 text-muted-foreground" />
      </div>
      <div>
        <p className="text-[11px] text-muted-foreground">{label}</p>
        <p className="text-sm font-medium">{value}</p>
      </div>
    </div>
  )
}

// ─── Main wizard ──────────────────────────────────────────────────────────────

export function ServiceCompletionWizard({
  service,
  inspections,
  income,
  onBack,
  onServiceUpdated,
}: ServiceCompletionWizardProps) {
  const [step, setStep]         = useState<WizardStep>("revisar")
  const [generating, setGenerating] = useState(false)
  const [certGenerated, setCertGenerated] = useState(service.certificate_generated || false)
  const [editingFolio, setEditingFolio]   = useState(false)
  const [folioValue, setFolioValue]       = useState(
    service.certificate_number ||
    `VP-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${(service.id ?? "").slice(0, 4).toUpperCase()}`
  )
  const [sendEmail, setSendEmail]         = useState(
    service.representative_email || service.client_contact_email || ""
  )
  const [sendingEmail, setSendingEmail]   = useState(false)
  const [invoiceUrl, setInvoiceUrl]       = useState(income?.invoice_url || "")
  const [includeInvoice, setIncludeInvoice] = useState(false)

  const currentIdx = STEPS.findIndex((s) => s.id === step)

  function goNext() {
    if (currentIdx < STEPS.length - 1) setStep(STEPS[currentIdx + 1].id)
  }
  function goPrev() {
    if (currentIdx > 0) setStep(STEPS[currentIdx - 1].id)
    else onBack()
  }

  async function handleGenerate(docType: "simple" | "detailed" = "simple") {
    if (!service?.execution_id) { toast.error("Sin ejecución registrada"); return }
    setGenerating(true)
    try {
      // QR de verificacion (antes siempre llegaba vacio) y subida del PDF
      // (antes se generaba y descargaba solo en el navegador del
      // administrador, nunca quedaba en ningun lado accesible por el
      // cliente) -- mismo fix que certificate-panel.tsx / certificates-view.tsx,
      // este wizard tenia su propia copia del mismo codigo roto.
      const QRCode = (await import("qrcode")).default
      const qrCodeUrl = await QRCode.toDataURL(`Certificado VeriPest N° ${folioValue}`, { width: 200, margin: 1 })

      let blob: Blob
      let fileName: string
      if (docType === "detailed") {
        const { success, data, error } = await getDetailedCertificateData(service.execution_id)
        if (!success || !data) { toast.error(error || "Error al obtener datos"); return }
        const { CertificateGenerator } = await import("@/lib/pdf/certificate-generator")
        const gen = new CertificateGenerator()
        blob = gen.generateDetailedCertificate({ ...data, folioNumber: folioValue, qrCodeUrl })
        fileName = `Certificado-Detallado-${folioValue}.pdf`
      } else {
        const { success, data, error } = await getCertificateData(service.execution_id)
        if (!success || !data) { toast.error(error || "Error al obtener datos"); return }
        const { CertificateGenerator } = await import("@/lib/pdf/certificate-generator")
        const gen = new CertificateGenerator()
        blob = gen.generateSimplifiedCertificate({ ...data, folioNumber: folioValue, qrCodeUrl })
        fileName = `Certificado-${folioValue}.pdf`
      }

      const { downloadPDF } = await import("@/lib/pdf/certificate-generator")
      downloadPDF(blob, fileName)

      const { uploadCertificatePDF } = await import("@/lib/upload-certificate")
      const certificateUrl = await uploadCertificatePDF(service.execution_id, blob, fileName)
      if (!certificateUrl) {
        toast.error("El certificado se descargó, pero no se pudo guardar una copia para enviar por correo")
      }

      await saveCertificateNumber(service.execution_id, folioValue, certificateUrl || undefined)
      if (!certGenerated) {
        setCertGenerated(true)
        onServiceUpdated()
      }
      toast.success("Certificado descargado")
    } catch (e) {
      console.error("[v0] Certificate generation error:", e)
      toast.error("Error al generar certificado")
    } finally {
      setGenerating(false)
    }
  }

  async function handleSend() {
    if (!sendEmail) { toast.error("Ingresa un correo"); return }
    if (!service?.execution_id) { toast.error("Sin ejecución registrada"); return }
    setSendingEmail(true)
    try {
      const res = await sendServiceEmail({
        executionId: service.execution_id,
        serviceId: service.id,
        recipientEmail: sendEmail,
        includeInvoice: includeInvoice && !!invoiceUrl,
        invoiceUrl: includeInvoice ? invoiceUrl : undefined,
      })
      if (res.success) {
        toast.success("Correo enviado y servicio finalizado")
        onServiceUpdated()
      } else {
        toast.error(res.error || "Error al enviar")
      }
    } finally {
      setSendingEmail(false)
    }
  }

  // ─── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center gap-4 pb-2 border-b">
        <button
          type="button"
          onClick={onBack}
          className="p-2 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
          aria-label="Volver al detalle del servicio"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-[#2c3e50]" />
            <h1 className="text-xl font-bold">Certificacion del servicio</h1>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            {service.clients?.client_name || service.client_name}
            {service.location_name ? ` · ${service.location_name}` : ""}
            {service.scheduled_date ? ` · ${format(parseLocalDate(service.scheduled_date), "d MMM yyyy", { locale: es })}` : ""}
          </p>
        </div>
        <Badge variant="outline" className="hidden sm:flex items-center gap-1.5 border-[#2c3e50]/30 text-[#2c3e50]">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Servicio completado
        </Badge>
      </div>

      {/* Step bar */}
      <StepBar current={step} />

      <Separator />

      {/* ── Step 1: Revisar ───────────────────────────────────────────────── */}
      {step === "revisar" && (
        <div className="space-y-5">
          <div>
            <h2 className="text-base font-semibold mb-1">Revisión del servicio</h2>
            <p className="text-sm text-muted-foreground">Verifica que toda la información sea correcta antes de continuar.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Service info */}
            <Card className="p-4 space-y-3">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Información del servicio</p>
              <InfoRow icon={Building2} label="Cliente"      value={service.client_name || service.clients?.client_name} />
              <InfoRow icon={MapPin}    label="Sede"         value={service.location_name} />
              <InfoRow icon={Calendar}  label="Fecha"        value={service.scheduled_date ? format(parseLocalDate(service.scheduled_date), "EEEE d 'de' MMMM yyyy", { locale: es }) : undefined} />
              <InfoRow icon={Wrench}    label="Tipo"         value={
                service.service_category_names?.length > 0
                  ? service.service_category_names.join(" + ")
                  : service.service_type_name
              } />
              <InfoRow icon={User}      label="Técnico"      value={service.technician_name} />
            </Card>

            {/* Execution info */}
            <Card className="p-4 space-y-3">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Ejecución y representante</p>
              {service.observations && (
                <div>
                  <p className="text-[11px] text-muted-foreground mb-0.5">Observaciones</p>
                  <p className="text-sm leading-relaxed bg-muted/40 rounded-md px-2.5 py-2">{service.observations}</p>
                </div>
              )}
              {service.recommendations && (
                <div>
                  <p className="text-[11px] text-muted-foreground mb-0.5">Recomendaciones</p>
                  <p className="text-sm leading-relaxed bg-muted/40 rounded-md px-2.5 py-2">{service.recommendations}</p>
                </div>
              )}
              <Separator />
              <InfoRow icon={User}  label="Representante" value={service.client_name_signed} />
              {service.client_rut && (
                <p className="text-xs text-muted-foreground">RUT: {service.client_rut} {service.client_position ? `· ${service.client_position}` : ""}</p>
              )}
              {service.client_signature_url && (
                <div>
                  <p className="text-[11px] text-muted-foreground mb-1">Firma</p>
                  <div className="border rounded-lg bg-white p-2 flex justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={service.client_signature_url} alt="Firma del representante" className="max-h-20 object-contain" />
                  </div>
                </div>
              )}
            </Card>

            {/* Inspections summary */}
            {inspections.length > 0 && (
              <Card className="p-4 space-y-3 md:col-span-2">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  Unidades inspeccionadas ({inspections.length})
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {inspections.map((insp: any) => {
                    // Igual que DeviceInspectionDetail: la inspeccion trae el
                    // dispositivo anidado en client_location_devices, no en
                    // campos planos device_number/device_name. Los
                    // tratamientos de area (Desinsectacion quimica /
                    // Higienizado / Sanitizado) no tienen dispositivo -- usan
                    // area_service_type_id + service_types.name.
                    const device = insp.client_location_devices
                    const isAreaTreatment = !device && insp.area_service_type_id
                    const deviceNum = isAreaTreatment ? "A" : device?.device_number ?? "–"
                    const deviceName = isAreaTreatment
                      ? insp.service_types?.name || "Tratamiento de área"
                      : device?.device_name ?? device?.device_types?.name ?? "Unidad"
                    const zone = device?.location_zones?.name
                    return (
                      <div key={insp.id} className="border rounded-md px-2.5 py-2 text-xs">
                        <p className="font-medium truncate">
                          #{deviceNum} {deviceName}
                        </p>
                        {zone && <p className="text-muted-foreground">{zone}</p>}
                        {insp.bait_grams_used > 0 && (
                          <p className="text-muted-foreground">{insp.bait_grams_used}g cebo</p>
                        )}
                      </div>
                    )
                  })}
                </div>
              </Card>
            )}
          </div>
        </div>
      )}

      {/* ── Step 2: Certificado ───────────────────────────────────────────── */}
      {step === "certificado" && (
        <div className="space-y-5 max-w-xl">
          <div>
            <h2 className="text-base font-semibold mb-1">Generar certificado</h2>
            <p className="text-sm text-muted-foreground">Edita el folio si es necesario y descarga el PDF.</p>
          </div>

          {/* Folio */}
          <div className="space-y-2">
            <Label className="text-sm flex items-center gap-1.5">
              <Hash className="h-4 w-4" /> Folio del certificado
            </Label>
            {editingFolio ? (
              <div className="flex gap-2">
                <Input
                  value={folioValue}
                  onChange={(e) => setFolioValue(e.target.value)}
                  className="font-mono"
                  autoFocus
                />
                <Button variant="outline" onClick={() => setEditingFolio(false)}>Listo</Button>
              </div>
            ) : (
              <div className="flex items-center gap-2 border rounded-lg px-3 py-2.5 bg-muted/30">
                <span className="font-mono flex-1 text-sm">{folioValue}</span>
                <button
                  type="button"
                  onClick={() => setEditingFolio(true)}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                >
                  <Pencil className="h-4 w-4" />
                </button>
              </div>
            )}
            <p className="text-xs text-muted-foreground">Este número quedará registrado en el sistema al generar el PDF.</p>
          </div>

          <Separator />

          {/* Download buttons */}
          <div className="space-y-3">
            <p className="text-sm font-medium">Descargar documentos</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Button
                size="lg"
                className="bg-[#2c3e50] hover:bg-[#1e293b] text-white h-auto py-4 flex-col gap-1"
                onClick={() => handleGenerate("simple")}
                disabled={generating}
              >
                {generating ? <Loader2 className="h-5 w-5 animate-spin" /> : <Download className="h-5 w-5" />}
                <span className="font-semibold">Certificado</span>
                <span className="text-xs opacity-80 font-normal">Documento legal para el cliente</span>
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="h-auto py-4 flex-col gap-1"
                onClick={() => handleGenerate("detailed")}
                disabled={generating}
              >
                {generating ? <Loader2 className="h-5 w-5 animate-spin" /> : <FileText className="h-5 w-5" />}
                <span className="font-semibold">Certificado detallado</span>
                <span className="text-xs text-muted-foreground font-normal">+ inspección por unidad</span>
              </Button>
            </div>
          </div>

          {certGenerated && (
            <div className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 dark:bg-green-950/20 px-3 py-2.5">
              <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0" />
              <p className="text-sm text-green-700 dark:text-green-400">
                Folio <span className="font-mono font-semibold">{folioValue}</span> registrado correctamente.
              </p>
            </div>
          )}
        </div>
      )}

      {/* ── Step 3: Boleta/Factura ────────────────────────────────────────── */}
      {step === "boleta" && (
        <div className="space-y-5 max-w-xl">
          <div>
            <h2 className="text-base font-semibold mb-1">Asociar boleta o factura</h2>
            <p className="text-sm text-muted-foreground">Este paso es opcional. Puedes omitirlo y avanzar a Enviar.</p>
          </div>

          {income?.invoice_url ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3 border rounded-lg px-3 py-3 bg-muted/30">
                <FileText className="h-5 w-5 text-[#2c3e50]" />
                <div className="flex-1">
                  <p className="text-sm font-medium">Documento ya registrado</p>
                  <a href={income.invoice_url} target="_blank" rel="noopener noreferrer"
                     className="text-xs text-[#2c3e50] hover:underline">
                    Ver PDF
                  </a>
                </div>
                <CheckCircle2 className="h-4 w-4 text-green-600" />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="include-invoice"
                  checked={includeInvoice}
                  onChange={(e) => setIncludeInvoice(e.target.checked)}
                  className="h-4 w-4 rounded"
                />
                <label htmlFor="include-invoice" className="text-sm">
                  Incluir este documento al enviar el correo al cliente
                </label>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="border-2 border-dashed rounded-xl p-8 text-center space-y-2 text-muted-foreground">
                <FileText className="h-8 w-8 mx-auto opacity-40" />
                <p className="text-sm">Sin documento registrado todavía</p>
                <p className="text-xs">Puedes registrar el pago desde el panel de acciones o continuar sin asociar documento.</p>
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm">URL de documento PDF (opcional)</Label>
                <Input
                  type="url"
                  value={invoiceUrl}
                  onChange={(e) => setInvoiceUrl(e.target.value)}
                  placeholder="https://..."
                  className="text-sm"
                />
              </div>
              {invoiceUrl && (
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="include-invoice-manual"
                    checked={includeInvoice}
                    onChange={(e) => setIncludeInvoice(e.target.checked)}
                    className="h-4 w-4 rounded"
                  />
                  <label htmlFor="include-invoice-manual" className="text-sm">
                    Incluir este documento al enviar el correo
                  </label>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── Step 4: Enviar ────────────────────────────────────────────────── */}
      {step === "enviar" && (
        <div className="space-y-5 max-w-xl">
          <div>
            <h2 className="text-base font-semibold mb-1">Enviar al cliente</h2>
            <p className="text-sm text-muted-foreground">Confirma el correo y envía el certificado al representante.</p>
          </div>

          {/* Summary */}
          <div className="border rounded-xl p-4 space-y-2 bg-muted/20">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Resumen de envío</p>
            <div className="flex items-center gap-2 text-sm">
              <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0" />
              <span>Certificado PDF · folio <span className="font-mono">{folioValue}</span></span>
            </div>
            {includeInvoice && (invoiceUrl || income?.invoice_url) && (
              <div className="flex items-center gap-2 text-sm">
                <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0" />
                <span>Boleta / factura adjunta</span>
              </div>
            )}
            {!includeInvoice && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <span className="h-4 w-4 flex items-center justify-center shrink-0 text-muted-foreground">–</span>
                <span>Sin boleta/factura adjunta</span>
              </div>
            )}
          </div>

          {/* Email */}
          <div className="space-y-1.5">
            <Label className="text-sm flex items-center gap-1.5">
              <Mail className="h-4 w-4" /> Correo del representante
            </Label>
            <Input
              type="email"
              value={sendEmail}
              onChange={(e) => setSendEmail(e.target.value)}
              placeholder="correo@empresa.cl"
            />
            {(service.representative_email || service.client_contact_email) && sendEmail !== (service.representative_email || service.client_contact_email) && (
              <button
                type="button"
                onClick={() => setSendEmail(service.representative_email || service.client_contact_email)}
                className="text-xs text-primary hover:underline"
              >
                Usar correo del representante: {service.representative_email || service.client_contact_email}
              </button>
            )}
          </div>

          <Button
            size="lg"
            className="w-full bg-[#2c3e50] hover:bg-[#1e293b] text-white"
            onClick={handleSend}
            disabled={sendingEmail || !sendEmail}
          >
            {sendingEmail ? (
              <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Enviando...</>
            ) : (
              <><Send className="h-4 w-4 mr-2" /> Enviar y finalizar</>
            )}
          </Button>
        </div>
      )}

      {/* ── Navigation ───────────────────────────────────────────────────── */}
      <Separator />
      <div className="flex items-center justify-between">
        <Button variant="outline" onClick={goPrev}>
          <ArrowLeft className="h-4 w-4 mr-1.5" />
          {currentIdx === 0 ? "Volver al detalle" : "Anterior"}
        </Button>

        {step !== "enviar" && (
          <div className="flex items-center gap-3">
            {step === "boleta" && (
              <button
                type="button"
                onClick={goNext}
                className="text-sm text-muted-foreground hover:text-foreground underline"
              >
                Omitir este paso
              </button>
            )}
            <Button
              onClick={goNext}
              className="bg-[#2c3e50] hover:bg-[#1e293b] text-white"
            >
              Siguiente
              <ArrowRight className="h-4 w-4 ml-1.5" />
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
