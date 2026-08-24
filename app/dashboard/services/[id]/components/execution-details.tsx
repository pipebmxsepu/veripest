"use client"

import { Card } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { ClipboardList, MapPin } from "lucide-react"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import { LocationMapLoader } from "./location-map-loader"

interface ExecutionDetailsProps {
  service: any
  onEdit: () => void
}

export function ExecutionDetails({ service, onEdit }: ExecutionDetailsProps) {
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
            <p className="font-semibold text-sm text-[#2c3e50]">{realDurationMinutes}</p>
          </div>
        )}
      </div>

      {(service as any).execution_start_latitude != null && (service as any).execution_start_longitude != null && (
        <>
          <Separator className="my-3" />
          <p className="text-xs text-muted-foreground mb-2 font-medium uppercase tracking-wide flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5" />
            Ubicación real del técnico al iniciar
          </p>
          <LocationMapLoader
            latitude={Number((service as any).execution_start_latitude)}
            longitude={Number((service as any).execution_start_longitude)}
            locationName="Inicio del servicio"
          />
        </>
      )}

      {(service as any).work_description && (
        <>
          <Separator className="my-3" />
          <div className="bg-[#f0fdf4] border border-[#bbf7d0] rounded-lg p-4">
            <p className="text-xs font-semibold text-[#166534] mb-2 uppercase tracking-wide">Trabajo Realizado</p>
            <p className="text-sm text-[#14532d] leading-relaxed">{(service as any).work_description}</p>
          </div>
        </>
      )}

      {(service.client_name_signed || service.client_rut) && (() => {
        const obsRaw: string = service.observations || ""
        const emailMatch = obsRaw.match(/Correo representante:\s*([^\n]+)/i)
        const repEmail = (service as any).representative_email || emailMatch?.[1]?.trim() || null
        const cleanObs = obsRaw.replace(/\n?Correo representante:\s*[^\n]*/gi, "").trim()

        return (
          <>
            <Separator className="my-3" />
            <p className="text-xs text-muted-foreground mb-2 font-medium uppercase tracking-wide">
              Representante que recibió el servicio
            </p>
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

      {(service as any).after_photos && Array.isArray((service as any).after_photos) && (service as any).after_photos.length > 0 && (() => {
        const captions: Record<string, string> = (service as any).photo_captions ?? {}
        return (
          <div className="mt-3">
            <p className="text-xs text-muted-foreground mb-2">Fotos del servicio ({(service as any).after_photos.length})</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {(service as any).after_photos.map((photo: string, i: number) => (
                <div key={i}>
                  <a href={photo} target="_blank" rel="noopener noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photo}
                      alt={captions[photo] || `Foto ${i + 1}`}
                      className="rounded-lg border border-border/50 object-cover w-full h-24 hover:opacity-80 transition-opacity cursor-pointer"
                    />
                  </a>
                  {captions[photo] && <p className="text-[11px] text-muted-foreground mt-1 leading-tight">{captions[photo]}</p>}
                </div>
              ))}
            </div>
          </div>
        )
      })()}

      <div className="mt-4 pt-3 border-t">
        <button
          type="button"
          onClick={onEdit}
          className="text-sm text-[#2c3e50] hover:text-[#1e293b] font-medium flex items-center gap-1.5 transition-colors"
        >
          ✏️ Editar datos del servicio
        </button>
      </div>
    </Card>
  )
}
