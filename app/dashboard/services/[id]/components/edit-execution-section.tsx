"use client"

import { useState } from "react"
import { Card } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Loader2, PencilLine, Sparkles, Check, X, Plus, ChevronDown, ChevronRight, MapPin } from "lucide-react"
import { updateServiceAdmin } from "@/actions/services"
import { correctSpanishText } from "@/actions/ai-correction"
import { RECOMMENDATION_PRESETS } from "@/lib/recommendation-presets"
import { LocationMapLoader } from "./location-map-loader"
import { toast } from "sonner"
import { cn } from "@/lib/utils"

// Convierte un timestamp ISO a formato "yyyy-MM-ddTHH:mm" en hora local, el
// formato que espera un input datetime-local.
function toDatetimeLocalValue(iso?: string | null): string {
  if (!iso) return ""
  const d = new Date(iso)
  if (isNaN(d.getTime())) return ""
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

interface EditExecutionSectionProps {
  onCancel: () => void
  onSaved: () => void
  service: {
    id: string
    execution_id?: string
    observations?: string
    recommendations?: string
    work_description?: string
    actual_start_time?: string
    actual_end_time?: string
    execution_start_latitude?: number | null
    execution_start_longitude?: number | null
    after_photos?: string[]
    photo_captions?: Record<string, string>
    client_contact_email?: string
    client_name_signed?: string
    client_rut?: string
    client_position?: string
    representative_email?: string
    client_signature_url?: string
    original_signature_url?: string
  }
}

export function EditExecutionSection({ onCancel, onSaved, service }: EditExecutionSectionProps) {
  const [saving, setSaving] = useState(false)

  const [workDescription, setWorkDescription] = useState(service.work_description ?? service.observations ?? "")
  const [recommendations, setRecommendations] = useState(service.recommendations ?? "")
  const [openCategory, setOpenCategory] = useState<string | null>(null)
  const [startedAt, setStartedAt] = useState(toDatetimeLocalValue(service.actual_start_time))
  const [completedAt, setCompletedAt] = useState(toDatetimeLocalValue(service.actual_end_time))
  const [photos, setPhotos] = useState<string[]>(service.after_photos ?? [])
  const [photoCaptions, setPhotoCaptions] = useState<Record<string, string>>(service.photo_captions ?? {})
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [deletingPhoto, setDeletingPhoto] = useState<string | null>(null)

  const [clientNameSigned, setClientNameSigned] = useState(service.client_name_signed ?? "")
  const [clientRut, setClientRut] = useState(service.client_rut ?? "")
  const [clientPosition, setClientPosition] = useState(service.client_position ?? "")
  const [representativeEmail, setRepresentativeEmail] = useState(() => {
    if (service.representative_email) return service.representative_email
    const match = (service.observations ?? "").match(/Correo representante:\s*([^\n]+)/i)
    return match?.[1]?.trim() ?? service.client_contact_email ?? ""
  })
  const [signatureUrl, setSignatureUrl] = useState(service.client_signature_url ?? "")
  const [uploadingSignature, setUploadingSignature] = useState(false)

  const [correctingObs, setCorrectingObs] = useState(false)
  const [correctedObsPreview, setCorrectedObsPreview] = useState<string | null>(null)

  const groupedRecommendations = RECOMMENDATION_PRESETS.reduce<Record<string, typeof RECOMMENDATION_PRESETS>>((acc, r) => {
    if (!acc[r.category]) acc[r.category] = []
    acc[r.category].push(r)
    return acc
  }, {})

  async function handleSave() {
    setSaving(true)
    try {
      const res = await updateServiceAdmin(service.id, service.execution_id ?? null, {
        observations: workDescription,
        work_description: workDescription,
        recommendations,
        started_at: startedAt ? new Date(startedAt).toISOString() : undefined,
        completed_at: completedAt ? new Date(completedAt).toISOString() : undefined,
        after_photos: photos,
        photo_captions: photoCaptions,
        client_name_signed: clientNameSigned,
        client_rut: clientRut,
        client_position: clientPosition,
        representative_email: representativeEmail,
        client_signature_url: signatureUrl || null,
      })
      if (!res.success) {
        toast.error(res.error ?? "Error al guardar cambios")
        return
      }
      toast.success("Servicio actualizado")
      onSaved()
    } finally {
      setSaving(false)
    }
  }

  if (!service.execution_id) {
    return (
      <Card className="p-5">
        <p className="text-sm text-muted-foreground text-center py-4">
          Disponible después de que el técnico inicie la ejecución del servicio.
        </p>
      </Card>
    )
  }

  const hasStartLocation = service.execution_start_latitude != null && service.execution_start_longitude != null

  return (
    <Card className="p-5 space-y-5">
      <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-2">
        <PencilLine className="h-4 w-4" />
        Editar ejecución y representante
      </h2>

      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Inicio real</Label>
            <Input type="datetime-local" value={startedAt} onChange={(e) => setStartedAt(e.target.value)} className="text-sm" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Fin real</Label>
            <Input type="datetime-local" value={completedAt} onChange={(e) => setCompletedAt(e.target.value)} className="text-sm" />
          </div>
        </div>

        {hasStartLocation && (
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" />
              Ubicación real del técnico al iniciar
            </Label>
            <LocationMapLoader
              latitude={Number(service.execution_start_latitude)}
              longitude={Number(service.execution_start_longitude)}
              locationName="Inicio del servicio"
            />
          </div>
        )}

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label className="text-xs text-muted-foreground">Trabajo realizado</Label>
            {!correctedObsPreview ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-xs gap-1 text-muted-foreground hover:text-foreground"
                disabled={correctingObs || !workDescription.trim()}
                onClick={async () => {
                  setCorrectingObs(true)
                  try {
                    const corrected = await correctSpanishText(workDescription)
                    if (corrected !== workDescription) {
                      setCorrectedObsPreview(corrected)
                    } else {
                      toast.info("El texto ya está bien escrito.")
                    }
                  } catch {
                    toast.error("No se pudo corregir el texto.")
                  } finally {
                    setCorrectingObs(false)
                  }
                }}
              >
                {correctingObs ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                Corregir con IA
              </Button>
            ) : (
              <div className="flex gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-xs gap-1 text-green-600 hover:text-green-700"
                  onClick={() => { setWorkDescription(correctedObsPreview); setCorrectedObsPreview(null) }}
                >
                  <Check className="h-3 w-3" /> Aplicar
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-xs gap-1 text-muted-foreground"
                  onClick={() => setCorrectedObsPreview(null)}
                >
                  <X className="h-3 w-3" /> Descartar
                </Button>
              </div>
            )}
          </div>
          {correctedObsPreview ? (
            <div className="space-y-2">
              <div className="rounded-md border border-dashed border-muted-foreground/30 bg-muted/30 p-2.5 text-xs text-muted-foreground line-through leading-relaxed">
                {workDescription}
              </div>
              <div className="rounded-md border border-green-500/40 bg-green-50/50 dark:bg-green-950/20 p-2.5 text-sm leading-relaxed">
                {correctedObsPreview}
              </div>
            </div>
          ) : (
            <Textarea
              value={workDescription}
              onChange={(e) => setWorkDescription(e.target.value)}
              placeholder="Describe el trabajo realizado..."
              className="text-sm resize-none h-28"
            />
          )}
        </div>

        <div className="space-y-2">
          <Label className="text-xs text-muted-foreground">Recomendaciones</Label>
          <div className="space-y-1.5">
            {Object.entries(groupedRecommendations).map(([category, recs]) => {
              const isOpen = openCategory === category
              const selectedInCategory = recs.filter((r) => recommendations.includes(r.label)).length
              return (
                <div key={category} className="border rounded-lg overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenCategory(isOpen ? null : category)}
                    className="w-full flex items-center justify-between px-3 py-2 text-left hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium">{category}</span>
                      {selectedInCategory > 0 && (
                        <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#2c3e50] text-[9px] font-bold text-white px-1">
                          {selectedInCategory}
                        </span>
                      )}
                    </div>
                    {isOpen ? <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />}
                  </button>
                  {isOpen && (
                    <div className="px-3 pb-2.5 flex flex-wrap gap-1.5">
                      {recs.map((rec) => {
                        const isActive = recommendations.includes(rec.label)
                        return (
                          <button
                            key={rec.label}
                            type="button"
                            onClick={() => {
                              if (isActive) {
                                setRecommendations((prev) => prev.replace(rec.label, "").replace(/\n{2,}/g, "\n").trim())
                              } else {
                                setRecommendations((prev) => (prev.trim() ? `${prev.trim()}\n${rec.label}` : rec.label))
                              }
                            }}
                            className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs transition-colors cursor-pointer ${
                              isActive
                                ? "border-primary bg-primary/10 text-primary"
                                : "border-border bg-background text-muted-foreground hover:border-primary/50 hover:text-foreground"
                            }`}
                          >
                            {isActive && <Check className="mr-1 h-3 w-3" />}
                            {rec.label}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          <Textarea
            value={recommendations}
            onChange={(e) => setRecommendations(e.target.value)}
            placeholder="Agrega recomendaciones adicionales para el cliente..."
            className="text-sm resize-none h-20"
          />
        </div>

        <div className="space-y-2">
          <Label className="text-xs text-muted-foreground">Fotos del servicio</Label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {photos.map((url, i) => (
              <div key={url + i} className="space-y-1">
                <div className="relative group">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt={`Foto ${i + 1}`} className="rounded-lg border border-border/50 object-cover w-full h-20" />
                  <button
                    type="button"
                    disabled={deletingPhoto === url}
                    onClick={async () => {
                      setDeletingPhoto(url)
                      try {
                        const { deleteServicePhoto } = await import("@/lib/upload-service-photo")
                        await deleteServicePhoto(url)
                      } finally {
                        setPhotos((prev) => prev.filter((_, idx) => idx !== i))
                        setPhotoCaptions((prev) => {
                          const next = { ...prev }
                          delete next[url]
                          return next
                        })
                        setDeletingPhoto(null)
                      }
                    }}
                    className="absolute top-1 right-1 rounded-full bg-black/60 text-white p-0.5 opacity-0 group-hover:opacity-100 transition-opacity disabled:opacity-100"
                    title="Eliminar foto"
                  >
                    {deletingPhoto === url ? <Loader2 className="h-3 w-3 animate-spin" /> : <X className="h-3 w-3" />}
                  </button>
                </div>
                <Input
                  value={photoCaptions[url] ?? ""}
                  onChange={(e) => setPhotoCaptions((prev) => ({ ...prev, [url]: e.target.value }))}
                  placeholder="¿Qué muestra esta foto?"
                  className="text-xs h-7"
                />
              </div>
            ))}
            <label
              className={cn(
                "flex flex-col items-center justify-center gap-1 h-20 rounded-lg border-2 border-dashed text-muted-foreground text-xs cursor-pointer hover:border-primary/50 hover:text-foreground transition-colors",
                uploadingPhoto && "opacity-50 pointer-events-none"
              )}
            >
              {uploadingPhoto ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Agregar
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                disabled={uploadingPhoto || !service.execution_id}
                onChange={async (e) => {
                  const files = Array.from(e.target.files ?? [])
                  e.target.value = ""
                  if (!files.length || !service.execution_id) return
                  setUploadingPhoto(true)
                  try {
                    const { uploadServicePhoto } = await import("@/lib/upload-service-photo")
                    for (const file of files) {
                      const url = await uploadServicePhoto(service.execution_id, file)
                      if (url) setPhotos((prev) => [...prev, url])
                      else toast.error(`No se pudo subir ${file.name}`)
                    }
                  } finally {
                    setUploadingPhoto(false)
                  }
                }}
              />
            </label>
          </div>
        </div>

        <Separator />

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5 col-span-2">
            <Label className="text-xs text-muted-foreground">Nombre de quien recibió</Label>
            <Input value={clientNameSigned} onChange={(e) => setClientNameSigned(e.target.value)} placeholder="Nombre completo..." className="text-sm" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">RUT</Label>
            <Input value={clientRut} onChange={(e) => setClientRut(e.target.value)} placeholder="12.345.678-9" className="text-sm" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Cargo</Label>
            <Input value={clientPosition} onChange={(e) => setClientPosition(e.target.value)} placeholder="Gerente, Encargado..." className="text-sm" />
          </div>
          <div className="space-y-1.5 col-span-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">Correo del representante</Label>
              {service.client_contact_email && representativeEmail !== service.client_contact_email && (
                <button
                  type="button"
                  className="text-xs text-primary hover:underline"
                  onClick={() => setRepresentativeEmail(service.client_contact_email ?? "")}
                >
                  Usar correo de la sede
                </button>
              )}
            </div>
            <Input
              type="email"
              value={representativeEmail}
              onChange={(e) => setRepresentativeEmail(e.target.value)}
              placeholder={service.client_contact_email ?? "correo@empresa.cl"}
              className="text-sm"
            />
            {service.client_contact_email && (
              <p className="text-[11px] text-muted-foreground">Correo registrado en la sede: {service.client_contact_email}</p>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label className="text-xs text-muted-foreground">Firma del representante</Label>
            <div className="flex items-center gap-3">
              {service.original_signature_url && signatureUrl !== service.original_signature_url && (
                <button
                  type="button"
                  className="text-xs text-primary hover:underline flex items-center gap-1"
                  onClick={() => setSignatureUrl(service.original_signature_url ?? "")}
                >
                  Revertir a firma original
                </button>
              )}
              {signatureUrl && (
                <button
                  type="button"
                  className="text-xs text-destructive hover:underline flex items-center gap-1"
                  onClick={() => setSignatureUrl("")}
                >
                  <X className="h-3 w-3" /> Eliminar firma
                </button>
              )}
            </div>
          </div>
          {signatureUrl ? (
            <div className="border rounded-xl bg-white p-3 flex justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={signatureUrl} alt="Firma del representante" className="max-h-28 object-contain" />
            </div>
          ) : (
            <div className="border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center gap-2 text-muted-foreground">
              <p className="text-xs">Sin firma registrada</p>
              <p className="text-[11px]">La firma se captura en el dispositivo del técnico durante la ejecución.</p>
            </div>
          )}
          <label
            className={cn(
              "flex items-center justify-center gap-1.5 h-9 rounded-lg border-2 border-dashed text-muted-foreground text-xs cursor-pointer hover:border-primary/50 hover:text-foreground transition-colors",
              uploadingSignature && "opacity-50 pointer-events-none"
            )}
          >
            {uploadingSignature ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            {signatureUrl ? "Reemplazar firma" : "Subir firma"}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={uploadingSignature || !service.execution_id}
              onChange={async (e) => {
                const file = e.target.files?.[0]
                e.target.value = ""
                if (!file || !service.execution_id) return
                setUploadingSignature(true)
                try {
                  const { uploadServicePhoto } = await import("@/lib/upload-service-photo")
                  const url = await uploadServicePhoto(service.execution_id, file)
                  if (url) setSignatureUrl(url)
                  else toast.error("No se pudo subir la firma")
                } finally {
                  setUploadingSignature(false)
                }
              }}
            />
          </label>
          {service.original_signature_url && (
            <p className="text-[11px] text-muted-foreground">
              {signatureUrl === service.original_signature_url
                ? "Esta es la firma original registrada por el cliente."
                : "La firma original del cliente queda respaldada y se puede restaurar en cualquier momento."}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pt-3 border-t">
        <Button variant="outline" onClick={onCancel} disabled={saving}>
          Cancelar
        </Button>
        <Button onClick={handleSave} disabled={saving} className="bg-[#2c3e50] hover:bg-[#1e293b] text-white gap-1.5">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          {saving ? "Guardando..." : "Guardar cambios"}
        </Button>
      </div>
    </Card>
  )
}
