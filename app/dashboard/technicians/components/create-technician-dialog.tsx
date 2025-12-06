"use client"

import type React from "react"
import { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { RutInput } from "@/components/ui/rut-input"
import { SignatureInput } from "@/components/ui/signature-input"
import { createTechnicianWithValidation } from "@/actions/users"
import { toast } from "sonner"
import { useRouter } from "next/navigation"
import { Loader2, AlertCircle } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"

export function CreateTechnicianDialog({
  children,
  currentTechnicianCount,
  maxTechnicians,
}: {
  children: React.ReactNode
  currentTechnicianCount: number
  maxTechnicians: number
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [rutValid, setRutValid] = useState(false)
  const [signatureFile, setSignatureFile] = useState<File | null>(null)
  const [formData, setFormData] = useState({
    full_name: "",
    rut: "",
    email: "",
    password: "",
    phone: "",
    is_active: true,
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    console.log("[v0] Form submission:", { formData, rutValid })

    if (!rutValid) {
      toast.error("Por favor ingresa un RUT válido")
      return
    }

    if (formData.password.length < 8) {
      toast.error("La contraseña debe tener al menos 8 caracteres")
      return
    }

    setLoading(true)

    const result = await createTechnicianWithValidation({
      ...formData,
      signatureFile,
    })

    if (result.success) {
      toast.success("Técnico creado correctamente")
      setOpen(false)
      setFormData({
        full_name: "",
        rut: "",
        email: "",
        password: "",
        phone: "",
        is_active: true,
      })
      setSignatureFile(null)
      router.refresh()
    } else {
      if (result.limitReached) {
        toast.error(result.message, {
          duration: 5000,
          action: {
            label: "Contactar Soporte",
            onClick: () => {
              // This will be handled by the parent component
              window.dispatchEvent(
                new CustomEvent("openSupportTicket", {
                  detail: { reason: "technician_limit_reached" },
                }),
              )
            },
          },
        })
      } else {
        toast.error(result.message || "Error al crear técnico")
      }
    }

    setLoading(false)
  }

  const limitReached = currentTechnicianCount >= maxTechnicians

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Crear Nuevo Técnico</DialogTitle>
        </DialogHeader>

        {currentTechnicianCount >= maxTechnicians - 1 && !limitReached && (
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Estás por alcanzar el límite de técnicos de tu plan ({currentTechnicianCount + 1}/{maxTechnicians})
            </AlertDescription>
          </Alert>
        )}

        {limitReached && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Has alcanzado el límite de técnicos permitidos en tu plan ({maxTechnicians}). Contáctanos para ampliar tu
              capacidad.
            </AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2 col-span-2">
              <Label htmlFor="full_name">Nombre Completo *</Label>
              <Input
                id="full_name"
                required
                disabled={limitReached}
                value={formData.full_name}
                onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                placeholder="Juan Pérez González"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="rut">RUT *</Label>
              <RutInput
                value={formData.rut}
                onChange={(value) => {
                  console.log("[v0] RUT changed:", value)
                  setFormData({ ...formData, rut: value })
                }}
                onValidChange={(valid) => {
                  console.log("[v0] RUT validity changed:", valid)
                  setRutValid(valid)
                }}
                required
                disabled={limitReached}
                placeholder="12345678-9"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone">Teléfono</Label>
              <Input
                id="phone"
                disabled={limitReached}
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="+56 9 1234 5678"
              />
            </div>

            <div className="space-y-2 col-span-2">
              <Label htmlFor="email">Email (Credencial de acceso) *</Label>
              <Input
                id="email"
                type="email"
                required
                disabled={limitReached}
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="juan@empresa.cl"
              />
            </div>

            <div className="space-y-2 col-span-2">
              <Label htmlFor="password">Contraseña *</Label>
              <Input
                id="password"
                type="password"
                required
                disabled={limitReached}
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                placeholder="Mínimo 8 caracteres"
                minLength={8}
              />
              <p className="text-xs text-muted-foreground">
                Esta contraseña será usada por el técnico para acceder al sistema
              </p>
            </div>

            <div className="space-y-2 col-span-2">
              <SignatureInput value={null} onChange={setSignatureFile} label="Firma Digital del Técnico" />
              <p className="text-xs text-muted-foreground">
                Esta firma se usará automáticamente en los certificados de servicio
              </p>
            </div>

            <div className="flex items-center justify-between col-span-2">
              <Label htmlFor="is_active">Técnico activo</Label>
              <Switch
                id="is_active"
                disabled={limitReached}
                checked={formData.is_active}
                onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={loading}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading || limitReached || !rutValid}>
              {loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Crear Técnico
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
