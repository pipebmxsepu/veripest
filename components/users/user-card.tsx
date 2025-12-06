"use client"

import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  MoreHorizontalIcon,
  EditIcon,
  PowerIcon,
  KeyIcon,
  TrashIcon,
  BuildingIcon,
  CalendarIcon,
  ShieldCheckIcon,
  WrenchIcon,
  PhoneIcon,
} from "lucide-react"
import type { UserWithDetails } from "@/types/users"

interface UserCardProps {
  user: UserWithDetails
  onEdit: (user: UserWithDetails) => void
  onToggleStatus: (user: UserWithDetails) => void
  onResetPassword: (user: UserWithDetails) => void
  onDelete: (user: UserWithDetails) => void
}

export function UserCard({ user, onEdit, onToggleStatus, onResetPassword, onDelete }: UserCardProps) {
  const getInitials = (name: string | null, email: string) => {
    if (name && name.trim()) {
      return name
        .trim()
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    }
    return email.slice(0, 2).toUpperCase()
  }

  const getRoleBadge = (role: string) => {
    switch (role) {
      case "global_admin":
        return (
          <Badge className="rounded-full bg-purple-100 dark:bg-purple-900/30 text-purple-800 dark:text-purple-200 border-purple-200 dark:border-purple-800 text-xs">
            <ShieldCheckIcon className="w-3 h-3 mr-1" />
            Global Admin
          </Badge>
        )
      case "admin":
        return (
          <Badge className="rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-200 border-blue-200 dark:border-blue-800 text-xs">
            <BuildingIcon className="w-3 h-3 mr-1" />
            Admin
          </Badge>
        )
      case "manager":
        return (
          <Badge className="rounded-full bg-cyan-100 dark:bg-cyan-900/30 text-cyan-800 dark:text-cyan-200 border-cyan-200 dark:border-cyan-800 text-xs">
            <BuildingIcon className="w-3 h-3 mr-1" />
            Manager
          </Badge>
        )
      case "technician":
        return (
          <Badge className="rounded-full bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200 border-green-200 dark:border-green-800 text-xs">
            <WrenchIcon className="w-3 h-3 mr-1" />
            Técnico
          </Badge>
        )
      default:
        return <Badge className="rounded-full text-xs">{role}</Badge>
    }
  }

  const getStatusBadge = () => {
    if (!user.email_confirmed_at) {
      return (
        <Badge className="rounded-full bg-orange-100 dark:bg-orange-900/30 text-orange-800 dark:text-orange-200 border-orange-200 dark:border-orange-800 text-xs">
          Sin confirmar
        </Badge>
      )
    }
    if (!user.is_active) {
      return (
        <Badge className="rounded-full bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-200 border-red-200 dark:border-red-800 text-xs">
          Inactivo
        </Badge>
      )
    }
    return (
      <Badge className="rounded-full bg-emerald-100 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800 text-xs">
        Activo
      </Badge>
    )
  }

  const formatLastSignIn = (lastSignIn: string | null) => {
    if (!lastSignIn) return "Nunca"

    const date = new Date(lastSignIn)
    const now = new Date()
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60))

    if (diffInHours < 1) return "Hace menos de 1 hora"
    if (diffInHours < 24) return `Hace ${diffInHours} horas`
    if (diffInHours < 168) return `Hace ${Math.floor(diffInHours / 24)} días`

    return date.toLocaleDateString("es-CL")
  }

  return (
    <Card className="bg-background border rounded-xl hover:shadow-lg transition-all duration-200">
      <CardContent className="p-4">
        {/* Header with avatar and dropdown */}
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <Avatar className="h-10 w-10 border-2 border-border flex-shrink-0">
              <AvatarFallback className="text-sm font-bold bg-gradient-to-br from-blue-500 to-purple-600 text-white">
                {getInitials(user.full_name, user.email)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <h3 className="font-semibold text-foreground text-sm truncate">{user.full_name || "Sin nombre"}</h3>
              <p className="text-xs text-muted-foreground truncate">{user.email}</p>
            </div>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0 rounded-full hover:bg-muted flex-shrink-0">
                <MoreHorizontalIcon className="h-4 w-4 text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="rounded-xl bg-background border shadow-xl z-50">
              <DropdownMenuLabel className="font-semibold text-foreground text-sm">Acciones</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => onEdit(user)}
                className="rounded-lg cursor-pointer text-foreground hover:bg-muted"
              >
                <EditIcon className="h-3.5 w-3.5 mr-2" />
                Editar usuario
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onToggleStatus(user)}
                className="rounded-lg cursor-pointer text-foreground hover:bg-muted"
              >
                <PowerIcon className="h-3.5 w-3.5 mr-2" />
                {user.is_active ? "Desactivar" : "Activar"}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onResetPassword(user)}
                className="rounded-lg cursor-pointer text-foreground hover:bg-muted"
              >
                <KeyIcon className="h-3.5 w-3.5 mr-2" />
                Resetear contraseña
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => onDelete(user)}
                className="rounded-lg cursor-pointer text-destructive focus:text-destructive focus:bg-destructive/10"
              >
                <TrashIcon className="h-3.5 w-3.5 mr-2" />
                Eliminar usuario
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Grid with user details */}
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <p className="text-muted-foreground mb-1">Rol</p>
            {getRoleBadge(user.role)}
          </div>
          <div>
            <p className="text-muted-foreground mb-1">Estado</p>
            {getStatusBadge()}
          </div>

          {user.company && (
            <div className="col-span-2">
              <p className="text-muted-foreground mb-1">Empresa</p>
              <div className="flex items-center gap-1">
                <BuildingIcon className="h-3 w-3 text-muted-foreground" />
                <p className="font-medium text-foreground text-xs truncate">{user.company.name}</p>
              </div>
            </div>
          )}

          {user.phone && (
            <div className="col-span-2">
              <p className="text-muted-foreground mb-1">Teléfono</p>
              <div className="flex items-center gap-1">
                <PhoneIcon className="h-3 w-3 text-muted-foreground" />
                <p className="font-medium text-foreground text-xs">{user.phone}</p>
              </div>
            </div>
          )}

          <div className="col-span-2">
            <p className="text-muted-foreground mb-1">Último acceso</p>
            <div className="flex items-center gap-1">
              <CalendarIcon className="h-3 w-3 text-muted-foreground" />
              <p className="font-medium text-foreground text-xs">{formatLastSignIn(user.last_sign_in_at)}</p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
