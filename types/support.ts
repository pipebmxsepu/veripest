export interface SupportTicket {
  id: string
  ticket_number: string
  subject: string
  description: string
  priority: "low" | "medium" | "high" | "urgent" | "critical"
  status: "open" | "in_progress" | "waiting_response" | "resolved" | "closed"
  category:
    | "technical"
    | "billing"
    | "general"
    | "feature_request"
    | "bug_report"
    | "account"
    | "integration"
    | "performance"
    | "security"
    | "training"
    | "notifications"
    | "backup"
    | "permissions"
    | "export"

  // Información del usuario
  user_name: string
  user_email: string
  company_name?: string
  company_id?: string

  // Asignación y seguimiento
  created_by?: string
  assigned_to?: string

  // Timestamps
  created_at: string
  updated_at: string
  resolved_at?: string
  closed_at?: string

  // Metadatos adicionales
  metadata?: Record<string, any>

  // Relaciones
  company?: {
    id: string
    name: string
  }
  created_by_user?: {
    id: string
    email: string
  }
  assigned_to_user?: {
    id: string
    email: string
  }
  support_ticket_responses?: SupportTicketResponse[]
  support_attachments?: SupportAttachment[]
}

export interface SupportTicketResponse {
  id: string
  ticket_id: string
  user_id?: string
  message: string
  is_internal: boolean
  author_name: string
  author_email?: string
  response_type: "user_response" | "admin_response" | "system_note"
  attachments?: any[]
  created_at: string

  // Relaciones
  user?: {
    id: string
    email: string
  }
}

export interface SupportAttachment {
  id: string
  ticket_id?: string
  response_id?: string
  file_name: string
  file_size: number
  file_type: string
  file_url: string
  uploaded_by?: string
  uploaded_at: string

  // Relaciones
  uploaded_by_user?: {
    id: string
    email: string
  }
}

export interface CreateSupportTicketData {
  subject: string
  description: string
  priority: SupportTicket["priority"]
  category: SupportTicket["category"]
  user_name: string
  user_email: string
  company_name?: string
  company_id?: string
  assigned_to?: string
  metadata?: Record<string, any>
  attachments?: {
    file_name: string
    file_size: number
    file_type: string
    file_url: string
  }[]
}

export interface UpdateSupportTicketData {
  subject?: string
  description?: string
  priority?: SupportTicket["priority"]
  status?: SupportTicket["status"]
  category?: SupportTicket["category"]
  user_name?: string
  user_email?: string
  company_name?: string
  company_id?: string
  assigned_to?: string
  metadata?: Record<string, any>
}

export interface SupportFilters {
  search?: string
  status?: SupportTicket["status"]
  priority?: SupportTicket["priority"]
  category?: SupportTicket["category"]
  company_id?: string
  assigned_to?: string
  date_from?: string
  date_to?: string
}

export interface SupportMetrics {
  total_tickets: number
  open_tickets: number
  in_progress_tickets: number
  resolved_today: number
  average_response_time: number
  tickets_by_priority: {
    low: number
    medium: number
    high: number
    urgent: number
    critical: number
  }
  tickets_by_status: {
    open: number
    in_progress: number
    waiting_response: number
    resolved: number
    closed: number
  }
  tickets_by_category: {
    technical: number
    billing: number
    general: number
    feature_request: number
    bug_report: number
  }
}

// Labels y colores para la UI - Optimizados para responsividad
export const PRIORITY_LABELS = {
  low: "Baja",
  medium: "Media",
  high: "Alta",
  urgent: "Urgente",
  critical: "Crítica",
} as const

export const PRIORITY_LABELS_SHORT = {
  low: "B",
  medium: "M",
  high: "A",
  urgent: "U",
  critical: "C",
} as const

export const STATUS_LABELS = {
  open: "Abierto",
  in_progress: "En Progreso",
  waiting_response: "Esperando Respuesta",
  resolved: "Resuelto",
  closed: "Cerrado",
} as const

export const STATUS_LABELS_SHORT = {
  open: "Abierto",
  in_progress: "Progreso",
  waiting_response: "Esperando",
  resolved: "Resuelto",
  closed: "Cerrado",
} as const

export const CATEGORY_LABELS = {
  technical: "Técnico",
  billing: "Facturación",
  general: "General",
  feature_request: "Solicitud de Función",
  bug_report: "Reporte de Bug",
  account: "Cuenta",
  integration: "Integración",
  performance: "Rendimiento",
  security: "Seguridad",
  training: "Capacitación",
  notifications: "Notificaciones",
  backup: "Respaldo",
  permissions: "Permisos",
  export: "Exportación",
} as const

export const CATEGORY_LABELS_SHORT = {
  technical: "Técnico",
  billing: "Factur",
  general: "General",
  feature_request: "Función",
  bug_report: "Bug",
  account: "Cuenta",
  integration: "Integr",
  performance: "Rendim",
  security: "Segur",
  training: "Capac",
  notifications: "Notif",
  backup: "Backup",
  permissions: "Permisos",
  export: "Export",
} as const

export const PRIORITY_COLORS = {
  low: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-600",
  medium: "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-600",
  high: "bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-900/30 dark:text-orange-300 dark:border-orange-600",
  urgent: "bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-600",
  critical: "bg-red-200 text-red-800 border-red-300 dark:bg-red-900/50 dark:text-red-200 dark:border-red-500",
} as const

export const STATUS_COLORS = {
  open: "bg-green-100 text-green-700 border-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-600",
  in_progress: "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-600",
  waiting_response:
    "bg-yellow-100 text-yellow-700 border-yellow-200 dark:bg-yellow-900/30 dark:text-yellow-300 dark:border-yellow-600",
  resolved:
    "bg-purple-100 text-purple-700 border-purple-200 dark:bg-purple-900/30 dark:text-purple-300 dark:border-purple-600",
  closed: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-600",
} as const

export const CATEGORY_COLORS = {
  technical: "bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-600",
  billing:
    "bg-green-100 text-green-700 border-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-600",
  general: "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-600",
  feature_request:
    "bg-purple-100 text-purple-700 border-purple-200 dark:bg-purple-900/30 dark:text-purple-300 dark:border-purple-600",
  bug_report:
    "bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-900/30 dark:text-orange-300 dark:border-orange-600",
  account:
    "bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-300 dark:border-indigo-600",
  integration: "bg-teal-100 text-teal-700 border-teal-200 dark:bg-teal-900/30 dark:text-teal-300 dark:border-teal-600",
  performance:
    "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-600",
  security: "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-600",
  training: "bg-cyan-100 text-cyan-700 border-cyan-200 dark:bg-cyan-900/30 dark:text-cyan-300 dark:border-cyan-600",
  notifications:
    "bg-lime-100 text-lime-700 border-lime-200 dark:bg-lime-900/30 dark:text-lime-300 dark:border-lime-600",
  backup:
    "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-600",
  permissions:
    "bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-900/30 dark:text-violet-300 dark:border-violet-600",
  export:
    "bg-fuchsia-100 text-fuchsia-700 border-fuchsia-200 dark:bg-fuchsia-900/30 dark:text-fuchsia-300 dark:border-fuchsia-600",
} as const
