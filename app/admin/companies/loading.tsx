import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

export default function CompaniesLoading() {
  return (
    <div className="space-y-4 lg:space-y-6 p-3 sm:p-4 lg:p-6">
      {/* Header */}
      <div className="flex flex-col space-y-2 lg:flex-row lg:items-center lg:justify-between lg:space-y-0">
        <div className="space-y-1">
          <Skeleton className="h-6 w-48 lg:h-8 lg:w-64" />
          <Skeleton className="h-4 w-96 lg:w-[500px]" />
        </div>
        <div className="flex space-x-2">
          <Skeleton className="h-8 w-full sm:w-32 rounded-lg" />
          <Skeleton className="h-8 w-full sm:w-32 rounded-lg" />
        </div>
      </div>

      {/* Métricas de empresas */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i} className="shadow-lg rounded-2xl">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <Skeleton className="h-4 w-16" />
              <Skeleton className="h-10 w-10 lg:h-12 lg:w-12 rounded-lg" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-6 w-12 lg:h-8 lg:w-16 mb-1" />
              <Skeleton className="h-3 w-20 lg:h-4 lg:w-24" />
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filtros */}
      <Card className="shadow-lg rounded-2xl">
        <CardHeader>
          <Skeleton className="h-5 w-24 lg:h-6 lg:w-32" />
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Skeleton className="h-8 w-full sm:flex-1 rounded-lg" />
            <Skeleton className="h-8 w-full sm:w-32 rounded-lg" />
            <Skeleton className="h-8 w-full sm:w-32 rounded-lg" />
          </div>
        </CardContent>
      </Card>

      {/* Lista de empresas */}
      <Card className="shadow-lg rounded-2xl">
        <CardHeader>
          <div className="flex items-center justify-between">
            <Skeleton className="h-5 w-40 lg:h-6 lg:w-48" />
            <Skeleton className="h-8 w-24 rounded-lg" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between p-3 border rounded-lg">
                <div className="flex items-center space-x-4 flex-1">
                  <Skeleton className="h-12 w-12 rounded-lg" />
                  <div className="space-y-2 flex-1">
                    <Skeleton className="h-4 w-full max-w-[250px]" />
                    <Skeleton className="h-3 w-full max-w-[180px]" />
                    <Skeleton className="h-3 w-full max-w-[120px]" />
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <Skeleton className="h-6 w-16 rounded-full" />
                  <Skeleton className="h-8 w-20 rounded-lg" />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
