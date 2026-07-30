import { getAllDeviceTypes } from "@/actions/device-type-forms"
import { DeviceTypesTable } from "./components/device-types-table"
import { CreateDeviceTypeButton } from "./components/create-device-type-button"
import { SettingsIcon } from "lucide-react"

export default async function DeviceTypesPage() {
  const result = await getAllDeviceTypes()

  return (
    <div className="w-full min-h-screen">
      <div className="w-full max-w-none p-3 sm:p-4 lg:p-6 space-y-4 lg:space-y-6">
        {/* Header */}
        <div className="w-full">
          <div className="flex flex-col space-y-3 lg:space-y-0 lg:flex-row lg:items-start lg:justify-between lg:gap-4">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div className="p-2.5 lg:p-3 rounded-xl bg-gradient-to-br from-violet-500 to-violet-600 shadow-lg relative flex-shrink-0">
                <SettingsIcon className="h-5 w-5 lg:h-6 lg:w-6 text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-foreground">
                  <span className="truncate">Tipos de Dispositivos</span>
                </h1>
                <p className="text-muted-foreground text-sm sm:text-base lg:text-lg mt-1">
                  Gestiona los tipos de dispositivos y sus formularios de inspección
                </p>
              </div>
            </div>
            <div className="flex-shrink-0 w-full sm:w-auto">
              {result.success && result.data && result.data.length > 0 && <CreateDeviceTypeButton />}
            </div>
          </div>
        </div>

        {/* Error */}
        {!result.success && (
          <div className="rounded-2xl border border-destructive/50 bg-destructive/10 p-4">
            <p className="text-sm text-destructive font-medium">Error al cargar tipos de dispositivos: {result.error}</p>
          </div>
        )}

        {/* Content */}
        {result.success && <DeviceTypesTable deviceTypes={result.data || []} />}
      </div>
    </div>
  )
}
