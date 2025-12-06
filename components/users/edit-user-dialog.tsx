"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Loader2Icon } from "lucide-react"
import type { UserWithDetails } from "@/types/users"

interface Company {
  id: string
  name: string
  status: string
}

interface EditUserDialogProps {
  user: UserWithDetails
  companies: Company[]
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  onUpdateUser: (formData: FormData) => Promise<void>
  isUpdating: boolean
}

export function EditUserDialog({
  user,
  companies,
  isOpen,
  onOpenChange,
  onUpdateUser,
  isUpdating,
}: EditUserDialogProps) {
  const [role, setRole] = useState(user.role)
  const [isActive, setIsActive] = useState(user.is_active)

  useEffect(() => {
    setRole(user.role)
    setIsActive(user.is_active)
  }, [user])

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    formData.append("user_id", user.id)
    formData.append("is_active", isActive.toString())
    await onUpdateUser(formData)
  }

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] rounded-2xl">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Editar Usuario</DialogTitle>
            <DialogDescription>Actualiza la información del usuario</DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="edit_email">Email</Label>
              <Input id="edit_email" value={user.email} disabled className="rounded-xl bg-muted" />
              <p className="text-xs text-muted-foreground">El email no se puede cambiar</p>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="edit_full_name">Nombre Completo</Label>
              <Input
                id="edit_full_name"
                name="full_name"
                defaultValue={user.full_name || ""}
                placeholder="Juan Pérez"
                className="rounded-xl"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="edit_phone">Teléfono</Label>
              <Input
                id="edit_phone"
                name="phone"
                type="tel"
                defaultValue={user.phone || ""}
                placeholder="+56 9 1234 5678"
                className="rounded-xl"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="edit_role">Rol</Label>
              <Select name="role" value={role} onValueChange={setRole}>
                <SelectTrigger className="rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  <SelectItem value="global_admin">Global Admin</SelectItem>
                  <SelectItem value="admin">Admin Empresa</SelectItem>
                  <SelectItem value="manager">Manager</SelectItem>
                  <SelectItem value="technician">Técnico</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between">
              <Label htmlFor="edit_is_active">Usuario Activo</Label>
              <Switch id="edit_is_active" checked={isActive} onCheckedChange={setIsActive} />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="rounded-xl">
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={isUpdating}
              className="bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white rounded-xl"
            >
              {isUpdating ? (
                <>
                  <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
                  Actualizando...
                </>
              ) : (
                "Guardar Cambios"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
