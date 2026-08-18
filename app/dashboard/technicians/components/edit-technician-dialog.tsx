"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import { RutInput } from "@/components/ui/rut-input"
import { SignatureInput } from "@/components/ui/signature-input"
import { updateTechnician } from "@/actions/users"
import { getTechnicianSchedule, upsertWorkSchedule } from "@/actions/work-schedules"
import { ScheduleFields, DEFAULT_SCHEDULE, calculateDailyMinutes, type ScheduleFormState } from "@/components/technicians/schedule-fields"
import { toast } from "sonner"
import { useRouter } from "next/navigation"
import { Loader2, Eye, EyeOff } from "lucide-react"

interface EditTechnicianDialogProps {
  technician: any
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function EditTechnicianDialog({ technician, open, onOpenChange }: EditTechnicianDialogProps) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [formData, setFormData] = useState({
    full_name: "",
    rut: "",
    email: "",
    password: "",
    phone: "",
    signature: null as File | null,
    is_active: true,
  })
  const [schedule, setSchedule] = useState<ScheduleFormState>(DEFAULT_SCHEDULE)

  useEffect(() => {
    if (technician && open) {
      setFormData({
        full_name: technician.full_name || "",
        rut: technician.rut || "",
        email: technician.email || "",
        password: "",
        phone: technician.phone || "",
        signature: null,
        is_active: technician.is_active ?? true,
      })
      // El horario se edita en este mismo formulario -- antes vivia en un
      // dialogo aparte ("Editar Horario"), y ademas coexistia con un campo
      // de "Jornada Maxima" desconectado del horario real. Se trae el
      // horario guardado del tecnico (si existe) para precargar el form.
      getTechnicianSchedule(technician.id).then((res) => {
        if (res.success && res.data) {
          setSchedule({
            start_time: res.data.start_time,
            end_time: res.data.end_time,
            lunch_start: res.data.lunch_start,
            lunch_end: res.data.lunch_end,
            work_monday: res.data.work_monday,
            work_tuesday: res.data.work_tuesday,
            work_wednesday: res.data.work_wednesday,
            work_thursday: res.data.work_thursday,
            work_friday: res.data.work_friday,
            work_saturday: res.data.work_saturday,
            work_sunday: res.data.work_sunday,
          })
        } else {
          setSchedule(DEFAULT_SCHEDULE)
        }
      })
    }
  }, [technician, open])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    const updateData: any = {
      full_name: formData.full_name,
      rut: formData.rut,
      email: formData.email,
      phone: formData.phone,
      is_active: formData.is_active,
      // Se calcula desde el horario en vez de pedirlo aparte -- una sola
      // fuente de verdad para "cuanto trabaja por dia".
      max_daily_minutes: calculateDailyMinutes(schedule),
    }

    if (formData.password) {
      updateData.password = formData.password
    }

    if (formData.signature) {
      updateData.signature = formData.signature
    }

    const [userResult, scheduleResult] = await Promise.all([
      updateTechnician(technician.id, updateData),
      upsertWorkSchedule({ technician_id: technician.id, ...schedule }),
    ])

    if (userResult.success && scheduleResult.success) {
      toast.success("Técnico actualizado correctamente")
      onOpenChange(false)
      window.location.reload()
    } else {
      toast.error(userResult.message || scheduleResult.error || "Error al actualizar técnico")
    }

    setLoading(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar Técnico</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Datos personales */}
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Datos personales</p>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2 col-span-2">
                <Label htmlFor="edit_full_name">Nombre Completo *</Label>
                <Input
                  id="edit_full_name"
                  required
                  value={formData.full_name}
                  onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit_rut">RUT *</Label>
                <RutInput
                  id="edit_rut"
                  value={formData.rut}
                  onChange={(value) => setFormData({ ...formData, rut: value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit_phone">Teléfono</Label>
                <Input
                  id="edit_phone"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="+56 9 1234 5678"
                />
              </div>
            </div>
          </div>

          <Separator />

          {/* Acceso al sistema */}
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Acceso al sistema</p>
            <div className="space-y-2">
              <Label htmlFor="edit_email">Correo Electrónico *</Label>
              <Input
                id="edit_email"
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="tecnico@ejemplo.com"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit_password">Nueva Contraseña (opcional)</Label>
              <div className="relative">
                <Input
                  id="edit_password"
                  type={showPassword ? "text" : "password"}
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  placeholder="Dejar vacío para mantener la actual"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Mínimo 6 caracteres. Dejar vacío para mantener la contraseña actual.
              </p>
            </div>
          </div>

          <Separator />

          {/* Horario laboral */}
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Horario laboral</p>
            <ScheduleFields value={schedule} onChange={setSchedule} />
            <div className="flex items-center justify-between rounded-lg border px-4 py-3">
              <Label htmlFor="edit_is_active" className="cursor-pointer">Técnico activo</Label>
              <Switch
                id="edit_is_active"
                checked={formData.is_active}
                onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
              />
            </div>
          </div>

          <Separator />

          {/* Firma digital */}
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Firma digital</p>
            {technician?.signature_url && (
              <div className="p-4 border rounded-lg bg-muted/50">
                <p className="text-sm text-muted-foreground mb-2">Firma actual:</p>
                <img
                  src={`${technician.signature_url}?t=${Date.now()}`}
                  alt="Firma actual"
                  className="max-h-24 border rounded"
                  onError={(e) => {
                    e.currentTarget.src = "/placeholder.svg"
                  }}
                />
              </div>
            )}
            <SignatureInput
              value={formData.signature}
              onChange={(file) => setFormData({ ...formData, signature: file })}
            />
            <p className="text-xs text-muted-foreground">
              {technician?.signature_url
                ? "Subir una nueva firma reemplazará la actual"
                : "Esta firma se usará en los certificados de servicio"}
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Guardar Cambios
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
