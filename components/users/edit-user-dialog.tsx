"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Loader2Icon, UserIcon, EyeIcon, EyeOffIcon } from "lucide-react"
import type { UserWithDetails } from "@/types/users"

interface Company { id: string; name: string; status: string }

interface EditUserDialogProps {
  user: UserWithDetails | null
  companies: Company[]
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  onUpdateUser: (formData: FormData) => Promise<void>
  isUpdating: boolean
}

export function EditUserDialog({ user, companies, isOpen, onOpenChange, onUpdateUser, isUpdating }: EditUserDialogProps) {
  const [role, setRole] = useState(user?.role || "company_admin")
  const [isActive, setIsActive] = useState(user?.is_active ?? true)
  const [companyId, setCompanyId] = useState(user?.company_id || "")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)

  useEffect(() => {
    if (user) {
      setRole(user.role)
      setIsActive(user.is_active)
      setCompanyId(user.company_id || "")
      setPassword("")
      setShowPassword(false)
    }
  }, [user, isOpen])

  if (!user) return null

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    formData.append("user_id", user.id)
    formData.append("is_active", isActive.toString())
    if (companyId) formData.append("company_id", companyId)
    await onUpdateUser(formData)
  }

  // Sin lista de empresas (ej. RRHH de una sola empresa, donde ya se sabe
  // cual es) no tiene sentido mostrar un selector que nunca puede tener
  // opciones -- antes quedaba pegado en "Selecciona empresa" sin nada para
  // elegir. Con una lista real (portal super admin, que administra varias
  // empresas) si corresponde mostrarlo.
  const showCompanySelect = (role === "company_admin" || role === "technician") && companies.length > 0

  // El portal super admin (que pasa una lista real de empresas) administra
  // cuentas de la plataforma y puede asignar Global Admin. El RRHH de una
  // empresa (sin lista de empresas) nunca deberia poder crear un admin
  // global desde ahi -- ademas ahora el servidor lo rechaza igual, esto es
  // solo para no ofrecer una opcion que siempre va a fallar.
  const showGlobalAdminOption = companies.length > 0

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <form onSubmit={handleSubmit}>
          <DialogHeader className="pb-4 border-b border-border">
            <DialogTitle className="text-lg font-bold flex items-center gap-2">
              <UserIcon className="h-5 w-5" /> Editar Usuario
            </DialogTitle>
            <DialogDescription className="text-sm">{user.full_name || user.email}</DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label className="text-xs font-medium">Email</Label>
              <Input value={user.email} disabled className="h-9 bg-muted" />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label className="text-xs font-medium">Nombre Completo</Label>
                <Input name="full_name" defaultValue={user.full_name || ""} placeholder="Juan Pérez" className="h-9" />
              </div>
              <div className="grid gap-2">
                <Label className="text-xs font-medium">Teléfono</Label>
                <Input name="phone" type="tel" defaultValue={user.phone || ""} placeholder="+56 9 1234 5678" className="h-9" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label className="text-xs font-medium">Rol</Label>
                <Select name="role" value={role} onValueChange={setRole}>
                  <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {showGlobalAdminOption && <SelectItem value="global_admin">Global Admin</SelectItem>}
                    <SelectItem value="company_admin">Admin Empresa</SelectItem>
                    <SelectItem value="technician">Técnico</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label className="text-xs font-medium">Estado</Label>
                <div className="flex items-center gap-2 h-9">
                  <Switch checked={isActive} onCheckedChange={setIsActive} />
                  <span className="text-sm">{isActive ? "Activo" : "Inactivo"}</span>
                </div>
              </div>
            </div>

            {showCompanySelect && (
              <div className="grid gap-2">
                <Label className="text-xs font-medium">Empresa</Label>
                <Select value={companyId} onValueChange={setCompanyId}>
                  <SelectTrigger className="h-9"><SelectValue placeholder="Selecciona empresa" /></SelectTrigger>
                  <SelectContent>
                    {companies.map((c) => (<SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="grid gap-2">
              <Label className="text-xs font-medium">Nueva contraseña</Label>
              <div className="relative">
                <Input
                  name="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Dejar en blanco para no cambiarla"
                  className="h-9 pr-9"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
                </button>
              </div>
              <p className="text-[11px] text-muted-foreground">Mínimo 6 caracteres. Solo se cambia si escribes algo aquí.</p>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} size="sm">Cancelar</Button>
            <Button type="submit" disabled={isUpdating} size="sm" className="bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white">
              {isUpdating ? <><Loader2Icon className="h-4 w-4 mr-2 animate-spin" /> Guardando...</> : "Guardar Cambios"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
