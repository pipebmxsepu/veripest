"use client"

import type React from "react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { MoreHorizontalIcon, PencilIcon, PowerIcon, KeyIcon, TrashIcon, ClockIcon, PhoneIcon } from "lucide-react"
import type { UserWithDetails } from "@/types/users"

interface UserRowProps {
  user: UserWithDetails
  onEdit: (user: UserWithDetails) => void
  onToggleStatus: (user: UserWithDetails) => void
  onResetPassword: (user: UserWithDetails) => void
  onDelete: (user: UserWithDetails) => void
}

function getInitials(name: string | null, email: string): string {
  if (name) {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2)
  }
  return email.slice(0, 2).toUpperCase()
}

function getRoleBadge(role: string) {
  switch (role) {
    case "global_admin":
      return (
        <Badge className="rounded-full text-[10px] px-2 py-0 bg-purple-100 dark:bg-purple-900/30 text-purple-800 dark:text-purple-200 border-purple-200 dark:border-purple-800">
          Global
        </Badge>
      )
    case "company_admin":
      return (
        <Badge className="rounded-full text-[10px] px-2 py-0 bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-200 border-blue-200 dark:border-blue-800">
          Admin
        </Badge>
      )
    case "technician":
      return (
        <Badge className="rounded-full text-[10px] px-2 py-0 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800">
          Técnico
        </Badge>
      )
    default:
      return <Badge variant="outline" className="rounded-full text-[10px] px-2 py-0">{role}</Badge>
  }
}

function getStatusInfo(user: UserWithDetails) {
  if (!user.email_confirmed_at) {
    return { label: "Sin confirmar", className: "bg-orange-100 dark:bg-orange-900/30 text-orange-800 dark:text-orange-200 border-orange-200 dark:border-orange-800" }
  }
  if (!user.is_active) {
    return { label: "Inactivo", className: "bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-200 border-red-200 dark:border-red-800" }
  }
  return { label: "Activo", className: "bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200 border-green-200 dark:border-green-800" }
}

function formatLastSignIn(lastSignIn: string | null): { text: string; color: string } {
  if (!lastSignIn) return { text: "Nunca", color: "text-red-500" }

  const now = new Date()
  const last = new Date(lastSignIn)
  const diffMs = now.getTime() - last.getTime()
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))

  if (diffDays === 0) return { text: "Hoy", color: "text-green-600" }
  if (diffDays === 1) return { text: "Ayer", color: "text-green-600" }
  if (diffDays <= 7) return { text: `Hace ${diffDays}d`, color: "text-green-600" }
  if (diffDays <= 30) return { text: `Hace ${diffDays}d`, color: "text-orange-500" }
  return { text: `Hace ${diffDays}d`, color: "text-red-500" }
}

export function UserRow({ user, onEdit, onToggleStatus, onResetPassword, onDelete }: UserRowProps) {
  const initials = getInitials(user.full_name, user.email)
  const roleBadge = getRoleBadge(user.role)
  const status = getStatusInfo(user)
  const lastSignIn = formatLastSignIn(user.last_sign_in_at)
  const avatarRingColor = user.is_active
    ? user.email_confirmed_at
      ? "ring-green-500/30"
      : "ring-orange-500/30"
    : "ring-red-500/30"

  return (
    <div className="group flex items-center gap-3 px-4 py-2.5 hover:bg-muted/50 transition-colors border-b border-border/50 last:border-b-0">
      {/* Avatar */}
      <Avatar className={`h-8 w-8 shrink-0 ring-2 ${avatarRingColor}`}>
        <AvatarImage src={user.avatar_url || undefined} />
        <AvatarFallback className="text-xs bg-gradient-to-br from-blue-500 to-blue-600 text-white font-semibold">
          {initials}
        </AvatarFallback>
      </Avatar>

      {/* Name + Email */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{user.full_name || "Sin nombre"}</p>
        <p className="text-xs text-muted-foreground truncate">{user.email}</p>
      </div>

      {/* Phone (hidden on mobile) */}
      {user.phone && (
        <div className="hidden lg:flex items-center gap-1 text-xs text-muted-foreground shrink-0">
          <PhoneIcon className="h-3 w-3" />
          <span className="truncate max-w-[100px]">{user.phone}</span>
        </div>
      )}

      {/* Badges */}
      <div className="flex items-center gap-1.5 shrink-0">
        {roleBadge}
        <Badge variant="outline" className={`rounded-full text-[10px] px-2 py-0 ${status.className}`}>
          {status.label}
        </Badge>
      </div>

      {/* Last sign in */}
      <div className={`hidden sm:flex items-center gap-1 text-xs shrink-0 ${lastSignIn.color}`}>
        <ClockIcon className="h-3 w-3" />
        <span>{lastSignIn.text}</span>
      </div>

      {/* Actions */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 shrink-0 opacity-50 group-hover:opacity-100 transition-opacity"
          >
            <MoreHorizontalIcon className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem onClick={() => onEdit(user)} className="rounded-lg cursor-pointer">
            <PencilIcon className="h-4 w-4 mr-2" /> Editar
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => onToggleStatus(user)} className="rounded-lg cursor-pointer">
            <PowerIcon className="h-4 w-4 mr-2" />
            {user.is_active ? "Desactivar" : "Activar"}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => onResetPassword(user)} className="rounded-lg cursor-pointer">
            <KeyIcon className="h-4 w-4 mr-2" /> Reset Contraseña
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => onDelete(user)}
            className="rounded-lg cursor-pointer text-destructive focus:text-destructive"
          >
            <TrashIcon className="h-4 w-4 mr-2" /> Eliminar
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
