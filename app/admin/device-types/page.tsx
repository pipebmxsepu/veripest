import { getAllDeviceTypes } from "@/actions/device-type-forms"
import { DeviceTypesTable } from "./components/device-types-table"
import { CreateDeviceTypeButton } from "./components/create-device-type-button"

export default async function DeviceTypesPage() {
  console.log("[v0] Loading device types page...")
  const result = await getAllDeviceTypes()
  console.log("[v0] Device types result:", {
    success: result.success,
    dataLength: result.data?.length,
    error: result.error,
  })

  if (!result.success) {
    return (
      <div className="p-8">
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4">
          <p className="text-sm text-destructive">Error al cargar tipos de dispositivos: {result.error}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6 p-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Tipos de Dispositivos</h1>
          <p className="text-muted-foreground">Gestiona los tipos de dispositivos y sus formularios de inspección</p>
        </div>
        {result.data && result.data.length > 0 && <CreateDeviceTypeButton />}
      </div>

      <DeviceTypesTable deviceTypes={result.data || []} />
    </div>
  )
}
