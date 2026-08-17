// Tipos para la gestión de usuarios del sistema

export type UserRole = "global_admin" | "company_admin" | "technician"

export interface UserProfile {
  id: string
  full_name: string | null
  phone: string | null
  role: UserRole
  company_id: string | null
  is_active: boolean
  has_seen_dashboard_tour: boolean
  has_seen_tecnico_tour: boolean
  created_at: string
  updated_at: string
}

export interface UserWithDetails extends UserProfile {
  email: string
  last_sign_in_at: string | null
  email_confirmed_at: string | null
  company?: {
    id: string
    name: string
    status: string
  }
}

export interface UserStats {
  total: number
  active: number
  inactive: number
  unconfirmed: number
  active_last_30_days: number
  by_role: {
    global_admin: number
    company_admin: number
    technician: number
  }
}

export interface UserFilters {
  search: string
  role: UserRole | "all"
  status: "all" | "active" | "inactive" | "unconfirmed"
  activity: "all" | "active_30_days" | "inactive_30_days"
  company: string | "all"
}

// Tipos para formularios
export interface CreateUserData {
  email: string
  full_name: string
  phone?: string
  role: UserRole
  company_id?: string
  password: string
}

export interface UpdateUserData {
  id: string
  full_name?: string
  phone?: string
  role?: UserRole
  company_id?: string
  is_active?: boolean
}

export interface UserActionResult {
  success: boolean
  message: string
  data?: any
}

// Constantes para roles
export const USER_ROLES: Record<UserRole, { label: string; description: string; color: string }> = {
  global_admin: {
    label: "Admin Global",
    description: "Acceso completo al sistema",
    color: "bg-purple-100 text-purple-800 border-purple-200",
  },
  company_admin: {
    label: "Admin Empresa",
    description: "Administra una empresa de control de plagas",
    color: "bg-blue-100 text-blue-800 border-blue-200",
  },
  technician: {
    label: "Técnico",
    description: "Ejecuta servicios en terreno",
    color: "bg-green-100 text-green-800 border-green-200",
  },
}

// Utilidades
export const getRoleLabel = (role: UserRole): string => USER_ROLES[role]?.label || role
export const getRoleColor = (role: UserRole): string => USER_ROLES[role]?.color || "bg-gray-100 text-gray-800"

export const formatLastSignIn = (lastSignIn: string | null): string => {
  if (!lastSignIn) return "Nunca"

  const date = new Date(lastSignIn)
  const now = new Date()
  const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60))

  if (diffInHours < 1) return "Hace menos de 1 hora"
  if (diffInHours < 24) return `Hace ${diffInHours} horas`
  if (diffInHours < 168) return `Hace ${Math.floor(diffInHours / 24)} días`

  return date.toLocaleDateString("es-CL", {
    year: "numeric",
    month: "short",
    day: "numeric",
  })
}

export const getUserStatusBadge = (user: UserWithDetails) => {
  if (!user.is_active) {
    return { label: "Inactivo", color: "bg-red-100 text-red-800 border-red-200" }
  }

  if (!user.email_confirmed_at) {
    return { label: "Sin confirmar", color: "bg-yellow-100 text-yellow-800 border-yellow-200" }
  }

  return { label: "Activo", color: "bg-green-100 text-green-800 border-green-200" }
}
