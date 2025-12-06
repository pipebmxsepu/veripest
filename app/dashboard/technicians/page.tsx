import { Suspense } from "react"
import { getTechnicians } from "@/actions/users"
import { TechniciansTable } from "./components/technicians-table"
import { CreateTechnicianDialog } from "./components/create-technician-dialog"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Users, Plus } from "lucide-react"

export const dynamic = "force-dynamic"
export const revalidate = 0

export default async function TechniciansPage() {
  console.log("[v0] TechniciansPage - Fetching technicians at:", new Date().toISOString())
  const result = await getTechnicians()
  const technicians = result.success ? result.data : []
  console.log(
    "[v0] TechniciansPage - Fetched technicians:",
    technicians.map((t: any) => ({ id: t.id, name: t.full_name, signature_url: t.signature_url })),
  )

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Técnicos</h1>
          <p className="text-muted-foreground">Gestiona los técnicos de tu empresa</p>
        </div>
        <CreateTechnicianDialog>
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
            <CreateTechnicianDialog>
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
