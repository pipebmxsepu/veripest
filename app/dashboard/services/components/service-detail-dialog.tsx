"use client"

import { cn } from "@/lib/utils"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
  Calendar,
  Clock,
  MapPin,
  User,
  Repeat,
  ExternalLink,
  Building2,
  FileText,
  CreditCard,
  Wrench,
  Trash2,
  Phone,
  Mail,
  Check,
  CheckCircle2,
  Loader2,
} from "lucide-react"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import { useRouter } from "next/navigation"
import { useState, useEffect } from "react"
import { EditServiceModal } from "../[id]/components/edit-service-modal"
import { EditCategoriesModal } from "./edit-categories-modal"
import { Lock, Unlock } from "lucide-react"
import { updateServiceSchedule, deleteService, getAllServiceTypes, updateReminderStatus } from "@/actions/services"
import { toast } from "sonner"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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

interface ServiceDetailDialogProps {
  service: any
  open: boolean
  onOpenChange: (open: boolean) => void
  onUpdate: () => void
}

import { STATUS_CONFIG, PAYMENT_CONFIG } from "@/lib/service-status"

export function ServiceDetailDialog({ service, open, onOpenChange, onUpdate }: ServiceDetailDialogProps) {
  const router = useRouter()
  const [editOpen, setEditOpen] = useState(false)
  const [categoriesOpen, setCategoriesOpen] = useState(false)
  const [allServiceTypes, setAllServiceTypes] = useState<{ id: string; name: string; category: string }[]>([])
  const [togglingLock, setTogglingLock] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [refreshingReminder, setRefreshingReminder] = useState(false)
  const status = STATUS_CONFIG[service.status] ?? { label: service.status, className: "bg-gray-100 text-gray-700" }
  const payment = service.payment_status ? PAYMENT_CONFIG[service.payment_status] : null
  const isScheduled = service.status === "scheduled"
  const locked = service.is_date_locked

  useEffect(() => {
    if (open && allServiceTypes.length === 0) {
      getAllServiceTypes().then((res) => {
        if (res.success && res.data) setAllServiceTypes(res.data)
      })
    }
  }, [open])

  async function handleToggleLock() {
    setTogglingLock(true)
    const res = await updateServiceSchedule(service.id, { is_date_locked: !locked })
    setTogglingLock(false)
    if (res.success) {
      toast.success(locked ? "Fecha desbloqueada" : "Fecha fijada", { description: locked ? "El servicio podrá ser reagrupado" : "El servicio no se moverá en sugerencias de rutas" })
      onUpdate()
    } else {
      toast.error(res.error || "No se pudo actualizar")
    }
  }

  async function handleDelete() {
    setDeleting(true)
    const res = await deleteService(service.id)
    setDeleting(false)
    if (res.success) {
      toast.success("Servicio eliminado del calendario")
      setShowDeleteConfirm(false)
      onOpenChange(false)
      onUpdate()
    } else {
      toast.error(res.error || "No se pudo eliminar")
    }
  }

  async function handleOpenCategories() {
    if (allServiceTypes.length === 0) {
      const res = await getAllServiceTypes()
      if (res.success && res.data) setAllServiceTypes(res.data)
    }
    setCategoriesOpen(true)
  }

  async function handleUpdateReminder(status: string) {
    setRefreshingReminder(true)
    const res = await updateReminderStatus(service.id, status as any)
    setRefreshingReminder(false)
    if (res.success) {
      toast.success(status === "sent" ? "Marcado como avisado" : "Coordinado con éxito")
      onUpdate()
    } else {
      toast.error(res.error || "No se pudo actualizar")
    }
  }

  const handleViewMore = () => {
    onOpenChange(false)
    router.push(`/dashboard/services/${service.id}`)
  }

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[95vw] sm:max-w-lg p-0 overflow-hidden">
        {/* Colored top strip */}
        <div className="h-1 w-full bg-[#2d6a4f]" />

        <div className="p-5">
          <DialogHeader className="mb-4">
            <div className="flex items-start justify-between gap-2">
              <DialogTitle className="text-base font-semibold leading-tight">
                {service.client_name}
              </DialogTitle>
              <div className="flex items-center gap-1.5 shrink-0">
                <Badge variant="outline" className={`text-xs ${status.className}`}>
                  {status.label}
                </Badge>
                {payment && (
                  <Badge variant="outline" className={`text-xs ${payment.className}`}>
                    {payment.label}
                  </Badge>
                )}
              </div>
            </div>
            {/* Service type subtitle */}
            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
              <Wrench className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              {service.service_category_names?.length > 0 ? (
                service.service_category_names.map((name: string, i: number) => (
                  <Badge key={i} variant="secondary" className="text-xs font-normal">
                    {name}
                  </Badge>
                ))
              ) : (
                <span className="text-xs text-muted-foreground">{service.service_type_name || "Servicio"}</span>
              )}
              {service.is_recurring && (
                <>
                  <span className="text-muted-foreground/40 mx-0.5">·</span>
                  <Repeat className="h-3 w-3 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">{service.recurrence_type}</span>
                </>
              )}
            </div>
          </DialogHeader>

          {/* Main info grid */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <div className="flex items-start gap-2">
              <MapPin className="h-3.5 w-3.5 text-muted-foreground mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">Sede</p>
                <p className="font-medium truncate">{service.location_name || "—"}</p>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <User className="h-3.5 w-3.5 text-muted-foreground mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">Técnico</p>
                <p className="font-medium truncate">{service.technician_name || "Sin asignar"}</p>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <Calendar className="h-3.5 w-3.5 text-muted-foreground mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-muted-foreground">Fecha</p>
                <p className="font-medium flex items-center gap-1.5">
                  {service.scheduled_date
                    ? format(new Date(service.scheduled_date), "d MMM yyyy", { locale: es })
                    : "—"}
                  {isScheduled && (
                    <button
                      onClick={handleToggleLock}
                      disabled={togglingLock}
                      className={cn(
                        "inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded-full border transition-colors",
                        locked ? "bg-amber-50 text-amber-700 border-amber-200" : "text-muted-foreground border-border hover:bg-muted"
                      )}
                      title={locked ? "Fecha fija - hacer clic para desbloquear" : "Hacer clic para fijar fecha"}
                    >
                      {locked ? <Lock className="h-2.5 w-2.5" /> : <Unlock className="h-2.5 w-2.5" />}
                      {locked ? "Fija" : "Móvil"}
                    </button>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <Clock className="h-3.5 w-3.5 text-muted-foreground mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-muted-foreground">Hora</p>
                <p className="font-medium">
                  {service.scheduled_time
                    ? service.scheduled_time.slice(0, 5)
                    : "No especificada"}
                </p>
              </div>
            </div>

            {isScheduled && (
              <div className="col-span-2 flex items-start gap-2 pt-1">
                <Clock className="h-3.5 w-3.5 text-muted-foreground mt-1 shrink-0" />
                <div className="flex-1">
                  <p className="text-xs text-muted-foreground mb-1">Ventana horaria (opcional)</p>
                  <div className="flex items-center gap-2">
                    <div>
                      <Label className="text-[10px] text-muted-foreground">Desde</Label>
                      <Input
                        type="time"
                        className="h-7 text-xs w-28"
                        defaultValue={service.time_window_start?.slice(0, 5) || ""}
                        onBlur={(e) => {
                          const val = e.target.value || null
                          updateServiceSchedule(service.id, { time_window_start: val ? val + ":00" : null })
                            .then((r) => { if (r.success) onUpdate(); else toast.error(r.error || "No se pudo actualizar") })
                        }}
                      />
                    </div>
                    <span className="text-muted-foreground text-xs mt-5">—</span>
                    <div>
                      <Label className="text-[10px] text-muted-foreground">Hasta</Label>
                      <Input
                        type="time"
                        className="h-7 text-xs w-28"
                        defaultValue={service.time_window_end?.slice(0, 5) || ""}
                        onBlur={(e) => {
                          const val = e.target.value || null
                          updateServiceSchedule(service.id, { time_window_end: val ? val + ":00" : null })
                            .then((r) => { if (r.success) onUpdate(); else toast.error(r.error || "No se pudo actualizar") })
                        }}
                      />
                    </div>
                    {service.time_window_start && (
                      <span className="text-[10px] text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded-full border border-amber-200 mt-5 whitespace-nowrap">
                        Ventana activa
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}

            {!!service.service_price && (
              <div className="flex items-start gap-2">
                <CreditCard className="h-3.5 w-3.5 text-muted-foreground mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-muted-foreground">Precio</p>
                  <p className="font-semibold text-[#2d6a4f]">
                    ${Number(service.service_price).toLocaleString("es-CL")}
                  </p>
                </div>
              </div>
            )}

            {service.device_count > 0 && (
              <div className="flex items-start gap-2">
                <Building2 className="h-3.5 w-3.5 text-muted-foreground mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-muted-foreground">Dispositivos</p>
                  <p className="font-medium">{service.device_count}</p>
                </div>
              </div>
            )}
          </div>

          {/* Special instructions */}
          {service.special_instructions && (
            <>
              <Separator className="my-3" />
              <div className="flex items-start gap-2">
                <FileText className="h-3.5 w-3.5 text-muted-foreground mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Instrucciones especiales</p>
                  <p className="text-xs text-foreground/80 leading-relaxed">{service.special_instructions}</p>
                </div>
              </div>
            </>
          )}

          {/* R3 — Coordinación con cliente */}
          <Separator className="my-3" />
          <div className="flex items-start gap-2">
            <Phone className="h-3.5 w-3.5 text-muted-foreground mt-0.5 shrink-0" />
            <div className="flex-1">
              <p className="text-xs text-muted-foreground mb-1">Coordinación con Cliente</p>
              <div className="flex items-center gap-2 flex-wrap">
                {(() => {
                  const rs = service.reminder_status || "pending"
                  const coordConfig: Record<string, { label: string; className: string }> = {
                    pending: { label: "Pendiente", className: "bg-amber-50 text-amber-700 border-amber-200" },
                    sent: { label: "Avisado", className: "bg-orange-50 text-orange-700 border-orange-200" },
                    confirmed: { label: "Coordinado", className: "bg-green-50 text-green-700 border-green-200" },
                    not_needed: { label: "No requiere", className: "bg-muted text-muted-foreground" },
                  }
                  const cfg = coordConfig[rs] || coordConfig.pending
                  return <Badge variant="outline" className={`text-xs ${cfg.className}`}>{cfg.label}</Badge>
                })()}
                {service.reminder_days_before && (
                  <span className="text-[10px] text-muted-foreground">
                    {service.reminder_days_before} días antes
                  </span>
                )}
              </div>
              {(service.reminder_status === "pending" || !service.reminder_status) && (
                <div className="flex gap-2 mt-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs"
                    onClick={() => handleUpdateReminder("sent")}
                    disabled={refreshingReminder}
                  >
                    {refreshingReminder ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <Mail className="h-3 w-3 mr-1" />}
                    Ya avisé
                  </Button>
                  <Button
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => handleUpdateReminder("confirmed")}
                    disabled={refreshingReminder}
                  >
                    {refreshingReminder ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <Check className="h-3 w-3 mr-1" />}
                    Coordinado
                  </Button>
                </div>
              )}
              {service.reminder_status === "sent" && (
                <div className="flex gap-2 mt-2">
                  <Button
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => handleUpdateReminder("confirmed")}
                    disabled={refreshingReminder}
                  >
                    {refreshingReminder ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <Check className="h-3 w-3 mr-1" />}
                    Coordinado
                  </Button>
                </div>
              )}
              {service.reminder_status === "confirmed" && (
                <p className="text-xs text-green-600 flex items-center gap-1 mt-1">
                  <CheckCircle2 className="h-3 w-3" />
                  Cliente coordinado
                </p>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex justify-between gap-2 mt-4 pt-3 border-t">
            <div className="flex gap-2 flex-wrap">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEditOpen(true)}
                className="gap-1.5"
              >
                <Wrench className="h-3.5 w-3.5" />
                Editar
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleOpenCategories}
                className="gap-1.5"
              >
                <Wrench className="h-3.5 w-3.5" />
                Editar categorías
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowDeleteConfirm(true)}
                className="gap-1.5 text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Eliminar
              </Button>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
                Cerrar
              </Button>
              <Button size="sm" onClick={handleViewMore} className="bg-[#2d6a4f] hover:bg-[#1b4332] text-white gap-1.5">
                <ExternalLink className="h-3.5 w-3.5" />
                Ver detalle
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>

    {/* Quick edit modal for scheduled services */}
    <EditServiceModal
      open={editOpen}
      onClose={() => setEditOpen(false)}
      onSuccess={() => {
        setEditOpen(false)
        onOpenChange(false)
        onUpdate()
      }}
      service={{
        id: service.id,
        status: service.status,
        technician_id: service.technician_id,
        technician_name: service.technician_name,
        special_instructions: service.special_instructions,
        scheduled_date: service.scheduled_date,
        scheduled_time: service.scheduled_time,
        estimated_duration_minutes: service.estimated_duration_minutes ?? service.estimated_duration,
        service_categories: service.service_categories || [],
        service_category_names: service.service_category_names || [],
        all_service_types: allServiceTypes,
      }}
    />

    {/* Categories edit modal */}
    <EditCategoriesModal
      open={categoriesOpen}
      onClose={() => setCategoriesOpen(false)}
      onSuccess={() => {
        setCategoriesOpen(false)
        onOpenChange(false)
        onUpdate()
      }}
      serviceId={service.id}
      currentCategories={service.service_categories || []}
      allCategoryIds={allServiceTypes}
    />

    {/* Delete confirmation */}
    <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Eliminar este servicio?</AlertDialogTitle>
          <AlertDialogDescription>
            Se eliminará el servicio de <strong>{service.client_name}</strong> programado para el{" "}
            {service.scheduled_date
              ? format(new Date(service.scheduled_date), "d 'de' MMMM", { locale: es })
              : "—"}.
            Esta acción no se puede deshacer.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleDelete}
            disabled={deleting}
            className="bg-red-600 hover:bg-red-700 text-white"
          >
            {deleting ? "Eliminando..." : "Eliminar servicio"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    </>
  )
}
