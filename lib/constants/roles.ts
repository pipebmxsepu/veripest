export const USER_ROLES = {
  GLOBAL_ADMIN: "global_admin",
  COMPANY_ADMIN: "company_admin",
  TECHNICIAN: "technician",
} as const

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES]

export const ROLE_LABELS: Record<UserRole, string> = {
  global_admin: "Global Admin",
  company_admin: "Admin Empresa",
  technician: "Técnico",
}

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  global_admin: "Acceso completo al sistema y gestión de todas las empresas",
  company_admin: "Administrador de empresa con acceso completo a su organización",
  technician: "Técnico de campo con acceso a servicios y tareas asignadas",
}
