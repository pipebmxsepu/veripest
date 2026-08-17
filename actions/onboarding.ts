"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

export type TourId = "dashboard" | "tecnico"

const TOUR_COLUMN: Record<TourId, "has_seen_dashboard_tour" | "has_seen_tecnico_tour"> = {
  dashboard: "has_seen_dashboard_tour",
  tecnico: "has_seen_tecnico_tour",
}

// =====================================================
// Marcar un tour como visto (al terminarlo u omitirlo).
// Self-service: el usuario solo puede marcar su propio
// perfil, no requiere rol de admin.
// =====================================================

export async function markTourSeen(tourId: TourId): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { success: false, error: "No autenticado" }

  const column = TOUR_COLUMN[tourId]

  const { error } = await supabase
    .from("user_profiles")
    .update({ [column]: true })
    .eq("id", user.id)

  if (error) return { success: false, error: error.message }

  revalidatePath("/dashboard")
  revalidatePath("/tecnico")
  return { success: true }
}
