import { Suspense } from "react"
import { notFound } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import CertificatesView from "./components/certificates-view"

export const dynamic = "force-dynamic"

export default async function CertificatesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <Suspense fallback={<div className="p-8">Cargando certificados...</div>}>
      <CertificatesContent serviceId={id} />
    </Suspense>
  )
}

async function CertificatesContent({ serviceId }: { serviceId: string }) {
  const supabase = await createClient()

  // Get the execution ID from the service
  const { data: execution } = await supabase
    .from("service_executions")
    .select("id")
    .eq("scheduled_service_id", serviceId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle()

  if (!execution) {
    notFound()
  }

  return <CertificatesView serviceId={serviceId} executionId={execution.id} />
}
