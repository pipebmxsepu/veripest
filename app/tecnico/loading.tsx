import { Skeleton } from "@/components/ui/skeleton"

export default function TechnicianLoading() {
  return (
    <div className="min-h-screen bg-[#1b263b] p-4 md:p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header skeleton */}
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-48 bg-white/10" />
          <Skeleton className="h-8 w-32 bg-white/10" />
        </div>

        {/* Today's services skeleton */}
        <div className="space-y-3">
          <Skeleton className="h-6 w-40 bg-white/10" />
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-3 rounded-lg bg-white/5 p-4">
              <Skeleton className="h-10 w-10 rounded-full bg-white/10" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-3/4 bg-white/10" />
                <Skeleton className="h-3 w-1/2 bg-white/10" />
              </div>
              <Skeleton className="h-8 w-20 rounded bg-white/10" />
            </div>
          ))}
        </div>

        {/* Week grid skeleton */}
        <div className="space-y-3">
          <Skeleton className="h-6 w-32 bg-white/10" />
          <div className="grid grid-cols-7 gap-2">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="space-y-1">
                <Skeleton className="h-4 w-full bg-white/10" />
                <Skeleton className="h-16 w-full rounded bg-white/10" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
