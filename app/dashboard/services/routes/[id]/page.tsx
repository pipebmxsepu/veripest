import { Suspense } from "react"
import { RouteDetail } from "./components/route-detail"

export default async function RouteDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <div className="flex flex-col gap-4 p-3 md:p-4 max-w-[2000px] mx-auto">
      <Suspense
        fallback={
          <div className="flex h-64 items-center justify-center rounded-xl border bg-background">
            <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
          </div>
        }
      >
        <RouteDetail id={id} />
      </Suspense>
    </div>
  )
}
