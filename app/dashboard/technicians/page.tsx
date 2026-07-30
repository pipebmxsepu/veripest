import { Suspense } from "react"
import { getTechnicians } from "@/actions/users"
import { createClient } from "@/lib/supabase/server"
import { getPlanLimits } from "@/lib/plan-limits"
import { TechniciansTable } from "./components/technicians-table"
import { CreateTechnicianDialog } from "./components/create-technician-dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { UsersIcon, PlusIcon, Loader2Icon } from "lucide-react"

export const dynamic = "force-dynamic"
export const revalidate = 0

export default async function TechniciansPage() {
  const result = await getTechnicians()
  const technicians = result.success ? result.data : []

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
  } catch {}

  return (
    <div className="w-full min-h-screen">
      <div className="w-full max-w-none p-3 sm:p-4 lg:p-6 space-y-4 lg:space-y-6">
        {/* Header */}
        <div className="w-full">
          <div className="flex flex-col space-y-3 lg:space-y-0 lg:flex-row lg:items-start lg:justify-between lg:gap-4">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div className="p-2.5 lg:p-3 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 shadow-lg relative flex-shrink-0">
                <UsersIcon className="h-5 w-5 lg:h-6 lg:w-6 text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-foreground">
                  <span className="truncate">Técnicos</span>
                </h1>
                <p className="text-muted-foreground text-sm sm:text-base lg:text-lg mt-1">
                  Gestiona los técnicos de tu empresa
                </p>
              </div>
            </div>
            <div className="flex-shrink-0 w-full sm:w-auto">
              <CreateTechnicianDialog currentTechnicianCount={currentTechnicianCount} maxTechnicians={maxTechnicians}>
                <Button className="bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 rounded-xl w-full sm:w-auto">
                  <PlusIcon className="h-4 w-4 mr-2" />
                  Nuevo Técnico
                </Button>
              </CreateTechnicianDialog>
            </div>
          </div>
        </div>

        {technicians.length === 0 ? (
          <Card className="bg-card border shadow-lg rounded-2xl">
            <CardContent className="py-16 px-4">
              <div className="flex flex-col items-center justify-center text-center space-y-4">
                <div className="p-4 rounded-2xl bg-orange-500/10">
                  <UsersIcon className="h-10 w-10 text-orange-600 dark:text-orange-400" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-lg font-semibold text-foreground">No hay técnicos registrados</h3>
                  <p className="text-sm text-muted-foreground max-w-md">
                    Crea tu primer técnico para comenzar a asignar servicios
                  </p>
                </div>
                <CreateTechnicianDialog currentTechnicianCount={currentTechnicianCount} maxTechnicians={maxTechnicians}>
                  <Button className="bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white rounded-xl">
                    <PlusIcon className="h-4 w-4 mr-2" />
                    Crear Primer Técnico
                  </Button>
                </CreateTechnicianDialog>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Suspense fallback={<div className="flex items-center justify-center py-12"><Loader2Icon className="h-8 w-8 animate-spin text-muted-foreground" /></div>}>
            <TechniciansTable technicians={technicians} />
          </Suspense>
        )}
      </div>
    </div>
  )
}
