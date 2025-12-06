export const AUTH_ROUTES = {
  LOGIN: "/login",
  DASHBOARD: "/dashboard",
  ADMIN: "/admin",
  TECHNICIAN: "/technician",
} as const

export const USER_ROLES = {
  GLOBAL_ADMIN: "global_admin",
  COMPANY_ADMIN: "company_admin",
  TECHNICIAN: "technician",
} as const

export const ROLE_REDIRECTS = {
  [USER_ROLES.GLOBAL_ADMIN]: "/admin/companies",
  [USER_ROLES.COMPANY_ADMIN]: "/dashboard",
  [USER_ROLES.TECHNICIAN]: "/technician/calendar",
} as const

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES]
