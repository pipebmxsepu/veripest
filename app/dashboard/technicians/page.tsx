import { Suspense } from "react"
import { getTechnicians } from "@/actions/users"
import { createClient } from "@/lib/supabase/server"
import { getPlanLimits } from "@/lib/plan-limits"
import { TechniciansTable } from "./components/technicians-table"
import { CreateTechnicianDialog } from "./components/create-technician-dialog"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Users, Plus } from "lucide-react"

export const dynamic = "force-dynamic"
export const revalidate = 0

export default async function TechniciansPage() {
  const result = await getTechnicians()
  const technicians = result.success ? result.data : []

  // Get plan limits and current count
  let maxTechnicians = 3
  let currentTechnicianCount = 0

  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      const { data: profile } = await supabase
        .from("user_profiles")
        .select("company_id")
        .eq("id", user.id)
        .single()

      if (profile?.company_id) {
        const limits = await getPlanLimits(profile.company_id)
        maxTechnicians = limits.maxTechnicians ?? 3

        const { count } = await supabase
          .from("user_profiles")
          .select("*", { count: "exact", head: true })
          .eq("company_id", profile.company_id)
          .eq("role", "technician")

        currentTechnicianCount = count ?? 0
      }
    }
  } catch {
    // Fallback to defaults
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Técnicos</h1>
          <p className="text-muted-foreground">Gestiona los técnicos de tu empresa</p>
        </div>
        <CreateTechnicianDialog
          currentTechnicianCount={currentTechnicianCount}
          maxTechnicians={maxTechnicians}
        >
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            Nuevo Técnico
          </Button>
        </CreateTechnicianDialog>
      </div>

      {technicians.length === 0 ? (
        <Card className="p-12">
          <div className="text-center text-muted-foreground">
            <Users className="mx-auto h-16 w-16 mb-4 opacity-30" />
            <p className="text-xl font-semibold mb-2">No hay técnicos registrados</p>
            <p className="text-sm mb-4">Crea tu primer técnico para comenzar a asignar servicios</p>
            <CreateTechnicianDialog
              currentTechnicianCount={currentTechnicianCount}
              maxTechnicians={maxTechnicians}
            >
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Crear Primer Técnico
              </Button>
            </CreateTechnicianDialog>
          </div>
        </Card>
      ) : (
        <Suspense fallback={<div>Cargando...</div>}>
          <TechniciansTable technicians={technicians} />
        </Suspense>
      )}
    </div>
  )
}
