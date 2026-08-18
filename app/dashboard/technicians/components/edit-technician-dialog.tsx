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
    max_daily_minutes: 420,
  })

  useEffect(() => {
    if (technician) {
      console.log("[v0] EditTechnicianDialog - Loading technician:", {
        id: technician.id,
        name: technician.full_name,
        signature_url: technician.signature_url,
      })
      setFormData({
        full_name: technician.full_name || "",
        rut: technician.rut || "",
        email: technician.email || "",
        password: "",
        phone: technician.phone || "",
        signature: null,
        is_active: technician.is_active ?? true,
        max_daily_minutes: technician.max_daily_minutes ?? 420,
      })
    }
  }, [technician])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    console.log("[v0] EditTechnicianDialog - Submitting with signature:", !!formData.signature)

    const updateData: any = {
      full_name: formData.full_name,
      rut: formData.rut,
      email: formData.email,
      phone: formData.phone,
      is_active: formData.is_active,
      max_daily_minutes: formData.max_daily_minutes,
    }

    // Only include password if provided
    if (formData.password) {
      updateData.password = formData.password
    }

    // Only include signature if provided
    if (formData.signature) {
      updateData.signature = formData.signature
    }

    const result = await updateTechnician(technician.id, updateData)

    if (result.success) {
      toast.success("Técnico actualizado correctamente")
      onOpenChange(false)
      window.location.reload()
    } else {
      toast.error(result.message || "Error al actualizar técnico")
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

          {/* Jornada laboral */}
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Jornada laboral</p>
            <div className="space-y-2">
              <Label htmlFor="edit_max_daily">Jornada Máxima (minutos)</Label>
              <Input
                id="edit_max_daily"
                type="number"
                min={60}
                max={600}
                value={formData.max_daily_minutes}
                onChange={(e) => setFormData({ ...formData, max_daily_minutes: parseInt(e.target.value) || 420 })}
                className="max-w-[160px]"
              />
              <p className="text-xs text-muted-foreground">
                Tiempo máximo de trabajo en terreno por día (ej: 420 = 7 horas). Se usa para la
                asignación automática de servicios y la optimización de rutas.
              </p>
            </div>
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
                    console.error("[v0] Error loading signature image:", technician.signature_url)
                    e.currentTarget.src = "/placeholder.svg"
                  }}
                />
              </div>
            )}
            <SignatureInput
              value={formData.signature}
              onChange={(file) => {
                console.log("[v0] Signature file selected:", file?.name)
                setFormData({ ...formData, signature: file })
              }}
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
