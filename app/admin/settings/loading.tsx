import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

export default function SettingsLoading() {
  return (
    <div className="space-y-4 lg:space-y-6 p-3 sm:p-4 lg:p-6">
      {/* Header */}
      <div className="space-y-2">
        <Skeleton className="h-6 w-48 lg:h-8 lg:w-64" />
        <Skeleton className="h-4 w-96 lg:w-[500px]" />
      </div>

      {/* Tabs de configuración */}
      <Card className="shadow-lg rounded-2xl">
        <CardHeader>
          <div className="flex space-x-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-8 w-20 rounded-lg" />
            ))}
          </div>
        </CardHeader>
      </Card>

      {/* Configuraciones generales */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
        <Card className="shadow-lg rounded-2xl">
          <CardHeader>
            <Skeleton className="h-5 w-32 lg:h-6 lg:w-40" />
          </CardHeader>
          <CardContent className="space-y-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-8 w-full rounded-lg" />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="shadow-lg rounded-2xl">
          <CardHeader>
            <Skeleton className="h-5 w-32 lg:h-6 lg:w-40" />
          </CardHeader>
          <CardContent className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between">
                <div className="space-y-1">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-48" />
                </div>
                <Skeleton className="h-6 w-10 rounded-full" />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Configuraciones avanzadas */}
      <Card className="shadow-lg rounded-2xl">
        <CardHeader>
          <Skeleton className="h-5 w-40 lg:h-6 lg:w-48" />
        </CardHeader>
        <CardContent className="space-y-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between p-3 border rounded-lg">
              <div className="flex items-center space-x-3">
                <Skeleton className="h-8 w-8 rounded-lg" />
                <div className="space-y-1">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-48" />
                </div>
              </div>
              <Skeleton className="h-8 w-20 rounded-lg" />
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Botones de acción */}
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        <Skeleton className="h-8 w-full sm:w-32 rounded-lg" />
        <Skeleton className="h-8 w-full sm:w-32 rounded-lg" />
      </div>
    </div>
  )
}
