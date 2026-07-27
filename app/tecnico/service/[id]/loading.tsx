import { Skeleton } from "@/components/ui/skeleton"

export default function ServiceExecutionLoading() {
  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-6">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Back button */}
        <Skeleton className="h-8 w-32" />

        {/* Header card */}
        <div className="rounded-lg border bg-white p-6 space-y-4">
          <Skeleton className="h-6 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <div className="flex gap-2">
            <Skeleton className="h-6 w-20 rounded-full" />
            <Skeleton className="h-6 w-24 rounded-full" />
          </div>
        </div>

        {/* Device list skeleton */}
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="rounded-lg border bg-white p-4">
              <div className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
                <Skeleton className="h-8 w-16 rounded" />
              </div>
            </div>
          ))}
        </div>

        {/* Progress bar */}
        <Skeleton className="h-2 w-full rounded" />
      </div>
    </div>
  )
}
