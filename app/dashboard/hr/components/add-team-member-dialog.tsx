"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { RutInput } from "@/components/ui/rut-input"
import { SignatureInput } from "@/components/ui/signature-input"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { createTechnicianWithValidation, createCompanyAdminWithValidation, getTeamLimits } from "@/actions/users"
import { useToast } from "@/components/ui/use-toast"
import { Loader2, AlertCircle, UserPlus } from "lucide-react"

type Role = "company_admin" | "technician"

interface Limits {
  maxAdmins: number | null
  maxTechnicians: number | null
  currentAdmins: number
  currentTechnicians: number
}

export function AddTeamMemberDialog({ onCreated }: { onCreated: () => void }) {
  const { toast } = useToast()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [limits, setLimits] = useState<Limits | null>(null)
  const [role, setRole] = useState<Role>("technician")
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

  useEffect(() => {
    if (open) {
      getTeamLimits().then((res) => {
        if (res.success) {
          setLimits({
            maxAdmins: res.maxAdmins,
            maxTechnicians: res.maxTechnicians,
            currentAdmins: res.currentAdmins,
            currentTechnicians: res.currentTechnicians,
          })
        }
      })
    } else {
      setRole("technician")
      setRutValid(false)
      setSignatureFile(null)
      setFormData({ full_name: "", rut: "", email: "", password: "", phone: "", is_active: true })
    }
  }, [open])

  const limitReached =
    role === "technician"
      ? limits?.maxTechnicians !== null && limits !== null && limits.currentTechnicians >= (limits.maxTechnicians ?? Infinity)
      : limits?.maxAdmins !== null && limits !== null && limits.currentAdmins >= (limits.maxAdmins ?? Infinity)

  const nearLimit =
    !limitReached &&
    (role === "technician"
      ? limits?.maxTechnicians !== null && limits !== null && limits.currentTechnicians >= (limits.maxTechnicians ?? Infinity) - 1
      : limits?.maxAdmins !== null && limits !== null && limits.currentAdmins >= (limits.maxAdmins ?? Infinity) - 1)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (role === "technician" && !rutValid) {
      toast({ title: "RUT inválido", description: "Ingresa un RUT válido para el técnico.", variant: "destructive" })
      return
    }

    if (formData.password.length < 8) {
      toast({ title: "Contraseña muy corta", description: "Debe tener al menos 8 caracteres.", variant: "destructive" })
      return
    }

    setLoading(true)

    const result =
      role === "technician"
        ? await createTechnicianWithValidation({ ...formData, signatureFile })
        : await createCompanyAdminWithValidation(formData)

    setLoading(false)

    if (result.success) {
      toast({ title: role === "technician" ? "Técnico creado" : "Administrador creado", description: result.message })
      setOpen(false)
      onCreated()
    } else {
      toast({
        title: "limitReached" in result && result.limitReached ? "Límite del plan alcanzado" : "Error",
        description: result.message,
        variant: "destructive",
      })
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="gap-1.5">
          <UserPlus className="h-4 w-4" />
          Añadir Miembro
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Añadir Miembro al Equipo</DialogTitle>
        </DialogHeader>

        {nearLimit && (
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              {role === "technician"
                ? `Estás por alcanzar el límite de técnicos de tu plan (${limits!.currentTechnicians + 1}/${limits!.maxTechnicians}).`
                : `Estás por alcanzar el límite de administradores de tu plan (${limits!.currentAdmins + 1}/${limits!.maxAdmins}).`}
            </AlertDescription>
          </Alert>
        )}

        {limitReached && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              {role === "technician"
                ? `Has alcanzado el límite de técnicos permitidos en tu plan (${limits!.maxTechnicians}). Contáctanos para ampliar tu capacidad.`
                : `Has alcanzado el límite de administradores permitidos en tu plan (${limits!.maxAdmins}). Contáctanos para ampliar tu capacidad.`}
            </AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2 col-span-2">
              <Label>Rol</Label>
              <Select value={role} onValueChange={(v) => setRole(v as Role)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="technician">Técnico</SelectItem>
                  <SelectItem value="company_admin">Admin Empresa</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2 col-span-2">
              <Label htmlFor="atm_full_name">Nombre Completo *</Label>
              <Input
                id="atm_full_name"
                required
                disabled={limitReached}
                value={formData.full_name}
                onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                placeholder="Juan Pérez González"
              />
            </div>

            {role === "technician" && (
              <div className="space-y-2">
                <Label htmlFor="atm_rut">RUT *</Label>
                <RutInput
                  value={formData.rut}
                  onChange={(value) => setFormData({ ...formData, rut: value })}
                  onValidChange={setRutValid}
                  required
                  disabled={limitReached}
                  placeholder="12345678-9"
                />
              </div>
            )}

            <div className={`space-y-2 ${role === "technician" ? "" : "col-span-2"}`}>
              <Label htmlFor="atm_phone">Teléfono</Label>
              <Input
                id="atm_phone"
                disabled={limitReached}
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="+56 9 1234 5678"
              />
            </div>

            <div className="space-y-2 col-span-2">
              <Label htmlFor="atm_email">Email (Credencial de acceso) *</Label>
              <Input
                id="atm_email"
                type="email"
                required
                disabled={limitReached}
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="juan@empresa.cl"
              />
            </div>

            <div className="space-y-2 col-span-2">
              <Label htmlFor="atm_password">Contraseña *</Label>
              <Input
                id="atm_password"
                type="password"
                required
                disabled={limitReached}
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                placeholder="Mínimo 8 caracteres"
                minLength={8}
              />
            </div>

            {role === "technician" && (
              <div className="space-y-2 col-span-2">
                <SignatureInput value={null} onChange={setSignatureFile} label="Firma Digital del Técnico" />
                <p className="text-xs text-muted-foreground">
                  Esta firma se usará automáticamente en los certificados de servicio
                </p>
              </div>
            )}

            <div className="flex items-center justify-between col-span-2">
              <Label htmlFor="atm_is_active">Miembro activo</Label>
              <Switch
                id="atm_is_active"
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
            <Button type="submit" disabled={loading || !!limitReached || (role === "technician" && !rutValid)}>
              {loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {role === "technician" ? "Crear Técnico" : "Crear Administrador"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
