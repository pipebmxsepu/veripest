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
      return name.trim().split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
    }
    return email.slice(0, 2).toUpperCase()
  }

  const getAvatarRing = () => {
    if (!user.is_active) return "ring-2 ring-red-400 dark:ring-red-600"
    if (!user.email_confirmed_at) return "ring-2 ring-orange-400 dark:ring-orange-600"
    return "ring-2 ring-emerald-400 dark:ring-emerald-600"
  }

  const getRoleBadge = (role: string) => {
    switch (role) {
      case "global_admin":
        return (
          <Badge className="rounded-full bg-purple-100 dark:bg-purple-900/30 text-purple-800 dark:text-purple-200 border-purple-200 dark:border-purple-800 text-[10px] px-1.5 py-0">
            <ShieldCheckIcon className="w-2.5 h-2.5 mr-0.5" /> Global
          </Badge>
        )
      case "company_admin":
        return (
          <Badge className="rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-200 border-blue-200 dark:border-blue-800 text-[10px] px-1.5 py-0">
            <BuildingIcon className="w-2.5 h-2.5 mr-0.5" /> Admin
          </Badge>
        )
      case "technician":
        return (
          <Badge className="rounded-full bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200 border-green-200 dark:border-green-800 text-[10px] px-1.5 py-0">
            <WrenchIcon className="w-2.5 h-2.5 mr-0.5" /> Técnico
          </Badge>
        )
      default:
        return <Badge variant="outline" className="text-[10px] px-1.5 py-0">{role}</Badge>
    }
  }

  const getStatusBadge = () => {
    if (!user.email_confirmed_at) {
      return <Badge className="rounded-full bg-orange-100 dark:bg-orange-900/30 text-orange-800 dark:text-orange-200 border-orange-200 dark:border-orange-800 text-[10px] px-1.5 py-0">Sin confirmar</Badge>
    }
    if (!user.is_active) {
      return <Badge className="rounded-full bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-200 border-red-200 dark:border-red-800 text-[10px] px-1.5 py-0">Inactivo</Badge>
    }
    return <Badge className="rounded-full bg-emerald-100 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800 text-[10px] px-1.5 py-0">Activo</Badge>
  }

  const formatLastSignIn = (lastSignIn: string | null) => {
    if (!lastSignIn) return "Nunca"
    const date = new Date(lastSignIn)
    const now = new Date()
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60))
    if (diffInHours < 1) return "Ahora"
    if (diffInHours < 24) return `Hace ${diffInHours}h`
    if (diffInHours < 168) return `Hace ${Math.floor(diffInHours / 24)}d`
    return date.toLocaleDateString("es-CL", { day: "numeric", month: "short" })
  }

  const lastSignInColor = () => {
    if (!user.last_sign_in_at) return "text-muted-foreground"
    const date = new Date(user.last_sign_in_at)
    const daysSince = Math.floor((Date.now() - date.getTime()) / (1000 * 60 * 60 * 24))
    if (daysSince <= 7) return "text-emerald-600 dark:text-emerald-400"
    if (daysSince <= 30) return "text-orange-600 dark:text-orange-400"
    return "text-red-600 dark:text-red-400"
  }

  return (
    <Card className="bg-background border rounded-xl hover:shadow-lg transition-all duration-200 group">
      <CardContent className="p-4">
        {/* Header: Avatar + Name + Dropdown */}
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <Avatar className={`h-11 w-11 flex-shrink-0 ${getAvatarRing()}`}>
              <AvatarFallback className="text-sm font-bold bg-gradient-to-br from-blue-500 to-purple-600 text-white">
                {getInitials(user.full_name, user.email)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-sm text-foreground truncate">{user.full_name || "Sin nombre"}</p>
              <p className="text-xs text-muted-foreground truncate">{user.email}</p>
            </div>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                <MoreHorizontalIcon className="h-4 w-4 text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuLabel className="text-xs">Acciones</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => onEdit(user)} className="text-xs">
                <EditIcon className="h-3.5 w-3.5 mr-2" /> Editar
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onToggleStatus(user)} className="text-xs">
                <PowerIcon className="h-3.5 w-3.5 mr-2" />
                {user.is_active ? "Desactivar" : "Activar"}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onResetPassword(user)} className="text-xs">
                <KeyIcon className="h-3.5 w-3.5 mr-2" /> Resetear contraseña
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => onDelete(user)} className="text-xs text-destructive focus:text-destructive">
                <TrashIcon className="h-3.5 w-3.5 mr-2" /> Eliminar
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Company — primary info */}
        {user.company ? (
          <div className="flex items-center gap-1.5 mb-2 px-2 py-1.5 bg-muted/50 rounded-lg">
            <BuildingIcon className="h-3 w-3 text-muted-foreground flex-shrink-0" />
            <p className="text-xs font-medium text-foreground truncate">{user.company.name}</p>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 mb-2 px-2 py-1.5 bg-orange-50 dark:bg-orange-950/30 rounded-lg border border-orange-200 dark:border-orange-800">
            <BuildingIcon className="h-3 w-3 text-orange-500 flex-shrink-0" />
            <p className="text-xs text-orange-600 dark:text-orange-400">Sin empresa</p>
          </div>
        )}

        {/* Badges row */}
        <div className="flex items-center gap-1.5 mb-2 flex-wrap">
          {getRoleBadge(user.role)}
          {getStatusBadge()}
        </div>

        {/* Info row */}
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <CalendarIcon className="h-3 w-3" />
            <span className={lastSignInColor()}>{formatLastSignIn(user.last_sign_in_at)}</span>
          </div>
          {user.phone && (
            <div className="flex items-center gap-1">
              <PhoneIcon className="h-3 w-3" />
              <span className="truncate max-w-[80px]">{user.phone}</span>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
