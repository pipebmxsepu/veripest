import { Suspense } from "react"
import { RouteList } from "./components/route-list"

export default function RoutesPage() {
  return (
    <div className="flex flex-col gap-4 p-3 md:p-4 max-w-[2000px] mx-auto">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Rutas</h1>
      </div>

      <Suspense
        fallback={
          <div className="flex h-64 items-center justify-center rounded-xl border bg-background">
            <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
          </div>
        }
      >
        <RouteList />
      </Suspense>
    </div>
  )
}
