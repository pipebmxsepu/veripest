export const STATUS_CONFIG: Record<string, { label: string; className: string }> = {
  scheduled:          { label: "Planificado",      className: "bg-blue-100 text-blue-800 border-blue-200" },
  in_progress:        { label: "En Proceso",       className: "bg-yellow-100 text-yellow-800 border-yellow-200" },
  pending_validation: { label: "Por Validar",      className: "bg-violet-100 text-violet-800 border-violet-200" },
  completed:          { label: "Finalizado",       className: "bg-green-100 text-green-800 border-green-200" },
  cancelled:          { label: "Cancelado",        className: "bg-red-100 text-red-800 border-red-200" },
}

export const PAYMENT_CONFIG: Record<string, { label: string; className: string }> = {
  pending:  { label: "Sin facturar",  className: "bg-gray-100 text-gray-700 border-gray-200" },
  invoiced: { label: "Facturado",     className: "bg-blue-100 text-blue-800 border-blue-200" },
  partial:  { label: "Abono parcial", className: "bg-blue-100 text-blue-800 border-blue-200" },
  paid:     { label: "Pagado",        className: "bg-green-100 text-green-800 border-green-200" },
  overdue:  { label: "Vencido",       className: "bg-red-100 text-red-800 border-red-200" },
}

export const STATUS_COLORS: Record<string, string> = {
  scheduled:          "bg-blue-500/10 text-blue-500",
  confirmed:          "bg-green-500/10 text-green-500",
  in_progress:        "bg-amber-500/10 text-amber-500",
  pending_validation: "bg-violet-500/10 text-violet-600",
  completed:          "bg-emerald-500/10 text-emerald-600",
  cancelled:          "bg-red-500/10 text-red-500",
  rescheduled:        "bg-yellow-500/10 text-yellow-600",
}

export const STATUS_LABELS: Record<string, string> = {
  scheduled:          "Planificado",
  confirmed:          "Confirmado",
  in_progress:        "En Progreso",
  pending_validation: "Por Validar",
  completed:          "Finalizado",
  cancelled:          "Cancelado",
  rescheduled:        "Reprogramado",
}
