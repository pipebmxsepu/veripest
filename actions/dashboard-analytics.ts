"use server"

import { createClient } from "@/lib/supabase/server"

const STATUS_LABELS: Record<string, string> = {
  scheduled: "Planificado",
  confirmed: "Confirmado",
  in_progress: "En Progreso",
  pending_validation: "Por Validar",
  completed: "Finalizado",
  cancelled: "Cancelado",
}

const STATUS_COLORS: Record<string, string> = {
  scheduled: "#3b82f6",
  confirmed: "#22c55e",
  in_progress: "#f59e0b",
  pending_validation: "#8b5cf6",
  completed: "#10b981",
  cancelled: "#ef4444",
}

export interface ServiceStatusCount {
  status: string
  label: string
  count: number
  color: string
}

export async function getServiceStatusDistribution(companyId: string): Promise<ServiceStatusCount[]> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return []

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id, role")
    .eq("id", user.id)
    .single()

  if (!profile?.company_id) return []

  const { data, error } = await supabase
    .from("scheduled_services")
    .select("status")
    .eq("company_id", profile.company_id)

  if (error || !data || data.length === 0) return []

  const counts: Record<string, number> = {}
  for (const row of data) {
    counts[row.status] = (counts[row.status] || 0) + 1
  }

  return Object.entries(counts)
    .map(([status, count]) => ({
      status,
      label: STATUS_LABELS[status] || status,
      count,
      color: STATUS_COLORS[status] || "#94a3b8",
    }))
    .sort((a, b) => b.count - a.count)
}

export interface TechnicianServiceStats {
  technicianId: string
  technicianName: string
  completed: number
  inProgress: number
  scheduled: number
  total: number
}

export async function getTechnicianServiceStats(companyId: string): Promise<TechnicianServiceStats[]> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return []

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id, role")
    .eq("id", user.id)
    .single()

  if (!profile?.company_id) return []

  // Un servicio con varios tecnicos asignados le cuenta completo a cada uno
  // (credito completo, no dividido) -- service_assigned_technicians es la
  // fuente de verdad, incluye al primario tambien.
  const { data: assignments, error } = await supabase
    .from("service_assigned_technicians")
    .select("technician_id, scheduled_services!inner(status, company_id)")
    .eq("scheduled_services.company_id", profile.company_id)

  if (error || !assignments || assignments.length === 0) return []

  const services = assignments.map((a: any) => ({ technician_id: a.technician_id, status: a.scheduled_services?.status }))

  const technicianIds = [...new Set(services.map((s) => s.technician_id as string))]
  const { data: technicians } = await supabase
    .from("user_profiles")
    .select("id, full_name")
    .in("id", technicianIds)

  const nameById = new Map((technicians || []).map((t) => [t.id, t.full_name as string]))
  const statsById = new Map<string, TechnicianServiceStats>()

  for (const s of services) {
    const techId = s.technician_id as string
    if (!statsById.has(techId)) {
      statsById.set(techId, {
        technicianId: techId,
        technicianName: nameById.get(techId) || "Sin asignar",
        completed: 0,
        inProgress: 0,
        scheduled: 0,
        total: 0,
      })
    }
    const stat = statsById.get(techId)!
    stat.total++
    if (s.status === "completed") stat.completed++
    else if (s.status === "in_progress" || s.status === "pending_validation") stat.inProgress++
    else if (s.status === "scheduled" || s.status === "confirmed") stat.scheduled++
  }

  return Array.from(statsById.values()).sort((a, b) => b.total - a.total)
}
