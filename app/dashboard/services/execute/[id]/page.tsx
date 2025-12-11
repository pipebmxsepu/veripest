import { Suspense } from "react"
import { notFound, redirect } from "next/navigation"
import { getServiceForExecution, startServiceExecution } from "@/actions/service-execution"
import { ServiceExecutionClient } from "./components/service-execution-client"
import { Skeleton } from "@/components/ui/skeleton"

interface ExecuteServicePageProps {
  params: Promise<{ id: string }>
}

export default async function ExecuteServicePage({ params }: ExecuteServicePageProps) {
  const { id } = await params

  const result = await getServiceForExecution(id)

  if (!result.success || !result.data) {
    notFound()
  }

  const service = result.data

  // If service is already completed, redirect to summary
  if (service.status === "completed" && service.execution) {
    redirect(`/dashboard/services/execute/${id}/summary`)
  }

  // Start execution if not already started
  let executionId = service.execution?.id
  if (!executionId) {
    const startResult = await startServiceExecution(id)
    if (startResult.success) {
      executionId = startResult.executionId
    }
  }

  if (!executionId) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-destructive">Error al iniciar la ejecución del servicio</p>
      </div>
    )
  }

  return (
    <Suspense fallback={<ExecutionSkeleton />}>
      <ServiceExecutionClient service={service} executionId={executionId} />
    </Suspense>
  )
}

function ExecutionSkeleton() {
  return (
    <div className="min-h-screen bg-background p-4 md:p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-[400px] w-full" />
      </div>
    </div>
  )
}
